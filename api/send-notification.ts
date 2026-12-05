import {
  authenticateRequest,
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforceRateLimits,
} from './_security.js';
import { getAdminFirestoreAsync } from './_firebaseAdmin.js';
import {
  dispatchSingleNotification,
  type SendNotificationPayload,
} from '../src/utils/notificationProvider.js';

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

  const rawItems: SendNotificationPayload[] = Array.isArray(body.items)
    ? body.items.slice(0, 50)
    : [
        {
          schoolId,
          notificationId:
            typeof body.notificationId === 'string' && body.notificationId.trim()
              ? body.notificationId.trim()
              : `notif_${Date.now().toString(36)}`,
          channel: body.channel || 'sms',
          recipientName: body.recipientName,
          recipientPhone: body.recipientPhone,
          recipientEmail: body.recipientEmail,
          messageBody: body.messageBody,
          providerMode: body.providerMode,
          testMode: body.testMode,
          simulateFailure: Boolean(body.simulateFailure),
        },
      ];

  if (!schoolId || rawItems.length === 0) {
    return res.status(400).json({
      error: 'Missing schoolId or notification payload items.',
    });
  }

  try {
    const results = [];
    const adminDb = await getAdminFirestoreAsync();

    for (const item of rawItems) {
      const normalizedItem: SendNotificationPayload = {
        ...item,
        schoolId: item.schoolId || schoolId,
        notificationId:
          item.notificationId || `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        providerMode: item.providerMode || body.providerMode,
        testMode: item.testMode ?? body.testMode,
      };
      const outcome = await dispatchSingleNotification(normalizedItem);
      results.push(outcome);

      if (adminDb) {
        const nowIso = new Date().toISOString();
        const queuePatch: Record<string, any> = {
          status: outcome.status,
          providerUsed: outcome.providerUsed,
          updatedAt: nowIso,
        };
        if (outcome.providerMessageId) queuePatch.providerMessageId = outcome.providerMessageId;
        if (outcome.sentAt) queuePatch.sentAt = outcome.sentAt;
        if (outcome.errorMessage) queuePatch.errorMessage = outcome.errorMessage;
        await adminDb
          .doc(`schools/${normalizedItem.schoolId}/notificationQueue/${normalizedItem.notificationId}`)
          .set(queuePatch, { merge: true })
          .catch(() => {});
      }
    }

    const sentCount = results.filter((r) => r.status === 'Sent').length;
    const failedCount = results.filter((r) => r.status === 'Failed').length;

    return res.status(200).json({
      ok: true,
      sentCount,
      failedCount,
      results,
    });
  } catch (err: any) {
    console.error('[api/send-notification] Error:', err);
    return res.status(500).json({
      error: err?.message || 'Unexpected error while dispatching notifications.',
    });
  }
}
