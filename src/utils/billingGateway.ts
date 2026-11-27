import crypto from 'crypto';

export type SupportedGateway = 'safepay' | 'jazzcash' | 'easypaisa';
export type SafepayEnvironment = 'sandbox' | 'production';

export const SAFEPAY_SANDBOX_API_BASE = 'https://sandbox.api.getsafepay.com';
export const SAFEPAY_PRODUCTION_API_BASE = 'https://api.getsafepay.com';
export const SAFEPAY_SANDBOX_CHECKOUT_BASE = 'https://sandbox.api.getsafepay.com/components';
export const SAFEPAY_PRODUCTION_CHECKOUT_BASE = 'https://www.getsafepay.com/components';

export interface BillingCheckoutRequest {
  schoolId: string;
  schoolName: string;
  planId: string;
  planName: string;
  planTier: string;
  billingCycle: 'monthly' | 'yearly';
  amountPkr: number;
  gateway: SupportedGateway;
  origin: string;
  payerEmail?: string;
  payerName?: string;
  paymentId: string;
}

export interface BillingCheckoutResponse {
  mode: 'safepay_live' | 'jazzcash_live' | 'easypaisa_live' | 'sandbox';
  gateway: SupportedGateway;
  sessionId: string;
  tracker?: string;
  orderId?: string;
  transactionRef: string;
  checkoutUrl?: string;
  redirectUrl?: string;
  cancelUrl?: string;
  formActionUrl?: string;
  formFields?: Record<string, string>;
  signatureToken?: string;
  environment?: SafepayEnvironment;
  message: string;
}

export interface BillingVerifyRequest {
  schoolId: string;
  planId: string;
  gateway: SupportedGateway;
  sessionId: string;
  transactionRef?: string;
  signatureToken?: string;
  sig?: string;
  simulateOutcome?: 'succeeded' | 'failed';
  failureReason?: string;
  gatewayParams?: Record<string, string>;
}

export interface BillingVerifyResponse {
  verified: boolean;
  status: 'succeeded' | 'failed' | 'pending';
  gateway: SupportedGateway;
  transactionRef: string;
  sessionId: string;
  failureReason?: string;
  mode: 'safepay_live' | 'jazzcash_live' | 'easypaisa_live' | 'sandbox';
}

const getSandboxSigningSecret = (): string =>
  process.env.BILLING_SANDBOX_SECRET ||
  process.env.SAFEPAY_SECRET_KEY ||
  process.env.JAZZCASH_INTEGRITY_SALT ||
  'pakedu-dev-billing-sandbox-secret-2026';

export function getSafepayEnvironment(): SafepayEnvironment {
  const envVal = (process.env.SAFEPAY_ENV || '').trim().toLowerCase();
  if (envVal === 'production' || envVal === 'live') return 'production';
  return 'sandbox';
}

export function getSafepayEndpoints(env: SafepayEnvironment = getSafepayEnvironment()): {
  environment: SafepayEnvironment;
  apiBaseUrl: string;
  checkoutBaseUrl: string;
} {
  return env === 'production'
    ? {
        environment: 'production',
        apiBaseUrl: SAFEPAY_PRODUCTION_API_BASE,
        checkoutBaseUrl: SAFEPAY_PRODUCTION_CHECKOUT_BASE,
      }
    : {
        environment: 'sandbox',
        apiBaseUrl: SAFEPAY_SANDBOX_API_BASE,
        checkoutBaseUrl: SAFEPAY_SANDBOX_CHECKOUT_BASE,
      };
}

export function encodeSafepayOrderId(parts: {
  schoolId: string;
  planId: string;
  billingCycle: 'monthly' | 'yearly';
  paymentId: string;
}): string {
  const safe = (v: string) => v.replace(/__/g, '_').replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safe(parts.schoolId)}__${safe(parts.planId)}__${parts.billingCycle}__${safe(parts.paymentId)}`;
}

export function decodeSafepayOrderId(orderId?: string | null): {
  schoolId?: string;
  planId?: string;
  billingCycle?: 'monthly' | 'yearly';
  paymentId?: string;
} {
  if (!orderId || typeof orderId !== 'string') return {};
  const segments = orderId.split('__');
  if (segments.length < 4) return {};
  const [schoolId, planId, cycleRaw, ...rest] = segments;
  return {
    schoolId: schoolId || undefined,
    planId: planId || undefined,
    billingCycle: cycleRaw === 'yearly' ? 'yearly' : cycleRaw === 'monthly' ? 'monthly' : undefined,
    paymentId: rest.join('__') || undefined,
  };
}

export function buildSafepayCheckoutUrl(params: {
  environment: SafepayEnvironment;
  tracker: string;
  orderId: string;
  redirectUrl: string;
  cancelUrl: string;
  source?: 'custom' | 'mobile';
}): string {
  const { checkoutBaseUrl } = getSafepayEndpoints(params.environment);
  const query = new URLSearchParams({
    env: params.environment,
    beacon: params.tracker,
    source: params.source || 'custom',
    order_id: params.orderId,
    redirect_url: params.redirectUrl,
    cancel_url: params.cancelUrl,
    webhooks: 'true',
  });
  return `${checkoutBaseUrl}?${query.toString()}`;
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies Safepay webhook requests via `X-SFPY-SIGNATURE` (+ `X-SFPY-TIMESTAMP`).
 * Supports Safepay v2 webhooks (`sha256=<hex>` over `${timestamp}.${rawBody}` using UTF-8 or base64-decoded secret)
 * and Safepay v1/legacy webhooks (HMAC-SHA256 over rawBody or tracker token).
 */
export function verifySafepayWebhookSignature(params: {
  rawBody: string;
  signatureHeader?: string;
  timestampHeader?: string;
  tracker?: string;
  secretKey?: string;
}): { valid: boolean; reason?: string } {
  const secret = (
    params.secretKey ||
    process.env.SAFEPAY_SECRET_KEY ||
    process.env.SAFEPAY_WEBHOOK_SECRET ||
    ''
  ).trim();
  if (!secret) {
    return { valid: false, reason: 'SAFEPAY_SECRET_KEY is not configured on the server.' };
  }

  const providedRaw = (params.signatureHeader || '').trim();
  if (!providedRaw) {
    return { valid: false, reason: 'Missing X-SFPY-SIGNATURE header.' };
  }

  const normalizedProvided = providedRaw.startsWith('sha256=')
    ? providedRaw.slice(7).toLowerCase()
    : providedRaw.toLowerCase();

  const candidateSecrets: Array<string | Buffer> = [secret];
  if (/^[A-Za-z0-9+/=]{16,}$/.test(secret)) {
    try {
      const decoded = Buffer.from(secret, 'base64');
      if (decoded.length >= 16) candidateSecrets.push(decoded);
    } catch {
      // Ignore if secret is plain text
    }
  }

  const candidatePayloads: string[] = [];
  if (params.timestampHeader && params.timestampHeader.trim()) {
    candidatePayloads.push(`${params.timestampHeader.trim()}.${params.rawBody}`);
  }
  candidatePayloads.push(params.rawBody);
  if (params.tracker && params.tracker.trim()) {
    candidatePayloads.push(params.tracker.trim());
  }

  for (const keyMat of candidateSecrets) {
    for (const payload of candidatePayloads) {
      const hexDigest = crypto
        .createHmac('sha256', keyMat)
        .update(payload)
        .digest('hex')
        .toLowerCase();
      if (timingSafeCompareStrings(normalizedProvided, hexDigest)) {
        return { valid: true };
      }
    }
  }

  return { valid: false, reason: 'Invalid X-SFPY-SIGNATURE digest.' };
}

export function verifySafepayReturnSignature(params: {
  tracker: string;
  sig?: string;
  secretKey?: string;
}): boolean {
  const secret = (
    params.secretKey ||
    process.env.SAFEPAY_SECRET_KEY ||
    process.env.SAFEPAY_WEBHOOK_SECRET ||
    ''
  ).trim();
  if (!secret || !params.tracker || !params.sig) return false;
  const expected = crypto.createHmac('sha256', secret).update(params.tracker).digest('hex').toLowerCase();
  const provided = params.sig.replace(/^sha256=/i, '').trim().toLowerCase();
  return timingSafeCompareStrings(provided, expected);
}

export function signSandboxBillingToken(parts: {
  sessionId: string;
  schoolId: string;
  planId: string;
  gateway: SupportedGateway;
  amountPkr: number;
}): string {
  const payload = `${parts.sessionId}|${parts.schoolId}|${parts.planId}|${parts.gateway}|${Math.round(parts.amountPkr)}`;
  return crypto.createHmac('sha256', getSandboxSigningSecret()).update(payload).digest('hex');
}

export function buildJazzCashSecureHash(
  fields: Record<string, string>,
  integritySalt: string
): string {
  const sortedKeys = Object.keys(fields)
    .filter((k) => k !== 'pp_SecureHash' && fields[k] !== undefined && fields[k] !== '')
    .sort((a, b) => a.localeCompare(b));
  const concatenated = `${integritySalt}&${sortedKeys.map((k) => fields[k]).join('&')}`;
  return crypto.createHmac('sha256', integritySalt).update(concatenated).digest('hex').toUpperCase();
}

export function buildEasypaisaHash(
  fields: Record<string, string>,
  hashKey: string
): string {
  const ordered = [
    `amount=${fields.amount || ''}`,
    `orderRefNum=${fields.orderRefNum || ''}`,
    `paymentMethod=${fields.paymentMethod || ''}`,
    `postBackURL=${fields.postBackURL || ''}`,
    `storeId=${fields.storeId || ''}`,
  ].join('&');
  return crypto.createHmac('sha256', hashKey).update(ordered).digest('hex');
}

function formatJazzCashDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getFullYear().toString() +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

export async function createSafepayPaymentSession(
  input: Omit<BillingCheckoutRequest, 'gateway'>
): Promise<BillingCheckoutResponse> {
  const safeOrigin = (input.origin || process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const amountPkr = Math.max(0, Math.round(Number(input.amountPkr) || 0));
  const orderId = encodeSafepayOrderId({
    schoolId: input.schoolId,
    planId: input.planId,
    billingCycle: input.billingCycle,
    paymentId: input.paymentId,
  });

  const baseReturnQuery = new URLSearchParams({
    school_id: input.schoolId,
    plan_id: input.planId,
    cycle: input.billingCycle,
    gateway: 'safepay',
    payment_id: input.paymentId,
    order_id: orderId,
  }).toString();

  const redirectUrl = `${safeOrigin}/sms?billing_status=success&${baseReturnQuery}`;
  const cancelUrl = `${safeOrigin}/sms?billing_status=cancelled&${baseReturnQuery}`;

  const apiKey = (process.env.SAFEPAY_API_KEY || '').trim();
  const secretKey = (process.env.SAFEPAY_SECRET_KEY || '').trim();
  const { environment, apiBaseUrl } = getSafepayEndpoints();

  if (apiKey) {
    const initResponse = await fetch(`${apiBaseUrl}/order/v1/init`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(secretKey ? { 'X-SFPY-MERCHANT-SECRET': secretKey } : {}),
      },
      body: JSON.stringify({
        client: apiKey,
        amount: amountPkr,
        currency: 'PKR',
        environment,
      }),
    });

    const initJson: any = await initResponse.json().catch(() => ({}));
    const tracker = initJson?.data?.token || initJson?.token;
    if (!initResponse.ok || !tracker) {
      const errDetail =
        initJson?.status?.errors?.join?.(', ') ||
        initJson?.message ||
        initJson?.error ||
        `Safepay init error (${initResponse.status})`;
      throw new Error(errDetail);
    }

    const checkoutUrl = buildSafepayCheckoutUrl({
      environment,
      tracker,
      orderId,
      redirectUrl,
      cancelUrl,
    });

    return {
      mode: 'safepay_live',
      gateway: 'safepay',
      sessionId: tracker,
      tracker,
      orderId,
      transactionRef: tracker,
      checkoutUrl,
      redirectUrl,
      cancelUrl,
      environment,
      message: `Redirecting to Safepay (${environment}) checkout...`,
    };
  }

  // Sandbox fallback when SAFEPAY_API_KEY is not configured yet in env
  const sandboxTracker = `track_sandbox_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  const signatureToken = signSandboxBillingToken({
    sessionId: sandboxTracker,
    schoolId: input.schoolId,
    planId: input.planId,
    gateway: 'safepay',
    amountPkr,
  });
  const sandboxCheckoutUrl =
    `${safeOrigin}/sms?billing_status=safepay_sandbox&tracker=${encodeURIComponent(sandboxTracker)}` +
    `&sig_token=${encodeURIComponent(signatureToken)}&${baseReturnQuery}`;

  return {
    mode: 'sandbox',
    gateway: 'safepay',
    sessionId: sandboxTracker,
    tracker: sandboxTracker,
    orderId,
    transactionRef: sandboxTracker,
    checkoutUrl: sandboxCheckoutUrl,
    redirectUrl,
    cancelUrl,
    signatureToken,
    environment: 'sandbox',
    message:
      'SAFEPAY_API_KEY not configured — interactive Safepay Sandbox checkout ready.',
  };
}

export async function createBillingCheckoutSession(
  input: BillingCheckoutRequest
): Promise<BillingCheckoutResponse> {
  if (input.gateway === 'safepay') {
    return createSafepayPaymentSession(input);
  }

  const safeOrigin = (input.origin || process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const amountPkr = Math.max(0, Math.round(Number(input.amountPkr) || 0));
  const now = new Date();
  const baseReturnQuery = new URLSearchParams({
    school_id: input.schoolId,
    plan_id: input.planId,
    cycle: input.billingCycle,
    gateway: input.gateway,
    payment_id: input.paymentId,
  }).toString();

  // Live JazzCash Hosted Checkout Payload (HMAC-SHA256 pp_SecureHash)
  if (
    input.gateway === 'jazzcash' &&
    process.env.JAZZCASH_MERCHANT_ID &&
    process.env.JAZZCASH_PASSWORD &&
    process.env.JAZZCASH_INTEGRITY_SALT
  ) {
    const expiry = new Date(now.getTime() + 60 * 60 * 1000);
    const txnRef = `T${formatJazzCashDate(now)}${Math.floor(100 + Math.random() * 899)}`;
    const fields: Record<string, string> = {
      pp_Version: '1.1',
      pp_TxnType: 'MWALLET',
      pp_Language: 'EN',
      pp_MerchantID: process.env.JAZZCASH_MERCHANT_ID.trim(),
      pp_Password: process.env.JAZZCASH_PASSWORD.trim(),
      pp_TxnRefNo: txnRef,
      pp_Amount: String(Math.max(100, amountPkr * 100)),
      pp_TxnCurrency: 'PKR',
      pp_TxnDateTime: formatJazzCashDate(now),
      pp_BillReference: input.paymentId.slice(0, 20),
      pp_Description: `PakEdu ${input.planName} ${input.billingCycle}`,
      pp_TxnExpiryDateTime: formatJazzCashDate(expiry),
      pp_ReturnURL: `${safeOrigin}/sms?billing_status=success&session_id=${txnRef}&${baseReturnQuery}`,
      ppmpf_1: input.schoolId,
      ppmpf_2: input.planId,
    };
    fields.pp_SecureHash = buildJazzCashSecureHash(fields, process.env.JAZZCASH_INTEGRITY_SALT.trim());
    const formActionUrl =
      process.env.JAZZCASH_CHECKOUT_URL ||
      'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/';

    return {
      mode: 'jazzcash_live',
      gateway: 'jazzcash',
      sessionId: txnRef,
      transactionRef: txnRef,
      formActionUrl,
      formFields: fields,
      message: 'JazzCash signed checkout payload generated.',
    };
  }

  // Live Easypaisa Hosted Checkout Payload
  if (
    input.gateway === 'easypaisa' &&
    process.env.EASYPAISA_STORE_ID &&
    process.env.EASYPAISA_HASH_KEY
  ) {
    const orderRefNum = `EP-${Date.now().toString(36).toUpperCase()}`;
    const postBackURL = `${safeOrigin}/sms?billing_status=success&session_id=${orderRefNum}&${baseReturnQuery}`;
    const fields: Record<string, string> = {
      storeId: process.env.EASYPAISA_STORE_ID.trim(),
      amount: amountPkr.toFixed(2),
      orderRefNum,
      paymentMethod: 'MA_PAYMENT_METHOD',
      postBackURL,
    };
    fields.encryptedHashRequest = buildEasypaisaHash(fields, process.env.EASYPAISA_HASH_KEY.trim());
    const formActionUrl =
      process.env.EASYPAISA_CHECKOUT_URL || 'https://easypaystg.easypaisa.com.pk/easypay/Index.jsf';

    return {
      mode: 'easypaisa_live',
      gateway: 'easypaisa',
      sessionId: orderRefNum,
      transactionRef: orderRefNum,
      formActionUrl,
      formFields: fields,
      message: 'Easypaisa signed checkout payload generated.',
    };
  }

  // Sandbox Fallback
  const prefix = input.gateway === 'jazzcash' ? 'jc_sandbox' : 'ep_sandbox';
  const sessionId = `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  const signatureToken = signSandboxBillingToken({
    sessionId,
    schoolId: input.schoolId,
    planId: input.planId,
    gateway: input.gateway,
    amountPkr,
  });

  return {
    mode: 'sandbox',
    gateway: input.gateway,
    sessionId,
    transactionRef: sessionId,
    signatureToken,
    message: `${input.gateway.toUpperCase()} Merchant keys not set — interactive Sandbox checkout ready.`,
  };
}

export async function verifyBillingPaymentSession(
  input: BillingVerifyRequest
): Promise<BillingVerifyResponse> {
  // 1. Live Safepay Verification (return `sig` HMAC or Safepay tracker query)
  if (
    input.gateway === 'safepay' &&
    !input.sessionId.startsWith('track_sandbox') &&
    (process.env.SAFEPAY_SECRET_KEY || process.env.SAFEPAY_API_KEY)
  ) {
    const sigParam = input.sig || input.gatewayParams?.sig;
    if (sigParam && process.env.SAFEPAY_SECRET_KEY) {
      const validSig = verifySafepayReturnSignature({
        tracker: input.sessionId,
        sig: sigParam,
        secretKey: process.env.SAFEPAY_SECRET_KEY,
      });
      return {
        verified: validSig,
        status: validSig ? 'succeeded' : 'failed',
        gateway: 'safepay',
        sessionId: input.sessionId,
        transactionRef: input.gatewayParams?.reference || input.transactionRef || input.sessionId,
        failureReason: validSig ? undefined : 'Safepay return signature verification failed.',
        mode: 'safepay_live',
      };
    }

    // Fallback: verify tracker state directly from Safepay reporter endpoint if available
    if (process.env.SAFEPAY_SECRET_KEY) {
      const { apiBaseUrl } = getSafepayEndpoints();
      try {
        const resp = await fetch(
          `${apiBaseUrl}/reporter/api/v1/payments/${encodeURIComponent(input.sessionId)}`,
          {
            headers: {
              'X-SFPY-MERCHANT-SECRET': process.env.SAFEPAY_SECRET_KEY.trim(),
            },
          }
        );
        const data: any = await resp.json().catch(() => ({}));
        const rawState = String(data?.data?.state || data?.state || '').toUpperCase();
        const isPaid = rawState === 'PAID' || rawState === 'TRACKER_ENDED';
        return {
          verified: resp.ok && isPaid,
          status: resp.ok && isPaid ? 'succeeded' : rawState === 'CANCELLED' ? 'failed' : 'pending',
          gateway: 'safepay',
          sessionId: input.sessionId,
          transactionRef: data?.data?.reference || input.sessionId,
          failureReason:
            resp.ok && isPaid ? undefined : `Safepay payment state: ${rawState || 'PENDING'}`,
          mode: 'safepay_live',
        };
      } catch (err: any) {
        return {
          verified: false,
          status: 'pending',
          gateway: 'safepay',
          sessionId: input.sessionId,
          transactionRef: input.sessionId,
          failureReason: err?.message || 'Unable to verify Safepay tracker status.',
          mode: 'safepay_live',
        };
      }
    }
  }

  // 2. Live JazzCash Hash Verification
  if (
    input.gateway === 'jazzcash' &&
    process.env.JAZZCASH_INTEGRITY_SALT &&
    input.gatewayParams?.pp_SecureHash
  ) {
    const expected = buildJazzCashSecureHash(
      input.gatewayParams,
      process.env.JAZZCASH_INTEGRITY_SALT.trim()
    );
    const provided = String(input.gatewayParams.pp_SecureHash || '').toUpperCase();
    const isCodeOk = input.gatewayParams.pp_ResponseCode === '000';
    const valid = expected === provided && isCodeOk;
    return {
      verified: valid,
      status: valid ? 'succeeded' : 'failed',
      gateway: 'jazzcash',
      sessionId: input.sessionId,
      transactionRef: input.gatewayParams.pp_TxnRefNo || input.sessionId,
      failureReason: valid
        ? undefined
        : input.gatewayParams.pp_ResponseMessage || 'JazzCash payment verification failed.',
      mode: 'jazzcash_live',
    };
  }

  // 3. Sandbox Verification (Safepay / JazzCash / Easypaisa sandbox confirmation)
  if (!input.sessionId || input.sessionId.length < 6) {
    return {
      verified: false,
      status: 'failed',
      gateway: input.gateway,
      sessionId: input.sessionId || 'invalid',
      transactionRef: input.transactionRef || input.sessionId || 'invalid',
      failureReason: 'Missing or invalid checkout session ID.',
      mode: 'sandbox',
    };
  }

  if (input.simulateOutcome === 'failed') {
    return {
      verified: false,
      status: 'failed',
      gateway: input.gateway,
      sessionId: input.sessionId,
      transactionRef: input.transactionRef || input.sessionId,
      failureReason:
        input.failureReason || `${input.gateway.toUpperCase()} sandbox transaction declined.`,
      mode: 'sandbox',
    };
  }

  return {
    verified: true,
    status: 'succeeded',
    gateway: input.gateway,
    sessionId: input.sessionId,
    transactionRef: input.transactionRef || input.sessionId,
    mode: 'sandbox',
  };
}
