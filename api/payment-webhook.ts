import {
  decodeSafepayOrderId,
  verifySafepayWebhookSignature,
} from '../src/utils/billingGateway';
import { fulfillSafepayWebhookInFirestore } from './_firebaseAdmin';

export const config = {
  api: {
    bodyParser: false,
  },
};

async function readRawRequestBody(req: any): Promise<string> {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (typeof req.body === 'string') return req.body;

  // Read stream if bodyParser is disabled (Vercel / raw HTTP request)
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

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const rawBody = await readRawRequestBody(req);
    if (!rawBody) {
      return res.status(400).json({ error: 'Empty webhook payload.' });
    }

    let parsed: any = {};
    try {
      parsed = JSON.parse(rawBody);
    } catch {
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
  } catch (err: any) {
    console.error('[api/payment-webhook] Error:', err);
    return res.status(500).json({
      error: err?.message || 'Unexpected error processing Safepay webhook.',
    });
  }
}
