import { NextApiRequest, NextApiResponse } from 'next';
import { getAdminAuthAsync, getAdminFirestoreAsync } from './_firebaseAdmin.js';
import { createLogger } from './src/utils/logger.js';

const logger = createLogger(true); // Force production mode for serverless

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
    const { identifier, schoolId } = req.body;
    if (!identifier) {
      return res.status(400).json({ error: 'Missing identifier.' });
    }

    const adminAuth = await getAdminAuthAsync();
    const adminDb = await getAdminFirestoreAsync();
    if (!adminAuth || !adminDb) {
      return res.status(500).json({ error: 'Firebase Admin not configured.' });
    }

    let resolvedEmail = '';
    let resolvedUid = '';
    let identifierType: 'email' | 'parentId' | 'studentId' | 'grNumber' = 'email';

    const cleanIdentifier = identifier.trim();

    // 1. Check if email
    if (cleanIdentifier.includes('@')) {
      resolvedEmail = cleanIdentifier;
      identifierType = 'email';
    } 
    // 2. Check if Parent ID (PAK-...-P-...)
    else if (/^PAK-.*-P-.*$/i.test(cleanIdentifier)) {
      identifierType = 'parentId';
      const lookupSnap = await adminDb.doc(`portalLookup/${cleanIdentifier.toUpperCase()}`).get();
      if (lookupSnap.exists) {
        const data = lookupSnap.data();
        if (data?.schoolId && data?.recordId) {
          // Synthetic Parent Email: par.<schoolId>.<recordId>@parent.pakedu.app
          resolvedEmail = `par.${data.schoolId}.${data.recordId}@parent.pakedu.app`.toLowerCase();
        }
      }
    }
    // 3. Check if Student ID (PAK-...-S-...)
    else if (/^PAK-.*-S-.*$/i.test(cleanIdentifier)) {
      identifierType = 'studentId';
      const lookupSnap = await adminDb.doc(`portalLookup/${cleanIdentifier.toUpperCase()}`).get();
      if (lookupSnap.exists) {
        const data = lookupSnap.data();
        if (data?.schoolId && data?.recordId) {
          // Synthetic Student Email: stu.<schoolId>.<recordId>@student.pakedu.app
          resolvedEmail = `stu.${data.schoolId}.${data.recordId}@student.pakedu.app`.toLowerCase();
        }
      }
    }
    // 4. Check if GR Number (GR-1001)
    else if (/^GR-/i.test(cleanIdentifier)) {
      identifierType = 'grNumber';
      if (!schoolId) {
        return res.status(400).json({ error: 'School selection required for GR Number reset.' });
      }
      const grNum = cleanIdentifier.replace(/^GR-/i, '').trim();
      resolvedEmail = `stu.${schoolId}.${grNum}@student.pakedu.app`.toLowerCase();
    }

    if (!resolvedEmail) {
      return res.status(404).json({ error: 'Could not resolve identifier to an account.' });
    }

    // Now find the user in Auth
    try {
      const userRecord = await adminAuth.getUserByEmail(resolvedEmail);
      resolvedUid = userRecord.uid;
      
      // Get role from Firestore
      const userDoc = await adminDb.doc(`users/${resolvedUid}`).get();
      const userData = userDoc.data();

      return res.status(200).json({
        success: true,
        resolvedUid,
        resolvedEmail,
        identifierType,
        role: userData?.role || 'unknown',
        schoolId: userData?.schoolId || schoolId || 'unknown'
      });
    } catch (authErr: any) {
      if (authErr.code === 'auth/user-not-found') {
        return res.status(404).json({ error: 'No user account found for this ID/Email.' });
      }
      throw authErr;
    }
  } catch (err: any) {
    logger.error('[api/resolve-identifier] Error:', err);
    return res.status(500).json({ error: 'Internal server error: ' + (err.message || String(err)) });
  }
}