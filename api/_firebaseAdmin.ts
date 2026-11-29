import { initializeApp, getApps, cert, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  buildUpdatedSubscription,
} from '../src/features/sms/utils/billingHelpers';
import type {
  BillingPaymentRecord,
  PlanDuration,
  SubscriptionPlan,
} from '../src/features/sms/types';

let cachedApp: App | null | undefined;
let cachedDb: Firestore | null | undefined;
let cachedAuth: Auth | null | undefined;

/**
 * Normalizes a Firebase service-account private key so escaped `\n` sequences,
 * space-collapsed newlines (common on Vercel env UI), or surrounding quotes
 * always produce a canonical RFC 7468 PEM key accepted by Firebase Admin SDK.
 */
export function normalizeFirebasePrivateKey(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }

  key = key
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n?/g, '\n');

  const pemMatch = key.match(
    /-----BEGIN ([A-Z0-9 ]+?)-----([\s\S]*?)-----END \1-----/
  );
  if (pemMatch) {
    const label = pemMatch[1].trim();
    const compactBody = pemMatch[2].replace(/\s+/g, '');
    const wrappedBody = (compactBody.match(/.{1,64}/g) || []).join('\n');
    return `-----BEGIN ${label}-----\n${wrappedBody}\n-----END ${label}-----\n`;
  }

  return key.replace(/ /g, '\n').trim();
}

function resolveAdminCredential(): Record<string, any> | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.private_key === 'string') {
          parsed.private_key = normalizeFirebasePrivateKey(parsed.private_key);
        }
        if (typeof parsed.privateKey === 'string') {
          parsed.privateKey = normalizeFirebasePrivateKey(parsed.privateKey);
        }
      }
      return parsed;
    } catch (err) {
      console.warn('[FirebaseAdmin] Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON:', err);
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = normalizeFirebasePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    'pakedu-portal'
  ).trim();

  if (clientEmail && privateKey && projectId) {
    return {
      projectId,
      clientEmail,
      privateKey,
    };
  }

  return null;
}

export function getAdminAppSafe(): App | null {
  if (cachedApp !== undefined) return cachedApp;

  const serviceAccount = resolveAdminCredential();
  if (!serviceAccount) {
    cachedApp = null;
    return null;
  }

  try {
    const projectId =
      serviceAccount.projectId ||
      serviceAccount.project_id ||
      process.env.FIREBASE_PROJECT_ID ||
      process.env.VITE_FIREBASE_PROJECT_ID ||
      'pakedu-portal';

    const existing = getApps().find((a) => a.name === 'pakedu-billing-admin');
    cachedApp = existing
      ? existing
      : initializeApp(
          {
            credential: cert(serviceAccount as any),
            projectId,
          },
          'pakedu-billing-admin'
        );
    return cachedApp;
  } catch (err) {
    console.warn('[FirebaseAdmin] App initialization failed:', err);
    cachedApp = null;
    return null;
  }
}

export function getAdminAuthSafe(): Auth | null {
  if (cachedAuth !== undefined) return cachedAuth;
  const app = getAdminAppSafe();
  if (!app) {
    cachedAuth = null;
    return null;
  }
  try {
    cachedAuth = getAuth(app);
    return cachedAuth;
  } catch (err) {
    console.warn('[FirebaseAdmin] Auth initialization failed:', err);
    cachedAuth = null;
    return null;
  }
}

export function getAdminFirestoreSafe(): Firestore | null {
  if (cachedDb !== undefined) return cachedDb;

  const app = getAdminAppSafe();
  if (!app) {
    cachedDb = null;
    return null;
  }

  try {
    const databaseId = (
      process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
      process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
      '(default)'
    ).trim();

    cachedDb = databaseId && databaseId !== '(default)'
      ? getFirestore(app, databaseId)
      : getFirestore(app);
    return cachedDb;
  } catch (err) {
    console.warn('[FirebaseAdmin] Firestore initialization failed:', err);
    cachedDb = null;
    return null;
  }
}

export function getAllowedSuperAdminEmails(): Set<string> {
  const configured = (process.env.SUPER_ADMIN_EMAILS || 'owner@pakedu.com')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  if (!configured.includes('owner@pakedu.com')) {
    configured.push('owner@pakedu.com');
  }
  return new Set(configured);
}

/**
 * Grants Firebase Auth `superAdmin: true` custom claim and synchronizes `users/{uid}`
 * for allowlisted platform owner accounts on newly provisioned Firebase projects.
 */
export async function bootstrapSuperAdminInFirebase(params: {
  uid: string;
  email: string;
  fullName?: string;
}): Promise<{ bootstrapped: boolean; reason?: string }> {
  const normalizedEmail = (params.email || '').trim().toLowerCase();
  if (!params.uid || !normalizedEmail) {
    return { bootstrapped: false, reason: 'Authenticated UID and email are required.' };
  }

  const allowed = getAllowedSuperAdminEmails();
  if (!allowed.has(normalizedEmail)) {
    return { bootstrapped: false, reason: 'Account email is not on the platform Super Admin allowlist.' };
  }

  const adminAuth = getAdminAuthSafe();
  const adminDb = getAdminFirestoreSafe();
  if (!adminAuth || !adminDb) {
    return {
      bootstrapped: false,
      reason: 'Firebase Admin SDK credentials (FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY) are not configured on this server.',
    };
  }

  const userRecord = await adminAuth.getUser(params.uid);
  const existingClaims = userRecord.customClaims || {};
  if (existingClaims.superAdmin !== true || existingClaims.role !== 'super-admin') {
    await adminAuth.setCustomUserClaims(params.uid, {
      ...existingClaims,
      superAdmin: true,
      role: 'super-admin',
    });
  }

  const nowIso = new Date().toISOString();
  const userRef = adminDb.doc(`users/${params.uid}`);
  const existingDoc = await userRef.get();
  await userRef.set(
    {
      uid: params.uid,
      email: normalizedEmail,
      fullName: params.fullName || (existingDoc.exists ? existingDoc.data()?.fullName : undefined) || 'Portal Super Administrator',
      role: 'super-admin',
      isSuperAdmin: true,
      isAdmissionIncharge: false,
      status: 'active',
      assignedClassIds: [],
      createdAt: existingDoc.exists ? existingDoc.data()?.createdAt || nowIso : nowIso,
      updatedAt: nowIso,
    },
    { merge: true }
  );

  return { bootstrapped: true };
}

export interface PendingSessionRecord {
  tracker: string;
  orderId: string;
  paymentId: string;
  schoolId: string;
  schoolName: string;
  planId: string;
  planName: string;
  tier: string;
  billingCycle: 'monthly' | 'yearly';
  amountPkr: number;
  payerUid?: string;
  payerEmail?: string;
  payerName?: string;
  createdAt: string;
}

export async function recordPendingSafepaySessionInFirestore(
  session: PendingSessionRecord
): Promise<boolean> {
  const db = getAdminFirestoreSafe();
  if (!db) return false;

  const pendingPayment: BillingPaymentRecord = {
    id: session.paymentId,
    schoolId: session.schoolId,
    schoolName: session.schoolName,
    planId: session.planId,
    planName: session.planName,
    tier: session.tier as any,
    billingCycle: session.billingCycle,
    amountPkr: session.amountPkr,
    currency: 'PKR',
    gateway: 'safepay',
    status: 'pending',
    transactionRef: session.tracker,
    checkoutSessionId: session.tracker,
    customerEmail: session.payerEmail,
    initiatedByUid: session.payerUid,
    initiatedByName: session.payerName,
    createdAt: session.createdAt,
    updatedAt: session.createdAt,
  };

  await Promise.all([
    db
      .doc(`schools/${session.schoolId}/payments/${session.paymentId}`)
      .set(pendingPayment, { merge: true }),
    db.doc(`platform/billing_sessions/items/${session.tracker}`).set(session, { merge: true }),
  ]);

  return true;
}

export async function fulfillSafepayWebhookInFirestore(params: {
  tracker?: string;
  orderId?: string;
  schoolId?: string;
  planId?: string;
  billingCycle?: 'monthly' | 'yearly';
  paymentId?: string;
  amountPkr?: number;
  outcome: 'succeeded' | 'failed';
  failureReason?: string;
  reference?: string;
  eventId?: string;
}): Promise<{ updated: boolean; reason?: string; schoolId?: string; paymentId?: string }> {
  const db = getAdminFirestoreSafe();
  if (!db) {
    return {
      updated: false,
      reason: 'Firebase Admin credentials are not configured on the server environment.',
    };
  }

  let sessionDoc: PendingSessionRecord | null = null;
  if (params.tracker) {
    const snap = await db.doc(`platform/billing_sessions/items/${params.tracker}`).get();
    if (snap.exists) {
      sessionDoc = snap.data() as PendingSessionRecord;
    }
  }

  const schoolId = params.schoolId || sessionDoc?.schoolId;
  const planId = params.planId || sessionDoc?.planId || 'basic';
  const billingCycle = (params.billingCycle || sessionDoc?.billingCycle || 'monthly') as
    | 'monthly'
    | 'yearly';
  const paymentId =
    params.paymentId ||
    sessionDoc?.paymentId ||
    `pay_${(params.tracker || Date.now().toString(36)).replace(/[^a-zA-Z0-9_-]/g, '').slice(-20)}`;

  if (!schoolId) {
    return {
      updated: false,
      reason: 'Unable to resolve target schoolId from webhook tracker or order_id.',
    };
  }

  let plan: SubscriptionPlan | undefined;
  const planSnap = await db.doc(`platform/plans/items/${planId}`).get();
  if (planSnap.exists) {
    plan = planSnap.data() as SubscriptionPlan;
  } else {
    plan =
      DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.id === planId || p.tier === planId) ||
      DEFAULT_SUBSCRIPTION_PLANS[1];
  }

  const nowIso = new Date().toISOString();
  const txRef = params.reference || params.tracker || sessionDoc?.tracker || paymentId;
  const amountPkr =
    typeof params.amountPkr === 'number' && params.amountPkr > 0
      ? params.amountPkr
      : sessionDoc?.amountPkr ||
        (billingCycle === 'yearly' ? plan.yearlyPricePkr || plan.pricePkr * 10 : plan.pricePkr);

  const paymentUpdate: Partial<BillingPaymentRecord> = {
    id: paymentId,
    schoolId,
    schoolName: sessionDoc?.schoolName,
    planId: plan.id,
    planName: plan.name,
    tier: plan.tier,
    billingCycle,
    amountPkr,
    currency: 'PKR',
    gateway: 'safepay',
    status: params.outcome,
    transactionRef: txRef,
    checkoutSessionId: params.tracker || sessionDoc?.tracker,
    failureReason: params.outcome === 'failed' ? params.failureReason || 'Safepay payment failed' : undefined,
    paidAt: params.outcome === 'succeeded' ? nowIso : undefined,
    updatedAt: nowIso,
    createdAt: sessionDoc?.createdAt || nowIso,
  };

  // Strip undefined properties cleanly before writing to Firestore
  const cleanPaymentPayload = Object.fromEntries(
    Object.entries(paymentUpdate).filter(([, v]) => v !== undefined)
  );

  await db
    .doc(`schools/${schoolId}/payments/${paymentId}`)
    .set(cleanPaymentPayload, { merge: true });

  if (params.outcome === 'succeeded') {
    const nextSubscription = buildUpdatedSubscription({
      schoolId,
      plan,
      billingCycle: billingCycle as PlanDuration,
      paymentId,
      actorUid: sessionDoc?.payerUid || 'safepay_webhook',
      actorName: 'Safepay Verified Webhook',
    });

    const cleanSubPayload = Object.fromEntries(
      Object.entries(nextSubscription).filter(([, v]) => v !== undefined)
    );

    await db.doc(`schools/${schoolId}/subscription/current`).set(cleanSubPayload, { merge: true });
  }

  if (params.tracker) {
    await db.doc(`platform/billing_sessions/items/${params.tracker}`).set(
      {
        webhookStatus: params.outcome,
        lastEventId: params.eventId || null,
        processedAt: nowIso,
      },
      { merge: true }
    );
  }

  return { updated: true, schoolId, paymentId };
}
