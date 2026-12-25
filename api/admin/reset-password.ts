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
    const { action, newPassword, requesterIdToken, identifier, schoolId, email: bodyEmail } = body;
    let uid: string = body.uid || '';
    const email: string | undefined = bodyEmail;

    // If uid is missing but email is provided, look up Firestore users doc by email to resolve uid
    if (!uid && bodyEmail) {
      try {
        const adminDb = await getAdminFirestoreAsync();
        if (adminDb) {
          const userSnap = await adminDb.collection('users')
            .where('email', '==', bodyEmail)
            .limit(1)
            .get();
          if (!userSnap.empty) {
            uid = userSnap.docs[0].id;
            console.log('[admin/reset-password] Resolved uid from email:', uid, 'for', bodyEmail);
          }
        }
      } catch (resolveErr) {
        console.error('[admin/reset-password] Error resolving uid from email:', resolveErr);
      }
    }

    // Validate Super Admin requester token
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
    const adminDb = await getAdminFirestoreAsync();
    if (!adminAuth) {
      return new Response(JSON.stringify({ error: 'Firebase Admin Auth not configured.' }), { status: 500, headers });
    }

    // ===== Action: recreate_and_relink (Restore ghost accounts) =====
    if (action === 'recreate_and_relink') {
      if (!identifier) {
        return new Response(JSON.stringify({ error: 'Missing identifier for recreate_and_relink.' }), { status: 400, headers });
      }

      // Resolve the identifier to find the Firestore user document
      const cleanIdentifier = identifier.trim();
      let resolvedEmail = '';
      let resolvedUid = '';

      if (cleanIdentifier.includes('@')) {
        resolvedEmail = cleanIdentifier;
      }

      // If we have a uid, use it directly; otherwise search Firestore
      let targetUid = uid || resolvedUid;
      let userEmail = resolvedEmail || '';

      if (!targetUid && adminDb) {
        // Search Firestore users collection for this email
        const usersQuery = await adminDb.collection('users')
          .where('email', '==', userEmail)
          .limit(1)
          .get();
        if (!usersQuery.empty) {
          const userDoc = usersQuery.docs[0];
          targetUid = userDoc.id;
          const userData = userDoc.data();
          userEmail = userData?.email || userEmail;
        }
      }

      if (!targetUid) {
        return new Response(JSON.stringify({
          ok: false,
          code: 'FIRESTORE_USER_NOT_FOUND',
          error: 'No Firestore user document found for this identifier.',
        }), { status: 404, headers });
      }

      // Resolve the email to use for the recreated Auth user.
      // Prefer bodyEmail (clean, trimmed, lowercased). If empty or does not
      // contain '@', fetch the Firestore users/{uid} document and use its
      // email field (trimmed & lowercased).
      userEmail = (bodyEmail || '').trim().toLowerCase();
      if (!userEmail || !userEmail.includes('@')) {
        if (adminDb) {
          try {
            const userDocSnap = await adminDb.doc(`users/${targetUid}`).get();
            if (userDocSnap.exists) {
              userEmail = ((userDocSnap.data()?.email || '') as string).trim().toLowerCase();
            }
          } catch {
            // best-effort lookup
          }
        }
      }
      if (!userEmail || !userEmail.includes('@')) {
        return new Response(JSON.stringify({
          ok: false,
          code: 'EMAIL_NOT_FOUND',
          error: 'Could not resolve a valid email address for this user.',
        }), { status: 404, headers });
      }

      // Generate a temporary password
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$!';
      let tempPassword = 'Pakedu@2026-';
      for (let i = 0; i < 6; i++) {
        tempPassword += chars.charAt(Math.floor(Math.random() * chars.length));
      }

      try {
        // Try to recreate the Firebase Auth user with the EXACT original UID
        const createdUser = await adminAuth.createUser({
          uid: targetUid,
          email: userEmail,
          password: tempPassword,
          displayName: `Restored: ${userEmail}`,
          emailVerified: false,
        });

        // Update Firestore user document
        if (adminDb) {
          const nowIso = new Date().toISOString();
          await adminDb.doc(`users/${targetUid}`).set({
            restoredAt: nowIso,
            restoredBy: requesterPayload.uid || 'super-admin',
            updatedAt: nowIso,
            status: 'active',
            isActive: true,
          }, { merge: true });

          // Log the recovery action in auditLogs (never log plaintext passwords)
          await adminDb.collection('auditLogs').add({
            action: 'restore_and_relink_auth',
            targetUid,
            targetEmail: userEmail,
            performedBy: requesterPayload.uid || 'super-admin',
            reason: 'Ghost account recovery — Firebase Auth record was missing',
            schoolId: schoolId || undefined,
            timestamp: nowIso,
          });

          // Also log in passwordResetLogs (never log the plaintext password)
          await adminDb.collection('passwordResetLogs').add({
            uid: targetUid,
            targetEmail: userEmail,
            resetBy: requesterPayload.uid || 'super-admin',
            resetAt: nowIso,
            status: 'restored',
            method: 'restore_and_relink',
            newPasswordSet: true,
          });
        }

        return new Response(JSON.stringify({
          success: true,
          message: `Restored Firebase Auth account for ${userEmail} (UID: ${targetUid})`,
          resolvedUid: createdUser.uid,
          resolvedEmail: createdUser.email,
          tempPassword,
        }), { status: 200, headers });

      } catch (createErr: any) {
        // UID already exists in Auth — fall back to creating new user + relinking Firestore
        if (createErr.code === 'auth/uid-already-exists') {
          const existingUser = await adminAuth.getUser(targetUid);
          return new Response(JSON.stringify({
            success: true,
            message: `Firebase Auth record already exists for UID ${targetUid}. Password reset only.`,
            resolvedUid: existingUser.uid,
            resolvedEmail: existingUser.email,
            note: 'Auth record found. Use normal password reset.',
          }), { status: 200, headers });
        }

        // Email already exists with a different UID — create new Auth user and relink Firestore
        if (createErr.code === 'auth/email-already-exists') {
          const conflictUser = await adminAuth.getUserByEmail(userEmail);
          const newUid = conflictUser.uid;

          // Check if the conflict UID matches our target
          if (newUid === targetUid) {
            return new Response(JSON.stringify({
              success: true,
              message: `Firebase Auth record found for ${userEmail}. Password reset only.`,
              resolvedUid: newUid,
              resolvedEmail: userEmail,
              note: 'Auth record found. Use normal password reset.',
            }), { status: 200, headers });
          }

          // Different UID owns this email — set password on existing auth user
          await adminAuth.updateUser(newUid, { password: tempPassword });

          if (adminDb) {
            const nowIso = new Date().toISOString();
            // Update Firestore user to point to new auth UID
            await adminDb.doc(`users/${targetUid}`).set({
              relinkedFromUid: targetUid,
              uid: newUid,
              restoredAt: nowIso,
              restoredBy: requesterPayload.uid || 'super-admin',
              updatedAt: nowIso,
              status: 'active',
              isActive: true,
            }, { merge: true });

            // Update school adminUid/ownerUid references if they matched the old UID
            if (schoolId) {
              const schoolDoc = await adminDb.doc(`schools/${schoolId}`).get();
              if (schoolDoc.exists) {
                const schoolData = schoolDoc.data();
                const schoolUpdate: any = { updatedAt: nowIso };
                if (schoolData?.adminUid === targetUid) schoolUpdate.adminUid = newUid;
                if (schoolData?.ownerUid === targetUid) schoolUpdate.ownerUid = newUid;
                if (Object.keys(schoolUpdate).length > 1) {
                  await adminDb.doc(`schools/${schoolId}`).set(schoolUpdate, { merge: true });
                }
              }
            }

            // Audit log
            await adminDb.collection('auditLogs').add({
              action: 'restore_and_relink_auth_uid_mismatch',
              targetUid,
              newUid,
              targetEmail: userEmail,
              performedBy: requesterPayload.uid || 'super-admin',
              reason: 'Email conflict — relinked Firestore user to existing Auth UID',
              schoolId,
              timestamp: nowIso,
            });

            await adminDb.collection('passwordResetLogs').add({
              uid: newUid,
              originalUid: targetUid,
              targetEmail: userEmail,
              resetBy: requesterPayload.uid || 'super-admin',
              resetAt: nowIso,
              status: 'relinked',
              method: 'restore_and_relink',
              newPasswordSet: true,
            });
          }

          return new Response(JSON.stringify({
            success: true,
            message: `Relinked ${userEmail} to existing Auth UID ${newUid}`,
            resolvedUid: newUid,
            resolvedEmail: userEmail,
            tempPassword,
            relinkedFromUid: targetUid,
          }), { status: 200, headers });
        }

        throw createErr;
      }
    }

    // ===== Default action: Normal password reset =====
    if (!uid || !newPassword) {
      return new Response(JSON.stringify({ error: 'Missing required fields: uid and newPassword.' }), { status: 400, headers });
    }

    try {
      await adminAuth.updateUser(uid, { password: newPassword });
    } catch (resetErr: any) {
      // auth/user-not-found: structured ghost-account diagnostic (HTTP 404) so the Super Admin
      // console can show the amber "Restore & Re-link Auth Account" card instead of a generic 500.
      if (resetErr.code === 'auth/user-not-found') {
        return new Response(JSON.stringify({
          ok: false,
          error: 'AUTH_USER_NOT_FOUND',
          code: 'AUTH_USER_NOT_FOUND',
          uid,
          email,
          message: 'Firebase Auth account is missing for this UID.',
        }), { status: 404, headers });
      }
      throw resetErr;
    }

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