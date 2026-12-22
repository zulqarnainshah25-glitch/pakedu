import { NextApiRequest, NextApiResponse } from 'next';
import type { UserRecord } from 'firebase-admin/auth';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { getAdminAuthAsync, getAdminFirestoreAsync } from '../_firebaseAdmin.js';
import { verifyFirebaseToken } from '../_security.js';
import { getAllowedSuperAdminEmails } from '../_firebaseAdmin.js';
import { logger } from '../src/utils/logger.js';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    // Verify Super Admin token
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: Missing token.' });
    }

    const idToken = authHeader.slice(7).trim();
    let payload: any;
    try {
      payload = await verifyFirebaseToken(idToken);
    } catch (err: any) {
      return res.status(401).json({ error: 'Invalid Super Admin token.' });
    }

    // Check Super Admin role
    const allowedEmails = getAllowedSuperAdminEmails();
    const userEmail = (payload.email || '').trim().toLowerCase();
    if (!allowedEmails.has(userEmail)) {
      return res.status(403).json({ error: 'Forbidden: Not a Super Admin.' });
    }

    // Parse request body
    let { uid, newPassword, requesterIdToken } = req.body;
    if (!uid || !newPassword) {
      return res.status(400).json({ error: 'Missing required fields: uid and newPassword.' });
    }

    // Verify requester is also Super Admin
    let requesterPayload: any;
    if (requesterIdToken) {
      try {
        requesterPayload = await verifyFirebaseToken(requesterIdToken);
      } catch (err: any) {
        return res.status(400).json({ error: 'Invalid requester token.' });
      }
      const requesterEmail = (requesterPayload.email || '').trim().toLowerCase();
      if (!allowedEmails.has(requesterEmail)) {
        return res.status(403).json({ error: 'Forbidden: Requester is not a Super Admin.' });
      }
    } else {
      // If no requester token, check the authenticated user from the main token
      requesterPayload = payload;
    }

    // Initialize Firebase Admin Auth
    const adminAuth = await getAdminAuthAsync();
    if (!adminAuth) {
      return res.status(500).json({ error: 'Firebase Admin Auth not configured.' });
    }

    // Update user password
    try {
      await adminAuth.updateUser(uid, { password: newPassword });

      // Log the reset
      const db = await getAdminFirestoreAsync();
      if (db) {
        const resetRecord = {
          uid,
          newPassword: newPassword, // Store for reference (security consideration)
          resetBy: requesterPayload.uid || 'super-admin',
          resetAt: new Date().toISOString(),
          status: 'completed',
        };

        await db.collection('passwordResetLogs').add(resetRecord);
      }

      return res.status(200).json({ 
        success: true, 
        message: 'Password updated successfully for user ' + uid 
      });
    } catch (err: any) {
      logger.error('[admin/reset-password] Failed to update password:', err);
      return res.status(500).json({ error: 'Failed to update user password: ' + (err.message || String(err)) });
    }
  } catch (err: any) {
    logger.error('[admin/reset-password] Unexpected error:', err);
    return res.status(500).json({ error: 'Unexpected error: ' + (err.message || String(err)) });
  }
}