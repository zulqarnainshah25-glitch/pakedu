import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { SeoHead } from './SeoHead';
import { MarketingFooter, MarketingHeader } from './MarketingChrome';

export type PublicInfoPageKind = 'about' | 'contact' | 'privacy' | 'terms';

interface PublicInfoPageProps {
  kind: PublicInfoPageKind;
  isAuthenticated?: boolean;
  defaultPortalPath?: string;
  onGetStarted: () => void;
  onSignIn: () => void;
  onTryDemo: () => void;
}

export const PublicInfoPage: React.FC<PublicInfoPageProps> = ({
  kind,
  isAuthenticated = false,
  defaultPortalPath = '/dashboard',
  onGetStarted,
  onSignIn,
  onTryDemo,
}) => {
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const meta = {
    about: {
      title: 'About PakEdu Portal',
      description:
        'Learn how PakEdu Portal unites Pakistani school administration, AI curriculum lesson planning, SELD salary/leave utilities, and family communication.',
      canonical: '/about',
    },
    contact: {
      title: 'Contact & School Onboarding — PakEdu Portal',
      description:
        'Get in touch with the PakEdu Portal team for school onboarding, campus demos, Safepay billing assistance, and SELD support.',
      canonical: '/contact',
    },
    privacy: {
      title: 'Privacy Policy — PakEdu Portal',
      description:
        'PakEdu Portal privacy commitments covering tenant-isolated student records, parent-child access controls, and data export rights.',
      canonical: '/privacy-policy',
    },
    terms: {
      title: 'Terms of Service — PakEdu Portal',
      description:
        'Institutional subscription terms, acceptable use guidelines, and service expectations for schools using PakEdu Portal.',
      canonical: '/terms-of-service',
    },
  }[kind];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      <SeoHead
        title={meta.title}
        description={meta.description}
        canonicalPath={meta.canonical}
      />

      <MarketingHeader
        isAuthenticated={isAuthenticated}
        defaultPortalPath={defaultPortalPath}
        onGetStarted={onGetStarted}
        onSignIn={onSignIn}
        onTryDemo={onTryDemo}
      />

      <main className="flex-1 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto bg-white border border-[#E7E0D4] rounded-3xl p-6 sm:p-10 shadow-xs space-y-6">
          {kind === 'about' && (
            <>
              <span className="inline-block px-3 py-1 rounded-full bg-[#FEF2F2] text-[#7F1D1D] text-xs font-bold uppercase">
                About PakEdu Portal
              </span>
              <h1 className="text-3xl font-extrabold text-[#0F172A]">
                Building Digital Infrastructure for Pakistani Schools &amp; Educators
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                PakEdu Portal brings together four mission-critical layers of school life in
                Pakistan: full-featured School Management System (SMS), Sindh STBB &amp; Punjab PTB
                AI teaching tools, SELD &amp; BPS administrative calculators, and read-only Parent
                &amp; Student portals.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#E7E0D4] space-y-1.5">
                  <div className="text-sm font-extrabold text-[#0F172A]">
                    Tenant-Isolated Security
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Every school campus operates in a strict tenant boundary backed by Firebase
                    security rules, server-verified Super Admin claims, and immutable audit logs.
                  </p>
                </div>
                <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#E7E0D4] space-y-1.5">
                  <div className="text-sm font-extrabold text-[#0F172A]">
                    Designed for Low-Friction Adoption
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    From Smart Column Mapping CSV import to printable A4 fee challans and offline
                    sync resilience, schools modernize without halting daily operations.
                  </p>
                </div>
              </div>
            </>
          )}

          {kind === 'contact' && (
            <>
              <span className="inline-block px-3 py-1 rounded-full bg-[#FEF2F2] text-[#7F1D1D] text-xs font-bold uppercase">
                Contact Us
              </span>
              <h1 className="text-3xl font-extrabold text-[#0F172A]">
                Institutional Support &amp; School Onboarding
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Need a walkthrough for your school management committee or multi-campus setup? Reach
                our team directly.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4 bg-[#FAF8F5] border border-[#E7E0D4] rounded-2xl p-5">
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[#0F172A]">
                    <Mail className="w-4 h-4 text-[#7F1D1D]" />
                    <span>support@pakedu.app</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[#0F172A]">
                    <Phone className="w-4 h-4 text-[#7F1D1D]" />
                    <span>Mon - Sat · 9:00 AM to 6:00 PM PKT</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-sm font-bold text-[#0F172A]">
                    <MapPin className="w-4 h-4 text-[#7F1D1D]" />
                    <span>Karachi, Hyderabad, Sukkur &amp; Lahore Partner Network</span>
                  </div>
                  <p className="text-xs text-slate-500 pt-2">
                    Existing School Admins can also open priority support tickets inside the SMS{' '}
                    <strong>Support</strong> tab after signing in.
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setContactSubmitted(true);
                  }}
                  className="space-y-3"
                >
                  {contactSubmitted ? (
                    <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                      <div className="flex items-center gap-2 font-extrabold text-sm">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        <span>Inquiry Prepared</span>
                      </div>
                      <p className="text-xs leading-relaxed">
                        Thank you{schoolName ? ` (${schoolName})` : ''}. Please email{' '}
                        <strong>support@pakedu.app</strong> or sign up for a 14-day free trial to
                        launch your school portal immediately.
                      </p>
                    </div>
                  ) : (
                    <>
                      <input
                        type="text"
                        required
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="School Name / City"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] text-sm"
                      />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Principal / Admin Email"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] text-sm"
                      />
                      <textarea
                        rows={4}
                        required
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Tell us student strength and modules needed..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] text-sm"
                      />
                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] text-white text-xs font-extrabold cursor-pointer"
                      >
                        Send Onboarding Inquiry
                      </button>
                    </>
                  )}
                </form>
              </div>
            </>
          )}

          {kind === 'privacy' && (
            <>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Privacy Policy</span>
              </div>
              <h1 className="text-3xl font-extrabold text-[#0F172A]">
                PakEdu Portal Privacy Policy
              </h1>
              <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
                <p>
                  PakEdu Portal stores school, staff, parent, and student records strictly scoped to
                  each registered institution&apos;s tenant workspace.
                </p>
                <h2 className="text-base font-extrabold text-[#0F172A]">
                  1. Strict Tenant &amp; Child Record Isolation
                </h2>
                <p>
                  Parents and students access read-only views strictly matched to verified invite
                  codes and linked GR numbers. Platform Super Admins operate under non-PII analytics
                  and audited support workflows.
                </p>
                <h2 className="text-base font-extrabold text-[#0F172A]">
                  2. Full School Data Ownership &amp; Export
                </h2>
                <p>
                  School Administrators can export student directories, attendance logs, fees, exams,
                  and full backup archives anytime from the SMS Data Export module.
                </p>
              </div>
            </>
          )}

          {kind === 'terms' && (
            <>
              <span className="inline-block px-3 py-1 rounded-full bg-slate-100 text-[#0F172A] text-xs font-bold uppercase">
                Terms of Service
              </span>
              <h1 className="text-3xl font-extrabold text-[#0F172A]">
                PakEdu Portal Terms of Service
              </h1>
              <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
                <p>
                  By registering a school, educator account, parent portal, or student portal on
                  PakEdu Portal, your institution agrees to maintain accurate faculty approvals and
                  responsible handling of student educational records.
                </p>
                <h2 className="text-base font-extrabold text-[#0F172A]">
                  1. Trials &amp; Institutional Subscriptions
                </h2>
                <p>
                  New schools begin with a 14-day Free Trial before selecting Basic, Pro, or
                  Enterprise subscriptions. When a trial expires without renewal, existing records
                  remain safe in read-only mode so schools can renew or export data.
                </p>
                <h2 className="text-base font-extrabold text-[#0F172A]">
                  2. AI Studio &amp; Calculator Outputs
                </h2>
                <p>
                  AI-generated lesson plans, question papers, and BPS/SELD payroll or leave outputs
                  should be reviewed by authorized school educators prior to official issuance.
                </p>
              </div>
            </>
          )}

          <div className="pt-4 border-t border-[#E7E0D4] flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/home"
              className="text-xs font-bold text-[#7F1D1D] hover:underline"
            >
              ← Return to Home Page
            </Link>
            <button
              type="button"
              onClick={onGetStarted}
              className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
            >
              Get Started Free
            </button>
          </div>
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
};

export default PublicInfoPage;
