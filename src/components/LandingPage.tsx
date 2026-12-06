import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Calculator,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  HeartHandshake,
  Layers,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Monitor,
  Quote,
  School,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { SeoHead } from './SeoHead';
import {
  MarketingFooter,
  MarketingHeader,
  scrollToMarketingAnchor,
} from './MarketingChrome';
import { useSms } from '../features/sms/context/SmsContext';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  getPlanPriceForCycle,
  mergeWithDefaultPlans,
} from '../features/sms/utils/billingHelpers';
import {
  fetchAppUpdateFeed,
  type AppUpdateFeedResponse,
} from '../utils/appUpdates';
import { PUBLIC_TEACHER_TOOLS } from '../data/publicTools';
import { renderPublicToolIcon } from './PublicToolPageShell';

interface LandingPageProps {
  isAuthenticated?: boolean;
  defaultPortalPath?: string;
  onGetStarted: () => void;
  onSignIn: () => void;
  onTryDemo: () => void;
}

const TESTIMONIALS = [
  {
    quote:
      'Replacing three separate Excel sheets and paper fee books with PakEdu Portal saved our clerks over 18 hours every month. Parents check attendance and fee receipts without calling the office.',
    name: 'Principal Abdul Razzak Soomro',
    role: 'Model Public High School, Hyderabad (Sample Testimonial)',
    tag: 'School Management',
  },
  {
    quote:
      'The Sindh STBB AI Lesson Planner and Class 1-12 Question Paper Maker prepare an entire week of structured schemes of work in minutes instead of late-night formatting.',
    name: 'Ms. Sadia Qureshi',
    role: 'Senior Science Educator, Karachi (Sample Testimonial)',
    tag: 'Teacher AI Studio',
  },
  {
    quote:
      'Having the BPS-16 Salary Calculator, Service Book Pension estimator, and 38 SELD FRAMES leave templates in one fast portal is a relief for every government school faculty member.',
    name: 'Ustad Manzoor Ahmed Bhutto',
    role: 'Headmaster & HST, Sukkur District (Sample Testimonial)',
    tag: 'SELD Teacher Tools',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  isAuthenticated = false,
  defaultPortalPath = '/dashboard',
  onGetStarted,
  onSignIn,
  onTryDemo,
}) => {
  const { subscriptionPlans, publishedBlogPosts } = useSms();
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [downloadFeed, setDownloadFeed] = useState<AppUpdateFeedResponse | null>(null);
  const [downloadLoading, setDownloadLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    let active = true;
    setDownloadLoading(true);
    fetchAppUpdateFeed()
      .then((feed) => {
        if (active) {
          setDownloadFeed(feed);
        }
      })
      .finally(() => {
        if (active) {
          setDownloadLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const hash = location.hash;
    if (!hash || hash === '#top') return;
    const id = hash.replace(/^#/, '');
    const timer = window.setTimeout(() => {
      scrollToMarketingAnchor(id);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [location.hash, location.pathname]);

  const activePlans = useMemo(() => {
    const merged = mergeWithDefaultPlans(
      subscriptionPlans && subscriptionPlans.length > 0
        ? subscriptionPlans
        : DEFAULT_SUBSCRIPTION_PLANS
    );
    return merged.filter((p) => p.isActive);
  }, [subscriptionPlans]);

  const recentArticles = useMemo(() => publishedBlogPosts.slice(0, 3), [publishedBlogPosts]);

  const structuredData = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'PakEdu Portal',
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      description:
        'Complete Pakistani educational ecosystem combining School Management System (SMS), Teacher AI Studio for Sindh STBB & Punjab PTB, BPS Payroll & Service Book Tools, and Parent-Student Portal.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'PKR',
      },
    }),
    []
  );

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF8F5] text-[#1C1917] selection:bg-[#7F1D1D] selection:text-white">
      <SeoHead
        title="PakEdu Portal — The Intelligent School & AI Education Ecosystem for Pakistan"
        description="Complete School Management System (SMS), AI Lesson Planner (Sindh STBB & Punjab PTB), Question Paper Maker, AtlierCV Studio, Sindh BPS Salary & Service Book Tools, and Parent-Student Portal."
        canonicalPath="/"
        structuredData={structuredData}
      />

      <MarketingHeader
        isAuthenticated={isAuthenticated}
        defaultPortalPath={defaultPortalPath}
        onGetStarted={onGetStarted}
        onSignIn={onSignIn}
        onTryDemo={onTryDemo}
      />

      <main className="flex-1">
        {/* ================================================================= */}
        {/* HERO SECTION                                                      */}
        {/* ================================================================= */}
        <section
          className="relative overflow-hidden text-[#FAF8F5] pt-14 pb-20 sm:pt-20 sm:pb-24"
          style={{
            background:
              'linear-gradient(145deg, #0F172A 0%, #1E293B 48%, #451217 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#C2410C]/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#7F1D1D]/25 blur-3xl"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[#FED7AA] text-[11px] font-bold uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Complete Pakistani Education Ecosystem</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Sindh STBB · Punjab PTB · SELD Ready</span>
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
                  The Intelligent Portal That Plans Your Year With AI
                </h1>

                <p className="text-sm sm:text-lg text-slate-200 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                  Run your entire school from one unified platform: digital admissions, smart
                  CSV bulk import, fees, exams, BPS payroll, AI lesson plans &amp; question papers,
                  teacher service tools, and live Parent &amp; Student Portals.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1">
                  {isAuthenticated ? (
                    <Link
                      to={defaultPortalPath}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-extrabold bg-gradient-to-r from-[#C2410C] to-[#7F1D1D] hover:opacity-95 text-white shadow-lg transition"
                    >
                      <span>Open Your Portal Workspace</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={onGetStarted}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-extrabold bg-gradient-to-r from-[#C2410C] to-[#7F1D1D] hover:opacity-95 text-white shadow-lg transition cursor-pointer"
                    >
                      <span>Get Started — Free 14-Day Trial</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => scrollToMarketingAnchor('ai-tools')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold bg-white/10 hover:bg-white/20 text-[#FED7AA] border border-[#FED7AA]/30 backdrop-blur-sm transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Explore AI &amp; Teacher Tools</span>
                  </button>

                  <button
                    type="button"
                    onClick={onTryDemo}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold bg-white/10 hover:bg-white/20 text-white border border-white/25 backdrop-blur-sm transition cursor-pointer"
                  >
                    <span>🧪 Try Demo</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10 text-left">
                  <div>
                    <div className="text-lg sm:text-xl font-extrabold text-white">14-Day Free</div>
                    <div className="text-[11px] text-slate-300">No credit card needed</div>
                  </div>
                  <div>
                    <div className="text-lg sm:text-xl font-extrabold text-[#FED7AA]">BPS 01-22</div>
                    <div className="text-[11px] text-slate-300">2026 Salary &amp; Pension</div>
                  </div>
                  <div>
                    <div className="text-lg sm:text-xl font-extrabold text-white">Class 1-12</div>
                    <div className="text-[11px] text-slate-300">STBB &amp; PTB AI Studio</div>
                  </div>
                  <div>
                    <div className="text-lg sm:text-xl font-extrabold text-emerald-300">5 Portals</div>
                    <div className="text-[11px] text-slate-300">Admin, Teacher, Parent, Student</div>
                  </div>
                </div>
              </div>

              {/* Ecosystem Preview Card */}
              <div className="lg:col-span-5">
                <div className="bg-slate-900/90 border border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-[#7F1D1D] flex items-center justify-center">
                        <LayoutDashboard className="w-4 h-4 text-[#FED7AA]" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">
                          Unified Campus Overview
                        </div>
                        <div className="text-[10px] text-slate-300">
                          Real-Time Institutional Pulse
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Live Cloud Sync
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-slate-800/80 border border-slate-700/60 p-3.5">
                      <div className="text-[11px] text-slate-300">Attendance Today</div>
                      <div className="text-xl font-extrabold text-white mt-0.5">94.8%</div>
                      <div className="text-[10px] text-emerald-300 mt-1">
                        Synced across all sections
                      </div>
                    </div>
                    <div className="rounded-2xl bg-slate-800/80 border border-slate-700/60 p-3.5">
                      <div className="text-[11px] text-slate-300">Fee Collection</div>
                      <div className="text-xl font-extrabold text-[#FED7AA] mt-0.5">Rs. 485k</div>
                      <div className="text-[10px] text-slate-300 mt-1">
                        Automated digital challans
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {[
                      {
                        label: 'AI Lesson Plan · Class 9 Chemistry (STBB)',
                        status: 'Generated in 4s',
                      },
                      {
                        label: 'Bulk CSV Import · Smart Column Mapper',
                        status: 'Auto-Matched 142 Students',
                      },
                      {
                        label: 'Parent Portal · Attendance & Marks Live',
                        status: 'Read-Only Isolated',
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/50 text-xs"
                      >
                        <span className="font-medium text-slate-200 truncate pr-2">
                          {row.label}
                        </span>
                        <span className="text-[10px] font-bold text-[#FED7AA] shrink-0">
                          {row.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION: AI & TEACHER TOOLS (PUBLIC CLICKABLE LAUNCHPAD TILES)    */}
        {/* ================================================================= */}
        <section
          id="ai-tools"
          className="py-16 sm:py-20 bg-white border-b border-[#E7E0D4]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl mx-auto text-center space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI &amp; Teacher Tools</span>
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
                Free Public Tools for Every Pakistani Educator
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Launch curriculum-grounded AI planners, question paper generators, ATlierCV
                studio, SELD leave proformas, salary &amp; pension calculators directly from your
                browser—no School SMS login required.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {PUBLIC_TEACHER_TOOLS.map((tool) => (
                <Link
                  key={tool.id}
                  to={tool.route}
                  className="group rounded-3xl bg-[#FAF8F5] hover:bg-white border border-[#E7E0D4] hover:border-[#C2410C]/60 p-6 shadow-xs hover:shadow-lg transition-all flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${tool.accentGradient} text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform shrink-0`}
                      >
                        {renderPublicToolIcon(tool.icon, 'w-6 h-6')}
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${tool.badgeBgClass}`}
                      >
                        {tool.badge}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {tool.tagline}
                      </div>
                      <h3 className="text-lg font-extrabold text-[#0F172A] group-hover:text-[#7F1D1D] transition-colors">
                        {tool.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {tool.description}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`pt-3.5 border-t border-[#E7E0D4] flex items-center justify-between text-xs font-extrabold ${tool.badgeTextClass}`}
                  >
                    <span>{tool.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 1: SCHOOL MANAGEMENT SYSTEM (SMS)                         */}
        {/* ================================================================= */}
        <section id="sms-features" className="py-16 sm:py-20 bg-[#FAF8F5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl mx-auto text-center space-y-3">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] text-xs font-bold uppercase tracking-wider">
                School Management System (SMS)
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
                Every Campus Operation Organized Under One Roof
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Built specifically for Pakistani school workflows—with tenant isolation,
                smart Excel/CSV import, strict role permissions, and offline resilience.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Layers,
                  title: 'Classes & Sections',
                  desc: 'Organize English, Urdu & Sindhi medium classes, assign class teachers, track room capacity, and share daily timetables.',
                },
                {
                  icon: Users,
                  title: 'Students & Smart Bulk Import',
                  desc: 'Manage GR numbers, admissions, B-Form data, and upload any school Excel/CSV sheet with automatic Smart Column Mapping.',
                },
                {
                  icon: CheckCircle2,
                  title: 'Daily Attendance Registers',
                  desc: 'One-tap class attendance marking by teachers, monthly attendance analytics, and instant parent alerts on absences.',
                },
                {
                  icon: CreditCard,
                  title: 'Fee Management & Challans',
                  desc: 'Configure class fee structures, scholarships/concessions, fee receipts, arrears tracking, and defaulter follow-ups.',
                },
                {
                  icon: ClipboardList,
                  title: 'Exams, Marks & Transcripts',
                  desc: 'Schedule terms, enter subject marks by assigned faculty, publish official transcripts, and unlock result cards for families.',
                },
                {
                  icon: Wallet,
                  title: 'Salary & Staff Payroll',
                  desc: 'Strict Principal/Admin-only payroll with itemized monthly payslips, allowances, deductions, and employee portal views.',
                },
                {
                  icon: LayoutDashboard,
                  title: 'Analytics & Custom Reports',
                  desc: 'Interactive Recharts trends for attendance, enrollment growth, fee defaulters, gender breakdown, and custom CSV/Excel exports.',
                },
                {
                  icon: MessageSquare,
                  title: 'Audit Logs, Chat & Support',
                  desc: 'Immutable compliance logs for every critical change, internal Admin-Teacher-Parent chat, and Super Admin support tickets.',
                },
              ].map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="bg-white border border-[#E7E0D4] rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-[#C2410C]/40 transition space-y-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#7F1D1D] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#0F172A]">{feature.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {feature.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 2: TEACHER'S AI STUDIO                                    */}
        {/* ================================================================= */}
        <section
          id="ai-studio"
          className="py-16 sm:py-20 bg-[#0F172A] text-[#FAF8F5]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#C2410C]/20 border border-[#FED7AA]/30 text-[#FED7AA] text-xs font-bold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Teacher&apos;s AI Studio</span>
                </span>
                <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
                  Curriculum-Grounded AI Built for Sindh STBB &amp; Punjab PTB
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Empower every teacher with instant lesson planning, printable Class 1-12
                  question papers, and professional academic resume building.
                </p>
              </div>
              <Link
                to="/teacher/lesson-planner"
                className="self-start lg:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold shadow-sm transition cursor-pointer"
              >
                <span>Open Teacher&apos;s AI Studio</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Link
                to="/teacher/lesson-planner"
                className="group bg-slate-900 hover:bg-slate-900/90 border border-slate-800 hover:border-[#C2410C]/60 rounded-3xl p-6 space-y-4 transition flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7F1D1D] to-[#C2410C] flex items-center justify-center text-white">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#FED7AA]">
                      Sindh STBB &amp; Punjab PTB
                    </div>
                    <h3 className="text-xl font-extrabold text-white group-hover:text-[#FED7AA] transition">
                      AI Lesson Planner
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      Generate SLO-aligned daily and weekly lesson plans with chapter lookup,
                      warm-up activities, board work, homework, and teacher reflections—ready
                      for A4 print or parent sharing.
                    </p>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300 pt-2 border-t border-slate-800">
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Sindh &amp; Punjab Textbook Chapter Grounding</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Bloom&apos;s Taxonomy &amp; Formative Assessments</span>
                    </li>
                  </ul>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FED7AA] pt-1">
                  <span>Open Tool</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>

              <Link
                to="/teacher/question-paper"
                className="group bg-slate-900 hover:bg-slate-900/90 border border-slate-800 hover:border-[#C2410C]/60 rounded-3xl p-6 space-y-4 transition flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#B45309] to-[#C2410C] flex items-center justify-center text-white">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#FED7AA]">
                      Class 1 to Class 12
                    </div>
                    <h3 className="text-xl font-extrabold text-white group-hover:text-[#FED7AA] transition">
                      AI Question Paper Maker
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      Create balanced board-pattern exam papers with MCQs, short questions,
                      and descriptive sections in minutes, complete with marks distribution
                      and attachable directly to scheduled school exams.
                    </p>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300 pt-2 border-t border-slate-800">
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Custom Difficulty &amp; Chapter Weightage</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Instant Print-Ready Exam Paper Layout</span>
                    </li>
                  </ul>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FED7AA] pt-1">
                  <span>Open Tool</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>

              <Link
                to="/tools/atlier-cv"
                className="group bg-slate-900 hover:bg-slate-900/90 border border-slate-800 hover:border-emerald-400/60 rounded-3xl p-6 space-y-4 transition flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#065F46] flex items-center justify-center text-white">
                    <Briefcase className="w-6 h-6" />
                  </div>
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                      Career &amp; Faculty Portfolios
                    </div>
                    <h3 className="text-xl font-extrabold text-white group-hover:text-emerald-300 transition">
                      AtlierCV Studio (ATS-Ready)
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      Launch seamlessly via Unified Firebase SSO into AtlierCV Studio to craft
                      clean, ATS-friendly teaching resumes and administrative CVs tailored for
                      Pakistani educational institutions.
                    </p>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300 pt-2 border-t border-slate-800">
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>ATS-Optimized Academic Templates</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Single Sign-On With PakEdu Account</span>
                    </li>
                  </ul>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 pt-1">
                  <span>Open Tool</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 3: TEACHER TOOLS (SINDH SELD / BPS 01-22)                 */}
        {/* ================================================================= */}
        <section id="teacher-tools" className="py-16 sm:py-20 bg-white border-b border-[#E7E0D4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl mx-auto text-center space-y-3">
              <span className="inline-block px-3.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold uppercase tracking-wider">
                Dedicated Teacher &amp; Government Employee Tools
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
                Official SELD &amp; BPS Calculators Built Right In
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                No more outdated Excel sheets or manual leave typing—save hours of clerical work
                every month with ready-to-print proformas and calculators.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Link
                to="/tools/salary-calculator"
                className="group rounded-3xl bg-[#FAF8F5] hover:bg-white border border-[#E7E0D4] hover:border-[#7F1D1D]/50 p-6 flex flex-col justify-between gap-4 transition hover:shadow-md"
              >
                <div className="space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-[#7F1D1D] text-white flex items-center justify-center">
                    <Calculator className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#0F172A] group-hover:text-[#7F1D1D] transition">
                    Sindh Salary Calculator (BPS-01 to BPS-22)
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Calculate 2026 revised Basic Pay Scales (BPS-01 to BPS-22), House Rent,
                    Conveyance, Medical, Ad-Hoc Relief Allowances (ARA), GP Fund, Income Tax,
                    and net monthly take-home pay instantly.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#7F1D1D]">
                  <span>Open Salary Calculator</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>

              <Link
                to="/tools/service-book"
                className="group rounded-3xl bg-[#FAF8F5] hover:bg-white border border-[#E7E0D4] hover:border-[#C2410C]/50 p-6 flex flex-col justify-between gap-4 transition hover:shadow-md"
              >
                <div className="space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-[#C2410C] text-white flex items-center justify-center">
                    <Award className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#0F172A] group-hover:text-[#C2410C] transition">
                    Service Book &amp; Pension Calculator
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Compute qualifying years of service, gross pension, 35% commutation,
                    net monthly pension, and service book milestone projections for retiring
                    teachers and school officers.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#C2410C]">
                  <span>Open Service Book</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>

              <Link
                to="/tools/leave-generator"
                className="group rounded-3xl bg-[#FAF8F5] hover:bg-white border border-[#E7E0D4] hover:border-[#0F172A]/50 p-6 flex flex-col justify-between gap-4 transition hover:shadow-md"
              >
                <div className="space-y-4">
                  <div className="w-11 h-11 rounded-2xl bg-[#0F172A] text-white flex items-center justify-center">
                    <FileCheck2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#0F172A]">
                    SELD FRAMES Leave Proforma (38 Leave Types)
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Generate formatted SELD &amp; FRAMES compliant applications across 38 leave
                    categories including Earned Leave, Casual, Medical, Maternity, Paternity,
                    and Ex-Pakistan leave—ready to print in one click.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
                  <span>Open Leave Generator</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 4: PARENT & STUDENT PORTAL                                */}
        {/* ================================================================= */}
        <section id="parent-student-portal" className="py-16 sm:py-20 bg-[#FAF8F5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-white border border-[#E7E0D4] rounded-3xl p-6 sm:p-10 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold uppercase tracking-wider">
                  <HeartHandshake className="w-3.5 h-3.5" />
                  <span>Parent &amp; Student Portal</span>
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] leading-tight">
                  Keep Parents &amp; Students Connected With Complete Transparency
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Schools issue unique Parent &amp; Student Invite Codes or GR credentials in one
                  click. Families sign into dedicated, read-only portals to check real-time
                  child progress without accessing sensitive admin settings.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {[
                    { icon: CheckCircle2, label: 'Live Daily Attendance Status' },
                    { icon: FileSpreadsheet, label: 'Fee Vouchers & Payment Receipts' },
                    { icon: GraduationCap, label: 'Published Exam Results & Grades' },
                    { icon: CalendarDays, label: 'Class Timetable & Homework Diary' },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] text-xs font-bold text-[#0F172A]"
                      >
                        <Icon className="w-4 h-4 text-[#7F1D1D] shrink-0" />
                        <span>{item.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl bg-[#0F172A] text-white p-5 sm:p-6 space-y-4 border border-slate-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-[#FED7AA] font-bold">
                        Student View · Class 9-A
                      </div>
                      <div className="text-base font-extrabold">Ayesha Khan (GR-1042)</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                      96% Present
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-xl bg-slate-800/80 p-3">
                      <div className="text-[10px] text-slate-300">Fee Status</div>
                      <div className="text-xs font-bold text-emerald-300 mt-0.5">Paid Nov</div>
                    </div>
                    <div className="rounded-xl bg-slate-800/80 p-3">
                      <div className="text-[10px] text-slate-300">Mid-Term</div>
                      <div className="text-xs font-bold text-[#FED7AA] mt-0.5">88.4% (A+)</div>
                    </div>
                    <div className="rounded-xl bg-slate-800/80 p-3">
                      <div className="text-[10px] text-slate-300">Homework</div>
                      <div className="text-xs font-bold text-white mt-0.5">3 Tasks Today</div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-3.5 text-xs text-slate-300 flex items-center justify-between">
                    <span>Direct Teacher Message · Parent ↔ Class Teacher</span>
                    <span className="text-[#FED7AA] font-bold">Protected Read-Only</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 5: PRICING PLANS (PHASE A BILLING)                        */}
        {/* ================================================================= */}
        <section id="pricing" className="py-16 sm:py-20 bg-white border-y border-[#E7E0D4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl mx-auto text-center space-y-4">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] text-xs font-bold uppercase tracking-wider">
                Transparent Institutional Pricing
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0F172A]">
                Start With a 14-Day Free Trial, Scale When Ready
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Pay securely via Safepay (Cards, JazzCash, Easypaisa, or Bank Transfer) when your
                school upgrades. Zero hidden per-parent charges.
              </p>

              {/* Billing Cycle Toggle */}
              <div className="inline-flex items-center p-1 rounded-2xl bg-[#FAF8F5] border border-[#E7E0D4]">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    billingCycle === 'monthly'
                      ? 'bg-[#0F172A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  Monthly Billing
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    billingCycle === 'yearly'
                      ? 'bg-[#7F1D1D] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  Annual Billing (2 Months Free)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
              {activePlans.map((plan) => {
                const isPro = plan.tier === 'pro';
                const effectivePrice =
                  plan.tier === 'free_trial'
                    ? 0
                    : getPlanPriceForCycle(plan, billingCycle);
                const cycleSuffix =
                  plan.tier === 'free_trial'
                    ? '/ 14 days'
                    : billingCycle === 'yearly'
                    ? '/ year'
                    : '/ month';

                return (
                  <div
                    key={plan.id}
                    className={`rounded-3xl p-6 flex flex-col justify-between border transition ${
                      isPro
                        ? 'bg-[#0F172A] text-white border-[#C2410C] shadow-xl ring-2 ring-[#C2410C]/30'
                        : 'bg-[#FAF8F5] text-[#0F172A] border-[#E7E0D4] shadow-xs'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-extrabold">{plan.name}</h3>
                        {isPro && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#C2410C] text-white text-[10px] font-bold uppercase tracking-wider">
                            Most Popular
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-extrabold font-mono">
                          Rs. {effectivePrice.toLocaleString()}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            isPro ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {cycleSuffix}
                        </span>
                      </div>

                      <p
                        className={`text-xs leading-relaxed ${
                          isPro ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {plan.description}
                      </p>

                      <ul className="space-y-2 pt-3 border-t border-current/10 text-xs">
                        {(plan.highlights || []).map((hl) => (
                          <li key={hl} className="flex items-start gap-2">
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                isPro ? 'text-[#FED7AA]' : 'text-[#7F1D1D]'
                              }`}
                            />
                            <span>{hl}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={onGetStarted}
                      className={`mt-6 w-full py-3 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        isPro
                          ? 'bg-gradient-to-r from-[#C2410C] to-[#7F1D1D] text-white hover:opacity-95'
                          : 'bg-[#0F172A] text-white hover:bg-slate-800'
                      }`}
                    >
                      {plan.tier === 'free_trial'
                        ? 'Start 14-Day Free Trial'
                        : `Choose ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 6: TESTIMONIALS                                           */}
        {/* ================================================================= */}
        <section id="testimonials" className="py-16 sm:py-20 bg-[#FAF8F5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl mx-auto text-center space-y-2">
              <span className="inline-block px-3.5 py-1 rounded-full bg-slate-200 text-[#0F172A] text-xs font-bold uppercase tracking-wider">
                Educator Perspectives
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                Built With Feedback From Principals &amp; Faculty
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {TESTIMONIALS.map((t) => (
                <div
                  key={t.name}
                  className="bg-white border border-[#E7E0D4] rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Quote className="w-6 h-6 text-[#C2410C]" />
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#E7E0D4] text-[10px] font-bold text-[#7F1D1D]">
                        {t.tag}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      &ldquo;{t.quote}&rdquo;
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#E7E0D4]">
                    <div className="text-xs font-extrabold text-[#0F172A]">{t.name}</div>
                    <div className="text-[11px] text-slate-500">{t.role}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 7: BLOG & RESOURCES PREVIEW                               */}
        {/* ================================================================= */}
        <section id="resources" className="py-16 bg-white border-t border-[#E7E0D4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <span className="inline-block px-3 py-1 rounded-full bg-[#FEF2F2] text-[#7F1D1D] text-xs font-bold uppercase tracking-wider">
                  Resources &amp; Guides
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                  Latest From the PakEdu Blog
                </h2>
              </div>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#7F1D1D] hover:text-[#C2410C] transition"
              >
                <span>View All Articles</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {recentArticles.map((post) => (
                <Link
                  key={post.id}
                  to={`/blog/${post.slug}`}
                  className="group bg-[#FAF8F5] border border-[#E7E0D4] hover:border-[#C2410C]/50 rounded-3xl overflow-hidden flex flex-col justify-between transition"
                >
                  {post.featuredImage ? (
                    <img
                      src={post.featuredImage}
                      alt={post.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-44 object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-36 px-5 flex items-end pb-4"
                      style={{
                        background:
                          'linear-gradient(135deg, #0F172A 0%, #58181D 100%)',
                      }}
                    >
                      <span className="px-2.5 py-1 rounded-lg bg-white/15 text-[#FED7AA] text-[10px] font-bold uppercase tracking-wider">
                        {post.tags[0] || 'Education Guide'}
                      </span>
                    </div>
                  )}
                  <div className="p-5 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="text-[11px] text-slate-500 font-medium">
                        {post.date} · {post.readTimeMinutes || 3} min read
                      </div>
                      <h3 className="text-base font-extrabold text-[#0F172A] group-hover:text-[#7F1D1D] transition leading-snug">
                        {post.title}
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>
                    <div className="pt-2 inline-flex items-center gap-1 text-xs font-bold text-[#7F1D1D]">
                      <span>Read Guide</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 8: DOWNLOAD DEDICATED SMS APPS (APK & WINDOWS EXE)        */}
        {/* ================================================================= */}
        <section id="download" className="py-16 bg-[#FAF8F5] border-t border-[#E7E0D4]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-white border border-[#E7E0D4] rounded-3xl p-6 sm:p-10 shadow-xs space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF2F2] text-[#7F1D1D] text-xs font-bold uppercase tracking-wider">
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                    Install PakEdu School Management App
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
                    Run dedicated SMS workspaces directly on Android phones or Windows desktops
                    with offline sync support and instant login.
                  </p>
                </div>
                {downloadLoading && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] text-xs font-semibold text-slate-600 shrink-0"
                  >
                    <Loader2 className="w-4 h-4 animate-spin text-[#7F1D1D]" />
                    <span>Fetching latest releases...</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. Download APK (Android) */}
                <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#E7E0D4] flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                        <Smartphone className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold text-[#0F172A]">
                          Android App (APK)
                        </h3>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Android 8.0+ · Signed Install-in-Place Release
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E7E0D4] text-[11px] font-mono font-bold text-[#0F172A] shrink-0">
                      {downloadLoading
                        ? 'Checking...'
                        : downloadFeed?.apk?.version
                        ? `v${downloadFeed.apk.version}`
                        : 'Latest'}
                    </span>
                  </div>
                  <a
                    href={downloadFeed?.apk?.url || '#download'}
                    target={downloadFeed?.apk?.url ? '_blank' : undefined}
                    rel={downloadFeed?.apk?.url ? 'noopener noreferrer' : undefined}
                    aria-busy={downloadLoading}
                    aria-disabled={downloadLoading || !downloadFeed?.apk?.url}
                    onClick={(e) => {
                      if (downloadLoading || !downloadFeed?.apk?.url) {
                        e.preventDefault();
                      }
                    }}
                    className={`w-full py-3 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 transition shadow-xs ${
                      downloadLoading || !downloadFeed?.apk?.url
                        ? 'bg-slate-200 text-slate-500 cursor-wait'
                        : 'bg-[#15803D] hover:bg-[#166534] text-white cursor-pointer'
                    }`}
                  >
                    {downloadLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading APK Link...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>Download APK (Android)</span>
                      </>
                    )}
                  </a>
                </div>

                {/* 2. Download for Windows (EXE) */}
                <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#E7E0D4] flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] flex items-center justify-center shrink-0">
                        <Monitor className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold text-[#0F172A]">
                          Windows Desktop (EXE)
                        </h3>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Windows 10 / 11 (64-bit) · Native Print &amp; Save Dialogs
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E7E0D4] text-[11px] font-mono font-bold text-[#0F172A] shrink-0">
                      {downloadLoading
                        ? 'Checking...'
                        : downloadFeed?.exe?.version
                        ? `v${downloadFeed.exe.version}`
                        : 'Latest'}
                    </span>
                  </div>
                  <a
                    href={downloadFeed?.exe?.url || '#download'}
                    target={downloadFeed?.exe?.url ? '_blank' : undefined}
                    rel={downloadFeed?.exe?.url ? 'noopener noreferrer' : undefined}
                    aria-busy={downloadLoading}
                    aria-disabled={downloadLoading || !downloadFeed?.exe?.url}
                    onClick={(e) => {
                      if (downloadLoading || !downloadFeed?.exe?.url) {
                        e.preventDefault();
                      }
                    }}
                    className={`w-full py-3 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 transition shadow-xs ${
                      downloadLoading || !downloadFeed?.exe?.url
                        ? 'bg-slate-200 text-slate-500 cursor-wait'
                        : 'bg-[#7F1D1D] hover:bg-[#651414] text-white cursor-pointer'
                    }`}
                  >
                    {downloadLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading EXE Link...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>Download for Windows (EXE)</span>
                      </>
                    )}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section
          className="py-14 px-4 sm:px-6 text-center text-white"
          style={{
            background: 'linear-gradient(135deg, #58181D 0%, #0F172A 100%)',
          }}
        >
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 text-[#FED7AA] text-xs font-bold">
              <School className="w-4 h-4" />
              <span>Ready to Digitize Your School Campus?</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Launch Your Complete School &amp; Teacher Portal Today
            </h2>
            <p className="text-xs sm:text-base text-slate-200 max-w-2xl mx-auto">
              Start your free 14-day school trial or explore the interactive demo sandbox in seconds.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onGetStarted}
                className="px-7 py-3 rounded-2xl text-xs sm:text-sm font-extrabold bg-[#C2410C] hover:bg-[#9A3412] text-white shadow-lg transition cursor-pointer"
              >
                Create Free School Account
              </button>
              <button
                type="button"
                onClick={onTryDemo}
                className="px-6 py-3 rounded-2xl text-xs sm:text-sm font-bold bg-white/10 hover:bg-white/20 border border-white/25 text-white transition cursor-pointer"
              >
                Try Interactive Demo
              </button>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
};

export default LandingPage;
