import {
  authenticateRequest,
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforceRateLimits,
} from './_security';
import {
  bootstrapSuperAdminInFirebase,
  getAdminSdkDiagnostics,
} from './_firebaseAdmin';

export default async function handler(req: any, res: any) {
  try {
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

    const result = await bootstrapSuperAdminInFirebase({
      uid: user.uid,
      email: user.email || '',
      fullName: typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : undefined,
    });

    if (!result.bootstrapped) {
      const statusCode =
        result.stage === 'allowlist_check'
          ? 403
          : result.stage === 'init_admin_sdk'
          ? 503
          : 500;

      console.error('[BootstrapSuperAdmin] Bootstrap failed:', {
        uid: user.uid,
        email: user.email,
        stage: result.stage,
        code: result.code,
        reason: result.reason,
        diagnostics: result.diagnostics,
      });

      return res.status(statusCode).json({
        bootstrapped: false,
        stage: result.stage || 'unknown',
        code: result.code,
        error: result.reason || 'Unable to synchronize Super Admin privileges.',
        diagnostics: result.diagnostics || getAdminSdkDiagnostics(),
      });
    }

    return res.status(200).json({
      bootstrapped: true,
      uid: user.uid,
      email: user.email || '',
      role: 'super-admin',
      isSuperAdmin: true,
      diagnostics: result.diagnostics,
    });
  } catch (err: any) {
    console.error('[BootstrapSuperAdmin] Unhandled handler error:', {
      message: err?.message || String(err),
      code: err?.code,
      stack: err?.stack,
      diagnostics: getAdminSdkDiagnostics(),
    });
    return res.status(500).json({
      bootstrapped: false,
      stage: 'unhandled_exception',
      code: err?.code,
      error: err?.message || 'Internal error synchronizing Super Admin privileges.',
      diagnostics: getAdminSdkDiagnostics(),
    });
  }
}
