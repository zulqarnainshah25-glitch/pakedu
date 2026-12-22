import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useSms } from '../features/sms/context/SmsContext';

export const DashboardActivationGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, currentUserProfile, authLoading, isProfileLoading, smartRoute } = useAuth();
  const { activeSchool, students, teachers, classes, studentPortalLinks, parentStudentLinks } = useSms();

  // Check if all required data is loaded for the user's role
  const isDataReady = () => {
    // Still loading auth or profile
    if (authLoading || isProfileLoading) return false;
    
    // No user or profile
    if (!currentUser || !currentUserProfile) return false;
    
    const role = currentUserProfile.role;
    
    // Super admin - needs smartRoute
    if (role === 'super-admin') {
      return !!smartRoute;
    }
    
    // School admin/principal/teacher - need activeSchool if they are supposed to have one
    if (role === 'admin' || role === 'principal' || role === 'teacher') {
      // If they are 'none' status, they don't have a school yet, so they are ready
      if (currentUserProfile.status === 'none') return true;
      return !!activeSchool && !!activeSchool.id;
    }
    
    // Parent/Student - they are ready once profile is loaded
    // If they have a linked ID, the dashboard will wait for that data
    // If they don't, the dashboard will show the linking form
    if (role === 'parent' || role === 'student') {
      return true;
    }
    
    // General user - just need profile
    return true;
  };

  const ready = isDataReady();

  if (!ready) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-br from-[#7F1D1D] via-[#58181D] to-[#3F1014]">
        <div className="flex flex-col items-center gap-6">
          {/* School Logo/Brand */}
          <div className="relative">
            <div className="w-24 h-24 rounded-2xl bg-[#FFFDF9]/10 backdrop-blur-xl border border-[#FED7AA]/30 flex items-center justify-center">
              <svg className="w-12 h-12 text-[#FED7AA]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#C2410C] animate-pulse"></div>
          </div>
          
          {/* Loading Animation */}
          <div className="flex flex-col items-center gap-4">
            <div className="relative w-16 h-16">
              <div className="absolute inset-0 border-4 border-[#FED7AA]/20 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-transparent border-t-[#FED7AA] rounded-full animate-spin"></div>
              <div className="absolute inset-4 border-4 border-transparent border-t-[#C2410C] rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }} />
            </div>
            
            <div className="text-center">
              <h2 className="text-xl font-bold text-[#FAF8F5] mb-1">Activating Your Dashboard</h2>
              <p className="text-sm text-[#E7E0D4]/80">Loading profile, school & role data...</p>
            </div>
            
            {/* Progress Steps */}
            <div className="flex items-center gap-2 text-xs text-[#E7E0D4]/60">
              <span className="px-2 py-0.5 rounded bg-[#FFFDF9]/10">Auth</span>
              <span className="px-2 py-0.5 rounded bg-[#FFFDF9]/10">Profile</span>
              <span className="px-2 py-0.5 rounded bg-[#FFFDF9]/10">School</span>
              <span className="px-2 py-0.5 rounded bg-[#FFFDF9]/10">Role Data</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};