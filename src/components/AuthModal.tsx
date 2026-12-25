import React, { useState, useEffect } from 'react';
import { logger } from '../utils/logger';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
} from 'firebase/auth';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  Sparkles,
  ExternalLink,
  KeyRound,
  ArrowRight,
  Building,
  GraduationCap,
  School as SchoolIcon,
  MapPin,
  Phone,
} from 'lucide-react';
import { auth, googleProvider, db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import {
  validateAuthCredentials,
  checkAuthRateLimit,
  diagnoseFirebaseAuthError,
  FirebaseAuthDiagnosis,
  DemoUserSession,
  UNIFIED_FIREBASE_PROJECT_ID,
  ATLIER_CV_LIVE_URL,
  buildSyntheticStudentEmail,
  isGrOrStudentIdInput,
  isParentPortalIdInput,
  isStudentPortalIdInput,
  buildSyntheticPortalEmail,
} from '../utils/authAndSso';
import { useSms } from '../features/sms/context/SmsContext';
import { isStandaloneSmsApp } from '../utils/platform';
import { useAuth, setAuthSignupTransactionInFlight } from '../context/AuthContext';
import {
  saveSchoolToFirestore,
  saveSchoolRegistrationRequestToFirestore,
  saveUserProfileToFirestore,
  saveJoinRequestToFirestore,
  fetchSchoolsFromFirestore,
  verifyAndClaimParentLink,
  verifyAndClaimStudentLink,
  fetchPortalLookupFromFirestore,
  FirestoreSyncError,
} from '../features/sms/services/smsFirestoreService';
import {
  School,
  SchoolRegistrationRequest,
  TeacherJoinRequest,
  UserProfile,
} from '../features/sms/types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDemoSessionSuccess: (session: DemoUserSession) => void;
  initialMode?: 'signin' | 'signup';
  isMandatoryGate?: boolean;
  logoutNotice?: string | null;
  onSignupSuccess?: (
    intent: 'general' | 'sms' | 'parent' | 'student',
    smsRole?: 'admin' | 'teacher'
  ) => void;
}

const LAST_STUDENT_SCHOOL_STORAGE_KEY = 'pakedu_last_student_school_id';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onDemoSessionSuccess,
  initialMode = 'signin',
  isMandatoryGate = false,
  logoutNotice = null,
  onSignupSuccess,
}) => {
  const { submitSchoolRegistration, submitJoinRequest, registeredSchools, activeSchool } = useSms();
  const { refreshUserProfile, authError } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(initialMode);
  const [accountIntent, setAccountIntent] = useState<'general' | 'sms' | 'parent' | 'student'>('general');
  const [smsRoleIntent, setSmsRoleIntent] = useState<'admin' | 'teacher'>('admin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginGrNumber, setLoginGrNumber] = useState<string>('');
  const [loginInviteCode, setLoginInviteCode] = useState<string>('');

  // Parent Portal Signup Fields
  const [parentFullName, setParentFullName] = useState('');
  const [parentPhone, setParentPhone] = useState('0300-');
  const [childGrNumber, setChildGrNumber] = useState('');
  const [parentInviteCode, setParentInviteCode] = useState('');
  const [parentSelectedSchoolId, setParentSelectedSchoolId] = useState('');
  const [parentTargetSemisCode, setParentTargetSemisCode] = useState('');
  const [parentIsManualSemis, setParentIsManualSemis] = useState(false);

  // Student Portal Signup Fields
  const [studentFullName, setStudentFullName] = useState('');
  const [studentGrNumber, setStudentGrNumber] = useState('');
  const [studentInviteCode, setStudentInviteCode] = useState('');
  const [studentSelectedSchoolId, setStudentSelectedSchoolId] = useState('');
  const [studentTargetSemisCode, setStudentTargetSemisCode] = useState('');
  const [studentIsManualSemis, setStudentIsManualSemis] = useState(false);

  // Teacher Specific Join Fields
  const [teacherFullName, setTeacherFullName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [cnic, setCnic] = useState('');
  const [designation, setDesignation] = useState('JEST');
  const [teacherPhone, setTeacherPhone] = useState('0300-');
  const [targetSemisCode, setTargetSemisCode] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState('');
  const [availableSchools, setAvailableSchools] = useState<School[]>([]);
  const [isLoadingSchools, setIsLoadingSchools] = useState(false);
  const [isManualSemis, setIsManualSemis] = useState(false);

  // Admin School Registration Fields
  const [adminFullName, setAdminFullName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [semisCode, setSemisCode] = useState('');
  const [board, setBoard] = useState<'Sindh STBB' | 'Punjab PTB' | 'Federal'>('Sindh STBB');
  const [district, setDistrict] = useState('');
  const [taluka, setTaluka] = useState('');
  const [adminPhone, setAdminPhone] = useState('0300-');

  // Student GR / ID Login School Context (for Sign-In with GR instead of Email)
  const [loginSchoolId, setLoginSchoolId] = useState<string>(() => {
    try {
      return localStorage.getItem(LAST_STUDENT_SCHOOL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [loginIsManualSemis, setLoginIsManualSemis] = useState(false);
  const [loginTargetSemisCode, setLoginTargetSemisCode] = useState('');

  // Update school lookup when GR/ID input changes
  useEffect(() => {
    if (!email.trim()) return;

    const timer = setTimeout(async () => {
      const trimmedId = email.trim();
      const isParentId = isParentPortalIdInput(trimmedId);
      const isStudentId = isStudentPortalIdInput(trimmedId);

      if (isParentId || isStudentId || /^GR-/i.test(trimmedId)) {
        console.log('[AUTO SCHOOL] Detecting school for ID:', trimmedId);

        // Ensure portalLookup collection is ready
        const lookupId = trimmedId.toUpperCase();
        const portalLookup = await fetchPortalLookupFromFirestore(lookupId);

        console.log('[AUTO SCHOOL] portalLookup result:', portalLookup);

        if (portalLookup?.schoolId) {
          // Use availableSchools first, fallback to registeredSchools
          const schoolPool = availableSchools.length > 0 ? availableSchools : registeredSchools;
          const matchedSchool = schoolPool.find((s) => s.id === portalLookup.schoolId);
          if (matchedSchool) {
            console.log('[AUTO SCHOOL] Auto-selected school:', matchedSchool.name);
            setLoginSchoolId(matchedSchool.id);
            setLoginIsManualSemis(false);
            setLoginTargetSemisCode(matchedSchool.semisCode);
          } else {
            // If school not in local list, check if it's a known schoolId
            console.log('[AUTO SCHOOL] School ID found in lookup but not in local list:', portalLookup.schoolId);
            setLoginSchoolId(portalLookup.schoolId);
            setLoginIsManualSemis(true);
            setLoginTargetSemisCode(portalLookup.schoolId);
          }
        } else {
          console.log('[AUTO SCHOOL] No schoolId found for ID:', lookupId);
        }
      }
    }, 500); // Debounce to allow user to finish typing

    return () => clearTimeout(timer);
  }, [email, availableSchools, registeredSchools]);

  // Auto-parse ?parent_invite=... or ?student_invite=... when opened via Admin Invite Link
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const parentCode = params.get('parent_invite');
    const studentCode = params.get('student_invite');
    const inviteSchool = params.get('school');
    const inviteGr = params.get('gr');
    if (studentCode) {
      setMode('signup');
      setAccountIntent('student');
      setStudentInviteCode(studentCode.trim().toUpperCase());
      if (inviteGr) setStudentGrNumber(inviteGr.trim().toUpperCase());
      if (inviteSchool) setStudentSelectedSchoolId(inviteSchool.trim());
      if (inviteSchool) setLoginSchoolId(inviteSchool.trim());
    } else if (parentCode || inviteGr) {
      setMode('signup');
      setAccountIntent('parent');
      if (parentCode) setParentInviteCode(parentCode.trim().toUpperCase());
      if (inviteGr) setChildGrNumber(inviteGr.trim().toUpperCase());
      if (inviteSchool) setParentSelectedSchoolId(inviteSchool.trim());
    } else if (isOpen) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    const needsSchools =
      isOpen &&
      (mode === 'signin' ||
        (mode === 'signup' &&
          ((accountIntent === 'sms' && smsRoleIntent === 'teacher') ||
            accountIntent === 'parent' ||
            accountIntent === 'student')));
    if (needsSchools) {
      let isMounted = true;
      setIsLoadingSchools(true);
      fetchSchoolsFromFirestore()
        .then((schools) => {
          if (!isMounted) return;
          const activeList = (schools || []).filter(
            (s) => s.status !== 'suspended' && s.status !== 'pending_approval'
          );
          const fallbackActive = (registeredSchools || []).filter(
            (s) => s.status !== 'suspended' && s.status !== 'pending_approval'
          );
          const combined = activeList.length > 0 ? activeList : fallbackActive;
          setAvailableSchools(combined);
          if (combined.length > 0 && !targetSemisCode) {
            setSelectedSchoolId(combined[0].id);
            setTargetSemisCode(combined[0].semisCode);
          }
          if (combined.length > 0 && !parentSelectedSchoolId) {
            setParentSelectedSchoolId(combined[0].id);
            setParentTargetSemisCode(combined[0].semisCode);
          }
          if (combined.length > 0 && !studentSelectedSchoolId) {
            setStudentSelectedSchoolId(combined[0].id);
            setStudentTargetSemisCode(combined[0].semisCode);
          }
          if (combined.length > 0 && !loginSchoolId) {
            const preferred =
              (activeSchool?.id && combined.some((s) => s.id === activeSchool.id)
                ? activeSchool.id
                : combined[0].id);
            setLoginSchoolId(preferred);
          }
        })
        .catch(() => {
          if (isMounted) {
            setAvailableSchools(registeredSchools || []);
            if (registeredSchools && registeredSchools.length > 0 && !targetSemisCode) {
              setSelectedSchoolId(registeredSchools[0].id);
              setTargetSemisCode(registeredSchools[0].semisCode);
            }
            if (registeredSchools && registeredSchools.length > 0 && !parentSelectedSchoolId) {
              setParentSelectedSchoolId(registeredSchools[0].id);
              setParentTargetSemisCode(registeredSchools[0].semisCode);
            }
            if (registeredSchools && registeredSchools.length > 0 && !studentSelectedSchoolId) {
              setStudentSelectedSchoolId(registeredSchools[0].id);
              setStudentTargetSemisCode(registeredSchools[0].semisCode);
            }
            if (registeredSchools && registeredSchools.length > 0 && !loginSchoolId) {
              setLoginSchoolId(registeredSchools[0].id);
            }
          }
        })
        .finally(() => {
          if (isMounted) setIsLoadingSchools(false);
        });

      return () => {
        isMounted = false;
      };
    }
  }, [isOpen, mode, accountIntent, smsRoleIntent, registeredSchools]);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Sync authError from AuthContext if present
  useEffect(() => {
    if (authError) {
      setErrorMessage(authError);
    }
  }, [authError]);
  const [diagnosis, setDiagnosis] = useState<FirebaseAuthDiagnosis | null>(null);
  const [copiedHostname, setCopiedHostname] = useState(false);

  if (!isOpen && !isMandatoryGate) return null;

  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : 'allfaru.dpdns.org';

  const handleCopyHostname = async () => {
    try {
      await navigator.clipboard.writeText(currentHostname);
      setCopiedHostname(true);
      setTimeout(() => setCopiedHostname(false), 2500);
    } catch {
      setCopiedHostname(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setDiagnosis(null);

    let effectiveDisplayName = displayName;
    if (mode === 'signup') {
      if (accountIntent === 'general') {
        if (!displayName.trim()) {
          setErrorMessage('Full Name is required.');
          return;
        }
        effectiveDisplayName = displayName.trim();
      } else if (accountIntent === 'parent') {
        if (!parentFullName.trim()) {
          setErrorMessage('Parent / Guardian Full Name is required.');
          return;
        }
        if (!childGrNumber.trim()) {
          setErrorMessage("Your child's GR Number is required.");
          return;
        }
        if (parentIsManualSemis && (!parentTargetSemisCode.trim() || parentTargetSemisCode.trim().length < 5)) {
          setErrorMessage("Please enter a valid School SEMIS Code or select your child's school.");
          return;
        }
        if (!parentIsManualSemis && !parentSelectedSchoolId && !parentTargetSemisCode.trim()) {
          setErrorMessage("Please select your child's school.");
          return;
        }
        effectiveDisplayName = parentFullName.trim();
      } else if (accountIntent === 'student') {
        if (!studentFullName.trim()) {
          setErrorMessage('Student Full Name is required.');
          return;
        }
        if (!studentGrNumber.trim()) {
          setErrorMessage('Your Student ID / GR Number is required.');
          return;
        }
        if (!studentInviteCode.trim()) {
          setErrorMessage('Student Invite Code from your school or parent is required.');
          return;
        }
        if (studentIsManualSemis && (!studentTargetSemisCode.trim() || studentTargetSemisCode.trim().length < 5)) {
          setErrorMessage('Please enter a valid School SEMIS Code or select your school.');
          return;
        }
        if (!studentIsManualSemis && !studentSelectedSchoolId && !studentTargetSemisCode.trim()) {
          setErrorMessage('Please select your school.');
          return;
        }
        effectiveDisplayName = studentFullName.trim();
      } else if (accountIntent === 'sms' && smsRoleIntent === 'admin') {
        if (!adminFullName.trim()) {
          setErrorMessage('Admin Full Name is required.');
          return;
        }
        if (!schoolName.trim()) {
          setErrorMessage('Official School Name is required.');
          return;
        }
        if (!semisCode.trim() || semisCode.trim().length < 5) {
          setErrorMessage('Please enter a valid SEMIS Code (at least 5–9 digits).');
          return;
        }
        if (!district.trim() || !taluka.trim()) {
          setErrorMessage('District and Taluka are required.');
          return;
        }
        if (!adminPhone.trim() || adminPhone.trim() === '0300-') {
          setErrorMessage('Official Phone Number is required.');
          return;
        }
        effectiveDisplayName = adminFullName.trim();
      } else if (accountIntent === 'sms' && smsRoleIntent === 'teacher') {
        if (!teacherFullName.trim()) {
          setErrorMessage('Teacher Full Name is required.');
          return;
        }
        if (!fatherName.trim()) {
          setErrorMessage("Father's Name is required.");
          return;
        }
        if (!cnic.trim() || cnic.trim().length < 13) {
          setErrorMessage('Valid CNIC Number is required (e.g., 41303-1234567-1).');
          return;
        }
        if (!teacherPhone.trim() || teacherPhone.trim() === '0300-') {
          setErrorMessage('Official Phone Number is required.');
          return;
        }
        if (!targetSemisCode.trim() || targetSemisCode.trim().length < 5) {
          setErrorMessage("Target School's SEMIS Code is required.");
          return;
        }
        effectiveDisplayName = teacherFullName.trim();
      }
    }

    let effectiveEmailInput = email;
    let resolvedStudentSchoolId = '';

    if (mode === 'reset' && isGrOrStudentIdInput(email)) {
      setErrorMessage(
        'Student accounts signed in using GR / Student ID do not use email password reset. Ask your School Admin to issue or confirm your Student Portal access.'
      );
      return;
    }

    if (mode === 'signup' && accountIntent === 'student') {
      const pool = availableSchools.length > 0 ? availableSchools : registeredSchools;
      const cleanSelectedId =
        studentSelectedSchoolId && studentSelectedSchoolId !== 'manual' ? studentSelectedSchoolId : '';
      const matchedSchool = pool.find(
        (s) =>
          s.id === cleanSelectedId ||
          (studentTargetSemisCode.trim() && s.semisCode.trim() === studentTargetSemisCode.trim())
      );
      const resolvedSemis = matchedSchool ? matchedSchool.semisCode : studentTargetSemisCode.trim();
      const sanitizedSemis = resolvedSemis.replace(/[^a-zA-Z0-9_-]/g, '_');
      resolvedStudentSchoolId = matchedSchool
        ? matchedSchool.id
        : cleanSelectedId || (sanitizedSemis ? `sch_${sanitizedSemis}` : '');
      effectiveEmailInput = buildSyntheticStudentEmail(
        resolvedStudentSchoolId,
        studentGrNumber.trim()
      );
    } else if (mode === 'signin' && isGrOrStudentIdInput(email)) {
      const isParentId = isParentPortalIdInput(email);
      const isStudentId = isStudentPortalIdInput(email);
      if (!isParentId && !isStudentId && !/^GR-/i.test(email.trim()) && !/^std_/i.test(email.trim())) {
        setErrorMessage('Invalid portal ID format. Use PAK-...-P-... (Parent) or PAK-...-S-... (Student) ID.');
        return;
      }
      if (isParentId) {
        setAccountIntent('parent');
      } else if (isStudentId) {
        setAccountIntent('student');
      }
      const pool = availableSchools.length > 0 ? availableSchools : registeredSchools;
      const cleanLoginSchoolId =
        loginSchoolId && loginSchoolId !== 'manual' ? loginSchoolId : '';
      const matchedSchool = pool.find(
        (s) =>
          s.id === cleanLoginSchoolId ||
          (loginIsManualSemis && loginTargetSemisCode.trim() && s.semisCode.trim() === loginTargetSemisCode.trim())
      );
      const resolvedSemis = matchedSchool ? matchedSchool.semisCode : loginTargetSemisCode.trim();
      const sanitizedSemis = resolvedSemis.replace(/[^a-zA-Z0-9_-]/g, '_');
      resolvedStudentSchoolId = matchedSchool
        ? matchedSchool.id
        : cleanLoginSchoolId || (sanitizedSemis ? `sch_${sanitizedSemis}` : '');
      if (!resolvedStudentSchoolId) {
        setErrorMessage('Please select your school (or enter School SEMIS Code) to sign in with Student GR / ID.');
        return;
      }
      effectiveEmailInput = buildSyntheticPortalEmail(resolvedStudentSchoolId, email.trim(), isParentId ? 'parent' : 'student');
    }

    const validation = validateAuthCredentials({
      mode,
      email: effectiveEmailInput,
      password,
      displayName: effectiveDisplayName,
    });

    if (!validation.valid) {
      setErrorMessage(validation.error || 'Please check your input fields.');
      return;
    }

    const rateCheck = checkAuthRateLimit();
    if (!rateCheck.allowed) {
      setErrorMessage(
        `Too many login attempts. Please wait ${rateCheck.retryAfterSeconds} seconds before trying again.`
      );
      return;
    }

    setLoading(true);
    // Determine API base URL for API calls (standalone app needs absolute URL)
    const apiBase = isStandaloneSmsApp() ? 'https://pakedu.vercel.app' : '';
    try {
      if (mode === 'reset') {
        const rawIdentifier = email.trim();
        if (!rawIdentifier) {
          setErrorMessage('Please enter your Email, Parent ID, or Student ID.');
          setLoading(false);
          return;
        }

        try {
          // Resolve identifier using API
          const resolveRes = await fetch(`${apiBase}/api/resolve-identifier`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              identifier: rawIdentifier,
              schoolId: loginSchoolId !== 'manual' ? loginSchoolId : undefined
            })
          });

          const resolveData = await resolveRes.json();
          if (!resolveRes.ok || !resolveData.success) {
            // Ghost account: Firestore users/{uid} exists but the Firebase Auth record is
            // missing. Still create the passwordResetRequests doc (with uid + email from the
            // structured AUTH_USER_NOT_FOUND response) so the Super Admin console receives it
            // and shows the amber "Restore & Re-link Auth Account" card.
            const isGhostAuthAccount =
              resolveData &&
              resolveData.code === 'AUTH_USER_NOT_FOUND' &&
              (resolveData.uid || resolveData.email);
            if (isGhostAuthAccount) {
              try {
                const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
                // Best-effort Firestore profile lookup to fill role/schoolId
                let resolvedRole = 'user';
                let resolvedSchoolId = 'unknown';
                try {
                  const { db: lookupDb } = await import('../firebase');
                  const { doc: uDoc, getDoc: uGetDoc } = await import('firebase/firestore');
                  const userSnap = await uGetDoc(uDoc(lookupDb, 'users', resolveData.uid));
                  if (userSnap.exists()) {
                    const userData = userSnap.data() as Record<string, any> | undefined;
                    resolvedRole = userData?.role || 'user';
                    resolvedSchoolId = userData?.schoolId || 'unknown';
                  }
                } catch {
                  // Firestore lookup is best-effort; defaults are used
                }
                // Ensure uid is populated before saving
                let ghostUid = resolveData.uid || '';
                let ghostEmail = resolveData.email || rawIdentifier;
                if (!ghostUid && ghostEmail) {
                  // Fallback: query Firestore users collection by email
                  try {
                    const { db: fbDb2 } = await import('../firebase');
                    const { collection: fbCollection, query: fbQuery, where: fbWhere, limit: fbLimit, getDocs: fbGetDocs } = await import('firebase/firestore');
                    const usersCol = fbCollection(fbDb2, 'users');
                    const q = fbQuery(usersCol, fbWhere('email', '==', ghostEmail), fbLimit(1));
                    const snap = await fbGetDocs(q);
                    if (!snap.empty) {
                      ghostUid = snap.docs[0].id;
                    }
                  } catch { /* noop */ }
                }
                const ghostRequestDoc = {
                  id: requestId,
                  identifier: rawIdentifier,
                  identifierType: resolveData.identifierType || 'email',
                  resolvedUid: ghostUid,
                  resolvedEmail: ghostEmail,
                  requestedAt: new Date().toISOString(),
                  status: 'pending',
                  schoolId: resolvedSchoolId,
                  role: resolvedRole
                };

                const { db: gDb } = await import('../firebase');
                const { doc: gDoc, setDoc: gSetDoc } = await import('firebase/firestore');
                await gSetDoc(gDoc(gDb, 'passwordResetRequests', requestId), ghostRequestDoc);

                setSuccessMessage(
                  'Your request has been sent to Super Admin. They will set a new password and share it with you.'
                );
              } catch (err: any) {
                logger.error('Failed to submit reset request for ghost account:', err);
                setErrorMessage('Failed to send request: ' + (err.message || String(err)));
              }
            } else {
              setErrorMessage(resolveData.error || 'Account not found. Please verify your ID or Email.');
            }
            setLoading(false);
            return;
          }

          // Create password reset request doc in Firestore
          const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          const resetRequestDoc = {
            id: requestId,
            identifier: rawIdentifier,
            identifierType: resolveData.identifierType,
            resolvedUid: resolveData.resolvedUid,
            resolvedEmail: resolveData.resolvedEmail,
            requestedAt: new Date().toISOString(),
            status: 'pending',
            schoolId: resolveData.schoolId || 'unknown',
            role: resolveData.role || 'unknown'
          };

          const { db } = await import('../firebase');
          const { doc, setDoc } = await import('firebase/firestore');
          await setDoc(doc(db, 'passwordResetRequests', requestId), resetRequestDoc);

          setSuccessMessage(
            'Your request has been sent to Super Admin. They will set a new password and share it with you.'
          );
        } catch (err: any) {
          logger.error('Failed to submit reset request:', err);
          setErrorMessage('Failed to send request: ' + (err.message || String(err)));
        }
        setLoading(false);
        return;
      }

      if (mode === 'signup') {
        setAuthSignupTransactionInFlight(true);
        let newlyCreatedStudentUser: import('firebase/auth').User | null = null;
        try {
          const credential = await createUserWithEmailAndPassword(
            auth,
            validation.sanitizedEmail,
            password
          );
          if (accountIntent === 'student') {
            newlyCreatedStudentUser = credential.user;
          }
          if (effectiveDisplayName) {
            await updateProfile(credential.user, {
              displayName: effectiveDisplayName,
            });
          }

          // Save user role, status, and school linkage directly to Firestore BEFORE releasing auth listener sync
          if (accountIntent === 'sms') {
            if (smsRoleIntent === 'admin') {
              const sanitizedSemis = semisCode.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
              const schoolId = `sch_${sanitizedSemis || credential.user.uid.slice(0, 8)}`;
              const newSchool: School = {
                id: schoolId,
                name: schoolName.trim(),
                semisCode: semisCode.trim(),
                board,
                district: district.trim(),
                taluka: taluka.trim(),
                adminUids: [credential.user.uid],
                activeAcademicYear: '2025-2026',
                phone: adminPhone.trim(),
                email: validation.sanitizedEmail,
                status: 'pending_approval',
                primaryAdminType: 'principal',
                primaryAdminName: adminFullName.trim(),
                primaryAdminEmail: validation.sanitizedEmail,
                createdAt: new Date().toISOString(),
              };

              const requestId = `sch_req_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
              const newRequest: SchoolRegistrationRequest = {
                id: requestId,
                schoolId: newSchool.id,
                schoolName: newSchool.name,
                semisCode: newSchool.semisCode,
                board: newSchool.board,
                district: newSchool.district,
                taluka: newSchool.taluka,
                activeAcademicYear: newSchool.activeAcademicYear,
                phone: newSchool.phone,
                email: newSchool.email,
                primaryAdminType: 'principal',
                adminUid: credential.user.uid,
                adminName: adminFullName.trim(),
                adminEmail: validation.sanitizedEmail,
                adminPhone: adminPhone.trim(),
                adminDesignation: 'Principal / Headmaster',
                requestedAt: new Date().toISOString(),
                status: 'pending',
              };

              // Step 1: Create users/{uid} document first (no schoolId prerequisite on create)
              const baseAdminProfile: UserProfile = {
                uid: credential.user.uid,
                email: validation.sanitizedEmail,
                fullName: adminFullName.trim(),
                role: 'admin',
                status: 'pending',
                designation: 'Principal / Headmaster',
                phone: adminPhone.trim(),
                primaryAdminType: 'principal',
                assignedClassIds: [],
                isSuperAdmin: false,
                isAdmissionIncharge: false,
                createdAt: new Date().toISOString(),
              };
              try {
                await saveUserProfileToFirestore(baseAdminProfile);
              } catch (profileErr) {
                // Ensure the basic teacher/none user document still self-heals if strict rules apply
                await saveUserProfileToFirestore({
                  ...baseAdminProfile,
                  role: 'teacher',
                  status: 'none',
                }).catch(() => { });
                throw profileErr;
              }

              // Step 2: Create pending_approval school doc and registration request
              await Promise.all([
                saveSchoolToFirestore(newSchool),
                saveSchoolRegistrationRequestToFirestore(newRequest),
              ]);

              // Step 3: Link users/{uid} to the newly created school
              const linkedAdminProfile: UserProfile = {
                ...baseAdminProfile,
                schoolId: newSchool.id,
                schoolName: newSchool.name,
                semisCode: newSchool.semisCode,
              };
              await saveUserProfileToFirestore(linkedAdminProfile);

              submitSchoolRegistration(
                {
                  id: newSchool.id,
                  name: newSchool.name,
                  semisCode: newSchool.semisCode,
                  board: newSchool.board,
                  district: newSchool.district,
                  taluka: newSchool.taluka,
                  activeAcademicYear: newSchool.activeAcademicYear,
                  phone: newSchool.phone,
                  email: newSchool.email,
                  primaryAdminType: 'principal',
                  primaryAdminName: newSchool.primaryAdminName,
                  primaryAdminEmail: newSchool.primaryAdminEmail,
                  status: 'pending_approval',
                },
                {
                  uid: credential.user.uid,
                  email: validation.sanitizedEmail,
                  fullName: adminFullName.trim(),
                  phone: adminPhone.trim(),
                  designation: 'Principal / Headmaster',
                  primaryAdminType: 'principal',
                },
                {
                  requestId: newRequest.id,
                  skipFirestoreSync: true,
                }
              );
            } else {
              // Teacher Signup
              const pool = availableSchools.length > 0 ? availableSchools : registeredSchools;
              const matchedSchool = pool.find(
                (s) => s.id === selectedSchoolId || s.semisCode.trim() === targetSemisCode.trim()
              );
              const resolvedSemis = matchedSchool ? matchedSchool.semisCode : targetSemisCode.trim();
              const sanitizedSemis = resolvedSemis.replace(/[^a-zA-Z0-9_-]/g, '_');
              const schoolId = matchedSchool ? matchedSchool.id : `sch_${sanitizedSemis}`;
              const resolvedSchoolName = matchedSchool ? matchedSchool.name : `Govt. School (SEMIS: ${resolvedSemis})`;

              const joinReqId = `req_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
              const newJoinReq: TeacherJoinRequest = {
                id: joinReqId,
                uid: credential.user.uid,
                fullName: teacherFullName.trim(),
                fatherName: fatherName.trim(),
                email: validation.sanitizedEmail,
                phone: teacherPhone.trim(),
                cnic: cnic.trim(),
                designation: designation.trim(),
                schoolId,
                schoolName: resolvedSchoolName,
                semisCode: resolvedSemis,
                requestedAt: new Date().toISOString(),
                status: 'pending',
              };

              const teacherProfile: UserProfile = {
                uid: credential.user.uid,
                email: validation.sanitizedEmail,
                fullName: teacherFullName.trim(),
                fatherName: fatherName.trim(),
                role: 'teacher',
                schoolId,
                schoolName: resolvedSchoolName,
                semisCode: resolvedSemis,
                status: 'pending',
                designation: designation.trim(),
                cnic: cnic.trim(),
                phone: teacherPhone.trim(),
                assignedClassIds: [],
                isSuperAdmin: false,
                isAdmissionIncharge: false,
                createdAt: new Date().toISOString(),
              };

              await saveUserProfileToFirestore(teacherProfile);
              await saveJoinRequestToFirestore(schoolId, newJoinReq);

              submitJoinRequest(
                {
                  uid: credential.user.uid,
                  fullName: teacherFullName.trim(),
                  fatherName: fatherName.trim(),
                  email: validation.sanitizedEmail,
                  phone: teacherPhone.trim(),
                  cnic: cnic.trim(),
                  designation: designation.trim(),
                  schoolId,
                  schoolName: resolvedSchoolName,
                  semisCode: resolvedSemis,
                },
                {
                  requestId: newJoinReq.id,
                  skipFirestoreSync: true,
                }
              );
            }
          } else if (accountIntent === 'parent' || accountIntent === 'student') {
            // Parent/Student Portal Signup: claim school record + save role-correct users/{uid} doc
            const derivedProvisionIntent: 'parent' | 'student' = isParentPortalIdInput(email)
              ? 'parent'
              : isStudentPortalIdInput(email)
                ? 'student'
                : accountIntent;
            console.log('[PROVISION] Signup: calling provisionPortalUserProfile with derived intent:', derivedProvisionIntent, 'state accountIntent:', accountIntent);
            try {
              await provisionPortalUserProfile({
                intent: derivedProvisionIntent,
                uid: credential.user.uid,
                userEmail: validation.sanitizedEmail,
                fallbackDisplayName: '',
                strictStudentClaim: derivedProvisionIntent === 'student',
              });
              if (accountIntent === 'student' && resolvedStudentSchoolId) {
                try {
                  localStorage.setItem(LAST_STUDENT_SCHOOL_STORAGE_KEY, resolvedStudentSchoolId);
                } catch { }
              }
            } catch (claimErr) {
              // Roll back unverified synthetic Auth account so real student isn't locked out by email-already-in-use
              if (accountIntent === 'student' && newlyCreatedStudentUser) {
                await newlyCreatedStudentUser.delete().catch(() => { });
                await signOut(auth).catch(() => { });
              }
              throw claimErr;
            }
          } else {
            // General User Signup
            const generalProfile: UserProfile = {
              uid: credential.user.uid,
              email: validation.sanitizedEmail,
              fullName: displayName.trim(),
              role: 'teacher',
              status: 'none',
              assignedClassIds: [],
              isSuperAdmin: false,
              isAdmissionIncharge: false,
              createdAt: new Date().toISOString(),
            };
            await saveUserProfileToFirestore(generalProfile);
          }

          await refreshUserProfile();
          onClose();
          if (onSignupSuccess) {
            onSignupSuccess(accountIntent, accountIntent === 'sms' ? smsRoleIntent : undefined);
          }
          return;
        } finally {
          setAuthSignupTransactionInFlight(false);
        }
      } else {
        // Sign-in mode: Use signInWithEmailAndPassword directly (no auto-signup)
        try {
          console.log('[LOGIN PATH] identifier:', email);
          console.log('[LOGIN PATH] isStudentPortalIdInput:', isStudentPortalIdInput(email));
          console.log('[LOGIN PATH] isParentPortalIdInput:', isParentPortalIdInput(email));
          console.log('[ID LOGIN] Trying signInWithEmailAndPassword for', validation.sanitizedEmail);
          const cred = await signInWithEmailAndPassword(auth, validation.sanitizedEmail, password);
          if (resolvedStudentSchoolId) {
            try {
              localStorage.setItem(LAST_STUDENT_SCHOOL_STORAGE_KEY, resolvedStudentSchoolId);
            } catch { }
          }
          // Provision portal user profile after account creation/sign-in
          const targetIntent = isParentPortalIdInput(email)
            ? 'parent'
            : isStudentPortalIdInput(email)
              ? 'student'
              : accountIntent;
          console.log('[PROVISION] Sign-in create: calling provisionPortalUserProfile with derived intent:', targetIntent, 'state accountIntent:', accountIntent, 'resolvedStudentSchoolId:', resolvedStudentSchoolId);
          if (targetIntent === 'parent' || targetIntent === 'student') {
            try {
              // Fetch portalLookup to get GR number (recordId) for sign-in mode
              const portalLookup = await fetchPortalLookupFromFirestore(email.trim());
              console.log('[SIGN-IN] portalLookup for', email.trim(), '→', portalLookup);
              await provisionPortalUserProfile({
                intent: targetIntent,
                uid: cred.user.uid,
                userEmail: validation.sanitizedEmail,
                fallbackDisplayName: '',
                schoolId: resolvedStudentSchoolId || undefined,
                grNumber: portalLookup?.recordId,
                inviteCode: password.trim(),
                strictStudentClaim: targetIntent === 'student',
              });
              console.log('[PROVISION] Sign-in create: provisionPortalUserProfile SUCCESS for', targetIntent);
            } catch (provisionErr: any) {
              console.error('[PROVISION] Sign-in create: provisionPortalUserProfile FAILED:', provisionErr);
              // Cleanup orphaned Firebase Auth user
              try {
                await cred.user.delete();
                console.log('[AUTH CLEANUP] Deleted orphaned Firebase Auth user:', cred.user.uid);
              } catch (deleteErr) {
                console.error('[AUTH CLEANUP] Failed to delete orphaned user:', deleteErr);
              }
              throw provisionErr;
            }
          }
        } catch (createErr: any) {
          const code = createErr?.code || '';
          console.log('[ID LOGIN] createUserWithEmailAndPassword failed with code:', code, '— trying signInWithEmailAndPassword');
          if (code === 'auth/email-already-in-use' || code === 'auth/invalid-credential') {
            const signInCred = await signInWithEmailAndPassword(auth, validation.sanitizedEmail, password);
            if (resolvedStudentSchoolId) {
              try {
                localStorage.setItem(LAST_STUDENT_SCHOOL_STORAGE_KEY, resolvedStudentSchoolId);
              } catch { }
            }
            // PROVISION PORTAL USER PROFILE AFTER SIGN-IN FALLBACK
            const fallbackTargetIntent = isParentPortalIdInput(email)
              ? 'parent'
              : isStudentPortalIdInput(email)
                ? 'student'
                : accountIntent;
            console.log('[PROVISION] Sign-in fallback: calling provisionPortalUserProfile with derived intent:', fallbackTargetIntent, 'state accountIntent:', accountIntent, 'resolvedStudentSchoolId:', resolvedStudentSchoolId);
            if (fallbackTargetIntent === 'parent' || fallbackTargetIntent === 'student') {
              try {
                // Fetch portalLookup to get GR number (recordId) for sign-in fallback mode
                const portalLookup = await fetchPortalLookupFromFirestore(email.trim());
                console.log('[SIGN-IN FALLBACK] portalLookup for', email.trim(), '→', portalLookup);
                await provisionPortalUserProfile({
                  intent: fallbackTargetIntent,
                  uid: signInCred.user.uid,
                  userEmail: validation.sanitizedEmail,
                  fallbackDisplayName: '',
                  schoolId: resolvedStudentSchoolId || undefined,
                  grNumber: portalLookup?.recordId,
                  inviteCode: password.trim(),
                  strictStudentClaim: fallbackTargetIntent === 'student',
                });
                console.log('[PROVISION] Sign-in fallback: provisionPortalUserProfile SUCCESS for', fallbackTargetIntent);
              } catch (provisionErr: any) {
                console.error('[PROVISION] Sign-in fallback: provisionPortalUserProfile FAILED:', provisionErr);
                throw provisionErr;
              }
            }
          } else {
            throw createErr;
          }
        }
      }

      onClose();
    } catch (err) {
      if (err instanceof FirestoreSyncError) {
        setErrorMessage(`Account created, but profile provisioning failed: ${err.message}`);
        return;
      }
      const diag = diagnoseFirebaseAuthError(
        err,
        currentHostname,
        UNIFIED_FIREBASE_PROJECT_ID
      );
      setDiagnosis(diag);
      setErrorMessage(diag.userMessage);
    } finally {
      setAuthSignupTransactionInFlight(false);
      setLoading(false);
    }
  };

  const provisionPortalUserProfile = async (params: {
    intent: 'parent' | 'student';
    uid: string;
    userEmail: string;
    fallbackDisplayName: string;
    schoolId?: string;
    grNumber?: string;
    inviteCode?: string;
    strictStudentClaim?: boolean;
  }) => {
    const { intent, uid, userEmail, fallbackDisplayName, schoolId: schoolIdOverride, grNumber: grNumberOverride, inviteCode: inviteCodeOverride, strictStudentClaim } = params;
    console.log('[PROVISION DEBUG] params:', { intent, uid, userEmail, schoolIdOverride, grNumberOverride, inviteCodeOverride });
    console.log('[LOGIN PATH] about to save user doc with role:', intent);
    console.log('[LOGIN PATH] userDoc:', JSON.stringify({ intent, uid, userEmail }));
    console.log('[PROVISION] provisionPortalUserProfile called with intent:', intent, 'accountIntent:', accountIntent);
    const pool = availableSchools.length > 0 ? availableSchools : registeredSchools;
    const isStudent = intent === 'student';
    const rawSelectedId = isStudent ? studentSelectedSchoolId : parentSelectedSchoolId;
    let selectedId = rawSelectedId && rawSelectedId !== 'manual' ? rawSelectedId : '';
    // Use the schoolId override (set during sign-in auto school selection) first
    if (schoolIdOverride) {
      selectedId = schoolIdOverride;
    }
    const manualSemis = (isStudent ? studentTargetSemisCode : parentTargetSemisCode).trim();
    let grUpper = (isStudent ? studentGrNumber : childGrNumber).trim().toUpperCase();
    let codeUpper = (isStudent ? studentInviteCode : parentInviteCode).trim().toUpperCase();
    // Use override values if provided (sign-in mode)
    if (grNumberOverride) {
      grUpper = grNumberOverride.trim().toUpperCase();
    }
    if (inviteCodeOverride) {
      codeUpper = inviteCodeOverride.trim().toUpperCase();
    }
    const resolvedName =
      (isStudent ? studentFullName : parentFullName).trim() ||
      fallbackDisplayName ||
      (isStudent ? 'Student' : 'Parent / Guardian');

    const matchedSchool = pool.find(
      (s) => s.id === selectedId || (manualSemis && s.semisCode.trim() === manualSemis)
    );
    const resolvedSemis = matchedSchool ? matchedSchool.semisCode : manualSemis;
    const sanitizedSemis = resolvedSemis.replace(/[^a-zA-Z0-9_-]/g, '_');
    const targetSchoolId = matchedSchool
      ? matchedSchool.id
      : selectedId || (sanitizedSemis ? `sch_${sanitizedSemis}` : '');
    console.log('[PROVISION DEBUG] resolved schoolId:', targetSchoolId, 'grNumber:', grUpper);

    if (isStudent) {
      if (!targetSchoolId || !grUpper) {
        throw new Error('School and GR / Student ID required to claim student profile.');
      }
      console.log('[PROVISION DEBUG] Calling verifyAndClaimStudentLink with:', { schoolId: targetSchoolId, grNumber: grUpper, uid, studentEmail: userEmail, inviteCode: codeUpper });
      const claimed = await verifyAndClaimStudentLink({
        schoolId: targetSchoolId,
        grNumber: grUpper,
        uid,
        studentEmail: userEmail,
        inviteCode: codeUpper,
      });
      console.log('[PROVISION DEBUG] verifyAndClaimStudentLink result:', JSON.stringify(claimed));

      const userDoc: UserProfile = {
        uid,
        email: userEmail,
        fullName: resolvedName,
        role: 'student',
        status: 'active',
        schoolId: claimed.schoolId,
        schoolName: claimed.schoolName || matchedSchool?.name || '',
        semisCode: claimed.semisCode || resolvedSemis,
        studentId: claimed.studentId,
        studentGrNumber: claimed.grNumber,
        studentLinkId: claimed.id,
        linkedInviteCode: codeUpper || claimed.inviteCode,
        assignedClassIds: [],
        isSuperAdmin: false,
        isAdmissionIncharge: false,
        createdAt: new Date().toISOString(),
      };
      console.log('[PROVISION] About to save user doc:', JSON.stringify(userDoc));
      const saveResult = await saveUserProfileToFirestore(userDoc);
      console.log('[PROVISION DEBUG] saveUserProfileToFirestore result:', saveResult);
      const userDocRef = doc(db, 'users', uid);
      const userDocSnap = await getDoc(userDocRef);
      console.log('[PROVISION DEBUG] Verify doc exists:', userDocSnap.exists());
      if (!userDocSnap.exists()) {
        throw new Error('Failed to create users/{uid} document after save.');
      }
      return;
    }

    if (!targetSchoolId || !grUpper) {
      throw new Error('School and GR Number required to claim child profile.');
    }
    console.log('[PROVISION DEBUG] Calling verifyAndClaimParentLink with:', { schoolId: targetSchoolId, grNumber: grUpper, uid, parentEmail: userEmail, parentPhone: parentPhone.trim(), inviteCode: codeUpper });
    const claimed = await verifyAndClaimParentLink({
      schoolId: targetSchoolId,
      grNumber: grUpper,
      uid,
      parentEmail: userEmail,
      parentPhone: parentPhone.trim(),
      inviteCode: codeUpper,
    });
    console.log('[PROVISION DEBUG] verifyAndClaimParentLink result:', JSON.stringify(claimed));

    const parentUserDoc: UserProfile = {
      uid,
      email: userEmail,
      fullName: resolvedName,
      role: 'parent',
      status: 'active',
      schoolId: claimed.schoolId,
      schoolName: claimed.schoolName || matchedSchool?.name || '',
      semisCode: claimed.semisCode || resolvedSemis,
      phone: parentPhone.trim(),
      childStudentId: claimed.studentId,
      childGrNumber: claimed.grNumber,
      childName: claimed.studentName,
      parentLinkId: claimed.id,
      linkedInviteCode: codeUpper || claimed.inviteCode,
      assignedClassIds: [],
      isSuperAdmin: false,
      isAdmissionIncharge: false,
      createdAt: new Date().toISOString(),
    };
    console.log('[PROVISION] About to save user doc:', JSON.stringify(parentUserDoc));
    const saveResult = await saveUserProfileToFirestore(parentUserDoc);
    console.log('[PROVISION DEBUG] saveUserProfileToFirestore result:', saveResult);
    const parentDocRef = doc(db, 'users', uid);
    const parentDocSnap = await getDoc(parentDocRef);
    console.log('[PROVISION DEBUG] Verify doc exists:', parentDocSnap.exists());
    if (!parentDocSnap.exists()) {
      throw new Error('Failed to create users/{uid} document after save.');
    }
  };

  const handleGoogleAuth = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setDiagnosis(null);

    const rateCheck = checkAuthRateLimit();
    if (!rateCheck.allowed) {
      setErrorMessage(
        `Too many login attempts. Please wait ${rateCheck.retryAfterSeconds} seconds before trying again.`
      );
      return;
    }

    setLoading(true);
    const shouldProvisionPortal =
      mode === 'signup' && (accountIntent === 'student' || accountIntent === 'parent');
    if (shouldProvisionPortal) {
      setAuthSignupTransactionInFlight(true);
    }
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (shouldProvisionPortal && cred.user) {
        await provisionPortalUserProfile({
          intent: accountIntent as 'parent' | 'student',
          uid: cred.user.uid,
          userEmail: (cred.user.email || email || '').trim().toLowerCase(),
          fallbackDisplayName: cred.user.displayName || '',
        });
      }
      await refreshUserProfile();
      onClose();
      if (mode === 'signup' && onSignupSuccess) {
        onSignupSuccess(accountIntent, accountIntent === 'sms' ? smsRoleIntent : undefined);
      }
    } catch (err) {
      const diag = diagnoseFirebaseAuthError(
        err,
        currentHostname,
        UNIFIED_FIREBASE_PROJECT_ID
      );
      if (diag.isPopupBlocked) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          // Fall through to display diagnostic UI
        }
      }
      setDiagnosis(diag);
      setErrorMessage(diag.userMessage);
    } finally {
      setAuthSignupTransactionInFlight(false);
      setLoading(false);
    }
  };

  const handleInstantFallbackSession = () => {
    const cleanEmail =
      email.trim().toLowerCase() || 'teacher.seld@allfaru.dpdns.org';
    const cleanName =
      displayName.trim() ||
      cleanEmail.split('@')[0].replace(/[._-]/g, ' ') ||
      'Sindh SELD Educator';

    onDemoSessionSuccess({
      uid: `seld_local_${Date.now()}`,
      email: cleanEmail,
      displayName: cleanName,
      isDemoFallback: true,
      createdAt: new Date().toISOString(),
    });
    onClose();
    if (mode === 'signup' && onSignupSuccess) {
      onSignupSuccess(accountIntent);
    }
  };

  return (
    <div
      className={
        isMandatoryGate
          ? 'no-print min-h-[100dvh] w-full flex flex-col items-center justify-center p-0 sm:p-4 lg:p-6 bg-[#F3EFEA] relative overflow-y-auto app-safe-screen'
          : 'no-print fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-[#2C1215]/75 backdrop-blur-sm animate-fadeIn overflow-y-auto app-safe-screen'
      }
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      {isMandatoryGate && <div className="allforu-progress-bar no-print" />}

      {isMandatoryGate && (
        <div className="hidden sm:flex w-full max-w-5xl mb-3 items-center justify-between text-[#1C1917] px-2">
          <div className="flex items-center gap-2.5">
            <span className="text-xl font-extrabold tracking-tight text-[#1C1917]">
              PakEdu Portal
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E7E0D4] text-[#57534E] border border-[#D6CCC2]">
              Allforu × Sindh SELD Enterprise ERP
            </span>
          </div>
          <span className="text-xs font-mono text-[#57534E]">
            Unified Authentication &amp; Role Portal
          </span>
        </div>
      )}

      {/* Split-Screen Layout: Desktop = Form LEFT (7 cols) + Branding RIGHT (5 cols) | Mobile = Slim Top Banner + Primary Form */}
      <div className="relative w-full max-w-5xl bg-[#FFFDF9] dark:bg-[#211415] sm:rounded-2xl lg:rounded-3xl shadow-2xl border-0 sm:border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[100dvh] sm:min-h-0">
        {/* Right Branding Panel on Desktop | Slim Top Banner on Mobile */}
        <div
          className="order-1 lg:order-2 lg:col-span-5 px-4 pb-4 pt-[max(1rem,var(--app-safe-top,0px))] sm:p-6 lg:p-8 text-[#FAF8F5] flex flex-col justify-between relative overflow-hidden"
          style={{
            background: 'linear-gradient(155deg, #58181D 0%, #3F1014 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-[#C2410C]/20 blur-2xl"
          />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFDF9]/10 backdrop-blur-xs text-[11px] font-semibold tracking-wider uppercase text-[#FAF8F5] border border-[rgba(255,253,249,0.18)]">
                <Sparkles className="w-3.5 h-3.5 text-[#FED7AA]" />
                PakEdu × AtlierCV ID
              </div>
              {!isMandatoryGate && (
                <button
                  type="button"
                  onClick={onClose}
                  className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-[#E7E0D4] hover:text-[#FAF8F5] rounded-xl cursor-pointer"
                  aria-label="Close authentication modal"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            <h2
              id="auth-modal-title"
              className="text-lg sm:text-xl lg:text-3xl font-extrabold tracking-tight text-[#FAF8F5] mt-3 lg:mt-5 leading-tight"
            >
              PakEdu SELD ERP &amp; School Portal
            </h2>
            <p className="text-xs sm:text-sm text-[#E7E0D4] mt-1.5 lg:mt-3 leading-relaxed">
              One unified login for School Admins, Teachers, Parents, and Sindh SELD AI Educators.
            </p>

            {/* Full Feature Highlights (Visible on Desktop Split-Screen) */}
            <div className="hidden lg:flex flex-col mt-6 space-y-3 text-xs text-[#E7E0D4]">
              <div
                className="flex items-start gap-2.5 p-2.5 rounded-xl"
                style={{
                  backgroundColor: 'rgba(255, 253, 249, 0.06)',
                  border: '1px solid rgba(255, 253, 249, 0.14)',
                }}
              >
                <ShieldCheck className="w-4 h-4 text-[#FED7AA] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#FAF8F5]">Complete School ERP:</strong> Admissions, Daily Roll Call, Timetable, Homework &amp; A4 Certificates.
                </span>
              </div>
              <div
                className="flex items-start gap-2.5 p-2.5 rounded-xl"
                style={{
                  backgroundColor: 'rgba(255, 253, 249, 0.06)',
                  border: '1px solid rgba(255, 253, 249, 0.14)',
                }}
              >
                <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#FAF8F5]">Fees, Exams &amp; Parent Portal:</strong> Dynamic fee vouchers, published report cards &amp; parent read-only tracking.
                </span>
              </div>
              <div
                className="flex items-start gap-2.5 p-2.5 rounded-xl"
                style={{
                  backgroundColor: 'rgba(255, 253, 249, 0.06)',
                  border: '1px solid rgba(255, 253, 249, 0.14)',
                }}
              >
                <ShieldCheck className="w-4 h-4 text-[#FED7AA] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#FAF8F5]">Educator AI Studio &amp; AtlierCV:</strong> Sindh STBB/PTB lessons, 2026 Salary calculator &amp; ATS CV builder.
                </span>
              </div>
            </div>
          </div>

          <div className="hidden lg:flex relative z-10 mt-8 pt-4 border-t border-[rgba(255,253,249,0.16)] items-center justify-between text-[11px] text-[#E7E0D4]">
            <span>Firebase: {UNIFIED_FIREBASE_PROJECT_ID}</span>
            <a
              href={ATLIER_CV_LIVE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#FED7AA] hover:text-[#FAF8F5] font-semibold"
            >
              AtlierCV Live <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Left Authentication Form Panel on Desktop | Primary Focus on Mobile */}
        <div className="order-2 lg:order-1 lg:col-span-7 p-4 sm:p-6 lg:p-8 bg-[#FFFDF9] dark:bg-[#211415] text-[#1C1917] dark:text-[#FAF8F5] flex flex-col justify-between overflow-y-auto lg:max-h-[92vh]">
          <div>
            {/* Logout Notice Banner (Shown when user logs out from Portal or AtlierCV) */}
            {logoutNotice && (
              <div className="mb-4 p-3 rounded-xl bg-[#FEF2F2] dark:bg-[#3F1014]/60 border border-[#FECACA] dark:border-[#7F1D1D]/60 text-xs font-medium text-[#7F1D1D] dark:text-[#FCA5A5] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C2410C] shrink-0" />
                <span>{logoutNotice}</span>
              </div>
            )}

            {/* Top Mode Switcher & Close Button */}
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]">
              <div className="grid grid-cols-3 w-full sm:w-auto rounded-xl bg-[#F3EFEA] dark:bg-[#2C1215] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${mode === 'signin'
                    ? 'bg-[#7F1D1D] text-white shadow-xs'
                    : 'text-[#57534E] dark:text-[#E7E0D4] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
                    }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${mode === 'signup'
                    ? 'bg-[#7F1D1D] text-white shadow-xs'
                    : 'text-[#57534E] dark:text-[#E7E0D4] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
                    }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setErrorMessage(null);
                    setSuccessMessage(null);
                  }}
                  className={`min-h-[44px] sm:min-h-[38px] px-2 sm:px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${mode === 'reset'
                    ? 'bg-[#7F1D1D] text-white shadow-xs'
                    : 'text-[#57534E] dark:text-[#E7E0D4] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
                    }`}
                >
                  Reset Password
                </button>
              </div>

              {!isMandatoryGate ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 text-[#78716C] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] rounded-lg cursor-pointer"
                  aria-label="Close authentication modal"
                >
                  <X className="w-5 h-5" />
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FFF7ED] dark:bg-[#7C2D12]/40 text-[#C2410C] dark:text-[#FDBA74] border border-[#FED7AA] dark:border-[#C2410C]/50">
                  Login Required
                </span>
              )}
            </div>

            {/* Google Sign-In Button (Hidden on Email-Free Student Signup) */}
            {mode !== 'reset' && !(mode === 'signup' && accountIntent === 'student') && (
              <div className="mt-5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleAuth}
                  className="w-full flex items-center justify-center gap-3 py-2.5 px-4 text-xs sm:text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5] bg-[#FFFDF9] dark:bg-[#2C1215] border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] hover:bg-[#FAF8F5] dark:hover:bg-[#4A1C20]/70 rounded-xl shadow-2xs transition-all cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.72-2.45 1.16-4.22 1.16-3.24 0-5.98-2.18-6.96-5.11H1.05v3.14C3.06 21.2 7.22 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.04 14.04c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.32H1.05C.38 7.66 0 9.18 0 11.75s.38 4.09 1.05 5.43l3.99-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.22 0 3.06 2.8 1.05 6.32l3.99 3.14c.98-2.93 3.72-5.11 6.96-5.11z"
                    />
                  </svg>
                  <span>Continue with Google Account</span>
                </button>

                <div className="relative my-4 flex items-center justify-center">
                  <div className="border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] w-full" />
                  <span className="bg-[#FFFDF9] dark:bg-[#211415] px-3 text-[11px] uppercase tracking-wider text-[#78716C] dark:text-[#D6CCC2] font-medium whitespace-nowrap">
                    or continue with email
                  </span>
                  <div className="border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] w-full" />
                </div>
              </div>
            )}

            {/* Email / Student ID Sign-In Form Hint */}
            {mode === 'signin' && (
              <div className="p-3 bg-[#FAF8F5] dark:bg-[#2C1215]/70 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl text-xs text-[#1C1917] dark:text-[#FAF8F5] flex items-start gap-2.5 my-2">
                <Sparkles className="w-4 h-4 text-[#C2410C] dark:text-[#FDBA74] shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed text-[#57534E] dark:text-[#E7E0D4]">
                  Sign in with your registered <strong className="text-[#1C1917] dark:text-[#FAF8F5]">Email</strong> (Admin, Teacher, Parent) or <strong className="text-[#1C1917] dark:text-[#FAF8F5]">Student GR / ID</strong> (e.g. <span className="font-mono font-semibold text-[#7F1D1D] dark:text-[#FCA5A5]">GR-1001</span>) for Students. You will be routed automatically to your dashboard.
                </p>
              </div>
            )}
            <form onSubmit={handleEmailAuth} className="space-y-3.5 mt-3">
              {mode === 'signup' && (
                <>
                  {/* Step 1: Account Intent Selection (General vs School Management) */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4]">
                      Select Account Type (اکاؤنٹ کی قسم منتخب کریں):
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {/* Option 1: General User (AI Tools Only) */}
                      <div
                        onClick={() => setAccountIntent('general')}
                        className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between text-left ${accountIntent === 'general'
                          ? 'border-[#7F1D1D] bg-[#FEF2F2]/70 dark:bg-[#3F1014]/40 text-[#1C1917] dark:text-[#FAF8F5] shadow-xs'
                          : 'border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] hover:border-[#D6CCC2] bg-[#FFFDF9] dark:bg-[#2C1215] text-[#57534E] dark:text-[#D6CCC2]'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-2">
                            <div className={`p-1 rounded-md ${accountIntent === 'general' ? 'bg-[#7F1D1D] text-white' : 'bg-[#F3EFEA] dark:bg-[#3F1014] text-[#78716C] dark:text-[#D6CCC2]'}`}>
                              <Sparkles className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs font-bold leading-tight">General User</span>
                          </div>
                          <input
                            type="radio"
                            name="accountIntent"
                            checked={accountIntent === 'general'}
                            onChange={() => setAccountIntent('general')}
                            className="text-[#7F1D1D] focus:ring-[#7F1D1D] cursor-pointer"
                          />
                        </div>
                        <p className="text-[11px] mt-1.5 text-[#57534E] dark:text-[#D6CCC2] leading-snug">
                          AI Tools (Lesson Plans, Papers, Salary &amp; CV Studio)
                        </p>
                      </div>

                      {/* Option 2: School Management (Admin/Teacher) */}
                      <div
                        onClick={() => setAccountIntent('sms')}
                        className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between text-left ${accountIntent === 'sms'
                          ? 'border-[#7F1D1D] bg-[#FEF2F2]/70 dark:bg-[#3F1014]/40 text-[#1C1917] dark:text-[#FAF8F5] shadow-xs'
                          : 'border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] hover:border-[#D6CCC2] bg-[#FFFDF9] dark:bg-[#2C1215] text-[#57534E] dark:text-[#D6CCC2]'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-2">
                            <div className={`p-1 rounded-md ${accountIntent === 'sms' ? 'bg-[#7F1D1D] text-white' : 'bg-[#F3EFEA] dark:bg-[#3F1014] text-[#78716C] dark:text-[#D6CCC2]'}`}>
                              <Building className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs font-bold leading-tight">School Staff</span>
                          </div>
                          <input
                            type="radio"
                            name="accountIntent"
                            checked={accountIntent === 'sms'}
                            onChange={() => setAccountIntent('sms')}
                            className="text-[#7F1D1D] focus:ring-[#7F1D1D] cursor-pointer"
                          />
                        </div>
                        <p className="text-[11px] mt-1.5 text-[#57534E] dark:text-[#D6CCC2] leading-snug">
                          Admin / Teacher (Register or Join School, Classes, Attendance)
                        </p>
                      </div>

                      {/* Option 3: Parent / Guardian (Read-Only Child Portal) */}
                      <div
                        onClick={() => setAccountIntent('parent')}
                        className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between text-left ${accountIntent === 'parent'
                          ? 'border-[#7F1D1D] bg-[#FEF2F2]/70 dark:bg-[#3F1014]/40 text-[#1C1917] dark:text-[#FAF8F5] shadow-xs'
                          : 'border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] hover:border-[#D6CCC2] bg-[#FFFDF9] dark:bg-[#2C1215] text-[#57534E] dark:text-[#D6CCC2]'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-2">
                            <div className={`p-1 rounded-md ${accountIntent === 'parent' ? 'bg-[#7F1D1D] text-white' : 'bg-[#F3EFEA] dark:bg-[#3F1014] text-[#78716C] dark:text-[#D6CCC2]'}`}>
                              <GraduationCap className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs font-bold leading-tight">Parent / Guardian</span>
                          </div>
                          <input
                            type="radio"
                            name="accountIntent"
                            checked={accountIntent === 'parent'}
                            onChange={() => setAccountIntent('parent')}
                            className="text-[#7F1D1D] focus:ring-[#7F1D1D] cursor-pointer"
                          />
                        </div>
                        <p className="text-[11px] mt-1.5 text-[#57534E] dark:text-[#D6CCC2] leading-snug">
                          Link Child GR# for Attendance, Fees &amp; Report Cards (Read-Only)
                        </p>
                      </div>

                      {/* Option 4: Student (Read-Only Student Portal) */}
                      <div
                        onClick={() => setAccountIntent('student')}
                        className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between text-left sm:col-span-3 ${accountIntent === 'student'
                          ? 'border-[#C2410C] bg-[#FFF7ED]/70 dark:bg-[#7C2D12]/40 text-[#1C1917] dark:text-[#FAF8F5] shadow-xs'
                          : 'border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] hover:border-[#D6CCC2] bg-[#FFFDF9] dark:bg-[#2C1215] text-[#57534E] dark:text-[#D6CCC2]'
                          }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-2">
                            <div className={`p-1 rounded-md ${accountIntent === 'student' ? 'bg-[#C2410C] text-white' : 'bg-[#F3EFEA] dark:bg-[#3F1014] text-[#78716C] dark:text-[#D6CCC2]'}`}>
                              <GraduationCap className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-xs font-bold leading-tight">Student Account (Read-Only Portal)</span>
                          </div>
                          <input
                            type="radio"
                            name="accountIntent"
                            checked={accountIntent === 'student'}
                            onChange={() => setAccountIntent('student')}
                            className="text-[#C2410C] focus:ring-[#C2410C] cursor-pointer"
                          />
                        </div>
                        <p className="text-[11px] mt-1 text-[#57534E] dark:text-[#D6CCC2] leading-snug">
                          Link your GR# &amp; Student Invite Code to view your Attendance, Homework, Class Timetable &amp; Report Cards.
                        </p>
                      </div>
                    </div>

                    {/* Step 2: Conditional Role Selection for School Management */}
                    {accountIntent === 'sms' && (
                      <div className="p-3 bg-[#FEF2F2]/70 dark:bg-[#3F1014]/30 border border-[#FECACA] dark:border-[#7F1D1D]/60 rounded-xl space-y-2 mt-2 animate-in fade-in slide-in-from-top-1 duration-200">
                        <div className="flex items-center justify-between">
                          <label className="block text-[11px] font-bold text-[#7F1D1D] dark:text-[#FCA5A5]">
                            Select your School Role (ادارہ جاتی کردار منتخب کریں):
                          </label>
                          <span className="text-[10px] text-[#7F1D1D] dark:text-[#FCA5A5] font-semibold uppercase tracking-wider">
                            Step 2 of 2
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {/* Option 1: Register New School (Admin/Principal) */}
                          <div
                            onClick={() => setSmsRoleIntent('admin')}
                            className={`p-2.5 rounded-lg border-2 cursor-pointer transition-all flex items-start gap-2.5 text-left ${smsRoleIntent === 'admin'
                              ? 'border-[#7F1D1D] bg-[#FFFDF9] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5] shadow-xs'
                              : 'border-[#FECACA]/70 dark:border-[#7F1D1D]/60 hover:border-[#7F1D1D] bg-white/60 dark:bg-[#211415]/50 text-[#57534E] dark:text-[#D6CCC2]'
                              }`}
                          >
                            <input
                              type="radio"
                              name="smsRoleIntent"
                              value="admin"
                              checked={smsRoleIntent === 'admin'}
                              onChange={() => setSmsRoleIntent('admin')}
                              className="mt-0.5 text-[#7F1D1D] focus:ring-[#7F1D1D] cursor-pointer shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <Building className="w-3.5 h-3.5 text-[#7F1D1D] dark:text-[#FCA5A5] shrink-0" />
                                <span className="text-xs font-bold leading-tight truncate">Register a New School</span>
                              </div>
                              <span className="block text-[11px] text-[#7F1D1D] dark:text-[#FCA5A5] font-semibold mt-0.5">
                                (I am Admin / Principal)
                              </span>
                              <span className="block text-[10px] text-[#57534E] dark:text-[#D6CCC2] mt-1 leading-snug">
                                Submit institution for Super Admin review &amp; setup
                              </span>
                            </div>
                          </div>

                          {/* Option 2: Join Existing School (Teacher) */}
                          <div
                            onClick={() => setSmsRoleIntent('teacher')}
                            className={`p-2.5 rounded-lg border-2 cursor-pointer transition-all flex items-start gap-2.5 text-left ${smsRoleIntent === 'teacher'
                              ? 'border-[#7F1D1D] bg-[#FFFDF9] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5] shadow-xs'
                              : 'border-[#FECACA]/70 dark:border-[#7F1D1D]/60 hover:border-[#7F1D1D] bg-white/60 dark:bg-[#211415]/50 text-[#57534E] dark:text-[#D6CCC2]'
                              }`}
                          >
                            <input
                              type="radio"
                              name="smsRoleIntent"
                              value="teacher"
                              checked={smsRoleIntent === 'teacher'}
                              onChange={() => setSmsRoleIntent('teacher')}
                              className="mt-0.5 text-[#7F1D1D] focus:ring-[#7F1D1D] cursor-pointer shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <GraduationCap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="text-xs font-bold leading-tight truncate">Join Existing School</span>
                              </div>
                              <span className="block text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
                                (I am a Teacher)
                              </span>
                              <span className="block text-[10px] text-[#57534E] dark:text-[#D6CCC2] mt-1 leading-snug">
                                Apply to join with SEMIS code &amp; get class roster
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Dynamic Fields 1: General User Full Name */}
                  {accountIntent === 'general' && (
                    <div>
                      <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                        Full Name (Teacher / Officer Name) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="e.g., Muhammad Farooq (PST / JEST)"
                          className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                          required
                        />
                      </div>
                    </div>
                  )}

                  {/* Dynamic Fields 2: Admin Registration Fields */}
                  {accountIntent === 'sms' && smsRoleIntent === 'admin' && (
                    <div className="space-y-3 pt-2 border-t border-[#FECACA] dark:border-[#7F1D1D]/60 animate-in fade-in duration-200">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#7F1D1D] dark:text-[#FCA5A5]">
                        <Building className="w-4 h-4 shrink-0 text-[#7F1D1D] dark:text-[#FCA5A5]" />
                        <span>School Institutional Information (اسکول و ایڈمن تفصیلات):</span>
                      </div>

                      {/* Admin Full Name */}
                      <div>
                        <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                          Admin / Principal Full Name <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={adminFullName}
                            onChange={(e) => setAdminFullName(e.target.value)}
                            placeholder="e.g., Muhammad Farooq (Headmaster)"
                            className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                            required
                          />
                        </div>
                      </div>

                      {/* Official School Name */}
                      <div>
                        <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                          Official School Name (سرکاری یا پرائیویٹ اسکول کا نام) <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <SchoolIcon className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={schoolName}
                            onChange={(e) => setSchoolName(e.target.value)}
                            placeholder="e.g., Govt. Comprehensive High School Latifabad"
                            className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                            required
                          />
                        </div>
                      </div>

                      {/* SEMIS Code & Educational Board */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            SEMIS Code (8–9 digits) <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <KeyRound className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={semisCode}
                              onChange={(e) => setSemisCode(e.target.value)}
                              placeholder="e.g., 403020101"
                              maxLength={10}
                              className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                              required
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Educational Board <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={board}
                            onChange={(e) => setBoard(e.target.value as any)}
                            className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D] cursor-pointer"
                          >
                            <option value="Sindh STBB">Sindh STBB (Jamshoro)</option>
                            <option value="Punjab PTB">Punjab PTB (Lahore)</option>
                            <option value="Federal">Federal (Islamabad)</option>
                          </select>
                        </div>
                      </div>

                      {/* District & Taluka */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            District (ضلع) <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <MapPin className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={district}
                              onChange={(e) => setDistrict(e.target.value)}
                              placeholder="e.g., Hyderabad"
                              className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                              required
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Taluka / Tehsil (تعلقہ) <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={taluka}
                            onChange={(e) => setTaluka(e.target.value)}
                            placeholder="e.g., Latifabad"
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                            required
                          />
                        </div>
                      </div>

                      {/* Official Phone Number */}
                      <div>
                        <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                          Official Phone / WhatsApp Number <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={adminPhone}
                            onChange={(e) => setAdminPhone(e.target.value)}
                            placeholder="0300-1234567"
                            className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Dynamic Fields 3: Teacher Join Fields */}
                  {accountIntent === 'sms' && smsRoleIntent === 'teacher' && (
                    <div className="space-y-3 pt-2 border-t border-[#FECACA] dark:border-[#7F1D1D]/60 animate-in fade-in duration-200">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        <GraduationCap className="w-4 h-4 shrink-0" />
                        <span>Teacher Credentials &amp; Target School (استاد کی تفصیلات):</span>
                      </div>

                      {/* Teacher Full Name & Father Name */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Teacher Full Name <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <UserIcon className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={teacherFullName}
                              onChange={(e) => setTeacherFullName(e.target.value)}
                              placeholder="e.g., Ms. Shabana Parveen"
                              className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                              required
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Father's Name (والد کا نام) <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={fatherName}
                            onChange={(e) => setFatherName(e.target.value)}
                            placeholder="e.g., Abdul Sattar"
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                            required
                          />
                        </div>
                      </div>

                      {/* CNIC & Designation */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            CNIC Number (شناختی کارڈ) <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={cnic}
                            onChange={(e) => setCnic(e.target.value)}
                            placeholder="41303-1234567-1"
                            maxLength={15}
                            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Designation (عہدہ) <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={designation}
                            onChange={(e) => setDesignation(e.target.value)}
                            className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D] cursor-pointer"
                          >
                            <option value="PST">PST (Primary School Teacher)</option>
                            <option value="JEST">JEST (Junior Elementary School Teacher)</option>
                            <option value="HST">HST (High School Teacher)</option>
                            <option value="Subject Specialist">Subject Specialist (SS)</option>
                          </select>
                        </div>
                      </div>

                      {/* Phone & Target SEMIS */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Official Phone / WhatsApp <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Phone className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={teacherPhone}
                              onChange={(e) => setTeacherPhone(e.target.value)}
                              placeholder="0300-1234567"
                              className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                              required
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Target School to Join <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Building className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <select
                              value={isManualSemis ? 'manual' : selectedSchoolId}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === 'manual') {
                                  setIsManualSemis(true);
                                  setSelectedSchoolId('');
                                } else {
                                  setIsManualSemis(false);
                                  setSelectedSchoolId(val);
                                  const pool = availableSchools.length > 0 ? availableSchools : registeredSchools;
                                  const found = pool.find((s) => s.id === val);
                                  if (found) {
                                    setTargetSemisCode(found.semisCode);
                                  }
                                }
                              }}
                              className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D] cursor-pointer"
                              required={!isManualSemis}
                            >
                              {isLoadingSchools && (
                                <option value="">Loading registered schools...</option>
                              )}
                              {!isLoadingSchools && (availableSchools.length > 0 || registeredSchools.length > 0) && (
                                <>
                                  <option value="">-- Select Your School from Directory --</option>
                                  {(availableSchools.length > 0 ? availableSchools : registeredSchools).map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.name} — SEMIS: {s.semisCode} ({s.district})
                                    </option>
                                  ))}
                                </>
                              )}
                              <option value="manual">Other School (Enter SEMIS Manually)...</option>
                            </select>
                          </div>

                          {/* Fallback or Manual SEMIS entry */}
                          {isManualSemis ? (
                            <div className="mt-2">
                              <input
                                type="text"
                                value={targetSemisCode}
                                onChange={(e) => setTargetSemisCode(e.target.value)}
                                placeholder="Enter 8-9 digit SEMIS Code"
                                maxLength={10}
                                className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                                required
                              />
                            </div>
                          ) : (
                            targetSemisCode && (
                              <div className="mt-1 flex items-center justify-between text-[11px] text-[#57534E] dark:text-[#D6CCC2] px-1">
                                <span>Official SEMIS Code:</span>
                                <span className="font-mono font-bold text-[#7F1D1D] dark:text-[#FCA5A5]">
                                  {targetSemisCode}
                                </span>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Parent / Guardian Verification & Child Link Fields */}
                  {accountIntent === 'parent' && (
                    <div className="space-y-3 p-3.5 bg-[#FEF2F2]/70 dark:bg-[#3F1014]/25 border border-[#FECACA] dark:border-[#7F1D1D]/60 rounded-xl animate-in fade-in duration-200">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#7F1D1D] dark:text-[#FCA5A5]">
                        <GraduationCap className="w-4 h-4 text-[#7F1D1D] dark:text-[#FCA5A5]" />
                        <span>Parent / Guardian &amp; Child Verification (والدین و طالب علم کی تصدیق):</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Parent / Guardian Full Name <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <UserIcon className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={parentFullName}
                              onChange={(e) => setParentFullName(e.target.value)}
                              placeholder="e.g., Ghulam Mustafa Solangi"
                              className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                              required
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Guardian Mobile Number
                          </label>
                          <div className="relative">
                            <Phone className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={parentPhone}
                              onChange={(e) => setParentPhone(e.target.value)}
                              placeholder="0300-1234567"
                              className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                          Child&apos;s School <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <Building className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <select
                            value={parentIsManualSemis ? 'manual' : parentSelectedSchoolId}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'manual') {
                                setParentIsManualSemis(true);
                                setParentSelectedSchoolId('');
                              } else {
                                setParentIsManualSemis(false);
                                setParentSelectedSchoolId(val);
                                const pool = availableSchools.length > 0 ? availableSchools : registeredSchools;
                                const found = pool.find((s) => s.id === val);
                                if (found) {
                                  setParentTargetSemisCode(found.semisCode);
                                }
                              }
                            }}
                            className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D] cursor-pointer"
                            required={!parentIsManualSemis}
                          >
                            {isLoadingSchools && (
                              <option value="">Loading schools directory...</option>
                            )}
                            {!isLoadingSchools && (availableSchools.length > 0 || registeredSchools.length > 0) && (
                              <>
                                <option value="">-- Select Your Child&apos;s School --</option>
                                {(availableSchools.length > 0 ? availableSchools : registeredSchools).map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name} — SEMIS: {s.semisCode}
                                  </option>
                                ))}
                              </>
                            )}
                            <option value="manual">Enter School SEMIS Code Manually...</option>
                          </select>
                        </div>

                        {parentIsManualSemis && (
                          <div className="mt-2">
                            <input
                              type="text"
                              value={parentTargetSemisCode}
                              onChange={(e) => setParentTargetSemisCode(e.target.value)}
                              placeholder="Enter 8-9 digit School SEMIS Code"
                              maxLength={12}
                              className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                              required
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Child&apos;s GR Number <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={childGrNumber}
                            onChange={(e) => setChildGrNumber(e.target.value.toUpperCase())}
                            placeholder="e.g., GR-1001"
                            className="w-full px-3.5 py-2.5 text-sm font-mono uppercase rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Parent Invite Code (if provided by school)
                          </label>
                          <div className="relative">
                            <KeyRound className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={parentInviteCode}
                              onChange={(e) => setParentInviteCode(e.target.value.toUpperCase())}
                              placeholder="e.g., PKE-AB12CD"
                              className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono uppercase rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                            />
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#7F1D1D] dark:text-[#FCA5A5] leading-snug">
                        Instant verification matches your email registered with the school, your Parent Invite Code, or your Guardian Phone number.
                      </p>
                    </div>
                  )}

                  {/* Student Verification & Profile Link Fields */}
                  {accountIntent === 'student' && (
                    <div className="space-y-3 p-3.5 bg-[#FFF7ED]/70 dark:bg-[#7C2D12]/25 border border-[#FED7AA] dark:border-[#C2410C]/50 rounded-xl animate-in fade-in duration-200">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#C2410C] dark:text-[#FDBA74]">
                        <GraduationCap className="w-4 h-4 text-[#C2410C] dark:text-[#FDBA74]" />
                        <span>Student Identity &amp; GR Verification (طالب علم کی تصدیق):</span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                          Student Full Name <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={studentFullName}
                            onChange={(e) => setStudentFullName(e.target.value)}
                            placeholder="e.g., Ali Hassan Solangi"
                            className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                          Your School <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <Building className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <select
                            value={studentIsManualSemis ? 'manual' : studentSelectedSchoolId}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'manual') {
                                setStudentIsManualSemis(true);
                                setStudentSelectedSchoolId('');
                              } else {
                                setStudentIsManualSemis(false);
                                setStudentSelectedSchoolId(val);
                                const pool = availableSchools.length > 0 ? availableSchools : registeredSchools;
                                const found = pool.find((s) => s.id === val);
                                if (found) {
                                  setStudentTargetSemisCode(found.semisCode);
                                }
                              }
                            }}
                            className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-xs rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#C2410C] cursor-pointer"
                            required={!studentIsManualSemis}
                          >
                            {isLoadingSchools && (
                              <option value="">Loading schools directory...</option>
                            )}
                            {!isLoadingSchools && (availableSchools.length > 0 || registeredSchools.length > 0) && (
                              <>
                                <option value="">-- Select Your School --</option>
                                {(availableSchools.length > 0 ? availableSchools : registeredSchools).map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name} — SEMIS: {s.semisCode}
                                  </option>
                                ))}
                              </>
                            )}
                            <option value="manual">Enter School SEMIS Code Manually...</option>
                          </select>
                        </div>

                        {studentIsManualSemis && (
                          <div className="mt-2">
                            <input
                              type="text"
                              value={studentTargetSemisCode}
                              onChange={(e) => setStudentTargetSemisCode(e.target.value)}
                              placeholder="Enter 8-9 digit School SEMIS Code"
                              maxLength={12}
                              className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                              required
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Student ID / GR Number <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={studentGrNumber}
                            onChange={(e) => setStudentGrNumber(e.target.value.toUpperCase())}
                            placeholder="e.g., GR-1001 or std_001"
                            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono uppercase rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                            Student Invite Code <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <KeyRound className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={studentInviteCode}
                              onChange={(e) => setStudentInviteCode(e.target.value.toUpperCase())}
                              placeholder="e.g., STU-1001-XXXX"
                              className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm font-mono uppercase rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                              required
                            />
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#C2410C] dark:text-[#FDBA74] leading-snug">
                        No email required! Enter your Student ID / GR Number and the Student Invite Code created on your Admin or Parent Dashboard.
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* Email Address or Student GR/ID (hidden on email-free Student Signup) */}
              {!(mode === 'signup' && accountIntent === 'student') && (
                <div>
                  <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4] mb-1">
                    {mode === 'signup' && accountIntent === 'sms'
                      ? smsRoleIntent === 'admin'
                        ? 'Admin Official Email (Login ID) *'
                        : 'Teacher Official Email (Login ID) *'
                      : mode === 'signup' && accountIntent === 'parent'
                        ? 'Parent Email Address (matches school record if pre-linked) *'
                        : mode === 'signin'
                          ? 'Email Address or Student GR / ID *'
                          : 'Email Address *'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={mode === 'signup' ? 'email' : 'text'}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        // Trigger auto-school lookup for ANY portal ID format (PAK-...-P-... or PAK-...-S-... or GR-... or std_...)
                        // Use isGrOrStudentIdInput to catch partial input, but only fetch if it looks like a portal ID pattern
                        const val = e.target.value.trim();
                        if (mode === 'signin' && isGrOrStudentIdInput(val)) {
                          const looksLikePortalId = val.toUpperCase().includes('-P-') || val.toUpperCase().includes('-S-') || /^GR-/i.test(val) || /^std_/i.test(val);
                          if (looksLikePortalId) {
                            console.log('[AUTO SCHOOL] checking:', val);
                            fetchPortalLookupFromFirestore(val).then((res) => {
                              console.log('[AUTO SCHOOL] lookup result:', res);
                              if (res?.schoolId) {
                                console.log('[AUTO SCHOOL] portalLookup fetch for', val, '→ schoolId:', res.schoolId, 'recordId:', res.recordId);
                                setLoginSchoolId(res.schoolId);
                                if (res.recordId) {
                                  setLoginGrNumber(res.recordId);
                                }
                                if (res.role) {
                                  setAccountIntent(res.role);
                                }
                                // Also set semisCode for dropdown
                                const schoolPool = availableSchools.length > 0 ? availableSchools : registeredSchools;
                                const found = schoolPool.find((s) => s.id === res.schoolId);
                                if (found) {
                                  setLoginTargetSemisCode(found.semisCode);
                                  setLoginIsManualSemis(false);
                                } else {
                                  setLoginIsManualSemis(true);
                                }
                              }
                            });
                          }
                        }
                      }}
                      autoCapitalize="none"
                      placeholder={
                        mode === 'signin'
                          ? 'Email (teacher@...) or Student GR / ID (e.g., GR-1001, PAK-...-S-...)'
                          : 'teacher@seld.gos.pk or Gmail address'
                      }
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                      required
                    />
                  </div>

                  {mode === 'signin' && isGrOrStudentIdInput(email) && (
                    <div className="mt-2.5 p-3 rounded-xl bg-[#FFF7ED]/90 dark:bg-[#7C2D12]/35 border border-[#FED7AA] dark:border-[#C2410C]/50 space-y-2">
                      <label className="block text-[11px] font-bold text-[#C2410C] dark:text-[#FDBA74]">
                        Student GR / ID detected — Select Your School *
                      </label>
                      <select
                        value={loginIsManualSemis ? 'manual' : loginSchoolId}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'manual') {
                            setLoginIsManualSemis(true);
                            setLoginSchoolId('manual');
                          } else {
                            setLoginIsManualSemis(false);
                            setLoginSchoolId(val);
                            const found = (availableSchools.length > 0 ? availableSchools : registeredSchools).find(
                              (s) => s.id === val
                            );
                            if (found) setLoginTargetSemisCode(found.semisCode);
                          }
                        }}
                        className="w-full min-h-[40px] px-3 py-2 text-xs rounded-lg border border-[#FED7AA] dark:border-[#C2410C]/50 bg-[#FFFDF9] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                      >
                        {isLoadingSchools ? (
                          <option value="">Loading active schools...</option>
                        ) : (
                          <>
                            <option value="">-- Select School --</option>
                            {(availableSchools.length > 0 ? availableSchools : registeredSchools).map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} — SEMIS: {s.semisCode}
                              </option>
                            ))}
                          </>
                        )}
                        <option value="manual">Enter School SEMIS Code Manually...</option>
                      </select>

                      {loginIsManualSemis && (
                        <input
                          type="text"
                          value={loginTargetSemisCode}
                          onChange={(e) => setLoginTargetSemisCode(e.target.value)}
                          placeholder="Enter School SEMIS Code (e.g., 419030330)"
                          maxLength={12}
                          className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#FED7AA] dark:border-[#C2410C]/50 bg-[#FFFDF9] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
                          required
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Password */}
              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-[#44403C] dark:text-[#E7E0D4]">
                      {mode === 'signup' ? 'Create Password (min. 6 characters) *' : 'Password *'}
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => setMode('reset')}
                        className="text-[11px] font-semibold text-[#7F1D1D] dark:text-[#FCA5A5] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'signup'
                          ? 'Create password (min. 6 characters)'
                          : 'Enter your account password'
                      }
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215]/90 text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]"
                      required
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] py-2.5 px-5 rounded-xl text-xs sm:text-sm font-semibold text-[#FFFDF9] bg-[#C2410C] hover:bg-[#9A3412] shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {loading
                    ? 'Processing Authentication...'
                    : mode === 'signin'
                      ? 'Sign In to Portal & AtlierCV ID'
                      : mode === 'signup'
                        ? accountIntent === 'sms'
                          ? smsRoleIntent === 'admin'
                            ? 'Submit School Registration & Create Account'
                            : 'Submit Join Request & Create Account'
                          : accountIntent === 'parent'
                            ? 'Verify Child & Create Parent Account'
                            : accountIntent === 'student'
                              ? 'Verify Student & Create Account'
                              : 'Create Unified Account'
                        : 'Send Password Reset Email'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Success Banner */}
            {successMessage && (
              <div className="mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
                {successMessage}
              </div>
            )}

            {/* Diagnostic & Error Banner (Matches AtlierCV's smart diagnostics) */}
            {errorMessage && (
              <div className="mt-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs space-y-2.5">
                <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>

                {diagnosis?.isUnauthorizedDomain && (
                  <div className="bg-[#FFFDF9] dark:bg-[#2C1215] p-2.5 rounded-lg border border-amber-200 dark:border-[rgba(255,253,249,0.14)] text-[11px] text-[#44403C] dark:text-[#E7E0D4] space-y-1.5">
                    <p className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                      Firebase Console Domain Whitelist Steps:
                    </p>
                    <ol className="list-decimal list-inside space-y-1">
                      <li>
                        Open Firebase Console (Project:{' '}
                        <code className="font-mono font-bold">
                          {UNIFIED_FIREBASE_PROJECT_ID}
                        </code>
                        )
                      </li>
                      <li>
                        Go to{' '}
                        <strong>
                          Authentication → Settings → Authorized domains
                        </strong>
                      </li>
                      <li className="flex items-center justify-between gap-2 pt-1">
                        <span>
                          Add domain:{' '}
                          <code className="font-mono font-bold text-[#7F1D1D] dark:text-pink-400">
                            {currentHostname}
                          </code>
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyHostname}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#F3EFEA] dark:bg-[#3F1014] text-[#1C1917] dark:text-[#FAF8F5] font-semibold cursor-pointer"
                        >
                          {copiedHostname ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy Domain
                            </>
                          )}
                        </button>
                      </li>
                    </ol>
                  </div>
                )}

                {diagnosis?.isProviderDisabled && (
                  <div className="bg-[#FFFDF9] dark:bg-[#2C1215] p-3 rounded-lg border border-amber-200 dark:border-[rgba(255,253,249,0.14)] text-[11px] text-[#44403C] dark:text-[#E7E0D4] space-y-2">
                    <div className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] flex items-center justify-between">
                      <span>Enable Email/Password in Firebase Console:</span>
                      <a
                        href={`https://console.firebase.google.com/project/${UNIFIED_FIREBASE_PROJECT_ID}/authentication/providers`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#7F1D1D] dark:text-pink-400 hover:underline font-bold"
                      >
                        Open Console <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <p>
                      In Firebase Console (<code>{UNIFIED_FIREBASE_PROJECT_ID}</code>) →{' '}
                      <strong>Authentication → Sign-in method</strong>, click <strong>Email/Password</strong> and toggle <strong>Enable</strong>.
                    </p>
                  </div>
                )}

                {diagnosis?.shouldOfferDemoFallback && (
                  <button
                    type="button"
                    onClick={handleInstantFallbackSession}
                    className="w-full py-2 px-3 rounded-lg bg-[#7F1D1D] hover:bg-[#651414] text-white font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Continue with Instant Teacher Session (Offline-Ready Mode)
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] flex items-center justify-between text-[11px] text-[#57534E]">
            <span>Unified Firebase Auth (`pakedu-portal`)</span>
            <button
              type="button"
              onClick={handleInstantFallbackSession}
              className="text-[#7F1D1D] dark:text-pink-400 font-semibold hover:underline cursor-pointer"
            >
              🧪 Try Demo Mode (Sandbox) →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
