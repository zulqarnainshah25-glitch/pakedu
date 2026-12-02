import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  GraduationCap,
  Menu,
  X,
  ArrowRight,
  Sparkles,
  BookOpen,
  ShieldCheck,
  Mail,
  Phone,
  MapPin,
} from 'lucide-react';

interface MarketingHeaderProps {
  isAuthenticated?: boolean;
  defaultPortalPath?: string;
  onGetStarted: () => void;
  onSignIn: () => void;
  onTryDemo?: () => void;
}

export const MarketingHeader: React.FC<MarketingHeaderProps> = ({
  isAuthenticated = false,
  defaultPortalPath = '/dashboard',
  onGetStarted,
  onSignIn,
  onTryDemo,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const isHomePage = location.pathname === '/' || location.pathname === '/home';

  const anchorPrefix = isHomePage ? '' : '/home';

  const navItems = [
    { label: 'SMS Features', href: `${anchorPrefix}#sms-features`, isHash: true },
    { label: 'AI Studio', href: `${anchorPrefix}#ai-studio`, isHash: true },
    { label: 'Teacher Tools', href: `${anchorPrefix}#teacher-tools`, isHash: true },
    { label: 'Pricing', href: `${anchorPrefix}#pricing`, isHash: true },
    { label: 'Blog & Guides', href: '/blog', isHash: false },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-800 text-[#FAF8F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7F1D1D] to-[#C2410C] border border-[#FED7AA]/30 flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5 text-[#FFFDF9]" />
          </div>
          <div className="leading-tight">
            <div className="text-sm sm:text-base font-extrabold tracking-tight text-white">
              PakEdu Portal
            </div>
            <div className="text-[10px] font-medium text-[#FED7AA] tracking-wide uppercase">
              School ERP &amp; AI Studio
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Primary Marketing Navigation" className="hidden lg:flex items-center gap-6">
          {navItems.map((item) =>
            item.isHash ? (
              <a
                key={item.label}
                href={item.href}
                className="text-xs font-semibold text-slate-300 hover:text-white transition"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.href}
                className={`text-xs font-semibold transition ${
                  location.pathname.startsWith('/blog')
                    ? 'text-[#FED7AA]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        {/* Desktop CTAs */}
        <div className="hidden md:flex items-center gap-2.5">
          {onTryDemo && !isAuthenticated && (
            <button
              type="button"
              onClick={onTryDemo}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-[#FED7AA] border border-slate-700 transition cursor-pointer"
            >
              Try Demo
            </button>
          )}
          {isAuthenticated ? (
            <Link
              to={defaultPortalPath}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#7F1D1D] to-[#C2410C] hover:opacity-95 text-white shadow-sm transition"
            >
              <span>Open My Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <>
              <button
                type="button"
                onClick={onSignIn}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-200 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#7F1D1D] to-[#C2410C] hover:opacity-95 text-white shadow-sm transition cursor-pointer"
              >
                <span>Get Started Free</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Toggle Menu"
          className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#0F172A] border-t border-slate-800 px-4 py-4 space-y-3">
          <div className="grid grid-cols-1 gap-2">
            {navItems.map((item) =>
              item.isHash ? (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg text-sm font-semibold text-slate-200 hover:bg-slate-800"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg text-sm font-semibold text-[#FED7AA] hover:bg-slate-800"
                >
                  {item.label}
                </Link>
              )
            )}
          </div>
          <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row gap-2">
            {onTryDemo && !isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onTryDemo();
                }}
                className="w-full py-2.5 rounded-xl text-xs font-bold bg-slate-800 text-[#FED7AA] border border-slate-700 cursor-pointer"
              >
                Try Demo Sandbox
              </button>
            )}
            {isAuthenticated ? (
              <Link
                to={defaultPortalPath}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 rounded-xl text-center text-xs font-bold bg-gradient-to-r from-[#7F1D1D] to-[#C2410C] text-white"
              >
                Open My Portal
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignIn();
                  }}
                  className="w-full py-2.5 rounded-xl text-xs font-bold bg-slate-800 text-white cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onGetStarted();
                  }}
                  className="w-full py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#7F1D1D] to-[#C2410C] text-white cursor-pointer"
                >
                  Get Started Free
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export const MarketingFooter: React.FC = () => {
  return (
    <footer className="bg-[#0F172A] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7F1D1D] to-[#C2410C] flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-white">PakEdu Portal</div>
                <div className="text-[11px] text-[#FED7AA]">Complete Education Ecosystem</div>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Modern School Management System, Sindh STBB &amp; Punjab PTB AI Teacher Studio,
              BPS Payroll &amp; Leave Tools, and Parent-Student Portal for Pakistani schools.
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Platform</h3>
            <ul className="space-y-1.5 text-xs">
              <li>
                <Link to="/home#sms-features" className="hover:text-white transition">
                  School Management System
                </Link>
              </li>
              <li>
                <Link to="/home#ai-studio" className="hover:text-white transition flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#FED7AA]" />
                  <span>Teacher&apos;s AI Studio</span>
                </Link>
              </li>
              <li>
                <Link to="/home#teacher-tools" className="hover:text-white transition">
                  BPS Salary &amp; Service Book
                </Link>
              </li>
              <li>
                <Link to="/home#pricing" className="hover:text-white transition">
                  Subscription Plans (PKR)
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Resources &amp; Legal
            </h3>
            <ul className="space-y-1.5 text-xs">
              <li>
                <Link to="/blog" className="hover:text-white transition flex items-center gap-1">
                  <BookOpen className="w-3 h-3 text-[#FED7AA]" />
                  <span>Blog &amp; Education Guides</span>
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition">
                  About PakEdu Portal
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition">
                  Contact &amp; School Onboarding
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-white transition">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms-of-service" className="hover:text-white transition">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Institutional Support
            </h3>
            <div className="space-y-2 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#FED7AA] shrink-0" />
                <span>support@pakedu.app</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#FED7AA] shrink-0" />
                <span>Karachi &amp; Hyderabad Desk · Mon-Sat</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#FED7AA] shrink-0" />
                <span>Sindh &amp; Punjab Schools Network, Pakistan</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-emerald-300 mt-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Tenant-Isolated Firebase Cloud</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} PakEdu Portal. Built for Pakistani Schools &amp; Educators.</p>
          <div className="flex items-center gap-4">
            <Link to="/privacy-policy" className="hover:text-white transition">
              Privacy Policy
            </Link>
            <Link to="/terms-of-service" className="hover:text-white transition">
              Terms of Service
            </Link>
            <Link to="/blog" className="hover:text-white transition">
              Blog
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
