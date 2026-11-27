import { initializeApp, getApps, cert, type App } from 'firebase-admin/app';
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

let cachedDb: Firestore | null | undefined;

function resolveAdminCredential(): Record<string, any> | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (rawJson) {
    try {
      return JSON.parse(rawJson);
    } catch (err) {
      console.warn('[FirebaseAdmin] Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON:', err);
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n').trim();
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

export function getAdminFirestoreSafe(): Firestore | null {
  if (cachedDb !== undefined) return cachedDb;

  const serviceAccount = resolveAdminCredential();
  if (!serviceAccount) {
    cachedDb = null;
    return null;
  }

  try {
    const projectId =
      serviceAccount.projectId ||
      serviceAccount.project_id ||
      process.env.FIREBASE_PROJECT_ID ||
      process.env.VITE_FIREBASE_PROJECT_ID ||
      'pakedu-portal';

    const databaseId = (
      process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
      process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
      '(default)'
    ).trim();

    let app: App;
    const existing = getApps().find((a) => a.name === 'pakedu-billing-admin');
    if (existing) {
      app = existing;
    } else {
      app = initializeApp(
        {
          credential: cert(serviceAccount as any),
          projectId,
        },
        'pakedu-billing-admin'
      );
    }

    cachedDb = databaseId && databaseId !== '(default)'
      ? getFirestore(app, databaseId)
      : getFirestore(app);
    return cachedDb;
  } catch (err) {
    console.warn('[FirebaseAdmin] Initialization failed:', err);
    cachedDb = null;
    return null;
  }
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
