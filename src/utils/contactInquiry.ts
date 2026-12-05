/**
 * Pure validation, sanitization, email formatting, and Firestore backup
 * helpers for the `/contact` Onboarding Inquiry workflow.
 */

export const CONTACT_RECEIVER_EMAIL = 'support.pakedu@gmail.com';
export const CONTACT_SUCCESS_MESSAGE =
  "Thank you! Your inquiry has been sent. We'll get back to you within 24 hours.";
export const CONTACT_WHATSAPP_NUMBER = '03493730233';
export const CONTACT_WHATSAPP_DISPLAY = '0349-3730233';
export const CONTACT_WHATSAPP_E164 = '923493730233';
export const CONTACT_WHATSAPP_BASE_URL = `https://wa.me/${CONTACT_WHATSAPP_E164}`;

export function buildWhatsAppContactUrl(
  schoolName?: string,
  customMessage?: string
): string {
  const safeSchool = sanitizeHeaderLine(schoolName || '', 120);
  const safeMessage = sanitizeMessageBody(customMessage || '', 1000);
  const parts: string[] = [
    'Assalam-o-Alaikum PakEdu Portal Team, I have an inquiry regarding PakEdu Portal.',
  ];
  if (safeSchool) {
    parts.push(`School: ${safeSchool}`);
  }
  if (safeMessage) {
    parts.push(`Message: ${safeMessage}`);
  }
  return `${CONTACT_WHATSAPP_BASE_URL}?text=${encodeURIComponent(parts.join('\n'))}`;
}

export interface ContactInquiryPayload {
  schoolName: string;
  email: string;
  message: string;
}

export interface ValidatedContactInquiry {
  schoolName: string;
  email: string;
  message: string;
}

export type ContactInquiryValidationResult =
  | { ok: true; data: ValidatedContactInquiry }
  | { ok: false; error: string };

export type ContactInquiryStatus = 'emailed' | 'email_failed' | 'pending_email';

export interface ContactInquiryRecord {
  id: string;
  schoolName: string;
  email: string;
  message: string;
  recipientEmail: string;
  status: ContactInquiryStatus;
  emailStatus: 'sent' | 'failed' | 'pending';
  smtpMessageId?: string;
  errorMessage?: string;
  source: 'web-contact-form';
  createdAt: string;
  updatedAt: string;
}

/**
 * Strips CR/LF and control characters so untrusted strings can never inject
 * additional SMTP headers into Subject or Reply-To fields.
 */
export function sanitizeHeaderLine(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\r\n\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeMessageBody(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function validateContactInquiryPayload(
  rawBody: Record<string, unknown> | null | undefined
): ContactInquiryValidationResult {
  const body = rawBody && typeof rawBody === 'object' ? rawBody : {};

  const schoolName = sanitizeHeaderLine(
    body.schoolName ?? body.school_name ?? '',
    200
  );
  const email = sanitizeHeaderLine(
    body.email ?? body.principalEmail ?? '',
    200
  ).toLowerCase();
  const message = sanitizeMessageBody(body.message ?? '', 4000);

  if (schoolName.length < 2) {
    return {
      ok: false,
      error: 'Please enter your school name and city (at least 2 characters).',
    };
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(email)) {
    return {
      ok: false,
      error: 'Please enter a valid Principal or Admin email address.',
    };
  }

  if (message.length < 2) {
    return {
      ok: false,
      error: 'Please provide brief inquiry details (at least 2 characters).',
    };
  }

  return {
    ok: true,
    data: { schoolName, email, message },
  };
}

export function buildOnboardingInquiryEmail(
  data: ValidatedContactInquiry,
  inquiryId: string,
  submittedAt: string
): {
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
} {
  const subject = `New Onboarding Inquiry - ${data.schoolName}`;
  const text = [
    'PakEdu Portal — New School Onboarding Inquiry',
    '===========================================',
    `Inquiry ID: ${inquiryId}`,
    `Submitted At: ${submittedAt}`,
    `School Name / City: ${data.schoolName}`,
    `Principal / Admin Email: ${data.email}`,
    '',
    'Message:',
    data.message,
  ].join('\n');

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #0F172A; max-width: 640px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden;">
      <div style="background-color: #7F1D1D; color: #FFFFFF; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px;">New School Onboarding Inquiry</h2>
        <p style="margin: 6px 0 0; font-size: 13px; color: #FED7AA;">PakEdu Portal · Institutional Support Desk</p>
      </div>
      <div style="padding: 24px; background-color: #FFFFFF;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; color: #64748B; width: 170px; font-weight: bold;">School Name / City:</td>
            <td style="padding: 8px 0; color: #0F172A; font-weight: bold;">${escapeEmailHtml(data.schoolName)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-weight: bold;">Principal / Admin Email:</td>
            <td style="padding: 8px 0; color: #0F172A;">
              <a href="mailto:${escapeEmailHtml(data.email)}" style="color: #7F1D1D; text-decoration: none;">${escapeEmailHtml(data.email)}</a>
            </td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-weight: bold;">Inquiry Reference:</td>
            <td style="padding: 8px 0; color: #475569; font-family: monospace;">${escapeEmailHtml(inquiryId)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-weight: bold;">Submitted At:</td>
            <td style="padding: 8px 0; color: #475569;">${escapeEmailHtml(submittedAt)}</td>
          </tr>
        </table>
        <div style="margin-top: 20px; padding: 16px; background-color: #FAF8F5; border: 1px solid #E7E0D4; border-radius: 8px;">
          <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B; font-weight: bold; margin-bottom: 8px;">
            Message Details
          </div>
          <div style="font-size: 14px; line-height: 1.6; color: #1C1917; white-space: pre-wrap;">${escapeEmailHtml(data.message)}</div>
        </div>
      </div>
    </div>
  `.trim();

  return {
    to: CONTACT_RECEIVER_EMAIL,
    replyTo: data.email,
    subject,
    text,
    html,
  };
}

export function buildContactInquiryRecord(params: {
  inquiryId: string;
  data: ValidatedContactInquiry;
  status: ContactInquiryStatus;
  emailStatus: 'sent' | 'failed' | 'pending';
  timestampIso: string;
  smtpMessageId?: string;
  errorMessage?: string;
}): ContactInquiryRecord {
  const {
    inquiryId,
    data,
    status,
    emailStatus,
    timestampIso,
    smtpMessageId,
    errorMessage,
  } = params;

  const record: ContactInquiryRecord = {
    id: inquiryId,
    schoolName: data.schoolName,
    email: data.email,
    message: data.message,
    recipientEmail: CONTACT_RECEIVER_EMAIL,
    status,
    emailStatus,
    source: 'web-contact-form',
    createdAt: timestampIso,
    updatedAt: timestampIso,
  };

  if (smtpMessageId) record.smtpMessageId = smtpMessageId;
  if (errorMessage) record.errorMessage = errorMessage.slice(0, 400);

  return record;
}
