import {
  authenticateRequest,
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforceRateLimits,
} from './_security';
import {
  createBillingCheckoutSession,
  type SupportedGateway,
} from '../src/utils/billingGateway';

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
  const planName = typeof body.planName === 'string' ? body.planName.trim() : planId;
  const planTier = typeof body.planTier === 'string' ? body.planTier.trim() : 'basic';
  const schoolName = typeof body.schoolName === 'string' ? body.schoolName.trim() : 'PakEdu School';
  const gateway = (body.gateway || 'safepay') as SupportedGateway;
  const billingCycle = body.billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const amountPkr = Number(body.amountPkr) || 0;
  const paymentId = typeof body.paymentId === 'string' && body.paymentId.trim()
    ? body.paymentId.trim()
    : `pay_${Date.now().toString(36)}`;
  const origin =
    typeof body.origin === 'string' && body.origin.trim()
      ? body.origin.trim()
      : (req.headers?.origin as string) || process.env.APP_URL || 'https://pakedu.vercel.app';

  if (!schoolId || !planId || !['safepay', 'jazzcash', 'easypaisa'].includes(gateway)) {
    return res.status(400).json({
      error: 'Missing or invalid billing checkout parameters (schoolId, planId, gateway).',
    });
  }

  try {
    const session = await createBillingCheckoutSession({
      schoolId,
      schoolName,
      planId,
      planName,
      planTier,
      billingCycle,
      amountPkr,
      gateway,
      origin,
      payerEmail: typeof body.payerEmail === 'string' ? body.payerEmail : user.email,
      payerName: typeof body.payerName === 'string' ? body.payerName : undefined,
      paymentId,
    });
    return res.status(200).json(session);
  } catch (err: any) {
    console.error('[api/billing-checkout] Error:', err);
    return res.status(502).json({
      error: err?.message || 'Unable to initiate payment gateway checkout session.',
    });
  }
}
