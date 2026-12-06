export type PublicToolIconKey =
  | 'book-open'
  | 'calculator'
  | 'file-signature'
  | 'briefcase'
  | 'book-check'
  | 'file-spreadsheet';

export interface PublicToolDefinition {
  id:
    | 'lesson-planner'
    | 'salary-calculator'
    | 'leave-generator'
    | 'atlier-cv'
    | 'service-book'
    | 'question-paper';
  title: string;
  shortTitle: string;
  badge: string;
  tagline: string;
  description: string;
  route: string;
  ctaLabel: string;
  icon: PublicToolIconKey;
  accentGradient: string;
  badgeBgClass: string;
  badgeTextClass: string;
}

export const PUBLIC_TEACHER_TOOLS: readonly PublicToolDefinition[] = [
  {
    id: 'lesson-planner',
    title: 'AI Lesson Planner',
    shortTitle: 'Lesson Planner',
    badge: 'STBB / PTB AI',
    tagline: 'Sindh & Punjab Curriculum',
    description:
      'Generate structured daily and weekly lesson plans aligned with Sindh STBB & Punjab PTB textbooks, SLOs, activities, and A4 print.',
    route: '/teacher/lesson-planner',
    ctaLabel: 'Open Lesson Planner',
    icon: 'book-open',
    accentGradient: 'from-[#7F1D1D] to-[#C2410C]',
    badgeBgClass: 'bg-[#FEF2F2] text-[#7F1D1D] border-[#FECACA]',
    badgeTextClass: 'text-[#7F1D1D]',
  },
  {
    id: 'salary-calculator',
    title: 'Sindh Salary Calculator',
    shortTitle: 'Salary Calculator',
    badge: 'Budget 2026',
    tagline: 'BPS-01 to BPS-22 Payroll',
    description:
      'Calculate revised 2026 Basic Pay Scales, House Rent, Conveyance, Medical, Ad-Hoc Relief Allowances, GP Fund, and net monthly pay.',
    route: '/tools/salary-calculator',
    ctaLabel: 'Open Salary Calculator',
    icon: 'calculator',
    accentGradient: 'from-[#C2410C] to-[#B45309]',
    badgeBgClass: 'bg-amber-50 text-amber-800 border-amber-200',
    badgeTextClass: 'text-[#C2410C]',
  },
  {
    id: 'leave-generator',
    title: 'SELD FRAMES Leave Generator',
    shortTitle: 'Leave Generator',
    badge: '38 Leave Types',
    tagline: 'Official SELD A4 Proforma',
    description:
      'Create official SELD & FRAMES formatted leave applications across 38 categories—Earned, Casual, Medical, Ex-Pakistan, and more.',
    route: '/tools/leave-generator',
    ctaLabel: 'Open Leave Generator',
    icon: 'file-signature',
    accentGradient: 'from-[#15803D] to-[#0F766E]',
    badgeBgClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    badgeTextClass: 'text-emerald-700',
  },
  {
    id: 'atlier-cv',
    title: 'AtlierCV Studio',
    shortTitle: 'AtlierCV Studio',
    badge: 'ATS Studio',
    tagline: 'AI Resume & CV Builder',
    description:
      'Build clean, ATS-optimized educator and administrative resumes with live A4 preview, AI polish, and instant PDF or Word export.',
    route: '/tools/atlier-cv',
    ctaLabel: 'Open AtlierCV Studio',
    icon: 'briefcase',
    accentGradient: 'from-[#58181D] to-[#7F1D1D]',
    badgeBgClass: 'bg-[#FEF2F2] text-[#7F1D1D] border-[#FECACA]',
    badgeTextClass: 'text-[#7F1D1D]',
  },
  {
    id: 'service-book',
    title: 'Service Book & Pension Calculator',
    shortTitle: 'Service Book',
    badge: 'SELD Service Record',
    tagline: 'Pension & Time Scale',
    description:
      'Compute qualifying years of service, gross pension, 35% commutation, JEST/HST time-scale upgrades, and 365-day leave encashment.',
    route: '/tools/service-book',
    ctaLabel: 'Open Service Book',
    icon: 'book-check',
    accentGradient: 'from-[#0F766E] to-[#115E59]',
    badgeBgClass: 'bg-teal-50 text-teal-800 border-teal-200',
    badgeTextClass: 'text-teal-700',
  },
  {
    id: 'question-paper',
    title: 'AI Question Paper Maker',
    shortTitle: 'Question Paper Maker',
    badge: 'Class 1-12 AI',
    tagline: 'English · Urdu · Sindhi',
    description:
      'Build balanced board-pattern exam papers with MCQs, short & descriptive questions, automatic marks split, and school branding.',
    route: '/teacher/question-paper',
    ctaLabel: 'Open Exam Maker',
    icon: 'file-spreadsheet',
    accentGradient: 'from-[#9A3412] to-[#C2410C]',
    badgeBgClass: 'bg-orange-50 text-orange-800 border-orange-200',
    badgeTextClass: 'text-[#C2410C]',
  },
];

export const PUBLIC_TOOL_ROUTE_PATHS: readonly string[] = [
  '/teacher/lesson-planner',
  '/tools/lesson-planner',
  '/tools/salary-calculator',
  '/tools/leave-generator',
  '/tools/atlier-cv',
  '/tools/service-book',
  '/teacher/question-paper',
];

export function isPublicToolPath(pathname: string): boolean {
  return PUBLIC_TOOL_ROUTE_PATHS.includes(pathname);
}
