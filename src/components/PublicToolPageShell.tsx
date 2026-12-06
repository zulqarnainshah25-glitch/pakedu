import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookCheck,
  BookOpen,
  Briefcase,
  Calculator,
  FileSignature,
  FileSpreadsheet,
  LogIn,
  School,
  Sparkles,
} from 'lucide-react';
import { MarketingFooter, MarketingHeader } from './MarketingChrome';
import { SeoHead } from './SeoHead';
import {
  PUBLIC_TEACHER_TOOLS,
  type PublicToolIconKey,
} from '../data/publicTools';

interface PublicToolPageShellProps {
  title: string;
  description: string;
  canonicalPath: string;
  badge: string;
  isAuthenticated: boolean;
  defaultPortalPath: string;
  isSmsUser?: boolean;
  onGetStarted: () => void;
  onSignIn: () => void;
  onTryDemo: () => void;
  children: React.ReactNode;
}

export function renderPublicToolIcon(
  icon: PublicToolIconKey,
  className = 'w-5 h-5'
): React.ReactNode {
  switch (icon) {
    case 'book-open':
      return <BookOpen className={className} />;
    case 'calculator':
      return <Calculator className={className} />;
    case 'file-signature':
      return <FileSignature className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'book-check':
      return <BookCheck className={className} />;
    case 'file-spreadsheet':
      return <FileSpreadsheet className={className} />;
  }
}

export const PublicToolPageShell: React.FC<PublicToolPageShellProps> = ({
  title,
  description,
  canonicalPath,
  badge,
  isAuthenticated,
  defaultPortalPath,
  isSmsUser = false,
  onGetStarted,
  onSignIn,
  onTryDemo,
  children,
}) => {
  const location = useLocation();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF8F5] text-[#1C1917] app-shell-viewport">
      <SeoHead
        title={`${title} | PakEdu Public Tools`}
        description={description}
        canonicalPath={canonicalPath}
      />

      <div className="no-print print:hidden">
        <MarketingHeader
          isAuthenticated={isAuthenticated}
          defaultPortalPath={defaultPortalPath}
          onGetStarted={onGetStarted}
          onSignIn={onSignIn}
          onTryDemo={onTryDemo}
        />
      </div>

      {/* Sub-navigation bar with Back to Tools, Switcher Pills, and optional Sign In / Return to SMS */}
      <div className="no-print print:hidden bg-white border-b border-[#E7E0D4] shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <Link
                to="/#ai-tools"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFEA] border border-[#E7E0D4] text-xs font-bold text-[#1C1917] transition shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#7F1D1D]" />
                <span>All AI &amp; Teacher Tools</span>
              </Link>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] text-[10px] font-bold uppercase tracking-wider shrink-0">
                {badge}
              </span>
              <h1 className="text-sm sm:text-base font-extrabold text-[#0F172A] truncate">
                {title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAuthenticated && isSmsUser ? (
                <Link
                  to="/sms"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#2C1215] hover:bg-[#3F1014] text-[#FED7AA] text-xs font-bold transition shadow-2xs"
                >
                  <School className="w-3.5 h-3.5" />
                  <span>Return to School SMS</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : !isAuthenticated ? (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFEA] border border-[#E7E0D4] text-xs font-bold text-[#7F1D1D] transition cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>General User Sign In (Optional)</span>
                </button>
              ) : (
                <Link
                  to="/#ai-tools"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-xs font-bold text-[#7F1D1D] transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Explore Tools Hub</span>
                </Link>
              )}
            </div>
          </div>

          <nav
            aria-label="Public Teacher Tools Switcher"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {PUBLIC_TEACHER_TOOLS.map((tool) => {
              const isActive = location.pathname === tool.route;
              return (
                <Link
                  key={tool.id}
                  to={tool.route}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition shrink-0 ${
                    isActive
                      ? 'bg-[#7F1D1D] text-white shadow-2xs'
                      : 'bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[#57534E] hover:text-[#1C1917] border border-[#E7E0D4]'
                  }`}
                >
                  {renderPublicToolIcon(tool.icon, 'w-3.5 h-3.5 shrink-0')}
                  <span>{tool.shortTitle}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 app-content-container">
        {children}
      </main>

      <div className="no-print print:hidden">
        <MarketingFooter />
      </div>
    </div>
  );
};
