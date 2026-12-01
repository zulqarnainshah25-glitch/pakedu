import { setCorsAndSecurityHeaders } from './_security';
import { verifyFirebaseAdminHealth } from './_firebaseAdmin';

export default async function handler(req: any, res: any) {
  try {
    if (setCorsAndSecurityHeaders(req, res)) {
      return;
    }

    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

    if (req.method !== 'GET') {
      return res.status(405).json({ ok: false, error: 'Method not allowed. Use GET.' });
    }

    const health = await verifyFirebaseAdminHealth();
    const statusCode = health.ok ? 200 : health.status === 'unconfigured' ? 503 : 500;

    if (!health.ok) {
      console.error('[API Health] Firebase Admin SDK check failed:', health);
    }

    return res.status(statusCode).json({
      service: 'pakedu-portal-api',
      timestamp: new Date().toISOString(),
      ...health,
    });
  } catch (err: any) {
    console.error('[API Health] Unhandled health check error:', err);
    return res.status(500).json({
      service: 'pakedu-portal-api',
      ok: false,
      status: 'error',
      error: err?.message || String(err),
    });
  }
}
