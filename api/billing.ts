import {
  authenticateRequest,
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforceRateLimits,
} from './_security.js';
import {
  createBillingCheckoutSession,
  createSafepayPaymentSession,
  decodeSafepayOrderId,
  verifyBillingPaymentSession,
  verifySafepayWebhookSignature,
  type SupportedGateway,
} from '../src/utils/billingGateway.js';
import {
  fulfillSafepayWebhookInFirestore,
  recordPendingSafepaySessionInFirestore,
} from './_firebaseAdmin.js';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  getPlanPriceForCycle,
} from '../src/features/sms/utils/billingHelpers.js';
import { logger } from '../src/utils/logger.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

function getQueryParam(req: any, key: string): string {
  const direct = req?.query?.[key];
  if (typeof direct === 'string') return direct.trim();
  if (Array.isArray(direct) && typeof direct[0] === 'string') return direct[0].trim();
  try {
    const rawUrl = String(req?.url || '');
    if (rawUrl.includes('?')) {
      const sp = new URLSearchParams(rawUrl.split('?')[1]);
      return (sp.get(key) || '').trim();
    }
  } catch {
    // Ignore URL parse error
  }
  return '';
}

async function readRawRequestBody(req: any): Promise<string> {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (typeof req.body === 'string') return req.body;

  if (req && typeof req.on === 'function' && !req.readableEnded) {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    if (chunks.length > 0) {
      return Buffer.concat(chunks).toString('utf8');
    }
  }

  if (req.body && typeof req.body === 'object') {
    return JSON.stringify(req.body);
  }
  return '';
}

function resolveWebhookOutcome(eventType: string, payload: any): 'succeeded' | 'failed' | 'ignore' {
  const evt = eventType.toLowerCase();
  const dataNode = payload?.data || payload?.subject || payload?.notification || payload || {};
  const state = String(
    dataNode?.state ||
      dataNode?.status ||
      payload?.state ||
      payload?.status ||
      ''
  ).toUpperCase();

  if (
    evt === 'payment.completed' ||
    evt === 'order.paid' ||
    evt === 'payment.succeeded' ||
    state === 'PAID' ||
    state === 'COMPLETED' ||
    state === 'SUCCEEDED' ||
    state === 'TRACKER_ENDED'
  ) {
    return 'succeeded';
  }

  if (
    evt === 'payment.failed' ||
    evt === 'payment.cancelled' ||
    evt === 'order.failed' ||
    state === 'FAILED' ||
    state === 'CANCELLED' ||
    state === 'DECLINED'
  ) {
    return 'failed';
  }

  return 'ignore';
}

async function handleWebhook(req: any, res: any, rawBody: string, parsed: any) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  if (!rawBody) {
    return res.status(400).json({ error: 'Empty webhook payload.' });
  }

  if (!parsed || typeof parsed !== 'object') {
    return res.status(400).json({ error: 'Malformed JSON webhook payload.' });
  }

  const dataNode =
    parsed?.data || parsed?.subject?.payment || parsed?.notification || parsed || {};
  const tracker =
    dataNode?.tracker?.token ||
    dataNode?.tracker ||
    parsed?.tracker ||
    parsed?.token ||
    undefined;
  const orderId =
    dataNode?.order_id ||
    dataNode?.orderId ||
    dataNode?.metadata?.order_id ||
    parsed?.order_id ||
    undefined;

  const sigCheck = verifySafepayWebhookSignature({
    rawBody,
    signatureHeader:
      (req.headers?.['x-sfpy-signature'] as string) ||
      (req.headers?.['X-SFPY-SIGNATURE'] as string),
    timestampHeader:
      (req.headers?.['x-sfpy-timestamp'] as string) ||
      (req.headers?.['X-SFPY-TIMESTAMP'] as string),
    tracker: typeof tracker === 'string' ? tracker : undefined,
  });

  if (!sigCheck.valid) {
    const statusCode = sigCheck.reason?.includes('not configured') ? 500 : 401;
    return res.status(statusCode).json({ error: sigCheck.reason || 'Unauthorized webhook.' });
  }

  const eventType = String(
    req.headers?.['x-sfpy-event-type'] ||
      parsed?.type ||
      parsed?.event ||
      ''
  );
  const eventId = String(req.headers?.['x-sfpy-event-id'] || parsed?.id || '');
  const outcome = resolveWebhookOutcome(eventType, parsed);

  if (outcome === 'ignore') {
    return res.status(200).json({ received: true, ignored: true, eventType });
  }

  const decodedOrder = decodeSafepayOrderId(orderId);
  const amountRaw = Number(dataNode?.amount ?? parsed?.amount ?? 0);
  const currencyNormalizedAmount = amountRaw > 0 ? Math.round(amountRaw) : undefined;

  const result = await fulfillSafepayWebhookInFirestore({
    tracker: typeof tracker === 'string' ? tracker : undefined,
    orderId: typeof orderId === 'string' ? orderId : undefined,
    schoolId: dataNode?.metadata?.schoolId || decodedOrder.schoolId,
    planId: dataNode?.metadata?.planId || decodedOrder.planId,
    billingCycle: dataNode?.metadata?.billingCycle || decodedOrder.billingCycle,
    paymentId: dataNode?.metadata?.paymentId || decodedOrder.paymentId,
    amountPkr: currencyNormalizedAmount,
    outcome,
    failureReason: dataNode?.failure_reason || dataNode?.message || undefined,
    reference: dataNode?.reference || (typeof tracker === 'string' ? tracker : undefined),
    eventId,
  });

  return res.status(200).json({
    received: true,
    verified: true,
    outcome,
    ...result,
  });
}

export default async function handler(req: any, res: any) {
  const rawAction =
    getQueryParam(req, 'action') ||
    getQueryParam(req, 'type');

  const hasSafepaySig = Boolean(
    req.headers?.['x-sfpy-signature'] || req.headers?.['X-SFPY-SIGNATURE']
  );

  try {
    const rawBody = await readRawRequestBody(req);
    let body: any = {};
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      body = req.body;
    } else if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = null;
      }
    }

    const resolvedAction = (
      rawAction ||
      (body && typeof body.action === 'string' ? body.action.trim() : '') ||
      (hasSafepaySig ? 'webhook' : '')
    ).toLowerCase();

    // Server-to-server Safepay webhooks do not carry browser CORS or Firebase bearer tokens
    if (resolvedAction === 'webhook' || resolvedAction === 'payment-webhook') {
      return await handleWebhook(req, res, rawBody, body);
    }

    if (setCorsAndSecurityHeaders(req, res)) {
      return;
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed. Use POST.' });
    }

    // Attach parsed body so _security payload validator can inspect cleanly
    if (body === null) {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    req.body = body;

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

    if (resolvedAction === 'create-payment' || resolvedAction === 'create_payment') {
      const schoolId = typeof body.schoolId === 'string' ? body.schoolId.trim() : '';
      const planId = typeof body.planId === 'string' ? body.planId.trim() : '';
      const billingCycle = body.billingCycle === 'yearly' ? 'yearly' : 'monthly';
      const schoolName =
        typeof body.schoolName === 'string' ? body.schoolName.trim() : 'PakEdu School';

      if (!schoolId || !planId) {
        return res.status(400).json({
          error: 'Missing required payment session fields: schoolId and planId.',
        });
      }

      const presetPlan = DEFAULT_SUBSCRIPTION_PLANS.find((p: any) => p.id === planId);
      const planName =
        typeof body.planName === 'string' && body.planName.trim()
          ? body.planName.trim()
          : presetPlan?.name || planId;
      const planTier =
        typeof body.planTier === 'string' && body.planTier.trim()
          ? body.planTier.trim()
          : presetPlan?.tier || 'basic';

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
      }).catch((err: unknown) => {
        logger.warn('[api/billing] Optional Admin pending-session pre-write skipped:', err);
      });

      return res.status(200).json({
        ok: true,
        ...session,
      });
    }

    if (resolvedAction === 'checkout' || resolvedAction === 'billing-checkout') {
      const schoolId = typeof body.schoolId === 'string' ? body.schoolId.trim() : '';
      const planId = typeof body.planId === 'string' ? body.planId.trim() : '';
      const planName = typeof body.planName === 'string' ? body.planName.trim() : planId;
      const planTier = typeof body.planTier === 'string' ? body.planTier.trim() : 'basic';
      const schoolName =
        typeof body.schoolName === 'string' ? body.schoolName.trim() : 'PakEdu School';
      const gateway = (body.gateway || 'safepay') as SupportedGateway;
      const billingCycle = body.billingCycle === 'yearly' ? 'yearly' : 'monthly';
      const amountPkr = Number(body.amountPkr) || 0;
      const paymentId =
        typeof body.paymentId === 'string' && body.paymentId.trim()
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
    }

    if (resolvedAction === 'verify' || resolvedAction === 'billing-verify') {
      const schoolId = typeof body.schoolId === 'string' ? body.schoolId.trim() : '';
      const planId = typeof body.planId === 'string' ? body.planId.trim() : '';
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
      const gateway = (body.gateway || 'safepay') as SupportedGateway;

      if (!schoolId || !planId || !sessionId || !['safepay', 'jazzcash', 'easypaisa'].includes(gateway)) {
        return res.status(400).json({
          error: 'Missing verification parameters (schoolId, planId, sessionId, gateway).',
        });
      }

      const result = await verifyBillingPaymentSession({
        schoolId,
        planId,
        gateway,
        sessionId,
        transactionRef: typeof body.transactionRef === 'string' ? body.transactionRef : undefined,
        signatureToken: typeof body.signatureToken === 'string' ? body.signatureToken : undefined,
        simulateOutcome:
          body.simulateOutcome === 'failed'
            ? 'failed'
            : body.simulateOutcome === 'succeeded'
            ? 'succeeded'
            : undefined,
        failureReason: typeof body.failureReason === 'string' ? body.failureReason : undefined,
        gatewayParams:
          body.gatewayParams && typeof body.gatewayParams === 'object'
            ? body.gatewayParams
            : undefined,
      });
      return res.status(200).json(result);
    }

    return res.status(400).json({
      error:
        'Unknown billing action. Specify ?action=create-payment, checkout, verify, or webhook.',
    });
  } catch (err: any) {
    console.error('[api/billing] Error:', err);
    return res.status(502).json({
      error: err?.message || 'Unexpected error processing billing request.',
    });
  }
}
