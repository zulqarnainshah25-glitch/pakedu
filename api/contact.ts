import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import {
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforcePublicIpRateLimit,
} from './_security.js';
import { getAdminFirestoreSafe } from './_firebaseAdmin.js';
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
    }

    const validation = validateContactInquiryPayload(parsedBody);
    if (!validation.ok) {
      return res.status(400).json({ ok: false, error: validation.error });
    }

    const gmailUser = cleanCredential(process.env.GMAIL_USER);
    const gmailAppPassword = cleanCredential(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, '');

    const inquiryId = `inq_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    const nowIso = new Date().toISOString();
    const adminDb = getAdminFirestoreSafe();

    const saveFirestoreBackup = async (
      status: 'emailed' | 'email_failed',
      emailStatus: 'sent' | 'failed',
      smtpMessageId?: string,
      errorMessage?: string
    ): Promise<boolean> => {
      if (!adminDb) return false;
      try {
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

    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: gmailUser,
          pass: gmailAppPassword,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });

      const mailInfo = await transporter.sendMail({
        from: `"PakEdu Portal Inquiries" <${gmailUser}>`,
        to: emailContent.to,
        replyTo: emailContent.replyTo,
        subject: emailContent.subject,
        text: emailContent.text,
        html: emailContent.html,
      });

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
      const errorMsg = err?.message || 'Failed to send inquiry email via Gmail SMTP.';
      console.error('[api/contact] Nodemailer Gmail SMTP send error:', err);
      logger.warn('[api/contact] Gmail SMTP send failed:', errorMsg);

      const firestoreSaved = await saveFirestoreBackup('email_failed', 'failed', undefined, errorMsg);

      return res.status(500).json({
        ok: false,
        inquiryId,
        firestoreSaved,
        error: `Failed to send your inquiry right now. Please try again or email ${CONTACT_RECEIVER_EMAIL} directly.`,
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
