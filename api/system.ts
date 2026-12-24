import {
  PORTAL_APP_NAME,
  PORTAL_LAST_UPDATED,
  PORTAL_VERSION,
} from '../src/utils/appVersion.js';
import {
  authenticateRequest,
  setCorsAndSecurityHeaders,
  validatePayloadSize,
  enforceRateLimits,
} from './_security.js';
import {
  bootstrapSuperAdminInFirebase,
  getAdminFirestoreAsync,
  getAdminSdkDiagnostics,
  verifyFirebaseAdminHealth,
} from './_firebaseAdmin.js';
import { logger } from '../src/utils/logger.js';

const SITE_ORIGIN = 'https://pakedu.vercel.app';

const STATIC_PUBLIC_PATHS = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/home', changefreq: 'weekly', priority: '0.9' },
  { path: '/blog', changefreq: 'daily', priority: '0.9' },
  { path: '/about', changefreq: 'monthly', priority: '0.7' },
  { path: '/contact', changefreq: 'monthly', priority: '0.7' },
  { path: '/privacy-policy', changefreq: 'yearly', priority: '0.5' },
  { path: '/terms-of-service', changefreq: 'yearly', priority: '0.5' },
  { path: '/login', changefreq: 'monthly', priority: '0.6' },
];

const SEED_BLOG_SLUGS = [
  {
    slug: 'how-to-manage-school-fees-digitally-in-pakistan',
    lastmod: '2026-11-15',
  },
  {
    slug: 'ai-in-education-sindh-stbb-punjab-ptb',
    lastmod: '2026-11-20',
  },
  {
    slug: 'sindh-bps-salary-service-book-leave-proforma-guide-2026',
    lastmod: '2026-11-24',
  },
  {
    slug: 'connecting-parents-and-students-real-time-school-portal',
    lastmod: '2026-11-28',
  },
];

function getQueryParam(req: any, key: string): string {
  const direct = req?.query?.[key];
  if (typeof direct === 'string') return direct.trim();
  if (Array.isArray(direct) && typeof direct[0] === 'string') return direct[0].trim();
  try {
    const rawUrl = String(req?.url || '');
    if (rawUrl.includes('?')) {
      const sp = new URLSearchParams(rawUrl.split('?')[1]);
      return (sp.get(key) || '').trim();
    }
  } catch {
    // Ignore URL parse error
  }
  return '';
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function handleSitemap(_req: any, res: any) {
  const today = new Date().toISOString().slice(0, 10);
  const slugDates = new Map<string, string>();
  SEED_BLOG_SLUGS.forEach((s) => slugDates.set(s.slug, s.lastmod));

  try {
    const db = await getAdminFirestoreAsync();
    if (db) {
      const snap = await db
        .collection('blogPosts')
        .where('published', '==', true)
        .limit(500)
        .get();
      snap.forEach((docSnap: any) => {
        const data = docSnap.data() || {};
        if (typeof data.slug === 'string' && data.slug.trim()) {
          const rawDate = String(
            data.updatedAt || data.publishedAt || data.date || today
          ).slice(0, 10);
          const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;
          slugDates.set(data.slug.trim(), safeDate);
        }
      });
    }
  } catch (err) {
    logger.warn('[api/system?action=sitemap] Falling back to static/seed URLs:', err);
  }

  const urls: string[] = [
    ...STATIC_PUBLIC_PATHS.map(
      (route) => `  <url>
    <loc>${escapeXml(`${SITE_ORIGIN}${route.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
    ),
    ...Array.from(slugDates.entries()).map(
      ([slug, lastmod]) => `  <url>
    <loc>${escapeXml(`${SITE_ORIGIN}/blog/${slug}`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900');
  return res.status(200).send(xml);
}

export default async function handler(req: any, res: any) {
  const action = (
    getQueryParam(req, 'action') ||
    getQueryParam(req, 'type') ||
    (typeof req.body?.action === 'string' ? req.body.action.trim() : '') ||
    (req.method === 'POST' ? 'bootstrap-super-admin' : 'health')
  ).toLowerCase();

  try {
    if (action === 'sitemap') {
      return await handleSitemap(req, res);
    }

    if (setCorsAndSecurityHeaders(req, res)) {
      return;
    }

    if (action === 'version') {
      if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed. Use GET.' });
      }
      return res.status(200).json({
        appName: PORTAL_APP_NAME,
        version: PORTAL_VERSION,
        lastUpdated: PORTAL_LAST_UPDATED,
        modules: [
          'AI Lesson Plan Generator',
          'Sindh Salary Calculator 2026',
          'SELD FRAMES Leave Proforma',
          'AtlierCV Studio',
          'Service Book Calculator',
          'AI Question Paper Maker',
        ],
      });
    }

    if (action === 'health') {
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
    }

    if (action === 'bootstrap-super-admin' || action === 'bootstrap') {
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
      // Only owner@pakedu.com can bootstrap Super Admin privileges
      if ((user.email || '').trim().toLowerCase() !== 'owner@pakedu.com') {
        return res.status(403).json({
          bootstrapped: false,
          stage: 'caller_verification',
          error: 'Only owner@pakedu.com can bootstrap Super Admin privileges.',
        });
      }
      const withinLimit = await enforceRateLimits(req, res, user.uid);
      if (!withinLimit) {
        return;
      }

      const result = await bootstrapSuperAdminInFirebase({
        uid: user.uid,
        email: user.email || '',
        fullName:
          typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : undefined,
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
    }

    return res.status(400).json({
      error: 'Unknown system action. Use ?action=health, sitemap, version, or bootstrap-super-admin.',
    });
  } catch (err: any) {
    console.error('[api/system] Unhandled error:', {
      action,
      message: err?.message || String(err),
      code: err?.code,
      diagnostics: getAdminSdkDiagnostics(),
    });
    return res.status(500).json({
      ok: false,
      bootstrapped: false,
      status: 'error',
      error: err?.message || String(err),
      diagnostics: getAdminSdkDiagnostics(),
    });
  }
}
