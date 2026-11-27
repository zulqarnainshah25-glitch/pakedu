import {
  authenticateRequest,
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforceRateLimits,
} from './_security';
import { createSafepayPaymentSession } from '../src/utils/billingGateway';
import { recordPendingSafepaySessionInFirestore } from './_firebaseAdmin';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  getPlanPriceForCycle,
} from '../src/features/sms/utils/billingHelpers';

export default async function handler(req: any, res: any) {
  if (setCorsAndSecurityHeaders(req, res)) {
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  if (!validatePayloadSize(req, res)) {
    return;
  }

  const user = await authenticateRequest(req, res);
  if (!user) {
    return;
  }

  const withinLimit = await enforceRateLimits(req, res, user.uid);
  if (!withinLimit) {
    return;
  }

  const body = req.body || {};
  const schoolId = typeof body.schoolId === 'string' ? body.schoolId.trim() : '';
  const planId = typeof body.planId === 'string' ? body.planId.trim() : '';
  const billingCycle = body.billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const schoolName = typeof body.schoolName === 'string' ? body.schoolName.trim() : 'PakEdu School';

  if (!schoolId || !planId) {
    return res.status(400).json({
      error: 'Missing required payment session fields: schoolId and planId.',
    });
  }

  const presetPlan = DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.id === planId);
  const planName =
    typeof body.planName === 'string' && body.planName.trim()
      ? body.planName.trim()
      : presetPlan?.name || planId;
  const planTier =
    typeof body.planTier === 'string' && body.planTier.trim()
      ? body.planTier.trim()
      : presetPlan?.tier || 'basic';

  // Use canonical preset price when plan matches a standard plan, preventing client price tampering
  const requestedAmount = Number(body.amountPkr) || 0;
  const amountPkr = presetPlan
    ? getPlanPriceForCycle(presetPlan, billingCycle)
    : Math.max(0, Math.round(requestedAmount));

  const paymentId =
    typeof body.paymentId === 'string' && body.paymentId.trim()
      ? body.paymentId.trim()
      : `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const origin =
    typeof body.origin === 'string' && body.origin.trim()
      ? body.origin.trim()
      : (req.headers?.origin as string) || process.env.APP_URL || 'https://pakedu.vercel.app';

  try {
    const session = await createSafepayPaymentSession({
      schoolId,
      schoolName,
      planId,
      planName,
      planTier,
      billingCycle,
      amountPkr,
      origin,
      payerEmail: typeof body.payerEmail === 'string' ? body.payerEmail : user.email,
      payerName: typeof body.payerName === 'string' ? body.payerName : undefined,
      paymentId,
    });

    const tracker = session.tracker || session.sessionId;
    await recordPendingSafepaySessionInFirestore({
      tracker,
      orderId: session.orderId || paymentId,
      paymentId,
      schoolId,
      schoolName,
      planId,
      planName,
      tier: planTier,
      billingCycle,
      amountPkr,
      payerUid: user.uid,
      payerEmail: typeof body.payerEmail === 'string' ? body.payerEmail : user.email,
      payerName: typeof body.payerName === 'string' ? body.payerName : undefined,
      createdAt: new Date().toISOString(),
    }).catch((err) => {
      console.warn('[api/create-payment] Optional Admin pending-session pre-write skipped:', err);
    });

    return res.status(200).json({
      ok: true,
      ...session,
    });
  } catch (err: any) {
    console.error('[api/create-payment] Safepay initialization error:', err);
    return res.status(502).json({
      error: err?.message || 'Unable to initialize Safepay payment session.',
    });
  }
}
