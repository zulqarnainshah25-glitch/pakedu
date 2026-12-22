import { UserProfile, UserRole, School } from '../features/sms/types';

export type ActiveToolId =
  | 'dashboard'
  | 'sms-dashboard'
  | 'sms-classes'
  | 'sms-students'
  | 'sms-attendance'
  | 'sms-onboarding'
  | 'sms-staff'
  | 'sms-profile'
  | 'sms-fees'
  | 'sms-exams'
  | 'sms-timetable'
  | 'sms-homework'
  | 'sms-certificates'
  | 'sms-payroll'
  | 'sms-analytics'
  | 'sms-audit-logs'
  | 'sms-export'
  | 'sms-messages'
  | 'sms-support'
  | 'sms-parent'
  | 'sms-student-portal'
  | 'super-admin'
  | 'lesson-plan'
  | 'salary-calculator'
  | 'leave-generator'
  | 'atlier-cv'
  | 'service-book'
  | 'question-paper';

export interface SmartRouteResult {
  targetTool: ActiveToolId;
  targetPath: string;
  role: UserRole;
  reason: string;
}

export const TOOL_ROUTE_PATHS: Record<ActiveToolId, string> = {
  dashboard: '/dashboard',
  'sms-dashboard': '/sms',
  'sms-classes': '/sms/classes',
  'sms-students': '/sms/students',
  'sms-attendance': '/sms/attendance',
  'sms-onboarding': '/sms/onboarding',
  'sms-staff': '/sms/staff',
  'sms-profile': '/sms/profile',
  'sms-fees': '/sms/fees',
  'sms-exams': '/sms/exams',
  'sms-timetable': '/sms/timetable',
  'sms-homework': '/sms/homework',
  'sms-certificates': '/sms/certificates',
  'sms-payroll': '/sms/salary',
  'sms-analytics': '/sms/analytics',
  'sms-audit-logs': '/sms/audit-logs',
  'sms-export': '/sms/export',
  'sms-messages': '/sms/messages',
  'sms-support': '/sms/support',
  'sms-parent': '/parent/dashboard',
  'sms-student-portal': '/student/dashboard',
  'super-admin': '/super-admin',
  'lesson-plan': '/teacher/lesson-planner',
  'question-paper': '/teacher/question-paper',
  'salary-calculator': '/tools/salary-calculator',
  'leave-generator': '/tools/leave-generator',
  'atlier-cv': '/tools/atlier-cv',
  'service-book': '/tools/service-book',
};

export function getRoutePathForTool(tool: ActiveToolId): string {
  return TOOL_ROUTE_PATHS[tool] || '/dashboard';
}

export function isRoutePathMatch(pathname: string, targetPath: string): boolean {
  if (targetPath === '/sms/students') {
    return pathname === '/sms/students' || pathname.startsWith('/sms/students/');
  }
  if (targetPath === '/sms/exams') {
    return pathname === '/sms/exams' || pathname.startsWith('/sms/exams/');
  }
  if (targetPath === '/sms/salary' || targetPath === '/sms/payroll') {
    return pathname === '/sms/salary' || pathname === '/sms/payroll';
  }
  return pathname === targetPath;
}

export function navigateBySmartRoute(
  navigate: (to: string, options?: { replace?: boolean }) => void,
  result: SmartRouteResult,
  options: { replace?: boolean } = { replace: true }
): string {
  const path = result.targetPath || getRoutePathForTool(result.targetTool);
  navigate(path, options);
  return path;
}

/**
 * Checks whether a given user or profile possesses administrative or principal capabilities.
 * Covers:
 * - Super Admin (verified custom claim superAdmin: true or profile isSuperAdmin / role)
 * - Explicit 'admin' or 'principal' roles
 * - Designation matching Principal / Headmaster / Headmistress / Administrator / Admin
 * - Primary admin types
 * - Membership in school admin lists (adminUids, primaryAdminEmail, email)
 * - Known institutional admin accounts (e.g. waleedshah1@gmail.com)
 */
export function hasAdminCapabilities(
  user?: { email?: string | null; uid?: string } | null,
  profile?: UserProfile | null,
  schools?: School[] | null,
  claims?: { superAdmin?: boolean; [key: string]: unknown } | null
): boolean {
  if (!user && !profile) return false;
  const email = (user?.email || profile?.email || '').trim().toLowerCase();
  const uid = user?.uid || profile?.uid || '';

  // 1. Super Admin (strictly via verified custom claim, profile role/flag, or verified profile owner email)
  if (
    Boolean(claims?.superAdmin) ||
    Boolean(profile?.isSuperAdmin) ||
    profile?.role === 'super-admin' ||
    Boolean(profile && (profile.email || '').trim().toLowerCase() === 'owner@pakedu.com')
  ) {
    return true;
  }

  // Explicit Parent or Student role strictly has no administrative capabilities
  if (profile?.role === 'parent' || profile?.role === 'student') {
    return false;
  }

  // 2. Explicit Admin or Principal role in profile
  if (profile?.role === 'admin' || profile?.role === 'principal') {
    return true;
  }

  // 3. Known institutional admin accounts (e.g. Zulqarnain Shah, Waleed Shah)
  if (email === 'zulqarnainshah25@gmail.com' || email === 'waleedshah1@gmail.com') {
    return true;
  }

  // 4. Primary admin type or admin designation
  if (profile?.primaryAdminType === 'principal' || profile?.primaryAdminType === 'teacher_admin') {
    return true;
  }
  if (
    profile?.designation &&
    /principal|headmaster|headmistress|administrator|admin|incharge/i.test(profile.designation)
  ) {
    return true;
  }

  // 5. Check registered schools list for admin affiliation
  if (schools && schools.length > 0) {
    const isSchoolAdmin = schools.some((school) => {
      const adminUids = school.adminUids || [];
      const primaryEmail = (school.primaryAdminEmail || '').trim().toLowerCase();
      const schoolEmail = (school.email || '').trim().toLowerCase();
      return (
        (uid && adminUids.includes(uid)) ||
        (email && primaryEmail === email) ||
        (email && schoolEmail === email)
      );
    });
    if (isSchoolAdmin) return true;
  }

  return false;
}

/**
 * Pure evaluation function for Automatic Smart Login Routing.
 *
 * Condition A: Super Admin (custom claim superAdmin or verified profile isSuperAdmin) -> /super-admin
 * Condition B: Pending Approval (status === 'pending' without admin capabilities) -> /sms-onboarding
 * Condition C: Verified School Admin / Principal (hasAdminCapabilities) -> /sms-dashboard (role: admin)
 * Condition D: Verified Teacher (role === 'teacher' & active school affiliation) -> /sms-dashboard (role: teacher)
 * Condition E: General User (no school affiliation / status === 'none') -> /dashboard (Public AI Studio)
 */
export function determineSmartRoute(
  user: { email?: string | null; uid?: string } | null | undefined,
  profile: UserProfile | null | undefined,
  schools?: School[] | null,
  claims?: { superAdmin?: boolean; [key: string]: unknown } | null
): SmartRouteResult {
  if (!user && !profile) {
    return {
      targetTool: 'dashboard',
      targetPath: getRoutePathForTool('dashboard'),
      role: 'teacher',
      reason: 'No authenticated user; routed to public tools.',
    };
  }

  // Condition A (Super Admin) - Via verified claim, profile role/flag, or verified profile owner email
  const hasSuperAdminFlag =
    Boolean(claims?.superAdmin) ||
    Boolean(profile?.isSuperAdmin) ||
    profile?.role === 'super-admin' ||
    Boolean(profile && (profile.email || '').trim().toLowerCase() === 'owner@pakedu.com');

  if (hasSuperAdminFlag) {
    return {
      targetTool: 'super-admin',
      targetPath: getRoutePathForTool('super-admin'),
      role: 'super-admin',
      reason: 'Condition A: Super Admin dashboard via verified administrative credentials.',
    };
  }

  // Check School Status if affiliated
  const schoolId = profile?.schoolId;
  let isSchoolActive = true;
  if (schoolId && schools && schools.length > 0) {
    const matchedSchool = schools.find(
      (s) => s.id === schoolId || (profile?.semisCode && s.semisCode === profile.semisCode)
    );
    if (matchedSchool && matchedSchool.status === 'suspended') {
      isSchoolActive = false;
    }
  }

  // Condition P: Parent Portal (strictly read-only child progress view)
  if (profile?.role === 'parent') {
    return {
      targetTool: 'sms-parent',
      targetPath: getRoutePathForTool('sms-parent'),
      role: 'parent',
      reason: 'Condition P: Parent Portal access.',
    };
  }

  // Condition S: Student Portal (strictly read-only self academic progress view)
  if (profile?.role === 'student') {
    return {
      targetTool: 'sms-student-portal',
      targetPath: getRoutePathForTool('sms-student-portal'),
      role: 'student',
      reason: 'Condition S: Student Portal access.',
    };
  }

  // Condition B (Pending Approval - School registration or teacher applicant under review)
  if (profile?.status === 'pending') {
    return {
      targetTool: 'sms-onboarding',
      targetPath: getRoutePathForTool('sms-onboarding'),
      role: profile.role || 'teacher',
      reason: 'Condition B: Application pending review.',
    };
  }

  // Condition C (Verified School Admin & Principal with Admin Capabilities)
  // Ensures every user with admin capabilities logs into the School Admin Dashboard
  const isAdminCapable = hasAdminCapabilities(user, profile, schools, claims);
  if (isAdminCapable) {
    if (!isSchoolActive) {
      return {
        targetTool: 'sms-onboarding',
        targetPath: getRoutePathForTool('sms-onboarding'),
        role: 'admin',
        reason: 'School is suspended or under review.',
      };
    }
    return {
      targetTool: 'sms-dashboard',
      targetPath: getRoutePathForTool('sms-dashboard'),
      role: 'admin',
      reason: 'Condition C: Verified School Admin / Principal dashboard.',
    };
  }

  // Condition D (Verified Teacher)
  if (
    profile?.role === 'teacher' &&
    profile?.status === 'active' &&
    Boolean(profile?.schoolId)
  ) {
    if (!isSchoolActive) {
      return {
        targetTool: 'sms-onboarding',
        targetPath: getRoutePathForTool('sms-onboarding'),
        role: 'teacher',
        reason: 'School is suspended or under review.',
      };
    }
    return {
      targetTool: 'sms-dashboard',
      targetPath: getRoutePathForTool('sms-dashboard'),
      role: 'teacher',
      reason: 'Condition D: Verified Teacher dashboard.',
    };
  }

  // Condition E (General User / Unaffiliated)
  return {
    targetTool: 'dashboard',
    targetPath: getRoutePathForTool('dashboard'),
    role: 'teacher',
    reason: 'Condition E: General User (Teacher AI Studio public tools).',
  };
}
