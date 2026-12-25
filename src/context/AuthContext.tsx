import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth } from '../firebase';
import { UserProfile, UserRole, School } from '../features/sms/types';
import {
  fetchUserProfileFromFirestore,
  saveUserProfileToFirestore,
  fetchSchoolsFromFirestore,
  saveAuditLogToFirestore,
} from '../features/sms/services/smsFirestoreService';
import { buildAuditLogEntry } from '../features/sms/utils/auditLogHelpers';
import {
  determineSmartRoute,
  hasAdminCapabilities,
  SmartRouteResult,
  ActiveToolId,
} from '../utils/smartRouting';
import {
  getPostLoginRedirectPath,
  consumePostLoginRedirectPath,
  clearPostLoginRedirectPath,
} from '../components/ProtectedRoute';
import { logger } from '../utils/logger';

export { determineSmartRoute, hasAdminCapabilities };
export type { SmartRouteResult, ActiveToolId };

export interface SuperAdminSyncStatus {
  hasCustomClaim: boolean;
  hasFirestoreRole: boolean;
  syncState: 'not_applicable' | 'synced' | 'syncing' | 'missing_claim';
  diagnosticMessage?: string;
  lastError?: string;
}

export interface AuthContextType {
  currentUser: User | null;
  currentUserProfile: UserProfile | null;
  authLoading: boolean;
  isProfileLoading: boolean;
  smartRoute: SmartRouteResult | null;
  postLoginRedirectPath: string | null;
  superAdminSyncStatus: SuperAdminSyncStatus;
  authError?: string;
  retrySuperAdminSync: () => Promise<boolean>;
  consumePostLoginRedirect: () => string | null;
  determineSmartRoute: typeof determineSmartRoute;
  refreshUserProfile: () => Promise<UserProfile | null>;
  setCurrentUserProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

let authSignupTransactionInFlight = false;
export function setAuthSignupTransactionInFlight(inFlight: boolean) {
  authSignupTransactionInFlight = inFlight;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('sms_current_user_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authLoading, setAuthLoading] = useState(true);
  const [smartRoute, setSmartRoute] = useState<SmartRouteResult | null>(null);
  const [postLoginRedirectPath, setPostLoginRedirectPath] = useState<string | null>(() =>
    getPostLoginRedirectPath()
  );
  const [superAdminSyncStatus, setSuperAdminSyncStatus] = useState<SuperAdminSyncStatus>({
    hasCustomClaim: false,
    hasFirestoreRole: false,
    syncState: 'not_applicable',
  });
  const [authError, setAuthError] = useState<string | undefined>();
  const [isProfileLoading, setIsProfileLoading] = useState(false);

  const requestSuperAdminBootstrap = useCallback(
    async (user: User): Promise<{ ok: boolean; error?: string }> => {
      try {
        const idToken = await user.getIdToken();
        const response = await fetch('/api/system?action=bootstrap-super-admin', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            action: 'bootstrap-super-admin',
            fullName: user.displayName || 'Portal Super Administrator',
          }),
        });
        const rawText = await response.text();
        let data: any = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          data = {};
        }
        if (!response.ok || !data?.bootstrapped) {
          const detailParts = [
            data?.error ||
              (rawText && !rawText.trim().startsWith('<')
                ? rawText.trim().slice(0, 220)
                : `Serverless claim bootstrap returned HTTP ${response.status}.`),
          ];
          if (data?.stage) detailParts.push(`stage=${data.stage}`);
          if (data?.diagnostics?.credentialSource) {
            detailParts.push(`cred=${data.diagnostics.credentialSource}`);
          }
          if (data?.diagnostics?.keyShape && data.diagnostics.credentialSource !== 'missing') {
            detailParts.push(
              `pem(begin=${Boolean(data.diagnostics.keyShape.hasBeginMarker)},end=${Boolean(data.diagnostics.keyShape.hasEndMarker)},lines=${data.diagnostics.keyShape.lineCount ?? 0})`
            );
          }
          return {
            ok: false,
            error: detailParts.join(' · '),
          };
        }
        await user.getIdToken(true);
        return { ok: true };
      } catch (err: any) {
        return {
          ok: false,
          error:
            err?.message || 'Unable to reach /api/system?action=bootstrap-super-admin endpoint.',
        };
      }
    },
    []
  );

  const consumePostLoginRedirect = useCallback(() => {
    const saved = consumePostLoginRedirectPath();
    setPostLoginRedirectPath(null);
    return saved;
  }, []);

  const fetchProfileAndCalculateRoute = useCallback(async (user: User | null): Promise<UserProfile | null> => {
    if (!user) {
      setCurrentUser(null);
      setCurrentUserProfile(null);
      setSmartRoute(null);
      setSuperAdminSyncStatus({
        hasCustomClaim: false,
        hasFirestoreRole: false,
        syncState: 'not_applicable',
      });
      try {
        localStorage.removeItem('sms_current_user_profile');
        localStorage.removeItem('sms_user_role');
        localStorage.removeItem('demo_user_session');
        localStorage.removeItem('pakedu_seld_demo_session_v1');
        sessionStorage.removeItem('pakedu_active_tool');
        sessionStorage.removeItem('pakedu_signup_sms_role');
      } catch {
        // Ignore storage errors
      }
      setAuthLoading(false);
      return null;
    }

    setCurrentUser(user);
    setCurrentUserProfile((prev) => (prev && prev.uid === user.uid ? prev : null));
    setSmartRoute((prev) => (prev && currentUser?.uid === user.uid ? prev : null));
    setIsProfileLoading(true);
    try {
      // Read Firebase token claims (superAdmin custom claim)
      let tokenResult = await user.getIdTokenResult();
      const userEmail = (user.email || '').trim().toLowerCase();
      let hasTokenSuperAdminClaim = Boolean(
        tokenResult.claims.superAdmin || tokenResult.claims.role === 'super-admin'
      );
      const isOwner = userEmail === 'owner@pakedu.com';
      // Demo fallback sessions (localStorage) must NEVER receive Super Admin privileges
      let isDemoFallback = false;
      try {
        const rawDemoSession = localStorage.getItem('demo_user_session');
        if (rawDemoSession) {
          const parsedDemoSession = JSON.parse(rawDemoSession);
          isDemoFallback = Boolean(parsedDemoSession?.isDemoFallback);
        }
      } catch {
        // Ignore corrupt demo session payloads
      }
      const isSuperAdminClaim = (hasTokenSuperAdminClaim || isOwner) && !isDemoFallback;
      let bootstrapLastError: string | undefined;

      if (isOwner && !hasTokenSuperAdminClaim) {
        setSuperAdminSyncStatus({
          hasCustomClaim: false,
          hasFirestoreRole: false,
          syncState: 'syncing',
        });
        const bootRes = await requestSuperAdminBootstrap(user);
        if (bootRes.ok) {
          tokenResult = await user.getIdTokenResult(true);
          hasTokenSuperAdminClaim = Boolean(
            tokenResult.claims.superAdmin || tokenResult.claims.role === 'super-admin'
          );
        } else {
          bootstrapLastError = bootRes.error;
          logger.warn(
            '[AuthContext] Super Admin claim bootstrap did not complete automatically:',
            bootRes.error
          );
        }
      }

      // 1. Fetch live profile from Firestore
      let profile = await fetchUserProfileFromFirestore(user.uid);

      // Avoid creating a premature default teacher profile while a signup form is writing the requested role/school profile
      if (!profile && authSignupTransactionInFlight) {
        return null;
      }

      let hasActualFirestoreSuperAdminDoc = false;

      if (!profile) {
        if (hasTokenSuperAdminClaim || isOwner) {
          const superProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            fullName: user.displayName || 'Portal Super Administrator',
            role: 'super-admin',
            status: 'active',
            assignedClassIds: [],
            isSuperAdmin: true,
            isAdmissionIncharge: false,
            createdAt: new Date().toISOString(),
          };
          if (hasTokenSuperAdminClaim) {
            try {
              await saveUserProfileToFirestore(superProfile);
              hasActualFirestoreSuperAdminDoc = true;
            } catch (createErr) {
              console.error('[AuthContext] Auto-create Super Admin profile failed:', createErr);
            }
          }
          profile = superProfile;
        } else {
          // Self-heal missing Firestore user document immediately with a rule-compliant baseline profile
          // so logged-in users / newly signed-up accounts never remain without a `users/{uid}` document.
          const uEmail = (user.email || '').trim().toLowerCase();
          const isSyntheticStudent = uEmail.includes('@student.pakedu.app');
          const isSyntheticParent = uEmail.includes('@parent.pakedu.app');

          const basicProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            fullName: user.displayName || (isSyntheticStudent ? 'Student' : isSyntheticParent ? 'Parent / Guardian' : 'Educator'),
            role: isSyntheticStudent ? 'student' : isSyntheticParent ? 'parent' : 'teacher',
            status: isSyntheticStudent || isSyntheticParent ? 'active' : 'none',
            assignedClassIds: [],
            isSuperAdmin: false,
            isAdmissionIncharge: false,
            createdAt: new Date().toISOString(),
          };
          try {
            await saveUserProfileToFirestore(basicProfile);
          } catch (createErr) {
            console.error('[AuthContext] Auto-create basic profile failed:', createErr);
          }
          profile = basicProfile;
        }
      } else if (hasTokenSuperAdminClaim || profile.isSuperAdmin || profile.role === 'super-admin' || isOwner) {
        hasActualFirestoreSuperAdminDoc =
          Boolean(profile.isSuperAdmin) ||
          (profile.role === 'super-admin' && (profile.status || 'active') === 'active');
        const needsFirestoreRepair =
          profile.role !== 'super-admin' ||
          !profile.isSuperAdmin ||
          profile.status !== 'active';

        profile.role = 'super-admin';
        profile.isSuperAdmin = true;
        profile.status = 'active';

        if (needsFirestoreRepair && (hasTokenSuperAdminClaim || hasActualFirestoreSuperAdminDoc)) {
          try {
            await saveUserProfileToFirestore(profile);
            hasActualFirestoreSuperAdminDoc = true;
          } catch (repairErr) {
            logger.warn('[AuthContext] Repair Super Admin profile failed:', repairErr);
          }
        }
      }

      // Soft-delete / Account Status Guard: if the user is suspended/deactivated,
      // do NOT grant any app access. Never delete Auth or Firestore records.
      // MembershipStatus type: 'none' | 'pending' | 'active' | 'rejected'
      // Firestore docs may also carry 'suspended' / 'disabled' / isActive=false
      const isAccountSuspended =
        (profile.status === 'rejected' && false) || // rejected is normal signup flow, not suspension
        (profile.status as string) === 'suspended' ||
        (profile.status as string) === 'deactivated' ||
        (profile.status as string) === 'disabled' ||
        profile.isActive === false;
      if (isAccountSuspended) {
        logger.warn('[AuthContext] Account is suspended/deactivated - signing out immediately:', {
          uid: user.uid,
          role: profile.role,
          status: profile.status,
          isActive: profile.isActive,
        });
        // Preserve the authError message so AuthModal / login screen can display it.
        setAuthError('Your account is currently deactivated. Please contact your school admin or support.');
        // Immediately sign out the Firebase Auth user so the session is cleared
        // and the app redirects to /login with the error message shown.
        try {
          await signOut(auth);
        } catch (signOutErr) {
          logger.warn('[AuthContext] signOut during suspend guard failed:', signOutErr);
        }
        // Clear all local user/school profile state
        setCurrentUser(null);
        setCurrentUserProfile(null);
        setSmartRoute(null);
        setPostLoginRedirectPath(null);
        setSuperAdminSyncStatus({
          hasCustomClaim: false,
          hasFirestoreRole: false,
          syncState: 'not_applicable',
          diagnosticMessage: 'Account suspended. Contact your school admin or support.',
        });
        // Clear cached profile so no stale data is shown
        try {
          localStorage.removeItem('sms_current_user_profile');
          localStorage.removeItem('sms_user_role');
          localStorage.removeItem('demo_user_session');
          localStorage.removeItem('pakedu_seld_demo_session_v1');
          sessionStorage.removeItem('pakedu_active_tool');
          sessionStorage.removeItem('pakedu_signup_sms_role');
        } catch {
          // Ignore storage errors
        }
        setAuthLoading(false);
        return null;
      }

      const effectiveFirestoreRole = Boolean(
        hasTokenSuperAdminClaim || hasActualFirestoreSuperAdminDoc
      );

      if (isSuperAdminClaim || profile.role === 'super-admin' || profile.isSuperAdmin) {
        const synced = Boolean(hasTokenSuperAdminClaim || hasActualFirestoreSuperAdminDoc);
        setSuperAdminSyncStatus({
          hasCustomClaim: hasTokenSuperAdminClaim,
          hasFirestoreRole: effectiveFirestoreRole,
          syncState: synced ? 'synced' : 'missing_claim',
          lastError: bootstrapLastError,
          diagnosticMessage: synced
            ? undefined
            : 'Firestore security rules require custom claim superAdmin=true or users/' +
              user.uid +
              ' with isSuperAdmin=true / role="super-admin" (status="active").',
        });
      } else {
        setSuperAdminSyncStatus({
          hasCustomClaim: false,
          hasFirestoreRole: false,
          syncState: 'not_applicable',
        });
      }

      // 2. Fetch schools for verification
      const schools = await fetchSchoolsFromFirestore().catch(() => []);

      const uEmail = (user.email || profile.email || '').trim().toLowerCase();
      const matchedSchool = schools.find((s) => {
        const adminUids = s.adminUids || [];
        const primaryEmail = (s.primaryAdminEmail || '').trim().toLowerCase();
        const schoolEmail = (s.email || '').trim().toLowerCase();
        return (
          (profile?.schoolId && s.id === profile.schoolId) ||
          adminUids.includes(user.uid) ||
          (uEmail && primaryEmail === uEmail) ||
          (uEmail && schoolEmail === uEmail)
        );
      });

      const isExplicitlyPendingOrRejected =
        profile.status === 'pending' || profile.status === 'rejected';
      const isAlreadyAdminRoleInProfile =
        profile.role === 'admin' || profile.role === 'principal';
      const isApprovedInMatchedSchool =
        Boolean(matchedSchool) &&
        matchedSchool!.status === 'active' &&
        (
          (matchedSchool!.adminUids || []).includes(user.uid) ||
          (uEmail && (matchedSchool!.primaryAdminEmail || '').trim().toLowerCase() === uEmail) ||
          (uEmail && (matchedSchool!.email || '').trim().toLowerCase() === uEmail)
        );

      // Normalize active admin profile ONLY when their school/admin status authorizes it
      // (never attempt a privileged write on an unapproved 'none' / 'pending' profile)
      if (
        hasAdminCapabilities(user, profile, schools, tokenResult.claims) &&
        !isSuperAdminClaim &&
        profile.role !== 'super-admin' &&
        profile.role !== 'parent' &&
        profile.role !== 'student' &&
        (
          isApprovedInMatchedSchool ||
          (isAlreadyAdminRoleInProfile && !isExplicitlyPendingOrRejected)
        )
      ) {
        const needsUpdate =
          profile.role !== 'admin' ||
          profile.status !== 'active' ||
          (!profile.schoolId && Boolean(matchedSchool));
        profile.role = 'admin';
        profile.status = 'active';
        if (matchedSchool) {
          profile.schoolId = profile.schoolId || matchedSchool.id;
          profile.semisCode = profile.semisCode || matchedSchool.semisCode;
          profile.schoolName = profile.schoolName || matchedSchool.name;
        }
        if (needsUpdate) {
          saveUserProfileToFirestore(profile).catch((err) =>
            logger.warn('[AuthContext] Admin profile sync notice:', err)
          );
        }
      }

      // 3. Calculate smart route based on Firestore profile + verified claims, preserving any saved post-login redirect
      const route = determineSmartRoute(user, profile, schools, tokenResult.claims);
      const pendingRedirect = getPostLoginRedirectPath();

      setCurrentUserProfile(profile);
      setSmartRoute(route);
      setPostLoginRedirectPath(pendingRedirect);

      try {
        localStorage.setItem('sms_current_user_profile', JSON.stringify(profile));
        localStorage.setItem('sms_user_role', route.role);
      } catch {
        // Ignore storage errors
      }
      return profile;
    } catch (err) {
      logger.warn('[AuthContext] Error in profile routing:', err);
      const userEmail = (user.email || '').trim().toLowerCase();
      const isOwner = userEmail === 'owner@pakedu.com';
      const fallbackProfile: UserProfile = isOwner
        ? {
            uid: user.uid,
            email: user.email || '',
            fullName: user.displayName || 'Portal Super Administrator',
            role: 'super-admin',
            status: 'active',
            assignedClassIds: [],
            isSuperAdmin: true,
            isAdmissionIncharge: false,
          }
        : {
            uid: user.uid,
            email: user.email || '',
            fullName: user.displayName || 'Educator',
            role: 'teacher',
            status: 'none',
            assignedClassIds: [],
            isSuperAdmin: false,
            isAdmissionIncharge: false,
          };
      // Attempt best-effort self-heal for standard accounts without overwriting Super Admin docs as 'teacher'
      if (!isOwner) {
        saveUserProfileToFirestore(fallbackProfile).catch(() => {});
      }
      const fallbackRoute = determineSmartRoute(user, fallbackProfile, []);
      setCurrentUserProfile(fallbackProfile);
      setSmartRoute(fallbackRoute);
      setPostLoginRedirectPath(getPostLoginRedirectPath());
      return fallbackProfile;
    } finally {
      setAuthLoading(false);
      setIsProfileLoading(false);
    }
  }, [requestSuperAdminBootstrap]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      fetchProfileAndCalculateRoute(user);
    });
    return () => unsubscribe();
  }, [fetchProfileAndCalculateRoute]);

  const refreshUserProfile = useCallback(async () => {
    if (auth.currentUser) {
      return await fetchProfileAndCalculateRoute(auth.currentUser);
    }
    return null;
  }, [fetchProfileAndCalculateRoute]);

  const retrySuperAdminSync = useCallback(async (): Promise<boolean> => {
    const user = auth.currentUser;
    if (!user) return false;
    setSuperAdminSyncStatus((prev) => ({
      ...prev,
      syncState: 'syncing',
      lastError: undefined,
    }));
    const bootRes = await requestSuperAdminBootstrap(user);
    await fetchProfileAndCalculateRoute(user);
    if (!bootRes.ok && bootRes.error) {
      setSuperAdminSyncStatus((prev) => ({
        ...prev,
        lastError: bootRes.error,
      }));
    }
    return bootRes.ok;
  }, [requestSuperAdminBootstrap, fetchProfileAndCalculateRoute]);

  const signOutUser = useCallback(async () => {
    try {
      const uid = currentUser?.uid || currentUserProfile?.uid;
      const schoolId = currentUserProfile?.schoolId;
      const role = currentUserProfile?.role;
      if (
        uid &&
        schoolId &&
        schoolId !== 'sch_seld_khi_01' &&
        (role === 'admin' || role === 'principal' || role === 'teacher') &&
        currentUserProfile?.status === 'active'
      ) {
        const entry = buildAuditLogEntry({
          schoolId,
          schoolName: currentUserProfile.schoolName,
          action: 'logout',
          description: `${currentUserProfile.fullName || 'User'} (${role}) signed out`,
          performedByUid: uid,
          performedByName: currentUserProfile.fullName || 'Portal User',
          performedByRole: role,
          targetId: uid,
          targetType: 'auth',
          metadata: { email: currentUserProfile.email },
        });
        await Promise.race([
          saveAuditLogToFirestore(schoolId, entry),
          new Promise((resolve) => setTimeout(resolve, 600)),
        ]);
      }
      await signOut(auth);
    } catch (err) {
      logger.warn('[AuthContext] Sign-out warning:', err);
    }
    setCurrentUser(null);
    setCurrentUserProfile(null);
    setSmartRoute(null);
    setPostLoginRedirectPath(null);
    setSuperAdminSyncStatus({
      hasCustomClaim: false,
      hasFirestoreRole: false,
      syncState: 'not_applicable',
    });
    try {
      localStorage.removeItem('sms_current_user_profile');
      localStorage.removeItem('sms_user_role');
      localStorage.removeItem('demo_user_session');
      localStorage.removeItem('pakedu_seld_demo_session_v1');
      sessionStorage.removeItem('pakedu_active_tool');
      sessionStorage.removeItem('pakedu_signup_sms_role');
      clearPostLoginRedirectPath();
      if (
        typeof window !== 'undefined' &&
        window.location.protocol !== 'file:' &&
        (window.location.pathname !== '/' || window.location.search)
      ) {
        window.history.replaceState({}, document.title, '/');
      }
    } catch {
      // Ignore
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentUserProfile,
        authLoading,
        isProfileLoading,
        smartRoute,
        postLoginRedirectPath,
        superAdminSyncStatus,
        authError,
        retrySuperAdminSync,
        consumePostLoginRedirect,
        determineSmartRoute,
        refreshUserProfile,
        setCurrentUserProfile,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
