import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import {
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforcePublicIpRateLimit,
} from './_security.js';
import {
  CONTACT_RECEIVER_EMAIL,
  CONTACT_SUCCESS_MESSAGE,
  buildContactInquiryRecord,
  buildOnboardingInquiryEmail,
  validateContactInquiryPayload,
} from '../src/utils/contactInquiry.js';
import { logger } from '../src/utils/logger.js';

function cleanCredential(raw?: string): string {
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

export default async function handler(req: any, res: any) {
  try {
    if (setCorsAndSecurityHeaders(req, res)) {
      return;
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'Method not allowed. Use POST.' });
    }

    if (!validatePayloadSize(req, res, 32 * 1024)) {
      return;
    }

    const withinLimit = await enforcePublicIpRateLimit(req, res, 'contact', 10);
    if (!withinLimit) {
      return;
    }

    let parsedBody: Record<string, unknown> = {};
    if (typeof req.body === 'string') {
      try {
        parsedBody = JSON.parse(req.body || '{}');
      } catch {
        return res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
      }
    } else if (Buffer.isBuffer(req.body)) {
      try {
        parsedBody = JSON.parse(req.body.toString('utf8') || '{}');
      } catch {
        return res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
      }
    } else if (req.body && typeof req.body === 'object') {
      parsedBody = req.body as Record<string, unknown>;
    } else if (req && typeof req.on === 'function' && !req.readableEnded) {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      if (chunks.length > 0) {
        try {
          parsedBody = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
        } catch {
          return res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
        }
      }
    }

    const validation = validateContactInquiryPayload(parsedBody);
    if (!validation.ok) {
      return res.status(400).json({ ok: false, error: (validation as { error: string }).error });
    }

    const gmailUser = cleanCredential(process.env.GMAIL_USER);
    const gmailAppPassword = cleanCredential(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, '');

    const inquiryId = `inq_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    const nowIso = new Date().toISOString();
    const hasAdminCreds = Boolean(
      process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
      (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY)
    );

    const saveFirestoreBackup = async (
      status: 'emailed' | 'email_failed',
      emailStatus: 'sent' | 'failed',
      smtpMessageId?: string,
      errorMessage?: string
    ): Promise<boolean> => {
      if (!hasAdminCreds) return false;
      try {
        // Dynamically load Firebase Admin only when configured so missing native/cloud optional deps never crash cold start
        const { getAdminFirestoreAsync } = await import('./_firebaseAdmin.js');
        const adminDb = await getAdminFirestoreAsync();
        if (!adminDb) return false;
        const record = buildContactInquiryRecord({
          inquiryId,
          data: validation.data,
          status,
          emailStatus,
          timestampIso: nowIso,
          smtpMessageId,
          errorMessage,
        });
        await adminDb.collection('contactInquiries').doc(inquiryId).set(record);
        return true;
      } catch (fsErr) {
        logger.warn('[api/contact] Failed to write Firestore backup for inquiry:', fsErr);
        console.error('[api/contact] Firestore backup write error:', fsErr);
        return false;
      }
    };

    if (!gmailUser || !gmailAppPassword) {
      const configErr =
        'Gmail SMTP credentials (GMAIL_USER / GMAIL_APP_PASSWORD) are not configured.';
      console.error('[api/contact] Missing Gmail SMTP configuration.');
      logger.warn('[api/contact] Missing GMAIL_USER or GMAIL_APP_PASSWORD environment variables.');
      const firestoreSaved = await saveFirestoreBackup('email_failed', 'failed', undefined, configErr);
      return res.status(500).json({
        ok: false,
        inquiryId,
        firestoreSaved,
        error: `Email delivery is not configured right now. Please email ${CONTACT_RECEIVER_EMAIL} directly.`,
      });
    }

    const emailContent = buildOnboardingInquiryEmail(validation.data, inquiryId, nowIso);
    const smtpHost = cleanCredential(process.env.SMTP_HOST);
    const smtpPortRaw = Number(cleanCredential(process.env.SMTP_PORT) || 0);

    const buildMailOptions = () => ({
      from: `"PakEdu Portal Inquiries" <${gmailUser}>`,
      to: emailContent.to,
      replyTo: emailContent.replyTo,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
    });

    const sendWithTransport = async (transportConfig: any) => {
      const transporter = nodemailer.createTransport(transportConfig);
      return transporter.sendMail(buildMailOptions());
    };

    try {
      let mailInfo: any;
      if (smtpHost) {
        mailInfo = await sendWithTransport({
          host: smtpHost,
          port: smtpPortRaw > 0 ? smtpPortRaw : 587,
          secure: process.env.SMTP_SECURE === 'true' || smtpPortRaw === 465,
          ...(smtpHost === '127.0.0.1' && process.env.SMTP_SECURE === 'false'
            ? { ignoreTLS: true }
            : {}),
          auth: {
            user: gmailUser,
            pass: gmailAppPassword,
          },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 15000,
        });
      } else {
        try {
          mailInfo = await sendWithTransport({
            host: 'smtp.gmail.com',
            port: 465,
            secure: true,
            family: 4,
            auth: {
              user: gmailUser,
              pass: gmailAppPassword,
            },
            connectionTimeout: 6000,
            greetingTimeout: 6000,
            socketTimeout: 10000,
          });
        } catch (primaryErr: any) {
          const transientCodes = new Set([
            'ETIMEDOUT',
            'ESOCKET',
            'ECONNREFUSED',
            'ECONNRESET',
            'ENETUNREACH',
            'EHOSTUNREACH',
          ]);
          const primaryCode = String(primaryErr?.code || '');
          if (!transientCodes.has(primaryCode)) {
            throw primaryErr;
          }
          logger.warn(
            `[api/contact] Primary Gmail port 465 failed (${primaryCode}); retrying via STARTTLS port 587.`
          );
          mailInfo = await sendWithTransport({
            host: 'smtp.gmail.com',
            port: 587,
            secure: false,
            requireTLS: true,
            family: 4,
            auth: {
              user: gmailUser,
              pass: gmailAppPassword,
            },
            connectionTimeout: 6000,
            greetingTimeout: 6000,
            socketTimeout: 10000,
          });
        }
      }

      const firestoreSaved = await saveFirestoreBackup(
        'emailed',
        'sent',
        typeof mailInfo?.messageId === 'string' ? mailInfo.messageId : undefined
      );

      return res.status(200).json({
        ok: true,
        inquiryId,
        firestoreSaved,
        message: CONTACT_SUCCESS_MESSAGE,
      });
    } catch (err: any) {
      const smtpCode = err?.responseCode
        ? String(err.responseCode)
        : err?.code
        ? String(err.code)
        : '';
      const errorMsg = err?.message || 'Failed to send inquiry email via Gmail SMTP.';
      console.error('[api/contact] Nodemailer Gmail SMTP send error:', {
        code: err?.code,
        responseCode: err?.responseCode,
        command: err?.command,
        message: errorMsg,
      });
      logger.warn('[api/contact] Gmail SMTP send failed:', smtpCode || errorMsg);

      const firestoreSaved = await saveFirestoreBackup('email_failed', 'failed', undefined, errorMsg);

      return res.status(500).json({
        ok: false,
        inquiryId,
        firestoreSaved,
        ...(smtpCode ? { diagnosticCode: smtpCode } : {}),
        error: `Failed to send your inquiry right now${
          smtpCode ? ` (SMTP ${smtpCode})` : ''
        }. Please try again or email ${CONTACT_RECEIVER_EMAIL} directly.`,
      });
    }
  } catch (fatalErr: any) {
    console.error('[api/contact] Unexpected handler error:', fatalErr);
    return res.status(500).json({
      ok: false,
      error: `Unable to process your inquiry right now. Please email ${CONTACT_RECEIVER_EMAIL} directly.`,
    });
  }
}
