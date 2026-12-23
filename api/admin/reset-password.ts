import { logger } from '../_logger.js';
import { getAdminAuthAsync, getAdminFirestoreAsync } from '../_firebaseAdmin.js';
import { verifyFirebaseToken } from '../_security.js';
import { getAllowedSuperAdminEmails } from '../_firebaseAdmin.js';

export async function POST(req: Request) {
  // Set CORS headers
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json'
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed. Use POST.' }), { status: 405, headers });
  }

  try {
    const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Missing token.' }), { status: 401, headers });
    }

    const idToken = authHeader.slice(7).trim();
    let payload: any;
    try {
      payload = await verifyFirebaseToken(idToken);
    } catch (err: any) {
      return new Response(JSON.stringify({ error: 'Invalid Super Admin token.' }), { status: 401, headers });
    }

    const allowedEmails = getAllowedSuperAdminEmails();
    const userEmail = (payload.email || '').trim().toLowerCase();
    if (!allowedEmails.has(userEmail)) {
      return new Response(JSON.stringify({ error: 'Forbidden: Not a Super Admin.' }), { status: 403, headers });
    }

    const body = await req.json();
    let { uid, newPassword, requesterIdToken } = body;
    if (!uid || !newPassword) {
      return new Response(JSON.stringify({ error: 'Missing required fields: uid and newPassword.' }), { status: 400, headers });
    }

    let requesterPayload: any;
    if (requesterIdToken) {
      try {
        requesterPayload = await verifyFirebaseToken(requesterIdToken);
      } catch (err: any) {
        return new Response(JSON.stringify({ error: 'Invalid requester token.' }), { status: 400, headers });
      }
      const requesterEmail = (requesterPayload.email || '').trim().toLowerCase();
      if (!allowedEmails.has(requesterEmail)) {
        return new Response(JSON.stringify({ error: 'Forbidden: Requester is not a Super Admin.' }), { status: 403, headers });
      }
    } else {
      requesterPayload = payload;
    }

    const adminAuth = await getAdminAuthAsync();
    if (!adminAuth) {
      return new Response(JSON.stringify({ error: 'Firebase Admin Auth not configured.' }), { status: 500, headers });
    }

    await adminAuth.updateUser(uid, { password: newPassword });

    const db = await getAdminFirestoreAsync();
    if (db) {
      const resetRecord = {
        uid,
        newPassword: newPassword,
        resetBy: requesterPayload.uid || 'super-admin',
        resetAt: new Date().toISOString(),
        status: 'completed',
      };
      await db.collection('passwordResetLogs').add(resetRecord);
    }

    return new Response(JSON.stringify({ success: true, message: 'Password updated successfully for user ' + uid }), { status: 200, headers });
  } catch (err: any) {
    logger.error('[admin/reset-password] Unexpected error:', err);
    return new Response(JSON.stringify({ error: 'Unexpected error: ' + (err.message || String(err)) }), { status: 500, headers });
  }
}