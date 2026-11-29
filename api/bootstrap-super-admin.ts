import {
  authenticateRequest,
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforceRateLimits,
} from './_security';
import { bootstrapSuperAdminInFirebase } from './_firebaseAdmin';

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

  try {
    const result = await bootstrapSuperAdminInFirebase({
      uid: user.uid,
      email: user.email || '',
      fullName: typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : undefined,
    });

    if (!result.bootstrapped) {
      const statusCode = result.reason?.includes('allowlist') ? 403 : 503;
      return res.status(statusCode).json({
        bootstrapped: false,
        error: result.reason || 'Unable to synchronize Super Admin privileges.',
      });
    }

    return res.status(200).json({
      bootstrapped: true,
      uid: user.uid,
      email: user.email || '',
      role: 'super-admin',
      isSuperAdmin: true,
    });
  } catch (err: any) {
    console.error('[BootstrapSuperAdmin] Failed to assign Super Admin claim/profile:', err);
    return res.status(500).json({
      bootstrapped: false,
      error: err?.message || 'Internal error synchronizing Super Admin privileges.',
    });
  }
}
