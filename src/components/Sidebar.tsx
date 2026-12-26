import React, { useState, useMemo, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  SchoolIcon,
  GraduationCap,
  Users,
  CalendarCheck2,
  Award,
  CalendarDays,
  BookOpen,
  FileBadge2,
  UserCheck,
  Receipt,
  Banknote,
  BarChart3,
  ScrollText,
  FolderArchive,
  MessageSquare,
  LifeBuoy,
  Building,
  TrendingUp,
  ShieldAlert,
  Megaphone,
  Crown,
  CalendarClock,
  Wallet,
  Download,
  ChevronRight,
  ChevronDown,
  Bell,
  Lock,
  Sparkles,
  ExternalLink,
  GraduationCap as StudentIcon,
  BookOpen as HomeworkIcon,
  KeyRound,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSms } from '../features/sms/context/SmsContext';
import { useAuth } from '../context/AuthContext';
import { isRoutePathMatch } from '../utils/smartRouting';
import { PORTAL_VERSION } from '../utils/appVersion';

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  badge?: string;
  badgeClassName?: string;
  description?: string;
}

interface NavSection {
  id: string;
  label: string;
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
  children: NavItem[];
  roles: string[]; // Which roles can see this section
  defaultExpanded?: boolean;
}

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  mobileMenuOpen,
  setMobileMenuOpen,
}) => {
  const {
    userRole,
    isSuperAdmin,
    isImpersonating,
    canCollectFee,
    canAccessSalaryPayroll,
    activeSchool,
    pendingJoinRequests,
    unreadChatCount,
    unreadSupportTicketsCount,
    billingRevenueMetrics,
    pendingBillingPaymentsCount,
  } = useSms();

  const { currentUserProfile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());

  // Build navigation sections dynamically based on context values
  const navSections = useMemo<NavSection[]>(() => [
    // ===== ADMIN / PRINCIPAL SECTIONS =====
    {
      id: 'command-center',
      label: 'SMS Command Center',
      icon: <SchoolIcon className="w-4 h-4" />,
      iconColor: 'text-[#FED7AA]',
      iconBg: 'bg-[#7F1D1D]/20',
      roles: ['admin', 'principal', 'teacher'],
      defaultExpanded: true,
      children: [
        {
          label: userRole === 'teacher' ? 'My Dashboard' : 'SMS Command Center',
          path: '/sms',
          icon: <SchoolIcon className="w-4 h-4" />,
          description: userRole === 'teacher' ? 'Teaching Overview & Schedule' : 'School Admin & Overview',
        },
        {
          label: 'Analytics',
          path: '/sms/analytics',
          icon: <BarChart3 className="w-4 h-4" />,
          description: 'Charts & Custom Reports',
          badge: 'Admin',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        },
        {
          label: 'Data Export',
          path: '/sms/export',
          icon: <FolderArchive className="w-4 h-4" />,
          description: 'CSV, Excel & ZIP Backups',
          badge: 'Admin',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        },
        {
          label: 'Audit Logs',
          path: '/sms/audit-logs',
          icon: <ScrollText className="w-4 h-4" />,
          description: 'Immutable Security Trail',
          badge: 'Admin',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        },
      ],
    },
    {
      id: 'academics',
      label: 'Academics',
      icon: <GraduationCap className="w-4 h-4" />,
      iconColor: 'text-[#FDBA74]',
      iconBg: 'bg-[#C2410C]/20',
      roles: ['admin', 'principal', 'teacher'],
      children: [
        {
          label: userRole === 'teacher' ? 'My Classes' : 'Classes & Sections',
          path: '/sms/classes',
          icon: <GraduationCap className="w-4 h-4" />,
          description: userRole === 'admin' ? 'Manage KG–12 & Incharges' : 'Assigned Sections & Subjects',
          badge: userRole === 'admin' ? 'Admin' : 'Assigned',
          badgeClassName: userRole === 'admin' ? 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
        },
        {
          label: userRole === 'teacher' ? 'My Students' : 'Student Register (SIS)',
          path: '/sms/students',
          icon: <Users className="w-4 h-4" />,
          description: userRole === 'teacher' ? 'Assigned Class Students' : 'GR Admissions & B-Form',
          badge: userRole === 'teacher' ? 'Roster' : 'Active',
          badgeClassName: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
        },
        {
          label: 'Exams & Results',
          path: '/sms/exams',
          icon: <Award className="w-4 h-4" />,
          description: userRole === 'teacher' ? 'Marks Entry & Report Cards' : 'Exam Setup, Marks & PDF Cards',
          badge: userRole === 'teacher' ? 'Marks' : 'Results',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        },
        {
          label: 'Timetable & Routine',
          path: '/sms/timetable',
          icon: <CalendarDays className="w-4 h-4" />,
          description: userRole === 'admin' ? 'Build Period Schedule' : 'Class Period Routine',
          badge: 'Routine',
          badgeClassName: 'bg-[#C2410C]/20 text-[#FED7AA] border border-[#C2410C]/30',
        },
        {
          label: 'Homework & Diary',
          path: '/sms/homework',
          icon: <BookOpen className="w-4 h-4" />,
          description: 'Daily Subject Assignments',
          badge: 'Diary',
          badgeClassName: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
        },
      ],
    },
    {
      id: 'attendance-daily',
      label: 'Attendance & Daily',
      icon: <CalendarCheck2 className="w-4 h-4" />,
      iconColor: 'text-emerald-400',
      iconBg: 'bg-emerald-500/20',
      roles: ['admin', 'principal', 'teacher'],
      children: [
        {
          label: userRole === 'teacher' ? 'Take Attendance' : 'Daily Attendance',
          path: '/sms/attendance',
          icon: <CalendarCheck2 className="w-4 h-4" />,
          description: userRole === 'teacher' ? 'Daily Section Register' : 'Roll Call & A4 Register',
          badge: userRole === 'teacher' ? 'Roll Call' : 'Active',
          badgeClassName: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
        },
        ...(userRole === 'admin' ? [
          {
            label: 'Certificates (TC / CC)',
            path: '/sms/certificates',
            icon: <FileBadge2 className="w-4 h-4" />,
            description: 'Transfer & Character A4',
            badge: 'Admin',
            badgeClassName: 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
          },
        ] : []),
        ...(userRole === 'admin' ? [
          {
            label: 'Faculty & Requests',
            path: '/sms/staff',
            icon: <UserCheck className="w-4 h-4" />,
            description: 'Incharges & Approvals',
            badge: pendingJoinRequests.length > 0 ? `${pendingJoinRequests.length} Pending` : 'Admin',
            badgeClassName: pendingJoinRequests.length > 0
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse'
              : 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
          },
        ] : []),
      ],
    },
    {
      id: 'finance',
      label: 'Finance',
      icon: <Banknote className="w-4 h-4" />,
      iconColor: 'text-[#FDBA74]',
      iconBg: 'bg-[#C2410C]/20',
      roles: ['admin', 'principal'],
      children: [
        ...(canCollectFee ? [{
          label: 'Fee Management',
          path: '/sms/fees',
          icon: <Receipt className="w-4 h-4" />,
          description: 'Structure, Vouchers & Reports',
          badge: userRole === 'admin' ? 'Accounts' : 'Incharge',
          badgeClassName: userRole === 'admin'
            ? 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30'
            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
        }] : []),
        ...(canAccessSalaryPayroll ? [{
          label: 'Salary & Payroll',
          path: '/sms/salary',
          icon: <Banknote className="w-4 h-4" />,
          description: 'Structures, Payslips & History',
          badge: 'Admin',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        }] : []),
        ...(userRole === 'admin' ? [{
          label: 'Billing / Subscription',
          path: '/sms/onboarding',
          icon: <Crown className="w-4 h-4" />,
          description: 'Plans, Trials & Renewals',
          badge: 'Admin',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        }] : []),
      ],
    },
    {
      id: 'communication',
      label: 'Communication',
      icon: <MessageSquare className="w-4 h-4" />,
      iconColor: 'text-[#FED7AA]',
      iconBg: 'bg-[#7F1D1D]/20',
      roles: ['admin', 'principal', 'teacher'],
      children: [
        {
          label: 'Messages & Chat',
          path: '/sms/messages',
          icon: <MessageSquare className="w-4 h-4" />,
          description: userRole === 'teacher' ? 'Admin & Class Parents' : 'Faculty & Parents Inbox',
          badge: unreadChatCount > 0 ? unreadChatCount.toString() : undefined,
          badgeClassName: 'bg-[#C2410C] text-white',
        },
        {
          label: 'Support Tickets',
          path: '/sms/support',
          icon: <LifeBuoy className="w-4 h-4" />,
          description: 'School Help Desk Queue',
          badge: unreadSupportTicketsCount > 0 ? unreadSupportTicketsCount.toString() : 'Support',
          badgeClassName: unreadSupportTicketsCount > 0
            ? 'bg-amber-400 text-[#1C1917]'
            : 'bg-[#C2410C]/20 text-[#FED7AA] border border-[#C2410C]/30',
        },
        {
          label: 'Password Resets',
          path: '/super-admin?tab=password-resets',
          icon: <KeyRound className="w-4 h-4" />,
          description: 'Manual Portal Access Recovery',
          badge: 'Auth',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        },
        {
          label: 'Notifications',
          path: '/sms/notifications',
          icon: <Bell className="w-4 h-4" />,
          description: 'Notice Board & Alerts',
          badge: 'Live',
          badgeClassName: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
        },
      ],
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Building className="w-4 h-4" />,
      iconColor: 'text-[#FED7AA]',
      iconBg: 'bg-[#7F1D1D]/20',
      roles: ['admin', 'principal', 'teacher'],
      children: [
        {
          label: 'My School Profile',
          path: '/sms/profile',
          icon: <UserCheck className="w-4 h-4" />,
          description: 'School Info, SEMIS, Contacts',
          badge: 'Profile',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        },
        {
          label: 'Switch / Add School',
          path: '/sms/onboarding',
          icon: <ExternalLink className="w-4 h-4" />,
          description: 'Change or Register School',
          badge: 'Switch',
          badgeClassName: 'bg-[#C2410C]/20 text-[#FED7AA] border border-[#C2410C]/30',
        },
      ],
    },

    // ===== PARENT PORTAL SECTIONS =====
    {
      id: 'parent-portal',
      label: 'Parent Portal',
      icon: <Users className="w-4 h-4" />,
      iconColor: 'text-emerald-400',
      iconBg: 'bg-emerald-500/20',
      roles: ['parent'],
      defaultExpanded: true,
      children: [
        {
          label: 'Child Progress Portal',
          path: '/parent/dashboard',
          icon: <Home className="w-4 h-4" />,
          description: 'Overview: Attendance, Fees & Results',
        },
        {
          label: 'Attendance',
          path: '/parent/dashboard?tab=attendance',
          icon: <CalendarCheck2 className="w-4 h-4" />,
          description: 'Daily & Monthly Attendance',
        },
        {
          label: 'Fees',
          path: '/parent/dashboard?tab=fees',
          icon: <Receipt className="w-4 h-4" />,
          description: 'Fee Ledger & Vouchers',
        },
        {
          label: 'Exams & Results',
          path: '/parent/dashboard?tab=results',
          icon: <Award className="w-4 h-4" />,
          description: 'Published Report Cards (PDF)',
        },
        {
          label: 'Messages Teachers',
          path: '/sms/messages',
          icon: <MessageSquare className="w-4 h-4" />,
          description: 'Direct Chat with Faculty',
          badge: unreadChatCount > 0 ? unreadChatCount.toString() : undefined,
          badgeClassName: 'bg-[#C2410C] text-white',
        },
      ],
    },

    // ===== STUDENT PORTAL SECTIONS =====
    {
      id: 'student-portal',
      label: 'Student Portal',
      icon: <StudentIcon className="w-4 h-4" />,
      iconColor: 'text-[#FDBA74]',
      iconBg: 'bg-[#C2410C]/20',
      roles: ['student'],
      defaultExpanded: true,
      children: [
        {
          label: 'My Student Portal',
          path: '/student/dashboard',
          icon: <Home className="w-4 h-4" />,
          description: 'Overview: Attendance, Homework & Results',
        },
        {
          label: 'Attendance',
          path: '/student/dashboard?tab=attendance',
          icon: <CalendarCheck2 className="w-4 h-4" />,
          description: 'Daily & Monthly Attendance',
        },
        {
          label: 'Homework',
          path: '/student/dashboard?tab=homework',
          icon: <HomeworkIcon className="w-4 h-4" />,
          description: 'Daily Assignments & Due Dates',
        },
        {
          label: 'Timetable',
          path: '/student/dashboard?tab=timetable',
          icon: <CalendarDays className="w-4 h-4" />,
          description: 'Class Period Routine',
        },
        {
          label: 'Results',
          path: '/student/dashboard?tab=results',
          icon: <Award className="w-4 h-4" />,
          description: 'Published Exam Report Cards',
        },
        {
          label: 'Fees',
          path: '/student/dashboard?tab=fees',
          icon: <Receipt className="w-4 h-4" />,
          description: 'Fee Status (Read-Only)',
        },
      ],
    },

    // ===== SUPER ADMIN SECTIONS =====
    {
      id: 'super-admin',
      label: 'Platform Governance',
      icon: <ShieldAlert className="w-4 h-4" />,
      iconColor: 'text-rose-400',
      iconBg: 'bg-rose-500/20',
      roles: ['super-admin'],
      defaultExpanded: true,
      children: [
        {
          label: 'Platform Overview',
          path: '/super-admin',
          icon: <TrendingUp className="w-4 h-4" />,
          description: 'Analytics & System KPIs',
        },
        {
          label: 'Super Admin Fleet',
          path: '/super-admin',
          icon: <ShieldAlert className="w-4 h-4" />,
          description: 'Schools Directory & Approvals',
          badge: 'Root',
          badgeClassName: 'bg-rose-500/20 text-rose-300 border border-rose-500/40',
        },
        {
          label: 'Notice Board',
          path: '/super-admin',
          icon: <Megaphone className="w-4 h-4" />,
          description: 'Global Announcements',
        },
        {
          label: 'Plans Setup',
          path: '/super-admin',
          icon: <Crown className="w-4 h-4" />,
          description: 'Pricing & Quotas',
        },
        {
          label: 'Subscriptions',
          path: '/super-admin',
          icon: <CalendarClock className="w-4 h-4" />,
          description: 'Trials & Renewals',
        },
        {
          label: 'Revenue & Billing',
          path: '/super-admin',
          icon: <Wallet className="w-4 h-4" />,
          description: `PKR ${billingRevenueMetrics?.totalRevenuePkr?.toLocaleString() || 0}`,
        },
        {
          label: 'Blog & SEO CMS',
          path: '/super-admin',
          icon: <BookOpen className="w-4 h-4" />,
          description: 'Manage /blog Articles',
        },
        {
          label: 'Salary & Payroll',
          path: '/sms/salary',
          icon: <Banknote className="w-4 h-4" />,
          description: 'Structures, Payslips & History',
          badge: 'Payroll',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        },
        {
          label: 'Analytics',
          path: '/sms/analytics',
          icon: <BarChart3 className="w-4 h-4" />,
          description: 'Multi-School Charts & Insights',
          badge: 'Live',
          badgeClassName: 'bg-[#C2410C]/20 text-[#FED7AA] border border-[#C2410C]/30',
        },
        {
          label: 'Audit Logs',
          path: '/sms/audit-logs',
          icon: <ScrollText className="w-4 h-4" />,
          description: 'Compliance & Retention',
          badge: 'Security',
          badgeClassName: 'bg-rose-500/20 text-rose-300 border border-rose-500/30',
        },
        {
          label: 'Data Export',
          path: '/sms/export',
          icon: <FolderArchive className="w-4 h-4" />,
          description: 'School Backup & Archives',
          badge: 'Backup',
          badgeClassName: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
        },
        {
          label: 'Support Tickets',
          path: '/sms/support',
          icon: <LifeBuoy className="w-4 h-4" />,
          description: 'School Help Desk Queue',
          badge: unreadSupportTicketsCount > 0 ? unreadSupportTicketsCount.toString() : 'Support',
          badgeClassName: unreadSupportTicketsCount > 0
            ? 'bg-amber-400 text-[#1C1917]'
            : 'bg-[#C2410C]/20 text-[#FED7AA] border border-[#C2410C]/30',
        },
        {
          label: 'Password Resets',
          path: '/super-admin?tab=password-resets',
          icon: <KeyRound className="w-4 h-4" />,
          description: 'Manual Portal Access Recovery',
          badge: 'Auth',
          badgeClassName: 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30',
        },
      ],
    },
  ], [
    userRole,
    canCollectFee,
    canAccessSalaryPayroll,
    pendingJoinRequests.length,
    unreadChatCount,
    unreadSupportTicketsCount,
    billingRevenueMetrics?.totalRevenuePkr,
    pendingBillingPaymentsCount,
  ]);

  // Initialize expanded sections based on defaultExpanded and current route
  useEffect(() => {
    const initialExpanded = new Set<string>();
    navSections.forEach(section => {
      if (section.defaultExpanded) {
        initialExpanded.add(section.id);
      }
      // Auto-expand if any child is active
      const hasActiveChild = section.children.some(child => isRoutePathMatch(location.pathname, child.path));
      if (hasActiveChild) {
        initialExpanded.add(section.id);
      }
    });
    setExpandedSections(initialExpanded);
  }, [location.pathname, navSections]);

  const isSectionVisible = (section: NavSection): boolean => {
    if (section.roles.includes('super-admin')) {
      return isSuperAdmin && !isImpersonating;
    }
    if (section.roles.includes('parent')) {
      return userRole === 'parent' || currentUserProfile?.role === 'parent';
    }
    if (section.roles.includes('student')) {
      return userRole === 'student' || currentUserProfile?.role === 'student';
    }
    if (section.roles.includes('admin') || section.roles.includes('principal') || section.roles.includes('teacher')) {
      return userRole === 'admin' || userRole === 'principal' || userRole === 'teacher' ||
        currentUserProfile?.role === 'admin' || currentUserProfile?.role === 'principal' || currentUserProfile?.role === 'teacher';
    }
    return false;
  };

  const isRouteActive = (targetPath: string) => isRoutePathMatch(location.pathname, targetPath);

  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  const visibleSections = navSections.filter(isSectionVisible);

  if (!isOpen && !mobileMenuOpen) return null;

  return (
    <aside
      className={`app-sidebar no-print fixed inset-y-0 left-0 z-[65] w-[82vw] max-w-[320px] h-[100dvh] max-h-[100dvh] overflow-y-auto overflow-x-hidden bg-[#2C1215] border-r border-[rgba(255,253,249,0.10)] text-[#FAF8F5] flex flex-col justify-between transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:z-30 lg:translate-x-0 lg:w-72 shrink-0 shadow-xl ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
    >
      <div className="flex-1 min-h-0 min-w-0 pt-[env(safe-area-inset-top)] overflow-y-auto overflow-x-hidden">
        {/* Sidebar Brand Header */}
        <div className="px-3 py-4 border-b border-[rgba(255,253,249,0.10)] flex items-center justify-between gap-2">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2.5 flex-1 min-w-0 pr-2 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#C2410C] text-[#FFFDF9] flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
              <GraduationCap className="w-5 h-5 text-[#FFFDF9]" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-lg font-bold tracking-tight text-[#FAF8F5] leading-none block truncate">
                PakEdu
              </span>
              <span className="text-[11px] text-[#D6CCC2] block mt-1 truncate">
                Sindh SELD Portal
              </span>
            </div>
            <span className="shrink-0 ml-auto text-[10px] px-1.5 py-0.5 rounded font-semibold tracking-wider uppercase bg-[#C2410C]/25 text-[#FED7AA] border border-[#C2410C]/40">
              ENTERPRISE
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-2 rounded-lg text-[#D6CCC2] hover:text-white hover:bg-[rgba(255,253,249,0.08)] cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Sections */}
        <div className="px-3 py-3 space-y-1 overflow-x-hidden">
          {visibleSections.map((section) => (
            <motion.div
              key={section.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
            >
              {/* Section Header */}
              <button
                type="button"
                onClick={() => toggleSection(section.id)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer group"
                style={{
                  backgroundColor: expandedSections.has(section.id)
                    ? 'rgba(255, 253, 249, 0.05)'
                    : 'transparent',
                }}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0 pr-2">
                  <div className={`${section.iconBg} ${section.iconColor} flex items-center justify-center w-7 h-7 rounded-lg shrink-0`}>
                    {section.icon}
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#FED7AA] truncate">
                    {section.label}
                  </span>
                </div>
                <motion.div
                  animate={{ rotate: expandedSections.has(section.id) ? 90 : 0 }}
                  transition={{ duration: 0.2, ease: 'easeInOut' }}
                  className="shrink-0 text-[#D6CCC2]/75 group-hover:text-white"
                >
                  <ChevronRight className="w-4 h-4" />
                </motion.div>
              </button>

              {/* Section Children - Expandable */}
              <AnimatePresence>
                {expandedSections.has(section.id) && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="mt-1 ml-10 space-y-0.5 pl-2 border-l border-[rgba(255,253,249,0.08)]"
                  >
                    {section.children.map((child) => {
                      const isActive = isRouteActive(child.path);
                      return (
                        <Link
                          key={child.path}
                          to={child.path}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`w-full flex items-center justify-between gap-2 py-2.5 pr-2.5 min-h-[44px] rounded-xl text-left text-sm transition-all cursor-pointer ${isActive
                            ? 'bg-[#C2410C] text-[#FFFDF9] font-semibold shadow-xs border-l-[3px] border-[#FED7AA] pl-2.5'
                            : 'text-[#D6CCC2] hover:text-[#FAF8F5] hover:bg-[rgba(255,253,249,0.08)] pl-3'
                            }`}
                        >
                          <div className="flex items-center gap-2.5 flex-1 min-w-0 pr-2">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isActive ? 'bg-[#FED7AA]/20' : 'bg-transparent'
                              }`}>
                              <span className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FED7AA]' : 'text-[#D6CCC2]/75'}`}>
                                {child.icon}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="block truncate">{child.label}</span>
                              {child.description && (
                                <span className="text-[11px] block truncate text-[#D6CCC2]/75">
                                  {child.description}
                                </span>
                              )}
                            </div>
                          </div>
                          {child.badge && (
                            <span className={`shrink-0 ml-auto text-[10px] px-1.5 py-0.5 rounded font-semibold tracking-wider uppercase ${child.badgeClassName || 'bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30'}`}>
                              {child.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>

        {/* School Context Card for Verified Users */}
        {(userRole === 'admin' || userRole === 'principal' || userRole === 'teacher') && activeSchool && !isSuperAdmin && (
          <div className="mb-4 mx-3 p-3 rounded-xl bg-[#3F1014]/90 border border-[#7F1D1D]/30 text-xs overflow-hidden">
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#FED7AA] font-bold uppercase tracking-wider mb-1.5">
              <span className="flex items-center gap-1.5 flex-1 min-w-0 pr-2 truncate">
                <Building className="w-3.5 h-3.5 text-[#FED7AA] shrink-0" />
                <span className="truncate">School Workspace</span>
              </span>
              <span className="shrink-0 ml-auto text-[10px] px-1.5 py-0.5 rounded font-semibold tracking-wider font-mono bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30">
                {activeSchool?.semisCode || 'SEMIS'}
              </span>
            </div>
            <div className="font-semibold text-white truncate text-xs" title={activeSchool?.name}>
              {activeSchool?.name || 'Govt. High School'}
            </div>
            <div className="mt-2 pt-2 border-t border-[rgba(255,253,249,0.10)] flex items-center justify-between gap-2 text-[11px]">
              <span className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded font-semibold tracking-wider uppercase ${userRole === 'admin' ? 'bg-[#7F1D1D]/20 text-[#FED7AA]' : 'bg-emerald-500/20 text-emerald-300'
                }`}>
                {userRole === 'admin' ? '👑 School Admin' : '🧑‍🏫 Faculty'}
              </span>
              <Link
                to="/sms/onboarding"
                onClick={() => setMobileMenuOpen(false)}
                className="shrink-0 ml-auto text-[#FED7AA] hover:text-[#FAF8F5] font-semibold hover:underline cursor-pointer"
              >
                Switch School
              </Link>
            </div>
          </div>
        )}

        {/* Read-Only Badge for Parent/Student */}
        {(userRole === 'parent' || userRole === 'student') && activeSchool && (
          <div className="mb-4 mx-3 p-3 rounded-xl bg-[#3F1014]/90 border border-[#7F1D1D]/30 text-xs overflow-hidden">
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#FED7AA] font-bold uppercase tracking-wider mb-1.5">
              <span className="flex items-center gap-1.5 flex-1 min-w-0 pr-2 truncate">
                <Building className="w-3.5 h-3.5 text-[#FED7AA] shrink-0" />
                <span className="truncate">School Workspace</span>
              </span>
              <span className="shrink-0 ml-auto text-[10px] px-1.5 py-0.5 rounded font-semibold tracking-wider font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                READ-ONLY
              </span>
            </div>
            <div className="font-semibold text-white truncate text-xs" title={activeSchool?.name}>
              {activeSchool?.name || 'School Portal'}
            </div>
            <div className="mt-2 pt-2 border-t border-[rgba(255,253,249,0.10)] text-[11px]">
              Connected as {userRole === 'parent' ? 'Parent' : 'Student'}
            </div>
          </div>
        )}

        {/* Impersonation Badge */}
        {isSuperAdmin && isImpersonating && activeSchool && (
          <div className="mb-4 mx-3 p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs overflow-hidden">
            <div className="text-[10px] text-amber-300 font-bold uppercase tracking-wider mb-1">
              Read-Only School View
            </div>
            <div className="font-semibold text-white truncate">{activeSchool?.name}</div>
            <div className="text-[11px] text-amber-200/80 mt-0.5 truncate">SEMIS {activeSchool?.semisCode}</div>
          </div>
        )}
      </div>

      {/* Sidebar Footer - Version & Links */}
      <div className="p-3 border-t border-[rgba(255,253,249,0.10)]">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#D6CCC2]/75">
          <span>v{PORTAL_VERSION}</span>
          <Link to="/changelog" className="hover:text-white" onClick={() => setMobileMenuOpen(false)}>Changelog</Link>
        </div>
      </div>
    </aside>
  );
};