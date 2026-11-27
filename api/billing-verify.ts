import {
  authenticateRequest,
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforceRateLimits,
} from './_security';
import {
  verifyBillingPaymentSession,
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
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  const gateway = (body.gateway || 'safepay') as SupportedGateway;

  if (!schoolId || !planId || !sessionId || !['safepay', 'jazzcash', 'easypaisa'].includes(gateway)) {
    return res.status(400).json({
      error: 'Missing verification parameters (schoolId, planId, sessionId, gateway).',
    });
  }

  try {
    const result = await verifyBillingPaymentSession({
      schoolId,
      planId,
      gateway,
      sessionId,
      transactionRef: typeof body.transactionRef === 'string' ? body.transactionRef : undefined,
      signatureToken: typeof body.signatureToken === 'string' ? body.signatureToken : undefined,
      simulateOutcome: body.simulateOutcome === 'failed' ? 'failed' : body.simulateOutcome === 'succeeded' ? 'succeeded' : undefined,
      failureReason: typeof body.failureReason === 'string' ? body.failureReason : undefined,
      gatewayParams: body.gatewayParams && typeof body.gatewayParams === 'object' ? body.gatewayParams : undefined,
    });
    return res.status(200).json(result);
  } catch (err: any) {
    console.error('[api/billing-verify] Error:', err);
    return res.status(502).json({
      error: err?.message || 'Unable to verify payment gateway transaction.',
    });
  }
}
