import { getAdminFirestoreSafe } from './_firebaseAdmin';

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

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default async function handler(_req: any, res: any) {
  const today = new Date().toISOString().slice(0, 10);
  const slugDates = new Map<string, string>();
  SEED_BLOG_SLUGS.forEach((s) => slugDates.set(s.slug, s.lastmod));

  try {
    const db = getAdminFirestoreSafe();
    if (db) {
      const snap = await db
        .collection('blogPosts')
        .where('published', '==', true)
        .limit(500)
        .get();
      snap.forEach((docSnap) => {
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
    console.warn('[API Sitemap] Falling back to static/seed URLs:', err);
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
