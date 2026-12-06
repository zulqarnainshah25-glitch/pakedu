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
  MessageCircle,
  Phone,
  MapPin,
} from 'lucide-react';
import {
  CONTACT_WHATSAPP_BASE_URL,
  CONTACT_WHATSAPP_DISPLAY,
} from '../utils/contactInquiry';

interface MarketingHeaderProps {
  isAuthenticated?: boolean;
  defaultPortalPath?: string;
  onGetStarted: () => void;
  onSignIn: () => void;
  onTryDemo?: () => void;
}

export function scrollToMarketingAnchor(hashId: string) {
  if (typeof document === 'undefined') return;
  const cleanId = hashId.replace(/^#/, '');
  if (!cleanId) return;
  const el = document.getElementById(cleanId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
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

  const navItems = [
    { label: 'SMS Features', to: '/#sms-features', hash: 'sms-features' },
    { label: 'AI Studio', to: '/#ai-studio', hash: 'ai-studio' },
    { label: 'Teacher Tools', to: '/#teacher-tools', hash: 'teacher-tools' },
    { label: 'Pricing', to: '/#pricing', hash: 'pricing' },
    { label: 'Blog & Guides', to: '/blog', hash: '' },
  ];

  const handleNavClick = (hash: string) => {
    setMobileMenuOpen(false);
    if (hash && isHomePage) {
      setTimeout(() => scrollToMarketingAnchor(hash), 20);
    }
  };

  return (
    <header className="marketing-topbar no-print print:hidden sticky top-0 z-40 bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-800 text-[#FAF8F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/#top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-2.5 group shrink-0">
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
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              onClick={() => handleNavClick(item.hash)}
              className={`text-xs font-semibold transition ${
                item.to === '/blog' && location.pathname.startsWith('/blog')
                  ? 'text-[#FED7AA]'
                  : item.hash && location.hash === `#${item.hash}`
                  ? 'text-[#FED7AA]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          ))}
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
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => handleNavClick(item.hash)}
                className={`px-3 py-2 rounded-lg text-sm font-semibold hover:bg-slate-800 ${
                  item.to === '/blog' ? 'text-[#FED7AA]' : 'text-slate-200'
                }`}
              >
                {item.label}
              </Link>
            ))}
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
  const location = useLocation();
  const isHomePage = location.pathname === '/' || location.pathname === '/home';

  const handleAnchorLink = (hashId: string) => {
    if (isHomePage) {
      setTimeout(() => scrollToMarketingAnchor(hashId), 20);
    }
  };

  return (
    <footer className="no-print print:hidden bg-[#0F172A] text-slate-300 border-t border-slate-800">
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
            <p className="text-xs text-slate-300 leading-relaxed">
              Modern School Management System, Sindh STBB &amp; Punjab PTB AI Teacher Studio,
              BPS Payroll &amp; Leave Tools, and Parent-Student Portal for Pakistani schools.
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">Platform</h3>
            <ul className="space-y-1.5 text-xs">
              <li>
                <Link
                  to="/#sms-features"
                  onClick={() => handleAnchorLink('sms-features')}
                  className="hover:text-white transition"
                >
                  SMS Features
                </Link>
              </li>
              <li>
                <Link
                  to="/#ai-studio"
                  onClick={() => handleAnchorLink('ai-studio')}
                  className="hover:text-white transition flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3 text-[#FED7AA]" />
                  <span>AI Studio</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/#teacher-tools"
                  onClick={() => handleAnchorLink('teacher-tools')}
                  className="hover:text-white transition"
                >
                  Teacher Tools
                </Link>
              </li>
              <li>
                <Link
                  to="/#pricing"
                  onClick={() => handleAnchorLink('pricing')}
                  className="hover:text-white transition"
                >
                  Pricing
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
                  <span>Blog</span>
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition">
                  About
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition">
                  Contact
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
                <span>support.pakedu@gmail.com</span>
              </div>
              <a
                href={CONTACT_WHATSAPP_BASE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-emerald-300 hover:text-emerald-200 transition"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>WhatsApp: {CONTACT_WHATSAPP_DISPLAY}</span>
              </a>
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
            <Link to="/about" className="hover:text-white transition">
              About
            </Link>
            <Link to="/contact" className="hover:text-white transition">
              Contact
            </Link>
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
