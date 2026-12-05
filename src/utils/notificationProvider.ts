import type {
  NotificationChannel,
  NotificationProviderMode,
  NotificationQueueStatus,
} from '../features/sms/types/index.js';
import { normalizePakistaniPhone } from '../features/sms/utils/notificationHelpers.js';

export interface SendNotificationPayload {
  schoolId: string;
  notificationId: string;
  channel: NotificationChannel;
  recipientName?: string;
  recipientPhone?: string;
  recipientEmail?: string;
  messageBody: string;
  providerMode?: NotificationProviderMode;
  testMode?: boolean;
  simulateFailure?: boolean;
}

export interface SendNotificationResult {
  notificationId: string;
  ok: boolean;
  status: NotificationQueueStatus;
  providerUsed: NotificationProviderMode;
  providerMessageId?: string;
  errorMessage?: string;
  testMode: boolean;
  sentAt?: string;
}

function isServerTestMode(reqTestMode?: boolean): boolean {
  const envFlag = (process.env.NOTIFICATION_TEST_MODE || '').trim().toLowerCase();
  if (envFlag === 'false' && reqTestMode !== true) return false;
  if (envFlag === 'true' || reqTestMode === true) return true;
  // Default safely to test mode unless live credentials are explicitly provided and testMode=false
  return reqTestMode !== false;
}

export async function dispatchSingleNotification(
  input: SendNotificationPayload
): Promise<SendNotificationResult> {
  const {
    schoolId,
    notificationId,
    channel,
    recipientName,
    recipientPhone,
    recipientEmail,
    messageBody,
    providerMode,
    testMode,
    simulateFailure,
  } = input;

  const cleanBody = String(messageBody || '').trim();
  if (!cleanBody) {
    return {
      notificationId,
      ok: false,
      status: 'Failed',
      providerUsed: providerMode || 'mock',
      errorMessage: 'Empty notification message body.',
      testMode: true,
    };
  }

  const normalizedPhone = normalizePakistaniPhone(recipientPhone);
  const cleanEmail = (recipientEmail || '').trim();

  if (channel === 'email' && (!cleanEmail || !cleanEmail.includes('@'))) {
    return {
      notificationId,
      ok: false,
      status: 'Failed',
      providerUsed: providerMode || 'mock',
      errorMessage: 'Valid parent email address is required for email alerts.',
      testMode: true,
    };
  }

  if ((channel === 'sms' || channel === 'whatsapp') && !normalizedPhone) {
    return {
      notificationId,
      ok: false,
      status: 'Failed',
      providerUsed: providerMode || 'mock',
      errorMessage: 'Valid Pakistani/international mobile number is required.',
      testMode: true,
    };
  }

  if (simulateFailure) {
    return {
      notificationId,
      ok: false,
      status: 'Failed',
      providerUsed: 'mock',
      errorMessage: 'Simulated delivery failure (TEST_MODE failure check).',
      testMode: true,
    };
  }

  const resolvedProvider: NotificationProviderMode =
    providerMode ||
    ((process.env.NOTIFICATION_PROVIDER || 'mock').trim().toLowerCase() as NotificationProviderMode) ||
    'mock';
  const useTestMode = isServerTestMode(testMode);

  // 1. TEST_MODE / Mock Provider (Logs full formatted alert to console without charging carrier)
  if (useTestMode || resolvedProvider === 'mock') {
    const target = channel === 'email' ? cleanEmail : normalizedPhone;
    const msgId = `mock_${channel}_${Date.now().toString(36)}_${notificationId.slice(-6)}`;
    console.info(
      `[TEST_MODE NOTIFICATION] school=${schoolId} id=${notificationId} channel=${channel.toUpperCase()} to=${target} (${recipientName || 'Parent'}) :: "${cleanBody}"`
    );
    return {
      notificationId,
      ok: true,
      status: 'Sent',
      providerUsed: 'mock',
      providerMessageId: msgId,
      testMode: true,
      sentAt: new Date().toISOString(),
    };
  }

  // 2. Twilio Live Provider (SMS & WhatsApp Business API)
  if (resolvedProvider === 'twilio') {
    const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
    const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
    const smsFrom = (process.env.TWILIO_SMS_FROM || '').trim();
    const waFromRaw = (process.env.TWILIO_WHATSAPP_FROM || '').trim();

    if (!accountSid || !authToken || (channel === 'whatsapp' ? !waFromRaw : !smsFrom)) {
      return {
        notificationId,
        ok: false,
        status: 'Failed',
        providerUsed: 'twilio',
        errorMessage:
          'Twilio credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, sender number) are not configured on the server.',
        testMode: false,
      };
    }

    if (channel === 'email') {
      const msgId = `email_fallback_${Date.now().toString(36)}`;
      console.info(`[EMAIL NOTIFICATION] to=${cleanEmail} :: "${cleanBody}"`);
      return {
        notificationId,
        ok: true,
        status: 'Sent',
        providerUsed: 'twilio',
        providerMessageId: msgId,
        testMode: false,
        sentAt: new Date().toISOString(),
      };
    }

    const fromAddress =
      channel === 'whatsapp'
        ? waFromRaw.startsWith('whatsapp:')
          ? waFromRaw
          : `whatsapp:${waFromRaw}`
        : smsFrom;
    const toAddress =
      channel === 'whatsapp' ? `whatsapp:${normalizedPhone}` : normalizedPhone!;

    const form = new URLSearchParams();
    form.set('From', fromAddress);
    form.set('To', toAddress);
    form.set('Body', cleanBody);

    try {
      const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );
      const data: any = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return {
          notificationId,
          ok: false,
          status: 'Failed',
          providerUsed: 'twilio',
          errorMessage: data?.message || `Twilio error HTTP ${resp.status}`,
          testMode: false,
        };
      }
      return {
        notificationId,
        ok: true,
        status: 'Sent',
        providerUsed: 'twilio',
        providerMessageId: data?.sid || `twilio_${Date.now().toString(36)}`,
        testMode: false,
        sentAt: new Date().toISOString(),
      };
    } catch (err: any) {
      return {
        notificationId,
        ok: false,
        status: 'Failed',
        providerUsed: 'twilio',
        errorMessage: err?.message || 'Network failure connecting to Twilio API.',
        testMode: false,
      };
    }
  }

  // 3. Zong Corporate SMS Gateway (Pakistan)
  if (resolvedProvider === 'zong') {
    const loginId = (process.env.ZONG_SMS_LOGIN_ID || '').trim();
    const loginPassword = (process.env.ZONG_SMS_PASSWORD || '').trim();
    const mask = (process.env.ZONG_SMS_MASK || '').trim();
    const apiUrl = (
      process.env.ZONG_SMS_API_URL ||
      'https://cbs.zong.com.pk/reachcwsv2/corporatesms.svc'
    ).trim();

    if (!loginId || !loginPassword || !mask) {
      return {
        notificationId,
        ok: false,
        status: 'Failed',
        providerUsed: 'zong',
        errorMessage:
          'Zong SMS credentials (ZONG_SMS_LOGIN_ID, ZONG_SMS_PASSWORD, ZONG_SMS_MASK) are not configured on the server.',
        testMode: false,
      };
    }

    if (channel !== 'sms') {
      return {
        notificationId,
        ok: false,
        status: 'Failed',
        providerUsed: 'zong',
        errorMessage: `Zong Corporate SMS supports SMS only (requested: ${channel}).`,
        testMode: false,
      };
    }

    // Zong expects 923xxxxxxxxx without leading +
    const zongDestination = normalizedPhone!.replace(/^\+/, '');
    try {
      const resp = await fetch(`${apiUrl.replace(/\/+$/, '')}/QuickSMS`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          loginId,
          loginPassword,
          Destination: zongDestination,
          Mask: mask,
          Message: cleanBody,
          UniCode: '0',
          ShortCodePrefered: 'n',
        }),
      });
      const text = await resp.text();
      if (!resp.ok || /error|invalid|fail/i.test(text)) {
        return {
          notificationId,
          ok: false,
          status: 'Failed',
          providerUsed: 'zong',
          errorMessage: text.slice(0, 200) || `Zong gateway error HTTP ${resp.status}`,
          testMode: false,
        };
      }
      return {
        notificationId,
        ok: true,
        status: 'Sent',
        providerUsed: 'zong',
        providerMessageId: `zong_${Date.now().toString(36)}`,
        testMode: false,
        sentAt: new Date().toISOString(),
      };
    } catch (err: any) {
      return {
        notificationId,
        ok: false,
        status: 'Failed',
        providerUsed: 'zong',
        errorMessage: err?.message || 'Network failure connecting to Zong SMS gateway.',
        testMode: false,
      };
    }
  }

  return {
    notificationId,
    ok: false,
    status: 'Failed',
    providerUsed: resolvedProvider,
    errorMessage: `Unsupported notification provider: ${resolvedProvider}`,
    testMode: false,
  };
}
