import { logger } from './_logger.js';
import { getAdminAuthAsync, getAdminFirestoreAsync } from './_firebaseAdmin.js';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json',
};

export async function OPTIONS() {
  return new Response(null, { status: 200, headers: corsHeaders });
}

export async function POST(req: Request) {
  const headers = corsHeaders;

  try {
    const body = await req.json();
    const { identifier, schoolId } = body;
    if (!identifier) {
      return new Response(JSON.stringify({ error: 'Missing identifier.' }), { status: 400, headers });
    }

    const adminAuth = await getAdminAuthAsync();
    const adminDb = await getAdminFirestoreAsync();
    if (!adminAuth || !adminDb) {
      return new Response(JSON.stringify({ error: 'Firebase Admin not configured.' }), { status: 500, headers });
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
          resolvedEmail = `stu.${data.schoolId}.${data.recordId}@student.pakedu.app`.toLowerCase();
        }
      }
    }
    // 4. Check if GR Number (GR-1001)
    else if (/^GR-/i.test(cleanIdentifier)) {
      identifierType = 'grNumber';
      if (!schoolId) {
        return new Response(JSON.stringify({ error: 'School selection required for GR Number reset.' }), { status: 400, headers });
      }
      const grNum = cleanIdentifier.replace(/^GR-/i, '').trim();
      resolvedEmail = `stu.${schoolId}.${grNum}@student.pakedu.app`.toLowerCase();
    }

    if (!resolvedEmail) {
      return new Response(JSON.stringify({ error: 'Could not resolve identifier to an account.' }), { status: 404, headers });
    }

    // Now find the user in Auth
    try {
      const userRecord = await adminAuth.getUserByEmail(resolvedEmail);
      resolvedUid = userRecord.uid;
      
      const userDoc = await adminDb.doc(`users/${resolvedUid}`).get();
      const userData = userDoc.data();

      return new Response(JSON.stringify({
        success: true,
        resolvedUid,
        resolvedEmail,
        identifierType,
        role: userData?.role || 'unknown',
        schoolId: userData?.schoolId || schoolId || 'unknown'
      }), { status: 200, headers });
    } catch (authErr: any) {
      if (authErr.code === 'auth/user-not-found') {
      // If we don't have a uid yet, try to look it up from Firestore users collection by email
      let ghostRole = 'unknown';
      let ghostSchoolId = schoolId || 'unknown';
      if (!resolvedUid && resolvedEmail) {
        try {
          const adminDb = await getAdminFirestoreAsync();
          if (adminDb) {
            // Search for user document with matching email in Firestore
            const userSnap = await adminDb.collection('users')
              .where('email', '==', resolvedEmail)
              .limit(1)
              .get();
            if (!userSnap.empty) {
              const userDoc = userSnap.docs[0];
              resolvedUid = userDoc.id;
              const userData = userDoc.data();
              ghostRole = userData?.role || 'unknown';
              ghostSchoolId = userData?.schoolId || schoolId || 'unknown';
            }
          }
        } catch (ferr) {
          logger.error('[api/resolve-identifier] Firestore lookup error:', ferr);
        }
      }
      // Structured ghost-account diagnostic (uid, role and schoolId are included so the
      // client can create the passwordResetRequests doc with a correct uid)
      return new Response(JSON.stringify({
        ok: false,
        code: 'AUTH_USER_NOT_FOUND',
        email: resolvedEmail,
        uid: resolvedUid || '',
        message: 'Firebase Auth record is missing for this user. Use Restore & Re-link to recreate it.',
        role: ghostRole,
        schoolId: ghostSchoolId
      }), { status: 404, headers });
      }
      throw authErr;
    }
  } catch (err: any) {
    logger.error('[api/resolve-identifier] Error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error: ' + (err.message || String(err)) }), { status: 500, headers });
  }
}