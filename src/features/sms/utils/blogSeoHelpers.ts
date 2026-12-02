import type { BlogPost } from '../types';

export const DEFAULT_SITE_ORIGIN = 'https://pakedu.vercel.app';

export const PUBLIC_SEO_ROUTES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/home', changefreq: 'weekly', priority: '0.9' },
  { path: '/blog', changefreq: 'daily', priority: '0.9' },
  { path: '/about', changefreq: 'monthly', priority: '0.7' },
  { path: '/contact', changefreq: 'monthly', priority: '0.7' },
  { path: '/privacy-policy', changefreq: 'yearly', priority: '0.5' },
  { path: '/terms-of-service', changefreq: 'yearly', priority: '0.5' },
  { path: '/login', changefreq: 'monthly', priority: '0.6' },
] as const;

export const PRIVATE_ROBOTS_DISALLOW_PATHS = [
  '/sms/',
  '/super-admin',
  '/parent/',
  '/student/',
  '/api/',
] as const;

export function slugifyBlogTitle(input: string): string {
  const clean = (input || '')
    .toLowerCase()
    .trim()
    .replace(/['"`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean.slice(0, 96) || 'pakedu-article';
}

export function estimateReadTimeMinutes(content: string): number {
  const words = (content || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function sanitizeBlogFeaturedImageUrl(url?: string | null): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? '' : trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function stripMarkupToExcerpt(content: string, maxLen = 175): string {
  const plain = (content || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_`>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen).trim()}...`;
}

export interface BlogInlineSpan {
  type: 'text' | 'strong' | 'em' | 'code' | 'link';
  text: string;
  href?: string;
}

export type BlogContentBlock =
  | { type: 'h2' | 'h3' | 'blockquote' | 'p'; spans: BlogInlineSpan[] }
  | { type: 'ul' | 'ol'; items: BlogInlineSpan[][] }
  | { type: 'code'; code: string };

function isSafeLinkHref(href: string): boolean {
  const clean = href.trim();
  if (!clean) return false;
  if (clean.startsWith('/') && !clean.startsWith('//')) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

export function parseInlineSpans(line: string): BlogInlineSpan[] {
  const spans: BlogInlineSpan[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[([^\]]+)\]\(([^)]+)\))/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      spans.push({ type: 'text', text: line.slice(lastIdx, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      spans.push({ type: 'strong', text: token.slice(2, -2) });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      spans.push({ type: 'code', text: token.slice(1, -1) });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      spans.push({ type: 'em', text: token.slice(1, -1) });
    } else if (match[2] && match[3] && isSafeLinkHref(match[3])) {
      spans.push({ type: 'link', text: match[2], href: match[3].trim() });
    } else {
      spans.push({ type: 'text', text: token });
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < line.length) {
    spans.push({ type: 'text', text: line.slice(lastIdx) });
  }
  return spans.length > 0 ? spans : [{ type: 'text', text: line }];
}

function normalizeBasicHtmlToMarkdown(raw: string): string {
  // Always strip active/dangerous HTML blocks first, even in Markdown-only posts.
  const strippedDangerous = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed)[\s\S]*?<\/\1>/gi, '');

  // Convert basic semantic HTML tags authored in CMS to markdown safely without executing or trusting HTML attributes.
  if (!/<(h[1-6]|p|li|ul|ol|blockquote|strong|b|em|i|br)\b/i.test(strippedDangerous)) {
    return strippedDangerous;
  }
  return strippedDangerous
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n## $1\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h[3-6][^>]*>([\s\S]*?)<\/h[3-6]>/gi, '\n### $1\n')
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, '\n> $1\n')
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|ul|ol)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
}

export function parseBlogContentBlocks(rawContent: string): BlogContentBlock[] {
  const normalized = normalizeBasicHtmlToMarkdown(rawContent || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: BlogContentBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    if (line.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ type: 'code', code: codeLines.join('\n') });
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push({ type: 'h3', spans: parseInlineSpans(line.slice(4).trim()) });
      i += 1;
      continue;
    }

    if (line.startsWith('## ') || line.startsWith('# ')) {
      const text = line.replace(/^#{1,2}\s+/, '').trim();
      blocks.push({ type: 'h2', spans: parseInlineSpans(text) });
      i += 1;
      continue;
    }

    if (line.startsWith('> ')) {
      blocks.push({ type: 'blockquote', spans: parseInlineSpans(line.slice(2).trim()) });
      i += 1;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: BlogInlineSpan[][] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(parseInlineSpans(lines[i].trim().replace(/^[-*]\s+/, '')));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: BlogInlineSpan[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(parseInlineSpans(lines[i].trim().replace(/^\d+\.\s+/, '')));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const paraLines: string[] = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('```') &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'p', spans: parseInlineSpans(paraLines.join(' ')) });
  }

  return blocks;
}

export function validateBlogPostInput(input: {
  title: string;
  slug?: string;
  content: string;
  excerpt?: string;
  tags?: string[] | string;
}): {
  valid: boolean;
  error?: string;
  normalized: {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    tags: string[];
    readTimeMinutes: number;
  };
} {
  const title = (input.title || '').trim();
  const content = (input.content || '').trim();
  const slug = slugifyBlogTitle(input.slug?.trim() || title);
  const rawTags = Array.isArray(input.tags)
    ? input.tags
    : (input.tags || '').split(',');
  const tags = Array.from(
    new Set(
      rawTags
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8)
    )
  );
  const excerpt = (input.excerpt || '').trim() || stripMarkupToExcerpt(content, 175);

  if (title.length < 4) {
    return {
      valid: false,
      error: 'Article title must be at least 4 characters long.',
      normalized: { title, slug, excerpt, content, tags, readTimeMinutes: 1 },
    };
  }
  if (content.length < 25) {
    return {
      valid: false,
      error: 'Article content must be at least 25 characters long.',
      normalized: { title, slug, excerpt, content, tags, readTimeMinutes: 1 },
    };
  }
  return {
    valid: true,
    normalized: {
      title,
      slug,
      excerpt,
      content,
      tags: tags.length > 0 ? tags : ['PakEdu', 'Education'],
      readTimeMinutes: estimateReadTimeMinutes(content),
    },
  };
}

export function buildCanonicalUrl(pathname: string, origin = DEFAULT_SITE_ORIGIN): string {
  const cleanOrigin = (origin || DEFAULT_SITE_ORIGIN).replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${cleanOrigin}${cleanPath === '//' ? '/' : cleanPath}`;
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateRobotsTxtContent(origin = DEFAULT_SITE_ORIGIN): string {
  const cleanOrigin = (origin || DEFAULT_SITE_ORIGIN).replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /home',
    'Allow: /blog',
    'Allow: /about',
    'Allow: /contact',
    'Allow: /privacy-policy',
    'Allow: /terms-of-service',
    ...PRIVATE_ROBOTS_DISALLOW_PATHS.map((p) => `Disallow: ${p}`),
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function generateSitemapXml(
  posts: Array<Pick<BlogPost, 'slug' | 'published' | 'updatedAt' | 'publishedAt' | 'date'>> = [],
  origin = DEFAULT_SITE_ORIGIN
): string {
  const cleanOrigin = (origin || DEFAULT_SITE_ORIGIN).replace(/\/+$/, '');
  const today = new Date().toISOString().slice(0, 10);

  const staticEntries = PUBLIC_SEO_ROUTES.map(
    (route) => `  <url>
    <loc>${escapeXml(`${cleanOrigin}${route.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
  );

  const seenSlugs = new Set<string>();
  const blogEntries = posts
    .filter((p) => p.published && p.slug)
    .filter((p) => {
      if (seenSlugs.has(p.slug)) return false;
      seenSlugs.add(p.slug);
      return true;
    })
    .map((post) => {
      const rawDate = String(post.updatedAt || post.publishedAt || post.date || today).slice(0, 10);
      const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;
      return `  <url>
    <loc>${escapeXml(`${cleanOrigin}/blog/${post.slug}`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`;
    });

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticEntries, ...blogEntries].join('\n')}
</urlset>
`;
}

export const DEFAULT_SEED_BLOG_POSTS: BlogPost[] = [
  {
    id: 'seed_manage_school_fees_digitally',
    title: 'How to Manage School Fees Digitally in Pakistan',
    slug: 'how-to-manage-school-fees-digitally-in-pakistan',
    excerpt:
      'Replace paper fee registers with automated monthly vouchers, class-wise fee structures, parent payment visibility, and instant arrears reporting for Pakistani schools.',
    content: `## Moving Beyond Paper Fee Registers

Many primary, middle, and secondary schools across Sindh and Punjab still rely on carbon-copy fee books. When challans go missing or partial installments are recorded manually, school principals spend days reconciling end-of-month collections.

### Key Benefits of Digital Fee Management

- **Class-Wise Fee Structures:** Configure tuition, admission, lab, and transport charges once per class section and auto-generate monthly fee vouchers in seconds.
- **Instant Defaulter & Arrears Tracking:** Identify overdue student accounts before exams with real-time class-level pending summaries.
- **Auditable Receipt Ledger:** Every collected voucher is stamped with receipt number, cashier name, timestamp, and immutable audit trail.
- **Parent Portal Transparency:** Parents sign in securely using their Parent Portal invite code to inspect paid receipts and upcoming dues from any smartphone.

> Schools adopting PakEdu Digital Fee Ledgers cut end-of-month reconciliation time by over 75% while eliminating manual calculation disputes.

### Getting Started in 5 Minutes

Register your school campus on **PakEdu Portal**, upload your existing student register using the **Smart Column Mapping Bulk Importer**, and issue structured challans starting this month.`,
    author: 'PakEdu Editorial Team',
    date: '2026-11-15',
    publishedAt: '2026-11-15T08:00:00.000Z',
    tags: ['Fee Management', 'School Admin', 'Pakistan Schools'],
    published: true,
    seoTitle: 'How to Manage School Fees Digitally in Pakistan | PakEdu',
    seoDescription:
      'Step-by-step guide to automating monthly fee vouchers, parent portals, and arrears tracking in Pakistani schools with PakEdu Portal.',
    readTimeMinutes: 4,
    createdAt: '2026-11-15T08:00:00.000Z',
    updatedAt: '2026-11-15T08:00:00.000Z',
  },
  {
    id: 'seed_ai_in_education_sindh_punjab',
    title: 'AI in Education: Lesson Planning & Question Papers for Sindh STBB & Punjab PTB',
    slug: 'ai-in-education-sindh-stbb-punjab-ptb',
    excerpt:
      'How Pakistani educators use curriculum-grounded AI to create board-aligned Sindh STBB and Punjab PTB daily lesson plans and Class 1-12 exam papers.',
    content: `## Curriculum-Aligned AI Built for Pakistani Classrooms

Generic global AI chatbots rarely understand the sequence of **Sindh Textbook Board (STBB)** chapters or **Punjab Textbook Board (PTB)** SLOs. PakEdu's Teacher's AI Studio bridges that gap directly inside your school workspace.

### What Teachers Can Generate in Seconds

1. **AI Lesson Planner (STBB & PTB):** Select Class, Subject, Chapter, and bilingual English/Urdu explanations to produce weekly schemes of work with Student Learning Outcomes (SLOs) and board-ready formative activities.
2. **AI Question Paper Maker (Class 1-12):** Assemble balanced MCQ, short-question, and long-question assessments formatted for printing with clean answer keys.
3. **AtlierCV Studio:** Build modern ATS-ready resumes and academic CVs for faculty recruitment, ECT/JEST/PST interviews, and career advancement.

### Keeping Teachers in Control

Every generated lesson plan and exam paper stays fully editable before printing or sharing as homework with students and parents.`,
    author: 'Curriculum & AI Team',
    date: '2026-11-20',
    publishedAt: '2026-11-20T09:00:00.000Z',
    tags: ['AI in Education', 'Sindh STBB', 'Punjab PTB', 'Lesson Planner'],
    published: true,
    seoTitle: 'AI in Education for Sindh STBB & Punjab PTB Schools | PakEdu',
    seoDescription:
      'Generate board-aligned Sindh STBB and Punjab PTB lesson plans and Class 1-12 exam question papers with PakEdu Teacher AI Studio.',
    readTimeMinutes: 4,
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-20T09:00:00.000Z',
  },
  {
    id: 'seed_sindh_bps_salary_service_book_guide',
    title: 'Sindh BPS-01 to BPS-22 Salary, Service Book & Leave Proforma Guide 2026',
    slug: 'sindh-bps-salary-service-book-leave-proforma-guide-2026',
    excerpt:
      'A practical breakdown of 2026 Sindh basic pay scales, ad-hoc relief allowances, Service Book & Pension calculations, and 38 SELD FRAMES leave types.',
    content: `## Essential Administrative Toolkit for Sindh Government Teachers

Navigating annual increments, ad-hoc relief allowances, pension commutation rules, and leave proformas should not require hunting through fragmented spreadsheets.

### Inside PakEdu's Dedicated Teacher Tools

- **Sindh Salary Calculator (BPS-01 to BPS-22):** Compute gross pay, medical, conveyance, house rent, ARA allowances, GP Fund deductions, and net take-home pay accurately.
- **Service Book & Pension Calculator:** Model length of qualifying service, anticipatory pension, and commutation estimates ahead of retirement.
- **SELD FRAMES Leave Proforma (38 Leave Types):** Prepare earned leave, medical leave, maternity/paternity leave, ex-Pakistan leave, and casual leave applications cleanly for official submission.

> Built to save teachers and headmasters hours of clerical formatting every month.`,
    author: 'SELD Administrative Desk',
    date: '2026-11-24',
    publishedAt: '2026-11-24T10:30:00.000Z',
    tags: ['Sindh SELD', 'BPS Salary', 'Service Book', 'Leave Proforma'],
    published: true,
    seoTitle: 'Sindh BPS-01 to BPS-22 Salary & SELD Leave Guide 2026 | PakEdu',
    seoDescription:
      'Calculate Sindh BPS-01 to BPS-22 salary, model Service Book pension figures, and prepare 38 SELD FRAMES leave proformas in minutes.',
    readTimeMinutes: 3,
    createdAt: '2026-11-24T10:30:00.000Z',
    updatedAt: '2026-11-24T10:30:00.000Z',
  },
  {
    id: 'seed_parent_student_real_time_portal',
    title: 'Connecting Parents & Students with Real-Time Attendance, Results & Fee Tracking',
    slug: 'connecting-parents-and-students-real-time-school-portal',
    excerpt:
      'Strengthen school-home trust by giving parents and students dedicated read-only portals for daily attendance, exam marksheets, timetables, and homework.',
    content: `## Transparent Communication Without Unnecessary Noise

Parents want timely clarity on three essentials: whether their child attended school safely, what homework was assigned today, and how academic performance and fee dues stand.

### What Families See in Their Dedicated Portal

- **Daily Attendance Alerts:** Real-time present, absent, and leave visibility synced from the class teacher's register.
- **Published Exam Marksheets:** Clean subject-by-subject grades and overall percentage once examinations are officially published by the admin.
- **Class Timetable & Homework Diary:** Students and parents stay synchronized on daily subjects, teachers, and study tasks.
- **Strict Privacy Isolation:** Each Parent or Student link code grants read-only access strictly to that single child's institutional records.`,
    author: 'PakEdu Product Team',
    date: '2026-11-28',
    publishedAt: '2026-11-28T11:00:00.000Z',
    tags: ['Parent Portal', 'Student Portal', 'Attendance', 'Exam Results'],
    published: true,
    seoTitle: 'Parent & Student Portal for Attendance, Results & Fees | PakEdu',
    seoDescription:
      'Discover how PakEdu connects Pakistani families with live attendance, homework diaries, timetables, fee receipts, and exam results.',
    readTimeMinutes: 3,
    createdAt: '2026-11-28T11:00:00.000Z',
    updatedAt: '2026-11-28T11:00:00.000Z',
  },
];

export function mergeBlogPostsWithSeed(remotePosts: BlogPost[], includeUnpublished = false): BlogPost[] {
  const bySlug = new Map<string, BlogPost>();
  DEFAULT_SEED_BLOG_POSTS.forEach((p) => {
    bySlug.set(p.slug, p);
  });
  (remotePosts || []).forEach((post) => {
    if (post && post.slug) {
      bySlug.set(post.slug, {
        ...post,
        featuredImage: sanitizeBlogFeaturedImageUrl(post.featuredImage),
        readTimeMinutes: post.readTimeMinutes || estimateReadTimeMinutes(post.content || ''),
      });
    }
  });
  return Array.from(bySlug.values())
    .filter((p) => includeUnpublished || p.published)
    .sort((a, b) =>
      String(b.publishedAt || b.date || b.createdAt || '').localeCompare(
        String(a.publishedAt || a.date || a.createdAt || '')
      )
    );
}
