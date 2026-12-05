import type { App } from 'firebase-admin/app';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  buildUpdatedSubscription,
} from '../src/features/sms/utils/billingHelpers.js';
import type {
  BillingPaymentRecord,
  PlanDuration,
  SubscriptionPlan,
} from '../src/features/sms/types/index.js';

let cachedApp: App | null | undefined;
let cachedDb: Firestore | null | undefined;
let cachedAuth: Auth | null | undefined;
let lastAdminInitError: string | undefined;
let lastJsonParseError: string | undefined;
let appModPromise: Promise<typeof import('firebase-admin/app') | null> | null = null;
let authModPromise: Promise<typeof import('firebase-admin/auth') | null> | null = null;
let firestoreModPromise: Promise<typeof import('firebase-admin/firestore') | null> | null = null;

async function loadFirebaseAdminApp(): Promise<typeof import('firebase-admin/app') | null> {
  if (!appModPromise) {
    appModPromise = import('firebase-admin/app').catch((err: any) => {
      lastAdminInitError = `firebase-admin/app load failed: ${err?.message || String(err)}`;
      console.error('[FirebaseAdmin] Failed to load firebase-admin/app:', lastAdminInitError);
      appModPromise = null;
      return null;
    });
  }
  return appModPromise;
}

async function loadFirebaseAdminAuth(): Promise<typeof import('firebase-admin/auth') | null> {
  if (!authModPromise) {
    authModPromise = import('firebase-admin/auth').catch((err: any) => {
      lastAdminInitError = `firebase-admin/auth load failed: ${err?.message || String(err)}`;
      console.error('[FirebaseAdmin] Failed to load firebase-admin/auth:', lastAdminInitError);
      authModPromise = null;
      return null;
    });
  }
  return authModPromise;
}

async function loadFirebaseAdminFirestore(): Promise<typeof import('firebase-admin/firestore') | null> {
  if (!firestoreModPromise) {
    firestoreModPromise = import('firebase-admin/firestore').catch((err: any) => {
      lastAdminInitError = `firebase-admin/firestore load failed: ${err?.message || String(err)}`;
      console.error('[FirebaseAdmin] Failed to load firebase-admin/firestore:', lastAdminInitError);
      firestoreModPromise = null;
      return null;
    });
  }
  return firestoreModPromise;
}

export interface AdminSdkDiagnostics {
  credentialSource: 'service_account_json' | 'env_vars' | 'missing';
  projectId: string;
  databaseId: string;
  envChecks: {
    hasServiceAccountJson: boolean;
    hasClientEmail: boolean;
    hasPrivateKey: boolean;
    hasProjectId: boolean;
  };
  keyShape: {
    hasBeginMarker: boolean;
    hasEndMarker: boolean;
    length: number;
    lineCount: number;
  };
  jsonParseError?: string;
  initError?: string;
}

function cleanEnvValue(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

/**
 * Formats a Firebase service-account private key reliably whether passed as a
 * quoted escaped string (`\\n`), multiline PEM, or space-collapsed PEM.
 */
export function normalizeFirebasePrivateKey(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let key = cleanEnvValue(raw);

  key = key
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n?/g, '\n');

  const pemMatch = key.match(
    /-----BEGIN\s+([A-Z0-9\s]+?)-----([\s\S]*?)-----END\s+\1\s*-----/
  );
  if (pemMatch) {
    const label = pemMatch[1].replace(/\s+/g, ' ').trim();
    const compactBody = pemMatch[2].replace(/\s+/g, '');
    const wrappedBody = (compactBody.match(/.{1,64}/g) || []).join('\n');
    return `-----BEGIN ${label}-----\n${wrappedBody}\n-----END ${label}-----\n`;
  }

  return key.replace(/ /g, '\n').trim();
}

function resolveProjectIdFromEnv(fallbackFromJson?: string): string {
  return (
    cleanEnvValue(fallbackFromJson) ||
    cleanEnvValue(process.env.FIREBASE_PROJECT_ID) ||
    cleanEnvValue(process.env.VITE_FIREBASE_PROJECT_ID) ||
    'pakedu-portal'
  );
}

function resolveDatabaseIdFromEnv(): string {
  return (
    cleanEnvValue(process.env.FIREBASE_FIRESTORE_DATABASE_ID) ||
    cleanEnvValue(process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID) ||
    '(default)'
  );
}

function resolveAdminCredential(): Record<string, any> | null {
  lastJsonParseError = undefined;
  const rawJson = cleanEnvValue(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.private_key === 'string') {
          parsed.private_key = parsed.private_key.includes('\\n') || !parsed.private_key.includes('\n')
            ? normalizeFirebasePrivateKey(parsed.private_key)
            : parsed.private_key;
        }
        if (typeof parsed.privateKey === 'string') {
          parsed.privateKey = parsed.privateKey.includes('\\n') || !parsed.privateKey.includes('\n')
            ? normalizeFirebasePrivateKey(parsed.privateKey)
            : parsed.privateKey;
        }
        return parsed;
      }
      lastJsonParseError = 'FIREBASE_SERVICE_ACCOUNT_KEY parsed cleanly but is not a JSON object.';
    } catch (err: any) {
      lastJsonParseError = err?.message || 'Invalid JSON syntax in FIREBASE_SERVICE_ACCOUNT_KEY.';
      console.error('[FirebaseAdmin] Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON:', lastJsonParseError);
    }
  }

  const clientEmail = cleanEnvValue(process.env.FIREBASE_CLIENT_EMAIL);
  const privateKey = normalizeFirebasePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
  const projectId = resolveProjectIdFromEnv();

  if (clientEmail && privateKey && projectId) {
    return {
      projectId,
      clientEmail,
      privateKey,
    };
  }

  return null;
}

export function getAdminSdkDiagnostics(): AdminSdkDiagnostics {
  const rawJson = cleanEnvValue(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  const clientEmail = cleanEnvValue(process.env.FIREBASE_CLIENT_EMAIL);
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY || '';
  const projectId = resolveProjectIdFromEnv();
  const databaseId = resolveDatabaseIdFromEnv();

  let credentialSource: AdminSdkDiagnostics['credentialSource'] = 'missing';
  let activeKey = normalizeFirebasePrivateKey(rawPrivateKey);
  let activeProjectId = projectId;

  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object') {
        credentialSource = 'service_account_json';
        const jsonKey = parsed.private_key || parsed.privateKey || '';
        if (typeof jsonKey === 'string' && jsonKey) {
          activeKey = jsonKey.includes('\n') ? jsonKey : normalizeFirebasePrivateKey(jsonKey);
        }
        activeProjectId = resolveProjectIdFromEnv(parsed.project_id || parsed.projectId);
      }
    } catch (err: any) {
      lastJsonParseError = lastJsonParseError || err?.message || 'Invalid JSON';
    }
  }

  if (credentialSource === 'missing' && clientEmail && activeKey && projectId) {
    credentialSource = 'env_vars';
  }

  return {
    credentialSource,
    projectId: activeProjectId,
    databaseId,
    envChecks: {
      hasServiceAccountJson: Boolean(rawJson),
      hasClientEmail: Boolean(clientEmail),
      hasPrivateKey: Boolean(cleanEnvValue(rawPrivateKey)),
      hasProjectId: Boolean(cleanEnvValue(process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID)),
    },
    keyShape: {
      hasBeginMarker: activeKey.includes('-----BEGIN ') && activeKey.includes('PRIVATE KEY-----'),
      hasEndMarker: activeKey.includes('-----END ') && activeKey.includes('PRIVATE KEY-----'),
      length: activeKey.length,
      lineCount: activeKey ? activeKey.split('\n').filter(Boolean).length : 0,
    },
    ...(lastJsonParseError ? { jsonParseError: lastJsonParseError } : {}),
    ...(lastAdminInitError ? { initError: lastAdminInitError } : {}),
  };
}

export async function getAdminAppAsync(): Promise<App | null> {
  if (cachedApp) return cachedApp;

  const serviceAccount = resolveAdminCredential();
  if (!serviceAccount) {
    lastAdminInitError =
      lastJsonParseError ||
      'Missing Firebase Admin credentials (set FIREBASE_SERVICE_ACCOUNT_KEY JSON or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY + FIREBASE_PROJECT_ID).';
    return null;
  }

  const appMod = await loadFirebaseAdminApp();
  if (!appMod) {
    return null;
  }

  try {
    const projectId = resolveProjectIdFromEnv(
      serviceAccount.projectId || serviceAccount.project_id
    );

    const existing = appMod.getApps().find((a) => a.name === 'pakedu-billing-admin');
    cachedApp = existing
      ? existing
      : appMod.initializeApp(
          {
            credential: appMod.cert(serviceAccount as any),
            projectId,
          },
          'pakedu-billing-admin'
        );
    lastAdminInitError = undefined;
    return cachedApp;
  } catch (err: any) {
    lastAdminInitError = err?.message || String(err);
    console.error('[FirebaseAdmin] App initialization failed:', {
      error: lastAdminInitError,
      diagnostics: getAdminSdkDiagnostics(),
    });
    cachedApp = undefined;
    return null;
  }
}

export function getAdminAppSafe(): App | null {
  return cachedApp || null;
}

export async function getAdminAuthAsync(): Promise<Auth | null> {
  if (cachedAuth) return cachedAuth;
  const app = await getAdminAppAsync();
  if (!app) {
    return null;
  }
  const authMod = await loadFirebaseAdminAuth();
  if (!authMod) {
    return null;
  }
  try {
    cachedAuth = authMod.getAuth(app);
    return cachedAuth;
  } catch (err: any) {
    lastAdminInitError = err?.message || String(err);
    console.error('[FirebaseAdmin] Auth initialization failed:', lastAdminInitError);
    cachedAuth = undefined;
    return null;
  }
}

export function getAdminAuthSafe(): Auth | null {
  return cachedAuth || null;
}

export async function getAdminFirestoreAsync(): Promise<Firestore | null> {
  if (cachedDb) return cachedDb;

  const app = await getAdminAppAsync();
  if (!app) {
    return null;
  }
  const firestoreMod = await loadFirebaseAdminFirestore();
  if (!firestoreMod) {
    return null;
  }

  try {
    const databaseId = resolveDatabaseIdFromEnv();

    cachedDb = databaseId && databaseId !== '(default)'
      ? firestoreMod.getFirestore(app, databaseId)
      : firestoreMod.getFirestore(app);
    return cachedDb;
  } catch (err: any) {
    lastAdminInitError = err?.message || String(err);
    console.error('[FirebaseAdmin] Firestore initialization failed:', lastAdminInitError);
    cachedDb = undefined;
    return null;
  }
}

export function getAdminFirestoreSafe(): Firestore | null {
  return cachedDb || null;
}

export async function verifyFirebaseAdminHealth(): Promise<{
  ok: boolean;
  status: 'healthy' | 'unconfigured' | 'error';
  authReady: boolean;
  firestoreReady: boolean;
  error?: string;
  diagnostics: AdminSdkDiagnostics;
}> {
  const adminAuth = await getAdminAuthAsync();
  const adminDb = await getAdminFirestoreAsync();
  const diagnostics = getAdminSdkDiagnostics();

  if (!adminAuth || !adminDb) {
    return {
      ok: false,
      status: diagnostics.credentialSource === 'missing' && !diagnostics.jsonParseError ? 'unconfigured' : 'error',
      authReady: false,
      firestoreReady: false,
      error: diagnostics.initError || diagnostics.jsonParseError || 'Firebase Admin SDK did not initialize.',
      diagnostics,
    };
  }

  let authReady = false;
  let firestoreReady = false;

  try {
    try {
      await adminAuth.getUser('__pakedu_health_probe__');
      authReady = true;
    } catch (authErr: any) {
      if (authErr?.code === 'auth/user-not-found') {
        authReady = true;
      } else {
        throw new Error(`Firebase Auth verification failed [${authErr?.code || 'unknown'}]: ${authErr?.message || authErr}`);
      }
    }

    try {
      await adminDb.doc('platform/health').get();
      firestoreReady = true;
    } catch (fsErr: any) {
      throw new Error(`Firestore verification failed [${fsErr?.code || 'unknown'}]: ${fsErr?.message || fsErr}`);
    }

    return {
      ok: authReady && firestoreReady,
      status: 'healthy',
      authReady,
      firestoreReady,
      diagnostics,
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 'error',
      authReady,
      firestoreReady,
      error: err?.message || String(err),
      diagnostics,
    };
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
}): Promise<{
  bootstrapped: boolean;
  stage?: string;
  reason?: string;
  code?: string;
  diagnostics?: AdminSdkDiagnostics;
}> {
  const normalizedEmail = (params.email || '').trim().toLowerCase();
  if (!params.uid || !normalizedEmail) {
    return {
      bootstrapped: false,
      stage: 'validate_input',
      reason: 'Authenticated UID and email are required.',
    };
  }

  const allowed = getAllowedSuperAdminEmails();
  if (!allowed.has(normalizedEmail)) {
    return {
      bootstrapped: false,
      stage: 'allowlist_check',
      reason: 'Account email is not on the platform Super Admin allowlist.',
    };
  }

  const adminAuth = await getAdminAuthAsync();
  const adminDb = await getAdminFirestoreAsync();
  const diagnostics = getAdminSdkDiagnostics();
  if (!adminAuth || !adminDb) {
    return {
      bootstrapped: false,
      stage: 'init_admin_sdk',
      reason:
        diagnostics.initError ||
        diagnostics.jsonParseError ||
        'Firebase Admin SDK credentials (FIREBASE_SERVICE_ACCOUNT_KEY or FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY) are not configured on this server.',
      diagnostics,
    };
  }

  let userRecord;
  try {
    userRecord = await adminAuth.getUser(params.uid);
  } catch (err: any) {
    console.error('[FirebaseAdmin][bootstrapSuperAdmin] getUser failed:', {
      uid: params.uid,
      email: normalizedEmail,
      code: err?.code,
      message: err?.message,
      diagnostics,
    });
    return {
      bootstrapped: false,
      stage: 'auth_get_user',
      code: err?.code,
      reason: `auth.getUser failed [${err?.code || 'unknown'}]: ${err?.message || String(err)}`,
      diagnostics,
    };
  }

  try {
    const existingClaims = userRecord.customClaims || {};
    if (existingClaims.superAdmin !== true || existingClaims.role !== 'super-admin') {
      await adminAuth.setCustomUserClaims(params.uid, {
        ...existingClaims,
        superAdmin: true,
        role: 'super-admin',
      });
    }
  } catch (err: any) {
    console.error('[FirebaseAdmin][bootstrapSuperAdmin] setCustomUserClaims failed:', {
      uid: params.uid,
      code: err?.code,
      message: err?.message,
      diagnostics,
    });
    return {
      bootstrapped: false,
      stage: 'auth_set_claims',
      code: err?.code,
      reason: `auth.setCustomUserClaims failed [${err?.code || 'unknown'}]: ${err?.message || String(err)}`,
      diagnostics,
    };
  }

  try {
    const nowIso = new Date().toISOString();
    const userRef = adminDb.doc(`users/${params.uid}`);
    const existingDoc = await userRef.get();
    await userRef.set(
      {
        uid: params.uid,
        email: normalizedEmail,
        fullName:
          params.fullName ||
          (existingDoc.exists ? existingDoc.data()?.fullName : undefined) ||
          'Portal Super Administrator',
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
  } catch (err: any) {
    console.error('[FirebaseAdmin][bootstrapSuperAdmin] Firestore users/{uid} upsert failed:', {
      uid: params.uid,
      code: err?.code,
      message: err?.message,
      diagnostics,
    });
    return {
      bootstrapped: false,
      stage: 'firestore_write_user',
      code: err?.code,
      reason: `Firestore users/${params.uid} write failed [${err?.code || 'unknown'}]: ${err?.message || String(err)}`,
      diagnostics,
    };
  }

  return { bootstrapped: true, diagnostics };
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
  const db = await getAdminFirestoreAsync();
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
  const db = await getAdminFirestoreAsync();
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
