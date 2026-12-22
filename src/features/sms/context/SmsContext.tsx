import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Loader2, RefreshCw, X } from 'lucide-react';
import { logger } from '../../../utils/logger';
import {
  UserRole,
  School,
  ClassSection,
  TeacherInfo,
  Student,
  DailyClassAttendance,
  UserProfile,
  TeacherJoinRequest,
  SchoolRegistrationRequest,
  SchoolStatus,
  PrimaryAdminType,
  ClassFeeStructure,
  FeePayment,
  FeeConcessionRule,
  Exam,
  StudentExamMarks,
  TimetableEntry,
  HomeworkItem,
  StudentCertificate,
  GlobalNotice,
  SchoolAnalyticsSummary,
  StudentPortalLink,
  SalaryStructure,
  SalaryStructureAuditEntry,
  EmployeePayslip,
  PayrollSettings,
  SchoolLessonPlan,
  SchoolQuestionPaper,
  SubscriptionPlan,
  SchoolSubscription,
  BillingPaymentRecord,
  BillingFeatureKey,
  PaymentGatewayProvider,
  PlanDuration,
  NotificationTemplate,
  SchoolNotificationSettings,
  ParentNotificationPreferences,
  NotificationQueueItem,
  NotificationChannel,
  NotificationTemplateType,
  NotificationTriggerSource,
  BulkImportEntityType,
  BulkImportFieldKey,
  BulkImportProgress,
  BulkImportExecutionResult,
  SavedColumnMappingProfile,
  ExportDataType,
  ExportFileFormat,
  ExportHistoryRecord,
  BackupScheduleSettings,
  ExportProgressState,
  SchoolAnalyticsSnapshot,
  AuditLogAction,
  AuditLogRecord,
  AuditLogRetentionSettings,
  AuditLogTargetType,
  ChatAttachment,
  ChatMessage,
  ChatParticipantProfile,
  ChatParticipantRole,
  ChatThread,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketReply,
  SupportTicketStatus,
  BlogPost,
} from '../types';
import {
  buildDefaultNotificationTemplates,
  buildDefaultNotificationSettings,
  mergeWithDefaultNotificationTemplates,
  renderNotificationTemplate,
  resolveChannelsAndContactsForParent,
  buildDefaultParentNotificationPreferences,
} from '../utils/notificationHelpers';
import {
  computeStudentExamResult,
} from '../utils/examCalculations';
import {
  calculateStudentDiscount,
  getExpectedClassMonthlyFee,
} from '../utils/feeCalculations';
import {
  mergeWithDefaultPlans,
  createTrialSubscriptionForSchool,
  buildUpdatedSubscription,
  extendSubscriptionDays,
  evaluateSubscriptionStatus,
  evaluatePlanFeatureAccess,
  computeBillingRevenueMetrics,
  getPlanPriceForCycle,
  type PlanFeatureAccess,
  type SubscriptionStatusEvaluation,
  type BillingRevenueDashboardMetrics,
} from '../utils/billingHelpers';
import {
  filterLessonPlansForRole,
  filterQuestionPapersForRole,
} from '../utils/aiIntegrationHelpers';
import {
  INITIAL_MOCK_SCHOOL,
  INITIAL_MOCK_SCHOOLS,
  INITIAL_MOCK_CLASSES,
  INITIAL_MOCK_TEACHERS,
  INITIAL_MOCK_STUDENTS,
  INITIAL_MOCK_ATTENDANCE,
  INITIAL_MOCK_JOIN_REQUESTS,
  INITIAL_MOCK_SCHOOL_REG_REQUESTS,
  INITIAL_MOCK_FEE_STRUCTURES,
  INITIAL_MOCK_FEE_PAYMENTS,
  INITIAL_MOCK_FEE_CONCESSIONS,
  INITIAL_MOCK_EXAMS,
  INITIAL_MOCK_EXAM_MARKS,
  INITIAL_MOCK_TIMETABLE,
  INITIAL_MOCK_HOMEWORK,
  INITIAL_MOCK_CERTIFICATES,
  INITIAL_MOCK_GLOBAL_NOTICES,
  INITIAL_MOCK_SALARY_STRUCTURES,
  INITIAL_MOCK_PAYSLIPS,
  INITIAL_MOCK_SCHOOL_LESSON_PLANS,
  INITIAL_MOCK_SCHOOL_QUESTION_PAPERS,
  INITIAL_MOCK_SUBSCRIPTION_PLANS,
  INITIAL_MOCK_SCHOOL_SUBSCRIPTIONS,
  INITIAL_MOCK_BILLING_PAYMENTS,
} from '../data/mockSmsData';
import {
  FirestoreSyncError,
  isDeviceOffline,
  classifyFirestoreError,
  syncOfflineQueueItemToFirestore,
  saveSchoolToFirestore,
  fetchSchoolsFromFirestore,
  saveUserProfileToFirestore,
  saveClassToFirestore,
  deleteClassFromFirestore,
  fetchClassesFromFirestore,
  saveStudentToFirestore,
  saveStudentInviteCodeOnlyToFirestore,
  deleteStudentFromFirestore,
  fetchStudentsFromFirestore,
  saveAttendanceToFirestore,
  fetchAttendanceFromFirestore,
  saveJoinRequestToFirestore,
  fetchJoinRequestsFromFirestore,
  saveSchoolRegistrationRequestToFirestore,
  fetchSchoolRegistrationRequestsFromFirestore,
  saveTeacherToFirestore,
  fetchTeachersFromFirestore,
  saveFeeStructureToFirestore,
  fetchFeeStructuresFromFirestore,
  fetchSingleFeeStructureFromFirestore,
  deleteFeeStructureFromFirestore,
  saveFeePaymentToFirestore,
  fetchFeePaymentsFromFirestore,
  saveFeeConcessionToFirestore,
  fetchFeeConcessionsFromFirestore,
  deleteFeeConcessionFromFirestore,
  saveExamToFirestore,
  fetchExamsFromFirestore,
  deleteExamFromFirestore,
  saveStudentMarksToFirestore,
  fetchMarksFromFirestore,
  deleteStudentMarksFromFirestore,
  buildParentLinkId,
  generateParentInviteCode,
  saveParentStudentLinkToFirestore,
  verifyAndClaimParentLink,
  generateStudentInviteCode,
  saveStudentPortalLinkToFirestore,
  savePortalLookupToFirestore,
  fetchStudentPortalLinksForSchoolFromFirestore,
  verifyAndClaimStudentLink,
  fetchSingleClassFromFirestore,
  fetchSingleStudentFromFirestore,
  fetchChildFeePaymentsFromFirestore,
  fetchChildMarksFromFirestore,
  fetchPublishedExamsFromFirestore,
  saveTimetableEntryToFirestore,
  fetchTimetableFromFirestore,
  deleteTimetableEntryFromFirestore,
  saveHomeworkToFirestore,
  fetchHomeworkFromFirestore,
  deleteHomeworkFromFirestore,
  saveCertificateToFirestore,
  fetchCertificatesFromFirestore,
  deleteCertificateFromFirestore,
  saveSchoolAnalyticsToFirestore,
  saveGlobalNoticeToFirestore,
  fetchAllGlobalNoticesFromFirestore,
  fetchNoticesForSchoolFromFirestore,
  markGlobalNoticeAsReadInFirestore,
  deleteGlobalNoticeFromFirestore,
  saveSalaryStructureToFirestore,
  fetchSalaryStructuresFromFirestore,
  deleteSalaryStructureFromFirestore,
  savePayslipToFirestore,
  fetchPayslipsFromFirestore,
  fetchTeacherOwnPayslipsFromFirestore,
  fetchTeacherOwnSalaryStructureFromFirestore,
  subscribeTeacherOwnPayrollFromFirestore,
  fetchApprovedSchoolStaffUsersFromFirestore,
  deletePayslipFromFirestore,
  savePayrollSettingsToFirestore,
  fetchPayrollSettingsFromFirestore,
  saveSchoolLessonPlanToFirestore,
  fetchSchoolLessonPlansFromFirestore,
  fetchSharedLessonPlansForParentFromFirestore,
  deleteSchoolLessonPlanFromFirestore,
  saveSchoolQuestionPaperToFirestore,
  fetchSchoolQuestionPapersFromFirestore,
  deleteSchoolQuestionPaperFromFirestore,
  fetchSubscriptionPlansFromFirestore,
  saveSubscriptionPlanToFirestore,
  deleteSubscriptionPlanFromFirestore,
  fetchSchoolSubscriptionFromFirestore,
  saveSchoolSubscriptionToFirestore,
  fetchSchoolBillingPaymentsFromFirestore,
  saveSchoolBillingPaymentToFirestore,
  fetchAllSchoolsBillingDataFromFirestore,
  fetchNotificationTemplatesFromFirestore,
  saveNotificationTemplateToFirestore,
  deleteNotificationTemplateFromFirestore,
  fetchNotificationSettingsFromFirestore,
  saveNotificationSettingsToFirestore,
  fetchNotificationQueueFromFirestore,
  saveNotificationQueueItemToFirestore,
  fetchAllParentNotificationPrefsFromFirestore,
  fetchSingleParentNotificationPrefsFromFirestore,
  saveParentNotificationPrefsToFirestore,
  fetchBulkImportMappingsFromFirestore,
  saveBulkImportMappingToFirestore,
  batchWriteStudentsToFirestore,
  batchWriteTeachersToFirestore,
  fetchExportHistoryFromFirestore,
  saveExportHistoryRecordToFirestore,
  fetchBackupScheduleSettingsFromFirestore,
  saveBackupScheduleSettingsToFirestore,
  batchWriteClassesToFirestore,
  saveSchoolAnalyticsSnapshotToFirestore,
  fetchSchoolAnalyticsSnapshotsFromFirestore,
  fetchAllSchoolsAnalyticsSnapshotsFromFirestore,
  saveAuditLogToFirestore,
  fetchAuditLogsFromFirestore,
  fetchAllSchoolsAuditLogsFromFirestore,
  clearOldAuditLogsInFirestore,
  fetchAuditRetentionSettingsFromFirestore,
  saveAuditRetentionSettingsToFirestore,
  subscribeToUserChatsInFirestore,
  subscribeToChatMessagesInFirestore,
  upsertChatThreadAndSendMessageInFirestore,
  markChatThreadReadInFirestore,
  subscribeToSupportTicketsInFirestore,
  saveSupportTicketToFirestore,
  fetchPublishedBlogPostsFromFirestore,
  fetchAllBlogPostsForAdminFromFirestore,
  saveBlogPostToFirestore,
  deleteBlogPostFromFirestore,
} from '../services/smsFirestoreService';
import {
  mergeBlogPostsWithSeed,
  validateBlogPostInput,
  sanitizeBlogFeaturedImageUrl,
  slugifyBlogTitle,
} from '../utils/blogSeoHelpers';
import {
  buildChatMessageNotificationItem,
  buildDirectChatId,
  buildSupportTicketNotificationItem,
  buildSupportTicketNumber,
  canInitiateDirectChat,
  canUserAccessSupportTickets,
  canUserUpdateSupportTicketStatus,
  computeUnreadChatCount,
  computeUnreadSupportTicketCount,
  resolveAvailableChatContacts,
} from '../utils/chatTicketHelpers';
import { buildSchoolAnalyticsSnapshot } from '../utils/analyticsHelpers';
import {
  buildAuditLogEntry,
  buildDefaultAuditRetentionSettings,
  canUserClearOldAuditLogs,
  DEFAULT_AUDIT_RETENTION_DAYS,
  findExpiredAuditLogs,
} from '../utils/auditLogHelpers';
import { chunkArray } from '../utils/bulkImportHelpers';
import {
  buildDefaultBackupScheduleSettings,
  canUserExportOrDownload,
  computeExportExpiryIso,
  computeNextScheduledBackupIso,
  formatBytesLabel,
  generateExportArtifact,
  isExportLinkExpired,
  type SchoolExportDataset,
} from '../utils/dataExportHelpers';
import {
  cacheExportArchiveBlob,
  getCachedExportArchiveBlob,
} from '../utils/exportArchiveCache';
import { saveFileUniversal } from '../../cv-builder/lib/mobileFileSaver';
import {
  ApprovedSchoolEmployee,
  EMPLOYEE_NOT_FOUND_IN_SCHOOL_ERROR,
  buildApprovedSchoolEmployees,
  doesPayslipBelongToUser,
  sanitizePayrollIdSegment,
  validateApprovedSalaryEmployee,
} from '../utils/payrollCalculations';
import {
  getOfflineQueue,
  subscribeOfflineQueue,
  enqueueOfflineMutation,
  updateOfflineQueueItem,
  removeOfflineQueueItem,
  normalizeTimestampValue,
  recordServerBaseline,
  removeServerBaseline,
  type OfflineSyncItem,
  type OfflineSyncRunSummary,
  type ConflictResolutionChoice,
  type EnqueueOfflineMutationInput,
  type SyncItemResult,
} from '../../../services/offlineSyncService';
import { OfflineSyncCenterModal } from '../components/OfflineSyncCenterModal';
import { UpgradeRequiredModal } from '../components/UpgradeRequiredModal';
import { BillingCheckoutModal } from '../components/BillingCheckoutModal';
import { useAuth, type SuperAdminSyncStatus } from '../../../context/AuthContext';
import { auth } from '../../../firebase';
import { hasAdminCapabilities } from '../../../utils/smartRouting';

export interface SyncErrorInfo {
  id: string;
  message: string;
  reason: string;
  operation: string;
  path?: string;
  code?: string;
  rawMessage?: string;
  authDiagnostic?: string;
  retry: () => Promise<void>;
}

export const EMPTY_DEFAULT_SCHOOL: School = {
  id: '',
  name: 'No School Selected',
  semisCode: '',
  board: 'Sindh STBB',
  district: '',
  taluka: '',
  activeAcademicYear: '2025-2026',
  adminUids: [],
  status: 'active',
  primaryAdminType: 'principal',
  primaryAdminName: '',
  primaryAdminEmail: '',
  createdAt: '',
};

export interface TodayAttendanceStats {
  totalMarkedClasses: number;
  totalClasses: number;
  overallPercentage: number;
  totalPresent: number;
  totalAbsent: number;
  totalLeave: number;
  totalLate: number;
  totalStudentsRecorded: number;
}

export type SaveStatusPhase = 'saving' | 'saved' | 'offline' | 'error';

export interface SaveStatusNotification {
  id: string;
  phase: SaveStatusPhase;
  message: string;
  operation?: string;
  updatedAt: number;
}

interface SmsContextType {
  // Cloud Sync & Resilience Status
  syncError: SyncErrorInfo | null;
  clearSyncError: () => void;
  saveStatus: SaveStatusNotification | null;
  clearSaveStatus: () => void;
  isPendingSync: boolean;
  isOnline: boolean;
  offlineQueue: OfflineSyncItem[];
  pendingSyncCount: number;
  conflictItems: OfflineSyncItem[];
  isSyncing: boolean;
  lastSyncSummary: OfflineSyncRunSummary | null;
  lastSyncedAt: string | null;
  isSyncCenterOpen: boolean;
  setIsSyncCenterOpen: (open: boolean) => void;
  syncNow: () => Promise<OfflineSyncRunSummary>;
  resolveSyncConflict: (queueItemId: string, choice: ConflictResolutionChoice) => Promise<boolean>;
  discardOfflineItem: (queueItemId: string) => Promise<void>;
  clearLastSyncSummary: () => void;

  // Roles & Persona
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;
  demoMode: boolean;
  setDemoMode: (enabled: boolean) => void;
  currentUserProfile: UserProfile | null;
  setCurrentUserProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  
  // Super Admin & Multi-Tenant Management
  isSuperAdmin: boolean;
  superAdminSyncStatus: SuperAdminSyncStatus;
  retrySuperAdminSync: () => Promise<boolean>;
  isImpersonating: boolean;
  impersonateSchool: (schoolId: string) => void;
  exitImpersonation: () => void;
  resetSmsSessionState: () => void;
  toggleSchoolStatus: (schoolId: string, reason?: string) => void;

  // Schools & Registration
  activeSchool: School;
  setActiveSchool: React.Dispatch<React.SetStateAction<School>>;
  registeredSchools: School[];
  registerNewSchool: (
    schoolData: Omit<School, 'id' | 'adminUids' | 'status'> & {
      status?: SchoolStatus;
      primaryAdminType?: PrimaryAdminType;
      primaryAdminName?: string;
      primaryAdminEmail?: string;
    },
    adminProfile: {
      fullName: string;
      email: string;
      phone?: string;
      designation?: string;
      uid?: string;
      primaryAdminType?: PrimaryAdminType;
      registeringUserRole?: 'admin' | 'teacher';
    }
  ) => School;

  // School Registration Requests (Super Admin Approval)
  schoolRegistrationRequests: SchoolRegistrationRequest[];
  pendingSchoolRegistrationRequests: SchoolRegistrationRequest[];
  submitSchoolRegistration: (
    schoolData: Omit<School, 'id' | 'adminUids' | 'status'> & {
      id?: string;
      status?: SchoolStatus;
      primaryAdminType?: PrimaryAdminType;
      primaryAdminName?: string;
      primaryAdminEmail?: string;
    },
    adminProfile: {
      fullName: string;
      email: string;
      phone?: string;
      designation?: string;
      uid?: string;
      primaryAdminType?: PrimaryAdminType;
    },
    options?: {
      requestId?: string;
      skipFirestoreSync?: boolean;
    }
  ) => SchoolRegistrationRequest;
  approveSchoolRegistration: (requestId: string) => void;
  rejectSchoolRegistration: (requestId: string, reason?: string) => void;
  
  // Join Requests (Faculty Onboarding)
  joinRequests: TeacherJoinRequest[];
  pendingJoinRequests: TeacherJoinRequest[];
  submitJoinRequest: (
    requestData: Omit<TeacherJoinRequest, 'id' | 'requestedAt' | 'status'>,
    options?: {
      requestId?: string;
      skipFirestoreSync?: boolean;
    }
  ) => void;
  approveJoinRequest: (requestId: string, assignedClassIds: string[], assignAsClassTeacherFor?: string) => void;
  rejectJoinRequest: (requestId: string) => void;

  // Classes & Students
  classes: ClassSection[];
  loadingClasses: boolean;
  refreshActiveSchoolClasses: (schoolId?: string) => Promise<ClassSection[]>;
  teachers: TeacherInfo[];
  students: Student[];
  studentPortalLinks: Record<string, StudentPortalLink>;
  parentStudentLinks: Record<string, StudentPortalLink>;
  addClass: (newClass: Omit<ClassSection, 'id' | 'createdAt'>) => void;
  updateClass: (id: string, updated: Partial<ClassSection>) => void;
  deleteClass: (id: string) => void;
  addStudent: (newStudent: Omit<Student, 'id'>) => Student | void;
  updateStudent: (id: string, updated: Partial<Student>) => void;
  deleteStudent: (id: string) => void;
  filteredClassesForUser: ClassSection[];
  filteredStudentsForUser: Student[];
  activeTeacher: TeacherInfo;

  // Teacher Profile Management & Admission Rights
  updateTeacherProfile: (teacherId: string, updates: Partial<TeacherInfo>) => void;
  toggleAdmissionIncharge: (teacherId: string) => void;
  canAdmitStudents: boolean;

  // Phase A Feature 3: Bulk Import (Students & Teachers)
  bulkImportMappings: Partial<Record<BulkImportEntityType, SavedColumnMappingProfile>>;
  saveBulkImportMapping: (
    entityType: BulkImportEntityType,
    columnMap: Record<string, BulkImportFieldKey>
  ) => Promise<void>;
  bulkImportStudents: (
    items: Array<{ rowNumber: number; rawRow: Record<string, any>; record: Omit<Student, 'id'> }>,
    onProgress?: (progress: BulkImportProgress) => void
  ) => Promise<BulkImportExecutionResult>;
  bulkImportTeachers: (
    items: Array<{ rowNumber: number; rawRow: Record<string, any>; record: Omit<TeacherInfo, 'id'> }>,
    onProgress?: (progress: BulkImportProgress) => void
  ) => Promise<BulkImportExecutionResult>;

  // Data Backup & Export
  exportHistory: ExportHistoryRecord[];
  backupScheduleSettings: BackupScheduleSettings;
  canExportSchoolData: boolean;
  loadExportHistoryForSchool: (schoolId: string) => Promise<ExportHistoryRecord[]>;
  saveBackupScheduleSettings: (settings: Partial<BackupScheduleSettings>) => Promise<boolean>;
  runSchoolDataExport: (params: {
    targetSchool?: School;
    exportType: ExportDataType;
    format: ExportFileFormat;
    monthFilter?: string;
    onProgress?: (progress: ExportProgressState) => void;
  }) => Promise<ExportHistoryRecord>;
  downloadRecentExport: (record: ExportHistoryRecord) => Promise<{ ok: boolean; reason?: string }>;
  importMigrationBackupData: (params: {
    classesToCreate: ClassSection[];
    studentsToImport: Array<{ rowNumber: number; rawRow: Record<string, any>; record: Omit<Student, 'id'> }>;
    teachersToImport: Array<{ rowNumber: number; rawRow: Record<string, any>; record: Omit<TeacherInfo, 'id'> }>;
    onProgress?: (progress: BulkImportProgress) => void;
  }) => Promise<{
    classesCreated: number;
    studentsImported: number;
    studentsFailed: number;
    teachersImported: number;
    teachersFailed: number;
  }>;

  // Phase B: Advanced Analytics Snapshots (Zero PII)
  analyticsSnapshotsBySchool: Record<string, SchoolAnalyticsSnapshot[]>;
  activeSchoolAnalyticsSnapshots: SchoolAnalyticsSnapshot[];
  loadingAnalyticsSnapshots: boolean;
  loadAllSchoolsAnalyticsSnapshots: () => Promise<void>;
  refreshSchoolAnalyticsSnapshot: (targetSchoolId?: string) => Promise<boolean>;

  // Phase B: Immutable Audit Logs & Retention Policy
  auditLogs: AuditLogRecord[];
  auditLogsBySchool: Record<string, AuditLogRecord[]>;
  auditRetentionDays: number;
  loadingAuditLogs: boolean;
  loadAuditLogsForSchool: (schoolId?: string) => Promise<AuditLogRecord[]>;
  loadAllSchoolsAuditLogs: () => Promise<void>;
  updateAuditRetentionDays: (retentionDays: number, targetSchoolId?: string) => Promise<boolean>;
  clearOldAuditLogs: (targetSchoolId?: string) => Promise<number>;

  // Phase C: Internal Direct Messaging & Support Tickets
  chatThreads: ChatThread[];
  activeChatId: string | null;
  setActiveChatId: (chatId: string | null) => void;
  activeChatMessages: ChatMessage[];
  availableChatContacts: ChatParticipantProfile[];
  unreadChatCount: number;
  startOrOpenDirectChat: (contact: ChatParticipantProfile) => ChatThread | null;
  sendDirectChatMessage: (params: {
    chatId: string;
    text: string;
    attachments?: ChatAttachment[];
  }) => Promise<boolean>;
  markChatAsRead: (chatId: string) => Promise<void>;

  supportTickets: SupportTicket[];
  unreadSupportTicketsCount: number;
  canAccessSupportTickets: boolean;
  canUpdateSupportTicketStatus: boolean;
  createSupportTicket: (params: {
    subject: string;
    description: string;
    category: SupportTicketCategory;
    priority: SupportTicketPriority;
    attachments?: ChatAttachment[];
  }) => Promise<SupportTicket | null>;
  replyToSupportTicket: (params: {
    ticketId: string;
    message: string;
    attachments?: ChatAttachment[];
  }) => Promise<boolean>;
  updateSupportTicketStatus: (ticketId: string, status: SupportTicketStatus) => Promise<boolean>;
  markSupportTicketRead: (ticketId: string) => Promise<void>;

  // SEO & Blog CMS
  blogPosts: BlogPost[];
  publishedBlogPosts: BlogPost[];
  loadingBlogPosts: boolean;
  refreshBlogPosts: () => Promise<void>;
  saveBlogPost: (post: {
    id?: string;
    title: string;
    slug?: string;
    excerpt?: string;
    content: string;
    author?: string;
    featuredImage?: string;
    tags?: string[] | string;
    published: boolean;
    seoTitle?: string;
    seoDescription?: string;
    date?: string;
  }) => Promise<BlogPost | null>;
  deleteBlogPost: (postId: string) => Promise<boolean>;

  // Attendance
  attendanceRegisters: Record<string, DailyClassAttendance>;
  saveAttendance: (attendance: DailyClassAttendance) => void;
  getAttendance: (date: string, classId: string) => DailyClassAttendance | undefined;
  todayAttendanceStats: TodayAttendanceStats;

  // Fee Management (Financials)
  feeStructures: ClassFeeStructure[];
  feePayments: FeePayment[];
  feeConcessions: FeeConcessionRule[];
  saveClassFeeStructure: (structure: Omit<ClassFeeStructure, 'schoolId'>) => Promise<boolean>;
  deleteClassFeeStructure: (classId: string) => Promise<boolean>;
  recordFeePayment: (payment: Omit<FeePayment, 'schoolId'>) => Promise<boolean>;
  recordBulkFeePayments: (payments: Array<Omit<FeePayment, 'schoolId'>>) => Promise<boolean>;
  saveFeeConcessionRule: (rule: Omit<FeeConcessionRule, 'schoolId'>) => Promise<boolean>;
  deleteFeeConcessionRule: (concessionId: string) => Promise<boolean>;
  applyStudentConcession: (studentId: string, rule: FeeConcessionRule | null) => Promise<boolean>;
  getFeeStructureForClass: (classId: string) => ClassFeeStructure | undefined;
  getStudentFeeStatus: (studentId: string, month: string) => FeePayment | undefined;
  canManageFeeStructure: boolean;
  canCollectFee: boolean;

  // Phase B: Exams & Results
  exams: Exam[];
  examMarks: StudentExamMarks[];
  saveExam: (exam: Omit<Exam, 'schoolId'>) => Promise<boolean>;
  deleteExam: (examId: string) => Promise<boolean>;
  saveStudentMarks: (marks: Omit<StudentExamMarks, 'schoolId'>) => Promise<boolean>;
  saveBulkStudentMarks: (marksList: Array<Omit<StudentExamMarks, 'schoolId'>>) => Promise<boolean>;
  canManageExams: boolean;
  canEnterMarksForClass: (classId: string) => boolean;
  updateSchoolLogo: (logoUrl: string) => Promise<boolean>;

  // Phase C & S: Parent & Student Portals (Strict Read-Only Access & Invite Management)
  generateParentInviteForStudent: (
    studentId: string,
    parentEmail?: string
  ) => Promise<{ inviteCode: string; inviteUrl: string } | null>;
  linkParentToStudent: (params: {
    schoolId: string;
    grNumber: string;
    inviteCode?: string;
    phone?: string;
  }) => Promise<UserProfile | null>;
  generateStudentInviteForStudent: (
    studentId: string,
    studentEmail?: string
  ) => Promise<{ inviteCode: string; inviteUrl: string } | null>;
  generateMissingStudentInvites: () => Promise<number>;
  ensureChildStudentInviteForParent: () => Promise<{ inviteCode: string; inviteUrl: string } | null>;
  linkStudentAccount: (params: {
    schoolId: string;
    grNumber: string;
    inviteCode?: string;
  }) => Promise<UserProfile | null>;

  // Phase D: Timetable, Homework & Certificates
  timetableEntries: TimetableEntry[];
  homeworkItems: HomeworkItem[];
  certificates: StudentCertificate[];
  saveTimetableEntry: (entry: Omit<TimetableEntry, 'schoolId'>) => Promise<boolean>;
  deleteTimetableEntry: (entryId: string) => Promise<boolean>;
  saveHomework: (item: Omit<HomeworkItem, 'schoolId'>) => Promise<boolean>;
  deleteHomework: (homeworkId: string) => Promise<boolean>;
  saveCertificate: (cert: Omit<StudentCertificate, 'schoolId'>) => Promise<boolean>;
  deleteCertificate: (certificateId: string) => Promise<boolean>;
  canManageTimetable: boolean;
  canPostHomework: boolean;
  canManageCertificates: boolean;

  // Salary & Payroll Management (Admin & Super Admin + Optional Teacher Payslip Self-View)
  approvedSchoolStaffUsers: UserProfile[];
  approvedEmployeesForActiveSchool: ApprovedSchoolEmployee[];
  salaryStructures: SalaryStructure[];
  payslips: EmployeePayslip[];
  ownTeacherSalaryStructure: SalaryStructure | null;
  hasUnreadSalaryStructureUpdate: boolean;
  dismissTeacherSalaryNotification: () => void;
  ownTeacherPayslips: EmployeePayslip[];
  payrollSettings: PayrollSettings;
  canAccessSalaryPayroll: boolean;
  canViewOwnPayslips: boolean;
  saveSalaryStructure: (
    structure: Omit<SalaryStructure, 'schoolId'>,
    overrideSchoolId?: string
  ) => Promise<boolean>;
  deleteSalaryStructure: (employeeId: string, overrideSchoolId?: string) => Promise<boolean>;
  savePayslip: (
    payslip: Omit<EmployeePayslip, 'schoolId'>,
    overrideSchoolId?: string
  ) => Promise<boolean>;
  saveBulkPayslips: (
    payslipList: Array<Omit<EmployeePayslip, 'schoolId'>>,
    overrideSchoolId?: string
  ) => Promise<boolean>;
  deletePayslip: (payslipId: string, overrideSchoolId?: string) => Promise<boolean>;
  updatePayrollSettings: (
    updates: Partial<PayrollSettings>,
    overrideSchoolId?: string
  ) => Promise<boolean>;
  loadSchoolPayrollData: (schoolId: string) => Promise<{
    teachers: TeacherInfo[];
    staffUsers: UserProfile[];
    salaryStructures: SalaryStructure[];
    payslips: EmployeePayslip[];
    payrollSettings: PayrollSettings;
  }>;

  // School AI Integration: Lesson Plans & Question Papers (strictly isolated from Super Admin)
  schoolLessonPlans: SchoolLessonPlan[];
  schoolQuestionPapers: SchoolQuestionPaper[];
  filteredLessonPlansForUser: SchoolLessonPlan[];
  filteredQuestionPapersForUser: SchoolQuestionPaper[];
  canAccessSchoolAiContent: boolean;
  saveSchoolLessonPlan: (
    plan: Omit<SchoolLessonPlan, 'schoolId'>
  ) => Promise<boolean>;
  toggleShareLessonPlanWithParents: (
    planId: string,
    shared: boolean
  ) => Promise<boolean>;
  deleteSchoolLessonPlan: (planId: string) => Promise<boolean>;
  saveSchoolQuestionPaper: (
    paper: Omit<SchoolQuestionPaper, 'schoolId'>
  ) => Promise<boolean>;
  attachQuestionPaperToExam: (
    paperId: string,
    examId: string,
    attach?: boolean
  ) => Promise<boolean>;
  deleteSchoolQuestionPaper: (paperId: string) => Promise<boolean>;

  // Super Admin Strict Read-Only Impersonation & Global Notice Board
  isReadOnlyImpersonation: boolean;
  globalNotices: GlobalNotice[];
  unreadNoticesCount: number;
  publishGlobalNotice: (notice: {
    title: string;
    message: string;
    priority: 'high' | 'medium' | 'low';
    date: string;
    targetType: 'all' | 'specific';
    targetSchoolIds: string[];
  }) => Promise<boolean>;
  deleteGlobalNotice: (noticeId: string) => Promise<boolean>;
  markNoticeAsRead: (noticeId: string) => Promise<boolean>;

  // Platform SaaS Billing, Plans & Subscriptions
  subscriptionPlans: SubscriptionPlan[];
  schoolSubscriptionsBySchool: Record<string, SchoolSubscription>;
  billingPayments: BillingPaymentRecord[];
  activeSchoolSubscription: SchoolSubscription | null;
  activeSchoolSubscriptionStatus: SubscriptionStatusEvaluation;
  activeSchoolPlanAccess: PlanFeatureAccess;
  billingRevenueMetrics: BillingRevenueDashboardMetrics;
  canManageSchoolBilling: boolean;
  isSubscriptionReadOnlyLocked: boolean;
  openUpgradeModal: (
    featureKey: BillingFeatureKey,
    featureLabel?: string,
    customReason?: string
  ) => void;
  openBillingCheckout: (suggestedPlanId?: string) => void;
  ensureFeatureAllowed: (
    featureKey: BillingFeatureKey,
    featureLabel?: string
  ) => boolean;
  saveSubscriptionPlan: (plan: SubscriptionPlan) => Promise<boolean>;
  deleteSubscriptionPlan: (planId: string) => Promise<boolean>;
  updateSchoolSubscriptionBySuperAdmin: (params: {
    schoolId: string;
    planId: string;
    billingCycle: PlanDuration;
  }) => Promise<boolean>;
  extendSchoolTrialDays: (schoolId: string, extraDays: number) => Promise<boolean>;
  processSchoolSubscriptionPayment: (params: {
    plan: SubscriptionPlan;
    billingCycle: 'monthly' | 'yearly';
    gateway: PaymentGatewayProvider;
    transactionRef: string;
    checkoutSessionId?: string;
    status: 'succeeded' | 'failed' | 'pending_verification' | 'rejected';
    failureReason?: string;
    customerPhone?: string;
    schoolIdOverride?: string;
    transactionId?: string;
    proofScreenshotDataUrl?: string;
    proofFileName?: string;
    walletNumber?: string;
  }) => Promise<boolean>;
  pendingBillingPaymentsCount: number;
  approveSchoolPayment: (paymentId: string, reviewNotes?: string) => Promise<boolean>;
  rejectSchoolPayment: (paymentId: string, reason: string) => Promise<boolean>;
  loadAllSchoolsBillingData: () => Promise<void>;

  // Phase A - Feature 2: SMS / WhatsApp Notification System
  notificationTemplates: NotificationTemplate[];
  notificationSettings: SchoolNotificationSettings;
  notificationQueue: NotificationQueueItem[];
  parentNotificationPrefsByStudent: Record<string, ParentNotificationPreferences>;
  ownParentNotificationPrefs: ParentNotificationPreferences | null;
  saveNotificationTemplate: (template: NotificationTemplate) => Promise<boolean>;
  deleteNotificationTemplate: (templateId: string) => Promise<boolean>;
  saveNotificationSettings: (settings: SchoolNotificationSettings) => Promise<boolean>;
  saveParentNotificationPreferences: (prefs: ParentNotificationPreferences) => Promise<boolean>;
  sendCustomOrBulkNotifications: (params: {
    templateType: NotificationTemplateType;
    customMessage?: string;
    studentIds: string[];
    channelOverride?: NotificationChannel;
    triggerSource?: NotificationTriggerSource;
    variablesByStudentId?: Record<string, Record<string, string | number | undefined>>;
    dedupeKeyPrefix?: string;
    simulateFailure?: boolean;
  }) => Promise<{ queued: number; sent: number; failed: number }>;
  sendFeeRemindersToDefaulters: (
    defaulters: Array<{ student: Student; expectedFee: number }>,
    monthLabel: string
  ) => Promise<{ queued: number; sent: number; failed: number }>;
  triggerResultPublishedNotifications: (
    examId: string
  ) => Promise<{ queued: number; sent: number; failed: number }>;
  retryFailedNotification: (notificationId: string) => Promise<boolean>;

  // Stats
  stats: {
    totalStudents: number;
    totalClasses: number;
    totalTeachers: number;
    averageClassSize: number;
  };
}

const SMS_STORAGE_KEY = 'pakedu_sms_state_v1';
const SMS_STUDENTS_STORAGE_KEY = 'pakedu_sms_students_v1';
const SMS_ATTENDANCE_STORAGE_KEY = 'pakedu_sms_attendance_v1';
const SMS_ROLE_STORAGE_KEY = 'pakedu_sms_active_role';
const SMS_DEMO_MODE_STORAGE_KEY = 'pakedu_sms_demo_mode_v1';
const SMS_USER_PROFILE_STORAGE_KEY = 'pakedu_sms_user_profile_v1';
const SMS_SCHOOLS_STORAGE_KEY = 'pakedu_sms_registered_schools_v1';
const SMS_JOIN_REQUESTS_STORAGE_KEY = 'pakedu_sms_join_requests_v1';
const SMS_SCHOOL_REG_REQUESTS_STORAGE_KEY = 'pakedu_sms_school_reg_requests_v1';
const SMS_TEACHERS_STORAGE_KEY = 'pakedu_sms_teachers_v1';
const SMS_FEE_STRUCTURES_STORAGE_KEY = 'pakedu_sms_fee_structures_v1';
const SMS_FEE_PAYMENTS_STORAGE_KEY = 'pakedu_sms_fee_payments_v1';
const SMS_FEE_CONCESSIONS_STORAGE_KEY = 'pakedu_sms_fee_concessions_v1';
const SMS_EXAMS_STORAGE_KEY = 'pakedu_sms_exams_v1';
const SMS_EXAM_MARKS_STORAGE_KEY = 'pakedu_sms_exam_marks_v1';
const SMS_TIMETABLE_STORAGE_KEY = 'pakedu_sms_timetable_v1';
const SMS_HOMEWORK_STORAGE_KEY = 'pakedu_sms_homework_v1';
const SMS_CERTIFICATES_STORAGE_KEY = 'pakedu_sms_certificates_v1';
const SMS_GLOBAL_NOTICES_STORAGE_KEY = 'pakedu_sms_global_notices_v1';
const SMS_SALARY_STRUCTURES_STORAGE_KEY = 'pakedu_sms_salary_structures_v1';
const SMS_PAYSLIPS_STORAGE_KEY = 'pakedu_sms_payslips_v1';
const SMS_PAYROLL_SETTINGS_STORAGE_KEY = 'pakedu_sms_payroll_settings_v1';
const SMS_SCHOOL_LESSON_PLANS_STORAGE_KEY = 'pakedu_sms_school_lesson_plans_v1';
const SMS_SCHOOL_QUESTION_PAPERS_STORAGE_KEY = 'pakedu_sms_school_question_papers_v1';
const SMS_PLANS_STORAGE_KEY = 'pakedu_sms_subscription_plans_v1';
const SMS_SUBSCRIPTIONS_STORAGE_KEY = 'pakedu_sms_school_subscriptions_v1';
const SMS_BILLING_PAYMENTS_STORAGE_KEY = 'pakedu_sms_billing_payments_v1';
const SMS_NOTIFICATION_TEMPLATES_STORAGE_KEY = 'pakedu_sms_notif_templates_v1';
const SMS_NOTIFICATION_SETTINGS_STORAGE_KEY = 'pakedu_sms_notif_settings_v1';
const SMS_NOTIFICATION_QUEUE_STORAGE_KEY = 'pakedu_sms_notif_queue_v1';
const SMS_PARENT_NOTIF_PREFS_STORAGE_KEY = 'pakedu_sms_parent_notif_prefs_v1';
const SMS_BULK_IMPORT_MAPPINGS_STORAGE_KEY = 'pakedu_sms_bulk_import_mappings_v1';
const SMS_EXPORT_HISTORY_STORAGE_KEY = 'pakedu_sms_export_history_v1';
const SMS_BACKUP_SCHEDULE_STORAGE_KEY = 'pakedu_sms_backup_schedule_v1';
const SMS_ANALYTICS_SNAPSHOTS_STORAGE_KEY = 'pakedu_sms_analytics_snapshots_v1';
const SMS_AUDIT_LOGS_STORAGE_KEY = 'pakedu_sms_audit_logs_v1';
const SMS_AUDIT_RETENTION_STORAGE_KEY = 'pakedu_sms_audit_retention_v1';
const SMS_CHATS_STORAGE_KEY = 'pakedu_sms_chat_threads_v1';
const SMS_CHAT_MESSAGES_STORAGE_KEY = 'pakedu_sms_chat_messages_v1';
const SMS_SUPPORT_TICKETS_STORAGE_KEY = 'pakedu_sms_support_tickets_v1';
const SMS_BLOG_POSTS_STORAGE_KEY = 'pakedu_seo_blog_posts_v1';

const SmsContext = createContext<SmsContextType | undefined>(undefined);

export const SmsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Demo Mode: Strictly disabled in production builds (gated behind import.meta.env.DEV)
  const [demoMode, setDemoModeState] = useState<boolean>(() => {
    if (!import.meta.env.DEV) {
      try {
        localStorage.removeItem(SMS_DEMO_MODE_STORAGE_KEY);
      } catch {}
      return false;
    }
    try {
      const saved = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY);
      return saved === 'true'; // Strictly false unless explicitly toggled ON in development
    } catch {
      return false;
    }
  });

  const [currentUserProfile, setCurrentUserProfile] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem(SMS_USER_PROFILE_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // Ignore
    }
    return null;
  });

  // Synchronize with AuthContext when available
  let authUserUid: string | null = null;
  let authRefreshFn: (() => Promise<UserProfile | null>) | null = null;
  let superAdminSyncStatus: SuperAdminSyncStatus = {
    hasCustomClaim: false,
    hasFirestoreRole: false,
    syncState: 'not_applicable',
  };
  let retrySuperAdminSyncFn: (() => Promise<boolean>) | null = null;
  try {
    const authCtx = useAuth();
    authUserUid = authCtx.currentUser?.uid || null;
    authRefreshFn = authCtx.refreshUserProfile;
    superAdminSyncStatus = authCtx.superAdminSyncStatus;
    retrySuperAdminSyncFn = authCtx.retrySuperAdminSync;
    useEffect(() => {
      if (authCtx.currentUserProfile) {
        setCurrentUserProfile(authCtx.currentUserProfile);
        if (authCtx.currentUserProfile.role) {
          setUserRoleState(authCtx.currentUserProfile.role);
        }
        if (
          authCtx.currentUserProfile.role !== 'super-admin' &&
          !authCtx.currentUserProfile.isSuperAdmin
        ) {
          setIsImpersonating(false);
          setImpersonationOriginalRole(null);
        }
      } else if (!authCtx.authLoading && !authCtx.currentUser) {
        setCurrentUserProfile(null);
        setUserRoleState('teacher');
        setIsImpersonating(false);
        setImpersonationOriginalRole(null);
        setActiveSchool(EMPTY_DEFAULT_SCHOOL);
      }
    }, [authCtx.currentUserProfile, authCtx.currentUser, authCtx.authLoading]);
  } catch {
    // If rendered outside AuthProvider (e.g. standalone test)
  }

  // Save current profile changes
  useEffect(() => {
    try {
      if (currentUserProfile) {
        localStorage.setItem(SMS_USER_PROFILE_STORAGE_KEY, JSON.stringify(currentUserProfile));
      } else {
        localStorage.removeItem(SMS_USER_PROFILE_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, [currentUserProfile]);

  const [userRole, setUserRoleState] = useState<UserRole>(() => {
    try {
      const saved = localStorage.getItem(SMS_ROLE_STORAGE_KEY);
      return saved === 'teacher' ? 'teacher' : 'admin';
    } catch {
      return 'admin';
    }
  });

  // Registered Schools list
  const [registeredSchools, setRegisteredSchools] = useState<School[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_SCHOOLS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_SCHOOLS;
          return parsed.filter((s: School) => s.id !== 'sch_seld_khi_01');
        }
      }
      return isDemo ? INITIAL_MOCK_SCHOOLS : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SMS_SCHOOLS_STORAGE_KEY, JSON.stringify(registeredSchools));
    } catch {
      // Ignore
    }
  }, [registeredSchools]);

  const [activeSchool, setActiveSchool] = useState<School>(() => {
    if (registeredSchools.length > 0) return registeredSchools[0];
    return INITIAL_MOCK_SCHOOL;
  });

  // Super Admin & Impersonation State
  const [isImpersonating, setIsImpersonating] = useState(false);
  const [impersonationOriginalRole, setImpersonationOriginalRole] = useState<UserRole | null>(null);

  const isSuperAdmin = useMemo(() => {
    if (currentUserProfile) {
      const email = (currentUserProfile.email || '').trim().toLowerCase();
      return (
        Boolean(currentUserProfile.isSuperAdmin) ||
        currentUserProfile.role === 'super-admin' ||
        email === 'owner@pakedu.com'
      );
    }
    return demoMode && userRole === 'super-admin';
  }, [currentUserProfile, demoMode, userRole]);

  const isReadOnlyImpersonation = useMemo(() => {
    return Boolean(isImpersonating && (isSuperAdmin || impersonationOriginalRole === 'super-admin'));
  }, [isImpersonating, isSuperAdmin, impersonationOriginalRole]);

  // Determine effective role: In Demo mode, userRole controls it; in Live mode, currentUserProfile controls it
  const effectiveRole = useMemo<UserRole>(() => {
    if (demoMode) return userRole;
    if (currentUserProfile) {
      if (currentUserProfile.role === 'parent') return 'parent';
      if (currentUserProfile.role === 'student') return 'student';
      const email = (currentUserProfile.email || '').trim().toLowerCase();
      if (
        currentUserProfile.isSuperAdmin ||
        currentUserProfile.role === 'super-admin' ||
        email === 'owner@pakedu.com'
      ) {
        return 'super-admin';
      }
      if (
        currentUserProfile.role === 'admin' ||
        currentUserProfile.role === 'principal' ||
        hasAdminCapabilities(null, currentUserProfile, registeredSchools)
      ) {
        return 'admin';
      }
      if (currentUserProfile.role) {
        return currentUserProfile.role;
      }
    }
    return userRole || 'teacher';
  }, [demoMode, userRole, currentUserProfile, registeredSchools]);

  // Synchronize activeSchool whenever registeredSchools or currentUserProfile updates
  useEffect(() => {
    if (registeredSchools && registeredSchools.length > 0) {
      const currentExistsInDirectory = Boolean(
        activeSchool.id && registeredSchools.some((s) => s.id === activeSchool.id)
      );

      // Preserve explicit Super Admin selection or active impersonation if valid
      if (isImpersonating && currentExistsInDirectory) {
        return;
      }
      if (isSuperAdmin && currentExistsInDirectory) {
        return;
      }

      if (currentUserProfile?.schoolId) {
        const matched = registeredSchools.find(
          (s) =>
            s.id === currentUserProfile.schoolId ||
            (currentUserProfile.semisCode && s.semisCode === currentUserProfile.semisCode)
        );
        if (matched && activeSchool.id !== matched.id) {
          setActiveSchool(matched);
          return;
        }
      }

      // If activeSchool is empty, mock placeholder, or no longer in registeredSchools, bind to first live school
      if (!currentExistsInDirectory) {
        setActiveSchool(registeredSchools[0]);
      }
    } else if (
      !demoMode &&
      currentUserProfile?.schoolId &&
      currentUserProfile.schoolId !== 'sch_seld_khi_01'
    ) {
      if (activeSchool.id !== currentUserProfile.schoolId) {
        setActiveSchool((prev) => ({
          ...EMPTY_DEFAULT_SCHOOL,
          ...prev,
          id: currentUserProfile.schoolId!,
          name: currentUserProfile.schoolName || prev.name || 'School Workspace',
          semisCode: currentUserProfile.semisCode || prev.semisCode || '',
          status: 'active',
        }));
      }
    } else if (!activeSchool.id || activeSchool.id === '') {
      setActiveSchool(INITIAL_MOCK_SCHOOL);
    }
  }, [
    registeredSchools,
    currentUserProfile?.schoolId,
    currentUserProfile?.schoolName,
    currentUserProfile?.semisCode,
    isImpersonating,
    isSuperAdmin,
    demoMode,
    activeSchool.id,
  ]);

  // Cloud Sync Resilience, IndexedDB Queue & Conflict Resolution State
  const [syncError, setSyncError] = useState<SyncErrorInfo | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatusNotification | null>(null);
  const saveStatusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isPendingSyncState, setIsPendingSyncState] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine && !isDeviceOffline();
    }
    return !isDeviceOffline();
  });
  const [offlineQueue, setOfflineQueue] = useState<OfflineSyncItem[]>([]);
  const offlineQueueRef = useRef<OfflineSyncItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncSummary, setLastSyncSummary] = useState<OfflineSyncRunSummary | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isSyncCenterOpen, setIsSyncCenterOpen] = useState(false);

  const syncInFlightRef = useRef(false);
  const hasAutoSyncedMountRef = useRef(false);
  const syncNowRef = useRef<((options?: { backgroundAuto?: boolean }) => Promise<OfflineSyncRunSummary>) | null>(null);

  const isPendingSync = isPendingSyncState || offlineQueue.length > 0;
  const pendingSyncCount = offlineQueue.length;
  const conflictItems = useMemo(
    () => offlineQueue.filter((item) => item.status === 'conflict'),
    [offlineQueue]
  );

  const refreshOfflineQueue = useCallback(async () => {
    try {
      const items = await getOfflineQueue();
      offlineQueueRef.current = items;
      setOfflineQueue(items);
      if (items.length === 0) {
        setIsPendingSyncState(false);
      }
      return items;
    } catch {
      return offlineQueueRef.current;
    }
  }, []);

  useEffect(() => {
    void refreshOfflineQueue();
    const unsubscribe = subscribeOfflineQueue(() => {
      void refreshOfflineQueue();
    });
    return () => unsubscribe();
  }, [refreshOfflineQueue]);

  const clearSaveStatus = useCallback(() => {
    if (saveStatusTimerRef.current) {
      clearTimeout(saveStatusTimerRef.current);
      saveStatusTimerRef.current = null;
    }
    setSaveStatus(null);
  }, []);

  const emitSaveStatus = useCallback(
    (phase: SaveStatusPhase, message: string, operation?: string, autoDismissMs?: number) => {
      if (saveStatusTimerRef.current) {
        clearTimeout(saveStatusTimerRef.current);
        saveStatusTimerRef.current = null;
      }
      const nextId = `save_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setSaveStatus({
        id: nextId,
        phase,
        message,
        operation,
        updatedAt: Date.now(),
      });
      if (autoDismissMs && autoDismissMs > 0) {
        saveStatusTimerRef.current = setTimeout(() => {
          setSaveStatus((prev) => (prev && prev.id === nextId ? null : prev));
        }, autoDismissMs);
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      if (saveStatusTimerRef.current) {
        clearTimeout(saveStatusTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      setIsOnline(navigator.onLine);
    }

    const handleOnline = () => {
      setIsOnline(true);
      setIsPendingSyncState(false);
      setTimeout(() => {
        void syncNowRef.current?.({ backgroundAuto: true });
      }, 450);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const clearSyncError = () => setSyncError(null);
  const clearLastSyncSummary = () => setLastSyncSummary(null);

  const SILENT_SAVE_OPERATIONS = new Set(['markNoticeAsRead']);

  const PLATFORM_SYNC_OPERATIONS = new Set([
    'toggleSchoolStatus',
    'approveSchoolRegistration',
    'rejectSchoolRegistration',
    'registerNewSchool',
    'submitSchoolRegistration',
    'sendDirectChatMessage',
    'publishGlobalNotice',
    'deleteGlobalNotice',
    'markNoticeAsRead',
    'saveSubscriptionPlan',
    'deleteSubscriptionPlan',
    'updateSchoolSubscriptionBySuperAdmin',
    'extendSchoolTrialDays',
    'approveSchoolPayment',
    'rejectSchoolPayment',
    'saveBlogPost',
    'deleteBlogPost',
    'replyToSupportTicket',
    'updateSupportTicketStatus',
    'saveSalaryStructure',
    'deleteSalaryStructure',
    'savePayslip',
    'saveBulkPayslips',
    'deletePayslip',
    'savePayrollSettings',
  ]);

  const BILLING_SAFE_OPERATIONS = new Set([
    'saveSubscriptionPlan',
    'deleteSubscriptionPlan',
    'updateSchoolSubscriptionBySuperAdmin',
    'extendSchoolTrialDays',
    'approveSchoolPayment',
    'rejectSchoolPayment',
    'processSchoolSubscriptionPayment',
    'saveSchoolSubscription',
    'saveSchoolBillingPayment',
  ]);

  const subscriptionReadOnlyLockRef = useRef(false);
  const openBillingLockModalRef = useRef<(() => void) | null>(null);

  const blockSchoolMutation = (operation: string): boolean => {
    const isReadOnlyPortalAccount =
      !demoMode &&
      (currentUserProfile?.role === 'student' ||
        currentUserProfile?.role === 'parent' ||
        userRole === 'student' ||
        userRole === 'parent');
    const isSuperAdminBlocked =
      isImpersonating ||
      (!demoMode && isSuperAdmin && !PLATFORM_SYNC_OPERATIONS.has(operation));
    if (isSuperAdminBlocked || isReadOnlyPortalAccount) {
      setSyncError({
        id: `rbac_readonly_${Date.now()}`,
        message: isReadOnlyPortalAccount
          ? 'Read-Only Account: Students and Parents cannot modify school records.'
          : 'Read-Only Oversight: Super Admin cannot create, edit, or delete school-level records.',
        reason: isReadOnlyPortalAccount
          ? 'Strict Read-Only Portal Isolation'
          : 'You are viewing as School Admin - Read Only',
        operation,
        retry: async () => {},
      });
      emitSaveStatus(
        'error',
        `Save failed: ${isReadOnlyPortalAccount ? 'Read-only account cannot modify records' : 'Super Admin read-only mode'}`,
        operation,
        5000
      );
      return true;
    }

    if (
      subscriptionReadOnlyLockRef.current &&
      !PLATFORM_SYNC_OPERATIONS.has(operation) &&
      !BILLING_SAFE_OPERATIONS.has(operation)
    ) {
      openBillingLockModalRef.current?.();
      setSyncError({
        id: `billing_expired_${Date.now()}`,
        message: 'Your subscription has expired. Please renew to continue.',
        reason: 'Subscription expired beyond 7-day grace period (Read-Only Mode).',
        operation,
        retry: async () => {},
      });
      emitSaveStatus('error', 'Save failed: Subscription expired (read-only mode)', operation, 5000);
      return true;
    }

    return false;
  };

  const applyRemoteRecordToLocalState = useCallback(
    (item: OfflineSyncItem, remoteData: Record<string, any> | null) => {
      switch (item.entityType) {
        case 'attendance':
          setAttendanceRegisters((prev) => {
            const copy = { ...prev };
            if (remoteData) {
              copy[remoteData.id || item.recordId] = remoteData as DailyClassAttendance;
            } else {
              delete copy[item.recordId];
            }
            return copy;
          });
          break;
        case 'feePayment':
          setFeePayments((prev) => {
            const filtered = prev.filter((p) => p.id !== item.recordId);
            if (!remoteData) return filtered;
            const targetId = remoteData.id || item.recordId;
            const exists = filtered.some((p) => p.id === targetId);
            return exists
              ? filtered.map((p) => (p.id === targetId ? (remoteData as FeePayment) : p))
              : [remoteData as FeePayment, ...filtered];
          });
          break;
        case 'feeStructure':
          setFeeStructures((prev) => {
            const filtered = prev.filter((f) => f.id !== item.recordId && f.classId !== item.recordId);
            return remoteData ? [...filtered, remoteData as ClassFeeStructure] : filtered;
          });
          break;
        case 'feeConcession':
          setFeeConcessions((prev) => {
            const filtered = prev.filter((r) => r.id !== item.recordId);
            return remoteData ? [remoteData as FeeConcessionRule, ...filtered] : filtered;
          });
          break;
        case 'student':
        case 'studentInvite':
          setStudents((prev) => {
            const filtered = prev.filter((s) => s.id !== item.recordId);
            return remoteData ? [remoteData as Student, ...filtered] : filtered;
          });
          break;
        case 'class':
          setClasses((prev) => {
            const filtered = prev.filter((c) => c.id !== item.recordId);
            return remoteData ? [remoteData as ClassSection, ...filtered] : filtered;
          });
          break;
        case 'teacher':
          setTeachers((prev) => {
            const filtered = prev.filter((t) => t.id !== item.recordId);
            return remoteData ? [remoteData as TeacherInfo, ...filtered] : filtered;
          });
          break;
        case 'exam':
          setExams((prev) => {
            const filtered = prev.filter((e) => e.id !== item.recordId);
            return remoteData ? [remoteData as Exam, ...filtered] : filtered;
          });
          break;
        case 'marks':
          setExamMarks((prev) => {
            const filtered = prev.filter((m) => m.id !== item.recordId);
            return remoteData ? [remoteData as StudentExamMarks, ...filtered] : filtered;
          });
          break;
        case 'timetable':
          setTimetableEntries((prev) => {
            const filtered = prev.filter((t) => t.id !== item.recordId);
            return remoteData ? [remoteData as TimetableEntry, ...filtered] : filtered;
          });
          break;
        case 'homework':
          setHomeworkItems((prev) => {
            const filtered = prev.filter((h) => h.id !== item.recordId);
            return remoteData ? [remoteData as HomeworkItem, ...filtered] : filtered;
          });
          break;
        case 'certificate':
          setCertificates((prev) => {
            const filtered = prev.filter((c) => c.id !== item.recordId);
            return remoteData ? [remoteData as StudentCertificate, ...filtered] : filtered;
          });
          break;
        case 'salaryStructure':
          setSalaryStructures((prev) => {
            const filtered = prev.filter(
              (s) => s.id !== item.recordId && s.employeeId !== item.recordId
            );
            return remoteData ? [remoteData as SalaryStructure, ...filtered] : filtered;
          });
          break;
        case 'payslip':
          setPayslips((prev) => {
            const filtered = prev.filter((p) => p.id !== item.recordId);
            return remoteData ? [remoteData as EmployeePayslip, ...filtered] : filtered;
          });
          break;
        case 'payrollSettings':
          if (remoteData) {
            setPayrollSettings(remoteData as PayrollSettings);
          }
          break;
        case 'school':
        case 'schoolLogo':
          if (remoteData) {
            setRegisteredSchools((prev) =>
              prev.map((s) => (s.id === (remoteData.id || item.recordId) ? (remoteData as School) : s))
            );
            setActiveSchool((prev) =>
              prev.id === (remoteData.id || item.recordId) ? (remoteData as School) : prev
            );
          }
          break;
        case 'globalNotice':
        case 'noticeRead':
          setGlobalNotices((prev) => {
            const filtered = prev.filter((n) => n.id !== item.recordId);
            return remoteData ? [remoteData as GlobalNotice, ...filtered] : filtered;
          });
          break;
        case 'schoolLessonPlan':
          setSchoolLessonPlans((prev) => {
            const filtered = prev.filter((p) => p.id !== item.recordId);
            return remoteData ? [remoteData as SchoolLessonPlan, ...filtered] : filtered;
          });
          break;
        case 'schoolQuestionPaper':
          setSchoolQuestionPapers((prev) => {
            const filtered = prev.filter((qp) => qp.id !== item.recordId);
            return remoteData ? [remoteData as SchoolQuestionPaper, ...filtered] : filtered;
          });
          break;
        default:
          break;
      }
    },
    []
  );

  const mergeQueueIntoCollection = useCallback(
    <T extends { id: string }>(
      entityTypes: OfflineSyncItem['entityType'][],
      schoolId: string,
      remoteList: T[],
      queueItems: OfflineSyncItem[]
    ): T[] => {
      const relevant = queueItems.filter(
        (q) =>
          entityTypes.includes(q.entityType) &&
          (!q.schoolId || q.schoolId === schoolId || q.schoolId === 'global')
      );
      if (relevant.length === 0) return remoteList;

      const map = new Map<string, T>();
      for (const item of remoteList) {
        if (item?.id) map.set(item.id, item);
      }
      for (const q of relevant) {
        if (q.action === 'delete') {
          map.delete(q.recordId);
        } else if (q.payload) {
          const id = (q.payload as any).id || q.recordId;
          map.set(id, { ...(map.get(id) || {}), ...(q.payload as T), id });
        }
      }
      return Array.from(map.values());
    },
    []
  );

  const mergeQueueIntoAttendanceMap = useCallback(
    (
      schoolId: string,
      remoteMap: Record<string, DailyClassAttendance>,
      queueItems: OfflineSyncItem[]
    ): Record<string, DailyClassAttendance> => {
      const relevant = queueItems.filter(
        (q) => q.entityType === 'attendance' && q.schoolId === schoolId
      );
      if (relevant.length === 0) return remoteMap;

      const merged = { ...remoteMap };
      for (const q of relevant) {
        if (q.action === 'delete') {
          delete merged[q.recordId];
        } else if (q.payload) {
          const att = q.payload as DailyClassAttendance;
          merged[att.id || q.recordId] = att;
        }
      }
      return merged;
    },
    []
  );

  const syncNow = useCallback(
    async (options?: { backgroundAuto?: boolean }): Promise<OfflineSyncRunSummary> => {
      const startedAt = new Date().toISOString();
      if (demoMode) {
        return {
          startedAt,
          finishedAt: new Date().toISOString(),
          totalProcessed: 0,
          syncedCount: 0,
          conflictCount: 0,
          failedCount: 0,
          results: [],
        };
      }

      if (syncInFlightRef.current) {
        return (
          lastSyncSummary || {
            startedAt,
            finishedAt: new Date().toISOString(),
            totalProcessed: 0,
            syncedCount: 0,
            conflictCount: 0,
            failedCount: 0,
            results: [],
          }
        );
      }

      if (isDeviceOffline()) {
        setIsOnline(false);
        const queued = await refreshOfflineQueue();
        const offlineSummary: OfflineSyncRunSummary = {
          startedAt,
          finishedAt: new Date().toISOString(),
          totalProcessed: 0,
          syncedCount: 0,
          conflictCount: queued.filter((q) => q.status === 'conflict').length,
          failedCount: 0,
          results: [],
        };
        if (!options?.backgroundAuto && queued.length > 0) {
          setIsSyncCenterOpen(true);
        }
        return offlineSummary;
      }

      syncInFlightRef.current = true;
      setIsSyncing(true);
      setIsOnline(true);

      const results: SyncItemResult[] = [];
      let syncedCount = 0;
      let conflictCount = 0;
      let failedCount = 0;

      try {
        const snapshot = await getOfflineQueue();
        const processable = snapshot.filter((item) => item.status !== 'conflict');

        for (const item of processable) {
          if (isDeviceOffline()) {
            failedCount += 1;
            results.push({
              id: item.id,
              recordId: item.recordId,
              recordLabel: item.recordLabel,
              entityType: item.entityType,
              docPath: item.docPath,
              status: 'failed',
              message: 'Network disconnected mid-sync. Kept in queue.',
            });
            await updateOfflineQueueItem(item.id, {
              status: 'failed',
              errorMessage: 'Connection lost during sync. Kept in offline queue.',
              attempts: item.attempts + 1,
              lastAttemptAt: new Date().toISOString(),
            });
            break;
          }

          await updateOfflineQueueItem(item.id, { status: 'syncing' });
          const outcome = await syncOfflineQueueItemToFirestore(item);

          if (outcome.status === 'synced') {
            syncedCount += 1;
            if (
              outcome.resolvedRecordId &&
              item.entityType === 'feePayment' &&
              outcome.resolvedRecordId !== item.recordId
            ) {
              setFeePayments((prev) =>
                prev.map((p) =>
                  p.id === item.recordId ? { ...p, id: outcome.resolvedRecordId! } : p
                )
              );
            }
            await removeOfflineQueueItem(item.id);
            results.push({
              id: item.id,
              recordId: outcome.resolvedRecordId || item.recordId,
              recordLabel: item.recordLabel,
              entityType: item.entityType,
              docPath: outcome.resolvedDocPath || item.docPath,
              status: 'synced',
              message: 'Synced cleanly to Firestore.',
            });
          } else if (outcome.status === 'conflict') {
            conflictCount += 1;
            await updateOfflineQueueItem(item.id, {
              status: 'conflict',
              remoteSnapshot: outcome.remoteSnapshot,
              remoteUpdatedAt: outcome.remoteUpdatedAt,
              conflictReason: outcome.conflictReason,
              attempts: item.attempts + 1,
              lastAttemptAt: new Date().toISOString(),
            });
            results.push({
              id: item.id,
              recordId: item.recordId,
              recordLabel: item.recordLabel,
              entityType: item.entityType,
              docPath: item.docPath,
              status: 'conflict',
              message: outcome.conflictReason,
            });
          } else if (outcome.status === 'failed') {
            failedCount += 1;
            await updateOfflineQueueItem(item.id, {
              status: 'failed',
              errorMessage: outcome.errorMessage,
              attempts: item.attempts + 1,
              lastAttemptAt: new Date().toISOString(),
            });
            results.push({
              id: item.id,
              recordId: item.recordId,
              recordLabel: item.recordLabel,
              entityType: item.entityType,
              docPath: item.docPath,
              status: 'failed',
              message: outcome.errorMessage,
            });
          }
        }

        const remaining = await refreshOfflineQueue();
        setIsPendingSyncState(remaining.length > 0);
        if (syncedCount > 0) {
          setLastSyncedAt(new Date().toISOString());
          setSyncError(null);
        }

        if (syncedCount > 0 && remaining.length === 0 && conflictCount === 0 && failedCount === 0) {
          emitSaveStatus('saved', 'All changes synced', 'syncNow', 3000);
        } else if (syncedCount > 0 && remaining.length > 0) {
          emitSaveStatus(
            'offline',
            `${syncedCount} synced · ${remaining.length} pending`,
            'syncNow',
            4000
          );
        } else if (!options?.backgroundAuto && processable.length === 0 && remaining.length === 0) {
          emitSaveStatus('saved', 'All changes synced', 'syncNow', 2500);
        }

        const summary: OfflineSyncRunSummary = {
          startedAt,
          finishedAt: new Date().toISOString(),
          totalProcessed: results.length,
          syncedCount,
          conflictCount,
          failedCount,
          results,
        };

        if (results.length > 0 || !options?.backgroundAuto) {
          setLastSyncSummary(summary);
        }
        if (conflictCount > 0) {
          setIsSyncCenterOpen(true);
        }
        return summary;
      } finally {
        syncInFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [demoMode, emitSaveStatus, lastSyncSummary, refreshOfflineQueue]
  );

  useEffect(() => {
    syncNowRef.current = syncNow;
  }, [syncNow]);

  // Automatic Background Sync on Initial Online Load if Queue Has Pending Items
  useEffect(() => {
    if (
      !demoMode &&
      !hasAutoSyncedMountRef.current &&
      isOnline &&
      !isDeviceOffline() &&
      offlineQueue.some((item) => item.status === 'pending' || item.status === 'failed')
    ) {
      hasAutoSyncedMountRef.current = true;
      const timer = setTimeout(() => {
        void syncNow({ backgroundAuto: true });
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [demoMode, isOnline, offlineQueue, syncNow]);

  const resolveSyncConflict = useCallback(
    async (queueItemId: string, choice: ConflictResolutionChoice): Promise<boolean> => {
      const queue = await getOfflineQueue();
      const target = queue.find((i) => i.id === queueItemId);
      if (!target) return false;

      if (isDeviceOffline()) {
        setIsOnline(false);
        return false;
      }

      await updateOfflineQueueItem(queueItemId, { status: 'syncing' });
      const outcome = await syncOfflineQueueItemToFirestore(target, choice);

      if (choice === 'keep-remote' && outcome.status === 'resolved-remote') {
        applyRemoteRecordToLocalState(target, outcome.remoteData);
        await removeOfflineQueueItem(queueItemId);
        await refreshOfflineQueue();
        setLastSyncedAt(new Date().toISOString());
        setLastSyncSummary((prev) => ({
          startedAt: prev?.startedAt || new Date().toISOString(),
          finishedAt: new Date().toISOString(),
          totalProcessed: (prev?.totalProcessed || 0) + 1,
          syncedCount: (prev?.syncedCount || 0) + 1,
          conflictCount: Math.max(0, (prev?.conflictCount || 1) - 1),
          failedCount: prev?.failedCount || 0,
          results: [
            ...(prev?.results.filter((r) => r.id !== target.id) || []),
            {
              id: target.id,
              recordId: target.recordId,
              recordLabel: target.recordLabel,
              entityType: target.entityType,
              docPath: target.docPath,
              status: 'synced',
              message: 'Conflict resolved: kept online server version.',
            },
          ],
        }));
        return true;
      }

      if (choice === 'keep-local' && outcome.status === 'synced') {
        if (
          outcome.resolvedRecordId &&
          target.entityType === 'feePayment' &&
          outcome.resolvedRecordId !== target.recordId
        ) {
          setFeePayments((prev) =>
            prev.map((p) =>
              p.id === target.recordId ? { ...p, id: outcome.resolvedRecordId! } : p
            )
          );
        }
        await removeOfflineQueueItem(queueItemId);
        await refreshOfflineQueue();
        setLastSyncedAt(new Date().toISOString());
        setLastSyncSummary((prev) => ({
          startedAt: prev?.startedAt || new Date().toISOString(),
          finishedAt: new Date().toISOString(),
          totalProcessed: (prev?.totalProcessed || 0) + 1,
          syncedCount: (prev?.syncedCount || 0) + 1,
          conflictCount: Math.max(0, (prev?.conflictCount || 1) - 1),
          failedCount: prev?.failedCount || 0,
          results: [
            ...(prev?.results.filter((r) => r.id !== target.id) || []),
            {
              id: target.id,
              recordId: outcome.resolvedRecordId || target.recordId,
              recordLabel: target.recordLabel,
              entityType: target.entityType,
              docPath: outcome.resolvedDocPath || target.docPath,
              status: 'synced',
              message: 'Conflict resolved: pushed local version to Firestore.',
            },
          ],
        }));
        return true;
      }

      const failMsg =
        outcome.status === 'failed'
          ? outcome.errorMessage
          : 'Failed to resolve conflict. Please retry when online.';
      await updateOfflineQueueItem(queueItemId, {
        status: 'conflict',
        errorMessage: failMsg,
      });
      await refreshOfflineQueue();
      return false;
    },
    [applyRemoteRecordToLocalState, refreshOfflineQueue]
  );

  const discardOfflineItem = useCallback(
    async (queueItemId: string): Promise<void> => {
      await removeOfflineQueueItem(queueItemId);
      await refreshOfflineQueue();
    },
    [refreshOfflineQueue]
  );

  const performSync = async (
    operation: string,
    syncFn: () => Promise<any>,
    queueEntries?: EnqueueOfflineMutationInput[]
  ): Promise<boolean> => {
    if (demoMode) return true;
    const showSaveToast = !SILENT_SAVE_OPERATIONS.has(operation);
    const isReadOnlyPortalAccount =
      currentUserProfile?.role === 'student' ||
      currentUserProfile?.role === 'parent' ||
      userRole === 'student' ||
      userRole === 'parent';
    if ((isImpersonating || isSuperAdmin || isReadOnlyPortalAccount) && !PLATFORM_SYNC_OPERATIONS.has(operation)) {
      logger.warn(`[RBAC] Blocked school mutation "${operation}" for Super Admin / Read-Only mode.`);
      setSyncError({
        id: `rbac_superadmin_${Date.now()}`,
        message: 'Read-Only Oversight: Super Admin is restricted from modifying school records.',
        reason: 'Super Admin accounts can only manage platform approvals and announcements',
        operation,
        retry: async () => {},
      });
      if (showSaveToast) {
        emitSaveStatus(
          'error',
          'Save failed: Super Admin accounts can only manage platform approvals and announcements',
          operation,
          6000
        );
      }
      return false;
    }

    const enqueueAll = async () => {
      if (queueEntries && queueEntries.length > 0) {
        await Promise.all(queueEntries.map((entry) => enqueueOfflineMutation(entry)));
        await refreshOfflineQueue();
      }
      setIsPendingSyncState(true);
      setSyncError(null);
    };

    // Immediate offline short-circuit into IndexedDB queue (prevents hanging writes)
    if (isDeviceOffline()) {
      setIsOnline(false);
      if (queueEntries && queueEntries.length > 0) {
        await enqueueAll();
        if (showSaveToast) {
          emitSaveStatus('offline', 'Saved offline. Will sync when online.', operation, 4000);
        }
        return true;
      }
      setIsPendingSyncState(true);
      if (showSaveToast) {
        emitSaveStatus('offline', 'Saved offline. Will sync when online.', operation, 4000);
      }
      return false;
    }

    if (showSaveToast) {
      emitSaveStatus('saving', 'Saving...', operation);
    }

    try {
      await syncFn();
      setSyncError(null);
      if (showSaveToast) {
        emitSaveStatus('saved', 'Saved successfully', operation, 2500);
      }
      if (queueEntries && queueEntries.length > 0) {
        await Promise.all(
          queueEntries.map((entry) =>
            entry.action === 'delete'
              ? removeServerBaseline(entry.docPath)
              : recordServerBaseline(
                  entry.docPath,
                  entry.payload as Record<string, any>,
                  (entry.payload as any)?.updatedAt
                )
          )
        );
      }
      setIsPendingSyncState(offlineQueueRef.current.length > 0);
      if (
        operation === 'submitSchoolRegistration' ||
        operation === 'submitJoinRequest' ||
        operation === 'registerNewSchool'
      ) {
        try {
          await authRefreshFn?.();
        } catch {
          // Non-fatal refresh notice
        }
      }
      return true;
    } catch (err: any) {
      const classified = classifyFirestoreError(
        err,
        operation,
        queueEntries?.[0]?.docPath
      );
      const isOfflineError =
        classified.isOffline ||
        isDeviceOffline() ||
        err?.code === 'unavailable' ||
        err?.code === 'offline';

      if (isOfflineError) {
        if (isDeviceOffline()) setIsOnline(false);
        if (queueEntries && queueEntries.length > 0) {
          await enqueueAll();
          if (showSaveToast) {
            emitSaveStatus('offline', 'Saved offline. Will sync when online.', operation, 4000);
          }
          return true;
        }
        setIsPendingSyncState(true);
        if (showSaveToast) {
          emitSaveStatus('offline', 'Saved offline. Will sync when online.', operation, 4000);
        }
      } else {
        const failedOperation = classified.operation || operation;
        const failedPath = classified.path || queueEntries?.[0]?.docPath || 'unspecified-path';
        const firebaseCode = (classified.originalError as any)?.code || classified.code || 'unknown';
        const rawMessage = (classified.originalError as any)?.message || classified.message || String(err);

        let tokenClaimSuperAdmin: boolean | undefined;
        let tokenClaimRole: unknown;
        try {
          const currentFbUser = auth.currentUser;
          if (currentFbUser) {
            const tokenRes = await currentFbUser.getIdTokenResult();
            tokenClaimSuperAdmin = Boolean(tokenRes.claims?.superAdmin);
            tokenClaimRole = tokenRes.claims?.role;
          }
        } catch {
          // Ignore token diagnostic read error
        }

        const isSuperAdminClaimMissing =
          isSuperAdmin &&
          classified.isPermissionDenied &&
          !tokenClaimSuperAdmin &&
          tokenClaimRole !== 'super-admin' &&
          !superAdminSyncStatus.hasFirestoreRole;

        console.error(
          `[SmsContext] Cloud sync FAILED [op=${failedOperation}] [path=${failedPath}] [code=${firebaseCode}]`,
          {
            operation: failedOperation,
            parentOperation: operation,
            path: failedPath,
            code: firebaseCode,
            rawMessage,
            uid: auth.currentUser?.uid || authUserUid,
            email: auth.currentUser?.email || currentUserProfile?.email,
            profileRole: currentUserProfile?.role,
            profileStatus: currentUserProfile?.status,
            profileIsSuperAdmin: currentUserProfile?.isSuperAdmin,
            firestoreSuperAdminDocVerified: superAdminSyncStatus.hasFirestoreRole,
            isSuperAdminUiFlag: isSuperAdmin,
            tokenClaimSuperAdmin,
            tokenClaimRole,
            superAdminSyncState: superAdminSyncStatus.syncState,
            error: err,
          }
        );

        const activeUid = auth.currentUser?.uid || authUserUid || 'none';
        const authDiagnostic = isSuperAdmin && classified.isPermissionDenied
          ? superAdminSyncStatus.syncState === 'missing_claim' || isSuperAdminClaimMissing
            ? `Super Admin authorization missing in Firebase: uid=${activeUid}, claim=${String(Boolean(tokenClaimSuperAdmin))}, firestoreDocVerified=${String(superAdminSyncStatus.hasFirestoreRole)}. Set claim superAdmin:true or create users/${activeUid} with role="super-admin", isSuperAdmin=true, status="active".`
            : `Auth state: uid=${activeUid}, claim=${String(Boolean(tokenClaimSuperAdmin))}, firestoreDocVerified=${String(superAdminSyncStatus.hasFirestoreRole)}, uiRole=${currentUserProfile?.role || 'missing'}.`
          : undefined;

        const baseReason = classified.isPermissionDenied
          ? 'Permission denied by institutional security policy'
          : classified.message || 'Institutional cloud write failed';

        const errorReason = `${baseReason} [op: ${failedOperation} | path: ${failedPath}]`;

        setSyncError({
          id: `${failedOperation}_${Date.now()}`,
          message: `Cloud sync failed: ${errorReason}. Your change is NOT saved.`,
          reason: errorReason,
          operation: failedOperation,
          path: failedPath,
          code: firebaseCode,
          rawMessage,
          authDiagnostic,
          retry: async () => {
            setSyncError(null);
            if (isSuperAdmin && classified.isPermissionDenied && retrySuperAdminSyncFn) {
              await retrySuperAdminSyncFn();
            }
            await performSync(operation, syncFn, queueEntries);
          },
        });
        if (showSaveToast) {
          emitSaveStatus('error', `Save failed: ${baseReason}`, failedOperation, 6000);
        }
      }
      return false;
    }
  };

  const toggleSchoolStatus = (schoolId: string, reason?: string) => {
    const existingSchool = registeredSchools.find((s) => s.id === schoolId);
    setRegisteredSchools((prev) =>
      prev.map((s) => {
        if (s.id === schoolId) {
          const nextStatus: SchoolStatus = s.status === 'suspended' ? 'active' : 'suspended';
          const updated = {
            ...s,
            status: nextStatus,
            suspendedReason: nextStatus === 'suspended' ? reason || 'Administrative Policy Review' : undefined,
          };
          if (!demoMode) {
            void performSync(
              'toggleSchoolStatus',
              () => saveSchoolToFirestore(updated),
              [
                {
                  entityType: 'school',
                  action: 'upsert',
                  operation: 'toggleSchoolStatus',
                  schoolId: updated.id,
                  docPath: `schools/${updated.id}`,
                  recordId: updated.id,
                  recordLabel: `School Status · ${updated.name}`,
                  payload: updated,
                  baseUpdatedAt: normalizeTimestampValue((existingSchool as any)?.updatedAt),
                  baseSnapshot: existingSchool || null,
                },
              ]
            );
          }
          return updated;
        }
        return s;
      })
    );
    if (activeSchool.id === schoolId) {
      setActiveSchool((prev) => ({
        ...prev,
        status: prev.status === 'suspended' ? 'active' : 'suspended',
        suspendedReason: prev.status === 'suspended' ? undefined : reason || 'Administrative Policy Review',
      }));
    }
  };

  const impersonateSchool = (schoolId: string) => {
    const target = registeredSchools.find((s) => s.id === schoolId);
    if (target) {
      setActiveSchool(target);
      setIsImpersonating(true);
      setImpersonationOriginalRole(userRole);
    }
  };

  const exitImpersonation = () => {
    setIsImpersonating(false);
    if (impersonationOriginalRole) {
      setUserRoleState(impersonationOriginalRole);
    } else if (currentUserProfile?.role) {
      setUserRoleState(currentUserProfile.role);
    } else {
      setUserRoleState('teacher');
    }
  };

  const resetSmsSessionState = () => {
    setCurrentUserProfile(null);
    setUserRoleState('teacher');
    setIsImpersonating(false);
    setImpersonationOriginalRole(null);
    setActiveSchool(EMPTY_DEFAULT_SCHOOL);
    if (!demoMode) {
      setSalaryStructures([]);
      setPayslips([]);
      setApprovedSchoolStaffUsers([]);
      setTeachersBySchoolCache({});
      setStaffUsersBySchoolCache({});
      setOwnTeacherSalaryStructureState(null);
      setSchoolLessonPlans([]);
      setSchoolQuestionPapers([]);
      setSchoolSubscriptionsBySchool({});
      setBillingPayments([]);
      setNotificationTemplates(buildDefaultNotificationTemplates(''));
      setNotificationSettings(buildDefaultNotificationSettings(''));
      setNotificationQueue([]);
      setParentNotificationPrefsByStudent({});
    }
    setUpgradeModalState({ isOpen: false, featureName: '', reason: '', requiredPlanName: 'Pro' });
    setCheckoutModalState({ isOpen: false });
    try {
      localStorage.removeItem(SMS_USER_PROFILE_STORAGE_KEY);
      localStorage.removeItem(SMS_ROLE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  // School Registration Requests (Super Admin Approval)
  const [schoolRegistrationRequests, setSchoolRegistrationRequests] = useState<SchoolRegistrationRequest[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_SCHOOL_REG_REQUESTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_SCHOOL_REG_REQUESTS;
          return parsed.filter((r: SchoolRegistrationRequest) => !r.id.startsWith('sch_req_00'));
        }
      }
      return isDemo ? INITIAL_MOCK_SCHOOL_REG_REQUESTS : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SMS_SCHOOL_REG_REQUESTS_STORAGE_KEY, JSON.stringify(schoolRegistrationRequests));
    } catch {
      // Ignore
    }
  }, [schoolRegistrationRequests]);

  const pendingSchoolRegistrationRequests = useMemo(() => {
    return schoolRegistrationRequests.filter((r) => r.status === 'pending');
  }, [schoolRegistrationRequests]);

  // Faculty Join Requests
  const [joinRequests, setJoinRequests] = useState<TeacherJoinRequest[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_JOIN_REQUESTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_JOIN_REQUESTS;
          return parsed.filter((r: TeacherJoinRequest) => !r.id.startsWith('req_mock_'));
        }
      }
      return isDemo ? INITIAL_MOCK_JOIN_REQUESTS : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SMS_JOIN_REQUESTS_STORAGE_KEY, JSON.stringify(joinRequests));
    } catch {
      // Ignore
    }
  }, [joinRequests]);

  const [teachers, setTeachers] = useState<TeacherInfo[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_TEACHERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (isDemo) return parsed;
          return parsed.filter((t: TeacherInfo) => !t.id.startsWith('t_00'));
        }
      }
      return isDemo ? INITIAL_MOCK_TEACHERS : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SMS_TEACHERS_STORAGE_KEY, JSON.stringify(teachers));
    } catch {
      // Ignore
    }
  }, [teachers]);

  const [loadingClasses, setLoadingClasses] = useState<boolean>(false);

  const [classes, setClasses] = useState<ClassSection[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.classes)) {
          if (isDemo) return parsed.classes.length > 0 ? parsed.classes : INITIAL_MOCK_CLASSES;
          return parsed.classes.filter((c: ClassSection) => !c.id.startsWith('cls_9') && !c.id.startsWith('cls_10'));
        }
      }
      return isDemo ? INITIAL_MOCK_CLASSES : [];
    } catch (e) {
      logger.warn('Failed to parse saved SMS classes:', e);
      return [];
    }
  });

  const [students, setStudents] = useState<Student[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_STUDENTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_STUDENTS;
          return parsed.filter((s: Student) => !s.id.startsWith('std_0'));
        }
      }
      return isDemo ? INITIAL_MOCK_STUDENTS : [];
    } catch (e) {
      logger.warn('Failed to parse saved SMS students:', e);
      return [];
    }
  });

  const [attendanceRegisters, setAttendanceRegisters] = useState<Record<string, DailyClassAttendance>>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_ATTENDANCE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          if (isDemo) return parsed;
          const clean: Record<string, DailyClassAttendance> = {};
          for (const [key, val] of Object.entries(parsed as Record<string, DailyClassAttendance>)) {
            if (!key.includes('cls_9') && !key.includes('cls_10')) {
              clean[key] = val;
            }
          }
          return clean;
        }
      }
      return isDemo ? INITIAL_MOCK_ATTENDANCE : {};
    } catch (e) {
      logger.warn('Failed to parse saved SMS attendance:', e);
      return {};
    }
  });

  const [feeStructures, setFeeStructures] = useState<ClassFeeStructure[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_FEE_STRUCTURES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_FEE_STRUCTURES;
          return parsed.filter((f: ClassFeeStructure) => !f.id.startsWith('cls_9') && !f.id.startsWith('cls_10'));
        }
      }
      return isDemo ? INITIAL_MOCK_FEE_STRUCTURES : [];
    } catch (e) {
      logger.warn('Failed to parse saved fee structures:', e);
      return [];
    }
  });

  const [feePayments, setFeePayments] = useState<FeePayment[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_FEE_PAYMENTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_FEE_PAYMENTS;
          return parsed.filter((p: FeePayment) => !p.id.startsWith('pay_00'));
        }
      }
      return isDemo ? INITIAL_MOCK_FEE_PAYMENTS : [];
    } catch (e) {
      logger.warn('Failed to parse saved fee payments:', e);
      return [];
    }
  });

  const [feeConcessions, setFeeConcessions] = useState<FeeConcessionRule[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_FEE_CONCESSIONS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_FEE_CONCESSIONS;
          return parsed.filter((c: FeeConcessionRule) => !c.id.startsWith('conc_orphan_') && !c.id.startsWith('conc_staff_') && !c.id.startsWith('conc_merit_'));
        }
      }
      return isDemo ? INITIAL_MOCK_FEE_CONCESSIONS : [];
    } catch (e) {
      logger.warn('Failed to parse saved fee concessions:', e);
      return [];
    }
  });

  const [exams, setExams] = useState<Exam[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_EXAMS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_EXAMS;
          return parsed.filter((e: Exam) => !e.id.startsWith('exam_first_term_2026'));
        }
      }
      return isDemo ? INITIAL_MOCK_EXAMS : [];
    } catch (e) {
      logger.warn('Failed to parse saved exams:', e);
      return [];
    }
  });

  const [examMarks, setExamMarks] = useState<StudentExamMarks[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_EXAM_MARKS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_EXAM_MARKS;
          return parsed.filter((m: StudentExamMarks) => !m.id.startsWith('exam_first_term_2026_'));
        }
      }
      return isDemo ? INITIAL_MOCK_EXAM_MARKS : [];
    } catch (e) {
      logger.warn('Failed to parse saved exam marks:', e);
      return [];
    }
  });

  const [timetableEntries, setTimetableEntries] = useState<TimetableEntry[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_TIMETABLE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_TIMETABLE;
          return parsed.filter((t: TimetableEntry) => !t.id.startsWith('tt_mon_') && !t.id.startsWith('tt_tue_'));
        }
      }
      return isDemo ? INITIAL_MOCK_TIMETABLE : [];
    } catch {
      return [];
    }
  });

  const [homeworkItems, setHomeworkItems] = useState<HomeworkItem[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_HOMEWORK_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_HOMEWORK;
          return parsed.filter((h: HomeworkItem) => h.id !== 'hw_001');
        }
      }
      return isDemo ? INITIAL_MOCK_HOMEWORK : [];
    } catch {
      return [];
    }
  });

  const [certificates, setCertificates] = useState<StudentCertificate[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_CERTIFICATES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return isDemo ? INITIAL_MOCK_CERTIFICATES : [];
    } catch {
      return [];
    }
  });

  const [studentPortalLinks, setStudentPortalLinks] = useState<Record<string, StudentPortalLink>>({});
  const [parentStudentLinks, setParentStudentLinks] = useState<Record<string, StudentPortalLink>>({});

  const [globalNotices, setGlobalNotices] = useState<GlobalNotice[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_GLOBAL_NOTICES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return isDemo ? INITIAL_MOCK_GLOBAL_NOTICES : [];
    } catch {
      return [];
    }
  });

  const [salaryStructures, setSalaryStructures] = useState<SalaryStructure[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_SALARY_STRUCTURES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_SALARY_STRUCTURES;
          return parsed.filter(
            (s: SalaryStructure) => s.schoolId !== 'school_latifabad_403020101'
          );
        }
      }
      return isDemo ? INITIAL_MOCK_SALARY_STRUCTURES : [];
    } catch {
      return [];
    }
  });

  const [payslips, setPayslips] = useState<EmployeePayslip[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_PAYSLIPS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) return parsed.length > 0 ? parsed : INITIAL_MOCK_PAYSLIPS;
          return parsed.filter(
            (p: EmployeePayslip) => p.schoolId !== 'school_latifabad_403020101'
          );
        }
      }
      return isDemo ? INITIAL_MOCK_PAYSLIPS : [];
    } catch {
      return [];
    }
  });

  const [payrollSettings, setPayrollSettings] = useState<PayrollSettings>(() => {
    try {
      const saved = localStorage.getItem(SMS_PAYROLL_SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return {
            id: 'config',
            schoolId: parsed.schoolId || '',
            teacherPayslipAccessEnabled:
              parsed.teacherPayslipAccessEnabled !== undefined
                ? Boolean(parsed.teacherPayslipAccessEnabled)
                : true,
            defaultPaymentMethod: parsed.defaultPaymentMethod || 'Bank Transfer',
          };
        }
      }
    } catch {
      // Ignore
    }
    return {
      id: 'config',
      schoolId: '',
      teacherPayslipAccessEnabled: true,
      defaultPaymentMethod: 'Bank Transfer',
    };
  });

  const [approvedSchoolStaffUsers, setApprovedSchoolStaffUsers] = useState<UserProfile[]>([]);
  const [teachersBySchoolCache, setTeachersBySchoolCache] = useState<Record<string, TeacherInfo[]>>({});
  const [staffUsersBySchoolCache, setStaffUsersBySchoolCache] = useState<Record<string, UserProfile[]>>({});
  const [ownTeacherSalaryStructureState, setOwnTeacherSalaryStructureState] =
    useState<SalaryStructure | null>(null);
  const [acknowledgedSalaryStamp, setAcknowledgedSalaryStamp] = useState<string>('');

  const [schoolLessonPlans, setSchoolLessonPlans] = useState<SchoolLessonPlan[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_SCHOOL_LESSON_PLANS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) {
            return parsed.length > 0 ? parsed : INITIAL_MOCK_SCHOOL_LESSON_PLANS;
          }
          return parsed.filter(
            (p: SchoolLessonPlan) => !String(p.id || '').startsWith('lp_demo_')
          );
        }
      }
      return isDemo ? INITIAL_MOCK_SCHOOL_LESSON_PLANS : [];
    } catch {
      return [];
    }
  });

  const [schoolQuestionPapers, setSchoolQuestionPapers] = useState<SchoolQuestionPaper[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_SCHOOL_QUESTION_PAPERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isDemo) {
            return parsed.length > 0 ? parsed : INITIAL_MOCK_SCHOOL_QUESTION_PAPERS;
          }
          return parsed.filter(
            (qp: SchoolQuestionPaper) => !String(qp.id || '').startsWith('qp_demo_')
          );
        }
      }
      return isDemo ? INITIAL_MOCK_SCHOOL_QUESTION_PAPERS : [];
    } catch {
      return [];
    }
  });

  const setDemoMode = (enabled: boolean) => {
    if (!import.meta.env.DEV) {
      setDemoModeState(false);
      try {
        localStorage.removeItem(SMS_DEMO_MODE_STORAGE_KEY);
      } catch {}
      return;
    }
    setDemoModeState(enabled);
    try {
      localStorage.setItem(SMS_DEMO_MODE_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore
    }
    if (enabled) {
      setRegisteredSchools(INITIAL_MOCK_SCHOOLS);
      setActiveSchool(INITIAL_MOCK_SCHOOL);
      setClasses(INITIAL_MOCK_CLASSES);
      setTeachers(INITIAL_MOCK_TEACHERS);
      setStudents(INITIAL_MOCK_STUDENTS);
      setAttendanceRegisters(INITIAL_MOCK_ATTENDANCE);
      setJoinRequests(INITIAL_MOCK_JOIN_REQUESTS);
      setSchoolRegistrationRequests(INITIAL_MOCK_SCHOOL_REG_REQUESTS);
      setFeeStructures(INITIAL_MOCK_FEE_STRUCTURES);
      setFeePayments(INITIAL_MOCK_FEE_PAYMENTS);
      setFeeConcessions(INITIAL_MOCK_FEE_CONCESSIONS);
      setExams(INITIAL_MOCK_EXAMS);
      setExamMarks(INITIAL_MOCK_EXAM_MARKS);
      setTimetableEntries(INITIAL_MOCK_TIMETABLE);
      setHomeworkItems(INITIAL_MOCK_HOMEWORK);
      setCertificates(INITIAL_MOCK_CERTIFICATES);
      setGlobalNotices(INITIAL_MOCK_GLOBAL_NOTICES);
      setSalaryStructures(INITIAL_MOCK_SALARY_STRUCTURES);
      setPayslips(INITIAL_MOCK_PAYSLIPS);
      setSchoolLessonPlans(INITIAL_MOCK_SCHOOL_LESSON_PLANS);
      setSchoolQuestionPapers(INITIAL_MOCK_SCHOOL_QUESTION_PAPERS);
      setPayrollSettings({
        id: 'config',
        schoolId: INITIAL_MOCK_SCHOOL.id,
        teacherPayslipAccessEnabled: true,
        defaultPaymentMethod: 'Bank Transfer',
      });
    } else {
      try {
        const savedSchools = localStorage.getItem(SMS_SCHOOLS_STORAGE_KEY);
        const parsedSchools: School[] = savedSchools ? JSON.parse(savedSchools) : [];
        const realSchools = parsedSchools.filter((s) => s.id !== 'sch_seld_khi_01');
        setRegisteredSchools(realSchools);
        setActiveSchool(realSchools[0] || EMPTY_DEFAULT_SCHOOL);

        const savedClasses = localStorage.getItem(SMS_STORAGE_KEY);
        const parsedClasses = savedClasses ? JSON.parse(savedClasses)?.classes || [] : [];
        setClasses(parsedClasses.filter((c: ClassSection) => !c.id.startsWith('cls_9') && !c.id.startsWith('cls_10')));

        const savedStudents = localStorage.getItem(SMS_STUDENTS_STORAGE_KEY);
        const parsedStudents: Student[] = savedStudents ? JSON.parse(savedStudents) : [];
        setStudents(parsedStudents.filter((s: Student) => !s.id.startsWith('std_0')));

        const savedReqs = localStorage.getItem(SMS_JOIN_REQUESTS_STORAGE_KEY);
        const parsedReqs: TeacherJoinRequest[] = savedReqs ? JSON.parse(savedReqs) : [];
        setJoinRequests(parsedReqs.filter((r: TeacherJoinRequest) => !r.id.startsWith('req_mock_')));

        const savedSchoolReqs = localStorage.getItem(SMS_SCHOOL_REG_REQUESTS_STORAGE_KEY);
        const parsedSchoolReqs: SchoolRegistrationRequest[] = savedSchoolReqs ? JSON.parse(savedSchoolReqs) : [];
        setSchoolRegistrationRequests(parsedSchoolReqs.filter((r) => !r.id.startsWith('sch_req_00')));

        const savedTeachers = localStorage.getItem(SMS_TEACHERS_STORAGE_KEY);
        const parsedTeachers: TeacherInfo[] = savedTeachers ? JSON.parse(savedTeachers) : [];
        setTeachers(parsedTeachers.filter((t) => !t.id.startsWith('t_00')));

        const savedFees = localStorage.getItem(SMS_FEE_STRUCTURES_STORAGE_KEY);
        const parsedFees = savedFees ? JSON.parse(savedFees) : [];
        setFeeStructures(parsedFees.filter((f: ClassFeeStructure) => !f.id.startsWith('cls_9') && !f.id.startsWith('cls_10')));

        const savedPayments = localStorage.getItem(SMS_FEE_PAYMENTS_STORAGE_KEY);
        const parsedPayments = savedPayments ? JSON.parse(savedPayments) : [];
        setFeePayments(parsedPayments.filter((p: FeePayment) => !p.id.startsWith('pay_00')));

        const savedConcessions = localStorage.getItem(SMS_FEE_CONCESSIONS_STORAGE_KEY);
        const parsedConcessions = savedConcessions ? JSON.parse(savedConcessions) : [];
        setFeeConcessions(parsedConcessions.filter((c: FeeConcessionRule) => !c.id.startsWith('conc_orphan_') && !c.id.startsWith('conc_staff_') && !c.id.startsWith('conc_merit_')));

        const savedExams = localStorage.getItem(SMS_EXAMS_STORAGE_KEY);
        const parsedExams = savedExams ? JSON.parse(savedExams) : [];
        setExams(parsedExams.filter((e: Exam) => !e.id.startsWith('exam_first_term_2026')));

        const savedExamMarks = localStorage.getItem(SMS_EXAM_MARKS_STORAGE_KEY);
        const parsedExamMarks = savedExamMarks ? JSON.parse(savedExamMarks) : [];
        setExamMarks(parsedExamMarks.filter((m: StudentExamMarks) => !m.id.startsWith('exam_first_term_2026_')));

        const savedTimetable = localStorage.getItem(SMS_TIMETABLE_STORAGE_KEY);
        const parsedTimetable = savedTimetable ? JSON.parse(savedTimetable) : [];
        setTimetableEntries(parsedTimetable.filter((t: TimetableEntry) => !t.id.startsWith('tt_mon_') && !t.id.startsWith('tt_tue_')));

        const savedHomework = localStorage.getItem(SMS_HOMEWORK_STORAGE_KEY);
        const parsedHomework = savedHomework ? JSON.parse(savedHomework) : [];
        setHomeworkItems(parsedHomework.filter((h: HomeworkItem) => h.id !== 'hw_001'));

        const savedCertificates = localStorage.getItem(SMS_CERTIFICATES_STORAGE_KEY);
        setCertificates(savedCertificates ? JSON.parse(savedCertificates) : []);

        const savedNotices = localStorage.getItem(SMS_GLOBAL_NOTICES_STORAGE_KEY);
        const parsedNotices = savedNotices ? JSON.parse(savedNotices) : [];
        setGlobalNotices(parsedNotices.filter((n: GlobalNotice) => !n.id.startsWith('notice_mock_')));

        const savedSalaryStructures = localStorage.getItem(SMS_SALARY_STRUCTURES_STORAGE_KEY);
        const parsedSalaryStructures = savedSalaryStructures ? JSON.parse(savedSalaryStructures) : [];
        setSalaryStructures(
          parsedSalaryStructures.filter(
            (s: SalaryStructure) => s.schoolId !== 'school_latifabad_403020101'
          )
        );

        const savedPayslips = localStorage.getItem(SMS_PAYSLIPS_STORAGE_KEY);
        const parsedPayslips = savedPayslips ? JSON.parse(savedPayslips) : [];
        setPayslips(
          parsedPayslips.filter(
            (p: EmployeePayslip) => p.schoolId !== 'school_latifabad_403020101'
          )
        );

        const savedSchoolLessonPlans = localStorage.getItem(SMS_SCHOOL_LESSON_PLANS_STORAGE_KEY);
        const parsedSchoolPlans = savedSchoolLessonPlans ? JSON.parse(savedSchoolLessonPlans) : [];
        setSchoolLessonPlans(
          parsedSchoolPlans.filter(
            (p: SchoolLessonPlan) => !String(p.id || '').startsWith('lp_demo_')
          )
        );

        const savedSchoolQuestionPapers = localStorage.getItem(SMS_SCHOOL_QUESTION_PAPERS_STORAGE_KEY);
        const parsedSchoolPapers = savedSchoolQuestionPapers ? JSON.parse(savedSchoolQuestionPapers) : [];
        setSchoolQuestionPapers(
          parsedSchoolPapers.filter(
            (qp: SchoolQuestionPaper) => !String(qp.id || '').startsWith('qp_demo_')
          )
        );

        setAttendanceRegisters({});
      } catch {
        setRegisteredSchools([]);
        setActiveSchool(EMPTY_DEFAULT_SCHOOL);
        setClasses([]);
        setStudents([]);
        setTeachers([]);
        setJoinRequests([]);
        setSchoolRegistrationRequests([]);
        setFeeStructures([]);
        setFeePayments([]);
        setFeeConcessions([]);
        setExams([]);
        setExamMarks([]);
        setTimetableEntries([]);
        setHomeworkItems([]);
        setCertificates([]);
        setGlobalNotices([]);
        setSalaryStructures([]);
        setPayslips([]);
        setSchoolLessonPlans([]);
        setSchoolQuestionPapers([]);
        setAttendanceRegisters({});
      }
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_SCHOOL_LESSON_PLANS_STORAGE_KEY,
        JSON.stringify(schoolLessonPlans)
      );
    } catch {
      // Ignore storage errors
    }
  }, [schoolLessonPlans]);

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_SCHOOL_QUESTION_PAPERS_STORAGE_KEY,
        JSON.stringify(schoolQuestionPapers)
      );
    } catch {
      // Ignore storage errors
    }
  }, [schoolQuestionPapers]);

  // Save classes changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_STORAGE_KEY,
        JSON.stringify({ classes, schoolId: activeSchool.id })
      );
    } catch {
      // Ignore storage errors
    }
  }, [classes, activeSchool.id]);

  // Save students changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_STUDENTS_STORAGE_KEY,
        JSON.stringify(students)
      );
    } catch {
      // Ignore storage errors
    }
  }, [students]);

  // Save attendance registers changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_ATTENDANCE_STORAGE_KEY,
        JSON.stringify(attendanceRegisters)
      );
    } catch {
      // Ignore storage errors
    }
  }, [attendanceRegisters]);

  // Save fee structures to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_FEE_STRUCTURES_STORAGE_KEY,
        JSON.stringify(feeStructures)
      );
    } catch {
      // Ignore storage errors
    }
  }, [feeStructures]);

  // Save fee payments to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_FEE_PAYMENTS_STORAGE_KEY,
        JSON.stringify(feePayments)
      );
    } catch {
      // Ignore storage errors
    }
  }, [feePayments]);

  // Save fee concessions to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_FEE_CONCESSIONS_STORAGE_KEY,
        JSON.stringify(feeConcessions)
      );
    } catch {
      // Ignore storage errors
    }
  }, [feeConcessions]);

  // Save exams & exam marks to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SMS_EXAMS_STORAGE_KEY, JSON.stringify(exams));
    } catch {
      // Ignore storage errors
    }
  }, [exams]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_EXAM_MARKS_STORAGE_KEY, JSON.stringify(examMarks));
    } catch {
      // Ignore storage errors
    }
  }, [examMarks]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_TIMETABLE_STORAGE_KEY, JSON.stringify(timetableEntries));
    } catch {
      // Ignore storage errors
    }
  }, [timetableEntries]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_HOMEWORK_STORAGE_KEY, JSON.stringify(homeworkItems));
    } catch {
      // Ignore storage errors
    }
  }, [homeworkItems]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_CERTIFICATES_STORAGE_KEY, JSON.stringify(certificates));
    } catch {
      // Ignore storage errors
    }
  }, [certificates]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_GLOBAL_NOTICES_STORAGE_KEY, JSON.stringify(globalNotices));
    } catch {
      // Ignore storage errors
    }
  }, [globalNotices]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_SALARY_STRUCTURES_STORAGE_KEY, JSON.stringify(salaryStructures));
    } catch {
      // Ignore storage errors
    }
  }, [salaryStructures]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_PAYSLIPS_STORAGE_KEY, JSON.stringify(payslips));
    } catch {
      // Ignore storage errors
    }
  }, [payslips]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_PAYROLL_SETTINGS_STORAGE_KEY, JSON.stringify(payrollSettings));
    } catch {
      // Ignore storage errors
    }
  }, [payrollSettings]);

  const setUserRole = (role: UserRole) => {
    setUserRoleState(role);
    try {
      localStorage.setItem(SMS_ROLE_STORAGE_KEY, role);
    } catch {
      // Ignore storage errors
    }
  };

  const refreshActiveSchoolClasses = async (overrideSchoolId?: string): Promise<ClassSection[]> => {
    const targetId = overrideSchoolId || activeSchool.id;
    if (!targetId || targetId === 'sch_seld_khi_01') return classes;
    if (demoMode || isDeviceOffline()) return classes;

    setLoadingClasses(true);
    try {
      const remoteClasses = await fetchClassesFromFirestore(targetId);
      const merged = mergeQueueIntoCollection(['class'], targetId, remoteClasses, offlineQueueRef.current);
      setClasses(merged);
      return merged;
    } catch (err) {
      logger.warn('[Firestore] Notice: Classes refresh error:', err);
      return classes;
    } finally {
      setLoadingClasses(false);
    }
  };

  // =========================================================================
  // Platform SaaS Billing, Plans, Subscriptions & Feature Gating State
  // =========================================================================
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>(() => {
    try {
      const saved = localStorage.getItem(SMS_PLANS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return mergeWithDefaultPlans(parsed);
        }
      }
    } catch {
      // Ignore storage read error
    }
    return mergeWithDefaultPlans(INITIAL_MOCK_SUBSCRIPTION_PLANS);
  });

  useEffect(() => {
    try {
      localStorage.setItem(SMS_PLANS_STORAGE_KEY, JSON.stringify(subscriptionPlans));
    } catch {
      // Ignore
    }
  }, [subscriptionPlans]);

  const [schoolSubscriptionsBySchool, setSchoolSubscriptionsBySchool] = useState<
    Record<string, SchoolSubscription>
  >(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_SUBSCRIPTIONS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
      return isDemo ? { ...INITIAL_MOCK_SCHOOL_SUBSCRIPTIONS } : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_SUBSCRIPTIONS_STORAGE_KEY,
        JSON.stringify(schoolSubscriptionsBySchool)
      );
    } catch {
      // Ignore
    }
  }, [schoolSubscriptionsBySchool]);

  const [billingPayments, setBillingPayments] = useState<BillingPaymentRecord[]>(() => {
    try {
      const isDemo = localStorage.getItem(SMS_DEMO_MODE_STORAGE_KEY) === 'true';
      const saved = localStorage.getItem(SMS_BILLING_PAYMENTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return isDemo
            ? parsed
            : parsed.filter((p: BillingPaymentRecord) => !p.id.startsWith('pay_mock_'));
        }
      }
      return isDemo ? [...INITIAL_MOCK_BILLING_PAYMENTS] : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SMS_BILLING_PAYMENTS_STORAGE_KEY, JSON.stringify(billingPayments));
    } catch {
      // Ignore
    }
  }, [billingPayments]);

  const [upgradeModalState, setUpgradeModalState] = useState<{
    isOpen: boolean;
    featureName: string;
    reason: string;
    requiredPlanName: string;
  }>({
    isOpen: false,
    featureName: '',
    reason: '',
    requiredPlanName: 'Pro',
  });

  const [checkoutModalState, setCheckoutModalState] = useState<{
    isOpen: boolean;
    initialPlanId?: string;
  }>({
    isOpen: false,
  });

  const activeSchoolSubscription = useMemo<SchoolSubscription | null>(() => {
    if (!activeSchool.id) return null;
    return schoolSubscriptionsBySchool[activeSchool.id] || null;
  }, [activeSchool.id, schoolSubscriptionsBySchool]);

  const activeSchoolSubscriptionStatus = useMemo<SubscriptionStatusEvaluation>(
    () => evaluateSubscriptionStatus(activeSchoolSubscription),
    [activeSchoolSubscription]
  );

  const activeSchoolPlanAccess = useMemo<PlanFeatureAccess>(
    () =>
      evaluatePlanFeatureAccess({
        subscription: activeSchoolSubscription,
        plans: subscriptionPlans,
        currentStudents: students.length,
        currentTeachers: teachers.length,
      }),
    [activeSchoolSubscription, subscriptionPlans, students.length, teachers.length]
  );

  const isSubscriptionReadOnlyLocked = useMemo(() => {
    if (isSuperAdmin || isImpersonating) return false;
    if (!activeSchool.id || activeSchool.id === 'sch_seld_khi_01') return false;
    return Boolean(activeSchoolSubscription && activeSchoolSubscriptionStatus.isReadOnlyLocked);
  }, [
    isSuperAdmin,
    isImpersonating,
    activeSchool.id,
    activeSchoolSubscription,
    activeSchoolSubscriptionStatus.isReadOnlyLocked,
  ]);

  const canManageSchoolBilling = useMemo(() => {
    if (isSuperAdmin) return true;
    if (isImpersonating) return false;
    const role = currentUserProfile?.role || userRole;
    return role === 'admin';
  }, [isSuperAdmin, isImpersonating, currentUserProfile?.role, userRole]);

  const billingRevenueMetrics = useMemo<BillingRevenueDashboardMetrics>(
    () =>
      computeBillingRevenueMetrics({
        schools: registeredSchools,
        subscriptionsBySchool: schoolSubscriptionsBySchool,
        payments: billingPayments,
      }),
    [registeredSchools, schoolSubscriptionsBySchool, billingPayments]
  );

  useEffect(() => {
    subscriptionReadOnlyLockRef.current = isSubscriptionReadOnlyLocked;
  }, [isSubscriptionReadOnlyLocked]);

  const openUpgradeModal = useCallback(
    (featureKey: BillingFeatureKey, featureLabel?: string, customReason?: string) => {
      const check = activeSchoolPlanAccess.checkFeature(featureKey);
      setUpgradeModalState({
        isOpen: true,
        featureName: featureLabel || 'Upgrade Subscription Plan',
        reason:
          customReason ||
          check.reason ||
          'Upgrade your school subscription plan to unlock this capability.',
        requiredPlanName: check.requiredPlanName,
      });
    },
    [activeSchoolPlanAccess]
  );

  useEffect(() => {
    openBillingLockModalRef.current = () =>
      openUpgradeModal(
        'write_school_data',
        'Workspace Locked — Subscription Expired',
        activeSchoolSubscriptionStatus.bannerMessage ||
          'Your subscription has expired. Please renew to continue.'
      );
  }, [openUpgradeModal, activeSchoolSubscriptionStatus.bannerMessage]);

  const openBillingCheckout = useCallback((suggestedPlanId?: string) => {
    setCheckoutModalState({ isOpen: true, initialPlanId: suggestedPlanId });
  }, []);

  const ensureFeatureAllowed = useCallback(
    (featureKey: BillingFeatureKey, featureLabel?: string): boolean => {
      if (isSuperAdmin && !isImpersonating) return true;
      if (!activeSchool.id || (activeSchool.id === 'sch_seld_khi_01' && !demoMode)) {
        return true;
      }
      const check = activeSchoolPlanAccess.checkFeature(featureKey);
      if (!check.allowed) {
        setUpgradeModalState({
          isOpen: true,
          featureName: featureLabel || 'Plan Limit / Feature Restricted',
          reason:
            check.reason || 'Your current subscription plan does not include this feature.',
          requiredPlanName: check.requiredPlanName,
        });
        return false;
      }
      return true;
    },
    [isSuperAdmin, isImpersonating, activeSchool.id, demoMode, activeSchoolPlanAccess]
  );

  const [analyticsSnapshotsBySchool, setAnalyticsSnapshotsBySchool] = useState<
    Record<string, SchoolAnalyticsSnapshot[]>
  >(() => {
    try {
      const saved = localStorage.getItem(SMS_ANALYTICS_SNAPSHOTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });
  const [loadingAnalyticsSnapshots, setLoadingAnalyticsSnapshots] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_ANALYTICS_SNAPSHOTS_STORAGE_KEY,
        JSON.stringify(analyticsSnapshotsBySchool)
      );
    } catch {}
  }, [analyticsSnapshotsBySchool]);

  const activeSchoolAnalyticsSnapshots = useMemo<SchoolAnalyticsSnapshot[]>(
    () => (activeSchool.id ? analyticsSnapshotsBySchool[activeSchool.id] || [] : []),
    [analyticsSnapshotsBySchool, activeSchool.id]
  );

  const loadAllSchoolsAnalyticsSnapshots = useCallback(async () => {
    if (demoMode || isDeviceOffline()) return;
    const schoolIds = registeredSchools
      .map((s) => s.id)
      .filter((id) => id && id !== 'sch_seld_khi_01');
    if (schoolIds.length === 0) return;
    setLoadingAnalyticsSnapshots(true);
    try {
      const remote = await fetchAllSchoolsAnalyticsSnapshotsFromFirestore(schoolIds);
      setAnalyticsSnapshotsBySchool((prev) => ({ ...prev, ...remote }));
    } catch (err) {
      logger.warn('[SmsContext][Analytics] Failed to load fleet analytics snapshots:', err);
    } finally {
      setLoadingAnalyticsSnapshots(false);
    }
  }, [demoMode, registeredSchools]);

  // =========================================================================
  // Phase B: Audit Logs State, Auto-Appender & Retention Policy
  // =========================================================================
  const [auditLogsBySchool, setAuditLogsBySchool] = useState<Record<string, AuditLogRecord[]>>(() => {
    try {
      const saved = localStorage.getItem(SMS_AUDIT_LOGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });
  const [auditRetentionBySchool, setAuditRetentionBySchool] = useState<
    Record<string, AuditLogRetentionSettings>
  >(() => {
    try {
      const saved = localStorage.getItem(SMS_AUDIT_RETENTION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });
  const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_AUDIT_LOGS_STORAGE_KEY, JSON.stringify(auditLogsBySchool));
    } catch {}
  }, [auditLogsBySchool]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_AUDIT_RETENTION_STORAGE_KEY, JSON.stringify(auditRetentionBySchool));
    } catch {}
  }, [auditRetentionBySchool]);

  const appendAuditLog = useCallback(
    (params: {
      schoolId?: string;
      schoolName?: string;
      action: AuditLogAction;
      description: string;
      targetId: string;
      targetType: AuditLogTargetType;
      metadata?: Record<string, unknown>;
    }) => {
      const targetSchoolId = params.schoolId || activeSchool.id;
      if (!targetSchoolId) return;
      const targetSchoolName =
        params.schoolName ||
        registeredSchools.find((s) => s.id === targetSchoolId)?.name ||
        activeSchool.name ||
        undefined;
      const actorUid = authUserUid || currentUserProfile?.uid || 'system';
      const actorName =
        currentUserProfile?.fullName ||
        (isSuperAdmin ? 'Portal Super Admin' : effectiveRole === 'teacher' ? 'Teacher' : 'School Admin');
      const actorRole = isSuperAdmin && !isImpersonating ? 'super-admin' : effectiveRole;

      const entry = buildAuditLogEntry({
        schoolId: targetSchoolId,
        schoolName: targetSchoolName,
        action: params.action,
        description: params.description,
        performedByUid: actorUid,
        performedByName: actorName,
        performedByRole: actorRole,
        targetId: params.targetId,
        targetType: params.targetType,
        metadata: params.metadata,
      });

      setAuditLogsBySchool((prev) => {
        const existing = prev[targetSchoolId] || [];
        return {
          ...prev,
          [targetSchoolId]: [entry, ...existing].slice(0, 1000),
        };
      });

      if (
        !demoMode &&
        targetSchoolId !== 'sch_seld_khi_01' &&
        targetSchoolId !== 'default_school' &&
        !isDeviceOffline()
      ) {
        void saveAuditLogToFirestore(targetSchoolId, entry);
      }
    },
    [
      activeSchool.id,
      activeSchool.name,
      registeredSchools,
      authUserUid,
      currentUserProfile?.uid,
      currentUserProfile?.fullName,
      isSuperAdmin,
      isImpersonating,
      effectiveRole,
      demoMode,
    ]
  );

  const loadAuditLogsForSchool = useCallback(
    async (schoolIdOverride?: string): Promise<AuditLogRecord[]> => {
      const sid = schoolIdOverride || activeSchool.id;
      if (!sid) return [];
      const isSchoolAdmin =
        !isSuperAdmin &&
        !isImpersonating &&
        (effectiveRole === 'admin' || effectiveRole === 'principal');
      if (!isSuperAdmin && !isSchoolAdmin) return [];
      if (demoMode || sid === 'sch_seld_khi_01' || isDeviceOffline()) {
        return auditLogsBySchool[sid] || [];
      }
      setLoadingAuditLogs(true);
      try {
        const [remoteLogs, remoteCfg] = await Promise.all([
          fetchAuditLogsFromFirestore(sid),
          fetchAuditRetentionSettingsFromFirestore(sid),
        ]);
        setAuditLogsBySchool((prev) => ({ ...prev, [sid]: remoteLogs }));
        if (remoteCfg) {
          setAuditRetentionBySchool((prev) => ({ ...prev, [sid]: remoteCfg }));
        }
        return remoteLogs;
      } catch (err) {
        logger.warn('[AuditLog] Failed to load logs:', err);
        return auditLogsBySchool[sid] || [];
      } finally {
        setLoadingAuditLogs(false);
      }
    },
    [activeSchool.id, isSuperAdmin, isImpersonating, effectiveRole, demoMode, auditLogsBySchool]
  );

  const loadAllSchoolsAuditLogs = useCallback(async () => {
    if (demoMode || !isSuperAdmin || isImpersonating || isDeviceOffline()) return;
    const schoolIds = registeredSchools
      .map((s) => s.id)
      .filter((id) => id && id !== 'sch_seld_khi_01');
    if (schoolIds.length === 0) return;
    setLoadingAuditLogs(true);
    try {
      const remote = await fetchAllSchoolsAuditLogsFromFirestore(schoolIds);
      setAuditLogsBySchool((prev) => ({ ...prev, ...remote }));
    } catch (err) {
      logger.warn('[AuditLog] Failed to load fleet audit logs:', err);
    } finally {
      setLoadingAuditLogs(false);
    }
  }, [demoMode, isSuperAdmin, isImpersonating, registeredSchools]);

  const auditRetentionDays = useMemo(() => {
    const sid = activeSchool.id || '';
    if (sid && auditRetentionBySchool[sid]?.retentionDays) {
      return auditRetentionBySchool[sid].retentionDays;
    }
    const anySchoolCfg = Object.values(auditRetentionBySchool)[0];
    return anySchoolCfg?.retentionDays || DEFAULT_AUDIT_RETENTION_DAYS;
  }, [activeSchool.id, auditRetentionBySchool]);

  const updateAuditRetentionDays = useCallback(
    async (days: number, targetSchoolId?: string): Promise<boolean> => {
      const clamped = Math.min(3650, Math.max(7, Math.round(days || DEFAULT_AUDIT_RETENTION_DAYS)));
      const sid = targetSchoolId || activeSchool.id || 'platform_default';
      if (!isSuperAdmin && (isImpersonating || (effectiveRole !== 'admin' && effectiveRole !== 'principal'))) {
        return false;
      }
      const nextCfg: AuditLogRetentionSettings = {
        ...buildDefaultAuditRetentionSettings(sid),
        retentionDays: clamped,
        updatedByUid: authUserUid || currentUserProfile?.uid || 'admin',
        updatedByName: currentUserProfile?.fullName || (isSuperAdmin ? 'Super Admin' : 'School Admin'),
        updatedAt: new Date().toISOString(),
      };
      setAuditRetentionBySchool((prev) => ({ ...prev, [sid]: nextCfg }));
      if (!demoMode && sid !== 'platform_default' && sid !== 'sch_seld_khi_01' && !isDeviceOffline()) {
        try {
          await saveAuditRetentionSettingsToFirestore(sid, nextCfg);
        } catch (err) {
          logger.warn('[AuditLog] Retention settings save warning:', err);
        }
      }
      return true;
    },
    [activeSchool.id, isSuperAdmin, isImpersonating, effectiveRole, authUserUid, currentUserProfile?.uid, currentUserProfile?.fullName, demoMode]
  );

  const clearOldAuditLogs = useCallback(
    async (targetSchoolId?: string): Promise<number> => {
      if (!canUserClearOldAuditLogs({ isSuperAdmin, isImpersonating })) {
        return 0;
      }
      const schoolIds =
        targetSchoolId && targetSchoolId !== 'ALL'
          ? [targetSchoolId]
          : Array.from(
              new Set([
                ...registeredSchools.map((s) => s.id),
                ...Object.keys(auditLogsBySchool),
              ])
            ).filter((id) => id && id !== 'sch_seld_khi_01');

      let totalDeleted = 0;
      for (const sid of schoolIds) {
        const retDays = auditRetentionBySchool[sid]?.retentionDays || auditRetentionDays;
        const localLogs = auditLogsBySchool[sid] || [];
        const expiredLocal = findExpiredAuditLogs(localLogs, retDays);
        const expiredIdSet = new Set(expiredLocal.map((l) => l.id));

        if (expiredIdSet.size > 0) {
          setAuditLogsBySchool((prev) => ({
            ...prev,
            [sid]: (prev[sid] || []).filter((l) => !expiredIdSet.has(l.id)),
          }));
        }

        if (!demoMode && !isDeviceOffline()) {
          try {
            const remoteDeleted = await clearOldAuditLogsInFirestore(sid, retDays);
            totalDeleted += Math.max(expiredIdSet.size, remoteDeleted);
          } catch (err) {
            logger.warn(`[AuditLog] Cleanup failed for school ${sid}:`, err);
            totalDeleted += expiredIdSet.size;
          }
        } else {
          totalDeleted += expiredIdSet.size;
        }
      }
      return totalDeleted;
    },
    [isSuperAdmin, isImpersonating, registeredSchools, auditLogsBySchool, auditRetentionBySchool, auditRetentionDays, demoMode]
  );

  const auditLogs = useMemo<AuditLogRecord[]>(() => {
    if (isSuperAdmin && !isImpersonating) {
      return Object.values(auditLogsBySchool)
        .flat()
        .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
    }
    if (
      !isImpersonating &&
      (effectiveRole === 'admin' || effectiveRole === 'principal') &&
      activeSchool.id
    ) {
      return [...(auditLogsBySchool[activeSchool.id] || [])].sort((a, b) =>
        (b.timestamp || '').localeCompare(a.timestamp || '')
      );
    }
    // Strict RBAC: Teachers, parents, students cannot read audit logs
    return [];
  }, [isSuperAdmin, isImpersonating, effectiveRole, activeSchool.id, auditLogsBySchool]);

  const loggedInAuditKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (demoMode || !authUserUid || !currentUserProfile || currentUserProfile.status !== 'active') {
      return;
    }
    const targetSchoolId = currentUserProfile.schoolId || activeSchool.id;
    if (!targetSchoolId || targetSchoolId === 'sch_seld_khi_01') return;
    const role = currentUserProfile.role;
    if (role !== 'admin' && role !== 'principal' && role !== 'teacher') return;

    const sessionKey = `${authUserUid}:${targetSchoolId}`;
    if (loggedInAuditKeyRef.current === sessionKey) return;
    loggedInAuditKeyRef.current = sessionKey;

    appendAuditLog({
      schoolId: targetSchoolId,
      schoolName: currentUserProfile.schoolName || activeSchool.name,
      action: 'login',
      description: `${currentUserProfile.fullName || 'User'} (${role}) signed in to ${currentUserProfile.schoolName || activeSchool.name || targetSchoolId}`,
      targetId: authUserUid,
      targetType: 'auth',
      metadata: { role, email: currentUserProfile.email },
    });
  }, [demoMode, authUserUid, currentUserProfile, activeSchool.id, activeSchool.name, appendAuditLog]);

  const loadAllSchoolsBillingData = useCallback(async () => {
    if (demoMode || isDeviceOffline()) return;
    const schoolIds = registeredSchools.map((s) => s.id).filter((id) => id && id !== 'sch_seld_khi_01');
    if (schoolIds.length === 0) return;
    try {
      const { subscriptions, payments } = await fetchAllSchoolsBillingDataFromFirestore(schoolIds);
      setSchoolSubscriptionsBySchool((prev) => ({ ...prev, ...subscriptions }));
      setBillingPayments(payments);
    } catch (err: any) {
      const classified = classifyFirestoreError(err, 'loadAllSchoolsBillingData', 'schools/*/subscription|payments');
      console.error('[SmsContext][Billing] Failed to load fleet billing data:', {
        operation: classified.operation,
        path: classified.path,
        code: classified.code,
        uid: auth.currentUser?.uid || authUserUid,
        email: auth.currentUser?.email || currentUserProfile?.email,
        isSuperAdmin,
        error: err,
      });
    }
  }, [demoMode, registeredSchools]);

  const saveSubscriptionPlan = useCallback(
    async (plan: SubscriptionPlan): Promise<boolean> => {
      if (!isSuperAdmin && !demoMode) return false;
      const nowIso = new Date().toISOString();
      const normalized: SubscriptionPlan = {
        ...plan,
        createdAt: plan.createdAt || nowIso,
        updatedAt: nowIso,
      };
      setSubscriptionPlans((prev) => {
        const exists = prev.some((p) => p.id === normalized.id);
        const next = exists
          ? prev.map((p) => (p.id === normalized.id ? normalized : p))
          : [...prev, normalized];
        return mergeWithDefaultPlans(next);
      });
      if (!demoMode) {
        return await performSync('saveSubscriptionPlan', () =>
          saveSubscriptionPlanToFirestore(normalized)
        );
      }
      return true;
    },
    [isSuperAdmin, demoMode]
  );

  const deleteSubscriptionPlan = useCallback(
    async (planId: string): Promise<boolean> => {
      if (!isSuperAdmin && !demoMode) return false;
      setSubscriptionPlans((prev) => prev.filter((p) => p.id !== planId));
      if (!demoMode) {
        return await performSync('deleteSubscriptionPlan', () =>
          deleteSubscriptionPlanFromFirestore(planId)
        );
      }
      return true;
    },
    [isSuperAdmin, demoMode]
  );

  const updateSchoolSubscriptionBySuperAdmin = useCallback(
    async (params: {
      schoolId: string;
      planId: string;
      billingCycle: PlanDuration;
    }): Promise<boolean> => {
      if (!isSuperAdmin && !demoMode) return false;
      const plan =
        subscriptionPlans.find((p) => p.id === params.planId) ||
        subscriptionPlans[0];
      if (!plan) return false;
      const nextSub = buildUpdatedSubscription({
        schoolId: params.schoolId,
        plan,
        billingCycle: params.billingCycle,
        actorUid: currentUserProfile?.uid || authUserUid || 'super_admin',
        actorName: currentUserProfile?.fullName || 'Portal Super Admin',
      });
      setSchoolSubscriptionsBySchool((prev) => ({
        ...prev,
        [params.schoolId]: nextSub,
      }));
      appendAuditLog({
        schoolId: params.schoolId,
        action: 'subscription_changed',
        description: `Subscription plan set to ${plan.name} (${params.billingCycle}) by Super Admin`,
        targetId: params.schoolId,
        targetType: 'subscription',
        metadata: { planId: plan.id, planName: plan.name, billingCycle: params.billingCycle },
      });
      if (!demoMode) {
        return await performSync('updateSchoolSubscriptionBySuperAdmin', () =>
          saveSchoolSubscriptionToFirestore(nextSub)
        );
      }
      return true;
    },
    [isSuperAdmin, demoMode, subscriptionPlans, currentUserProfile?.uid, currentUserProfile?.fullName, authUserUid, appendAuditLog]
  );

  const extendSchoolTrialDays = useCallback(
    async (schoolId: string, extraDays: number): Promise<boolean> => {
      if (!isSuperAdmin && !demoMode) return false;
      const freeTrialPlan = subscriptionPlans.find((p) => p.tier === 'free_trial');
      const existingSub =
        schoolSubscriptionsBySchool[schoolId] ||
        createTrialSubscriptionForSchool(schoolId, freeTrialPlan);
      const nextSub = extendSubscriptionDays(
        existingSub,
        extraDays,
        currentUserProfile?.uid || authUserUid || 'super_admin',
        currentUserProfile?.fullName || 'Portal Super Admin'
      );
      setSchoolSubscriptionsBySchool((prev) => ({
        ...prev,
        [schoolId]: nextSub,
      }));
      appendAuditLog({
        schoolId,
        action: 'subscription_changed',
        description: `Trial period extended by ${extraDays} day(s) for school ${schoolId}`,
        targetId: schoolId,
        targetType: 'subscription',
        metadata: { extraDays, expiresAt: nextSub.expiresAt },
      });
      if (!demoMode) {
        return await performSync('extendSchoolTrialDays', () =>
          saveSchoolSubscriptionToFirestore(nextSub)
        );
      }
      return true;
    },
    [
      isSuperAdmin,
      demoMode,
      subscriptionPlans,
      schoolSubscriptionsBySchool,
      currentUserProfile?.uid,
      currentUserProfile?.fullName,
      authUserUid,
      appendAuditLog,
    ]
  );

  const processSchoolSubscriptionPayment = useCallback(
    async (params: {
      plan: SubscriptionPlan;
      billingCycle: 'monthly' | 'yearly';
      gateway: PaymentGatewayProvider;
      transactionRef: string;
      checkoutSessionId?: string;
      status: 'succeeded' | 'failed' | 'pending_verification' | 'rejected';
      failureReason?: string;
      customerPhone?: string;
      schoolIdOverride?: string;
      transactionId?: string;
      proofScreenshotDataUrl?: string;
      proofFileName?: string;
      walletNumber?: string;
    }): Promise<boolean> => {
      const targetSchoolId = params.schoolIdOverride || activeSchool.id;
      if (!targetSchoolId) return false;
      const targetSchool = registeredSchools.find((s) => s.id === targetSchoolId);
      const targetSchoolName = targetSchool?.name || activeSchool.name || targetSchoolId;
      const nowIso = new Date().toISOString();
      const paymentId = `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const amountPkr = getPlanPriceForCycle(params.plan, params.billingCycle);
      const actorUid = currentUserProfile?.uid || authUserUid || '';
      const actorName =
        currentUserProfile?.fullName || activeSchool.primaryAdminName || 'School Admin';

      const paymentRecord: BillingPaymentRecord = {
        id: paymentId,
        schoolId: targetSchoolId,
        schoolName: targetSchoolName,
        planId: params.plan.id,
        planName: params.plan.name,
        tier: params.plan.tier,
        billingCycle: params.billingCycle,
        amountPkr,
        currency: 'PKR',
        gateway: params.gateway,
        status: params.status,
        transactionRef: params.transactionRef,
        checkoutSessionId: params.checkoutSessionId,
        transactionId: params.transactionId,
        proofScreenshotDataUrl: params.proofScreenshotDataUrl,
        proofFileName: params.proofFileName,
        walletNumber: params.walletNumber || params.customerPhone,
        submittedAt: params.status === 'pending_verification' ? nowIso : undefined,
        customerPhone: params.customerPhone || params.walletNumber,
        customerEmail: currentUserProfile?.email,
        failureReason: params.failureReason,
        initiatedByUid: actorUid || undefined,
        initiatedByName: actorName,
        paidAt: params.status === 'succeeded' ? nowIso : undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setBillingPayments((prev) => [paymentRecord, ...prev]);

      let nextSub: SchoolSubscription | null = null;
      if (params.status === 'succeeded') {
        nextSub = buildUpdatedSubscription({
          schoolId: targetSchoolId,
          plan: params.plan,
          billingCycle: params.billingCycle,
          paymentId,
          actorUid: actorUid || undefined,
          actorName,
        });
        setSchoolSubscriptionsBySchool((prev) => ({
          ...prev,
          [targetSchoolId]: nextSub!,
        }));
        appendAuditLog({
          schoolId: targetSchoolId,
          schoolName: targetSchoolName,
          action: 'subscription_changed',
          description: `Subscription renewed/activated: ${params.plan.name} (${params.billingCycle}) — PKR ${amountPkr.toLocaleString()} via ${params.gateway}`,
          targetId: paymentId,
          targetType: 'subscription',
          metadata: {
            planId: params.plan.id,
            amountPkr,
            gateway: params.gateway,
            transactionRef: params.transactionRef,
          },
        });
      } else if (params.status === 'pending_verification') {
        appendAuditLog({
          schoolId: targetSchoolId,
          schoolName: targetSchoolName,
          action: 'subscription_changed',
          description: `Submitted ${params.gateway.toUpperCase()} payment verification for ${params.plan.name} (PKR ${amountPkr.toLocaleString()}, TID: ${params.transactionId || params.transactionRef})`,
          targetId: paymentId,
          targetType: 'subscription',
          metadata: {
            planId: params.plan.id,
            amountPkr,
            gateway: params.gateway,
            transactionId: params.transactionId || params.transactionRef,
            status: 'pending_verification',
          },
        });
      }

      // Create real-time Support/Billing Alert for Super Admin when JazzCash/Easypaisa proof is submitted
      let billingTicket: SupportTicket | null = null;
      if (
        params.status === 'pending_verification' &&
        actorUid &&
        (effectiveRole === 'admin' || effectiveRole === 'principal')
      ) {
        billingTicket = {
          id: `tkt_pay_${paymentId}`,
          ticketNumber: buildSupportTicketNumber(),
          schoolId: targetSchoolId,
          schoolName: targetSchoolName,
          semisCode: targetSchool?.semisCode || activeSchool.semisCode,
          subject: `Payment Verification Required: ${targetSchoolName} (${params.gateway.toUpperCase()} — Rs. ${amountPkr.toLocaleString()})`,
          description: [
            `A school submitted a manual ${params.gateway.toUpperCase()} subscription payment for verification.`,
            `• Plan: ${params.plan.name} (${params.billingCycle})`,
            `• Amount: Rs. ${amountPkr.toLocaleString()} PKR`,
            `• Transaction ID (TID): ${params.transactionId || params.transactionRef}`,
            `• Wallet Number: ${params.walletNumber || params.customerPhone || 'Not provided'}`,
            `• Screenshot Uploaded: ${params.proofScreenshotDataUrl ? 'Yes (view in Revenue -> Pending Verifications)' : 'No'}`,
            `• Payment ID: ${paymentId}`,
            `Open Super Admin -> Revenue & Billing to Approve or Reject this payment.`,
          ].join('\n'),
          category: 'billing',
          priority: 'high',
          status: 'open',
          createdByUid: actorUid,
          createdByName: actorName,
          createdByEmail: currentUserProfile?.email || activeSchool.primaryAdminEmail,
          createdByRole: effectiveRole === 'principal' ? 'principal' : 'admin',
          replies: [],
          unreadBySuperAdmin: true,
          unreadBySchoolAdmin: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setSupportTickets((prev) => [billingTicket!, ...prev]);
      }

      if (!demoMode) {
        const saved = await performSync('processSchoolSubscriptionPayment', async () => {
          await saveSchoolBillingPaymentToFirestore(paymentRecord);
          if (nextSub) {
            await saveSchoolSubscriptionToFirestore(nextSub);
          }
          if (billingTicket && !isDeviceOffline()) {
            await saveSupportTicketToFirestore(billingTicket).catch(() => {});
          }
        });
        return saved;
      }

      return params.status === 'succeeded' || params.status === 'pending_verification';
    },
    [
      activeSchool.id,
      activeSchool.name,
      activeSchool.semisCode,
      activeSchool.primaryAdminName,
      activeSchool.primaryAdminEmail,
      registeredSchools,
      currentUserProfile?.email,
      currentUserProfile?.uid,
      currentUserProfile?.fullName,
      effectiveRole,
      authUserUid,
      demoMode,
      appendAuditLog,
    ]
  );

  const pendingBillingPaymentsCount = useMemo(
    () => billingPayments.filter((p) => p.status === 'pending_verification').length,
    [billingPayments]
  );

  // =========================================================================
  // Phase A - Feature 2: SMS / WhatsApp Notification State, Queue & Auto-Triggers
  // =========================================================================
  const [notificationTemplates, setNotificationTemplates] = useState<NotificationTemplate[]>(() => {
    try {
      const saved = localStorage.getItem(SMS_NOTIFICATION_TEMPLATES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return mergeWithDefaultNotificationTemplates('', parsed);
        }
      }
    } catch {}
    return buildDefaultNotificationTemplates('');
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_NOTIFICATION_TEMPLATES_STORAGE_KEY,
        JSON.stringify(notificationTemplates)
      );
    } catch {}
  }, [notificationTemplates]);

  const [notificationSettings, setNotificationSettings] = useState<SchoolNotificationSettings>(
    () => {
      try {
        const saved = localStorage.getItem(SMS_NOTIFICATION_SETTINGS_STORAGE_KEY);
        if (saved) return JSON.parse(saved) as SchoolNotificationSettings;
      } catch {}
      return buildDefaultNotificationSettings('');
    }
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_NOTIFICATION_SETTINGS_STORAGE_KEY,
        JSON.stringify(notificationSettings)
      );
    } catch {}
  }, [notificationSettings]);

  const [notificationQueue, setNotificationQueue] = useState<NotificationQueueItem[]>(() => {
    try {
      const saved = localStorage.getItem(SMS_NOTIFICATION_QUEUE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const notificationQueueRef = useRef<NotificationQueueItem[]>(notificationQueue);
  useEffect(() => {
    notificationQueueRef.current = notificationQueue;
    try {
      localStorage.setItem(SMS_NOTIFICATION_QUEUE_STORAGE_KEY, JSON.stringify(notificationQueue));
    } catch {}
  }, [notificationQueue]);

  const [parentNotificationPrefsByStudent, setParentNotificationPrefsByStudent] = useState<
    Record<string, ParentNotificationPreferences>
  >(() => {
    try {
      const saved = localStorage.getItem(SMS_PARENT_NOTIF_PREFS_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_PARENT_NOTIF_PREFS_STORAGE_KEY,
        JSON.stringify(parentNotificationPrefsByStudent)
      );
    } catch {}
  }, [parentNotificationPrefsByStudent]);

  const ownParentNotificationPrefs = useMemo<ParentNotificationPreferences | null>(() => {
    const childId = currentUserProfile?.childStudentId;
    if (!childId) return null;
    if (parentNotificationPrefsByStudent[childId]) {
      return parentNotificationPrefsByStudent[childId];
    }
    const childStudent = students.find((s) => s.id === childId);
    if (!childStudent) return null;
    return buildDefaultParentNotificationPreferences({
      schoolId: activeSchool.id,
      student: childStudent,
      parentProfile: currentUserProfile,
    });
  }, [
    currentUserProfile,
    parentNotificationPrefsByStudent,
    students,
    activeSchool.id,
  ]);

  const saveNotificationTemplate = useCallback(
    async (template: NotificationTemplate): Promise<boolean> => {
      if (blockSchoolMutation('saveNotificationTemplate')) return false;
      const targetSchoolId = activeSchool.id || 'default_school';
      const nowIso = new Date().toISOString();
      const fullTemplate: NotificationTemplate = {
        ...template,
        schoolId: targetSchoolId,
        createdAt: template.createdAt || nowIso,
        updatedAt: nowIso,
      };
      setNotificationTemplates((prev) =>
        mergeWithDefaultNotificationTemplates(targetSchoolId, [
          ...prev.filter((t) => t.id !== fullTemplate.id),
          fullTemplate,
        ])
      );
      if (!demoMode && activeSchool.id) {
        return await performSync('saveNotificationTemplate', () =>
          saveNotificationTemplateToFirestore(activeSchool.id, fullTemplate)
        );
      }
      return true;
    },
    [activeSchool.id, demoMode]
  );

  const deleteNotificationTemplate = useCallback(
    async (templateId: string): Promise<boolean> => {
      if (blockSchoolMutation('deleteNotificationTemplate')) return false;
      setNotificationTemplates((prev) => prev.filter((t) => t.id !== templateId));
      if (!demoMode && activeSchool.id) {
        return await performSync('deleteNotificationTemplate', () =>
          deleteNotificationTemplateFromFirestore(activeSchool.id, templateId)
        );
      }
      return true;
    },
    [activeSchool.id, demoMode]
  );

  const saveNotificationSettings = useCallback(
    async (settings: SchoolNotificationSettings): Promise<boolean> => {
      if (blockSchoolMutation('saveNotificationSettings')) return false;
      const targetSchoolId = activeSchool.id || 'default_school';
      const fullSettings: SchoolNotificationSettings = {
        ...settings,
        id: 'config',
        schoolId: targetSchoolId,
        updatedByUid: currentUserProfile?.uid || authUserUid || undefined,
        updatedByName: currentUserProfile?.fullName || undefined,
        updatedAt: new Date().toISOString(),
      };
      setNotificationSettings(fullSettings);
      if (!demoMode && activeSchool.id) {
        return await performSync('saveNotificationSettings', () =>
          saveNotificationSettingsToFirestore(activeSchool.id, fullSettings)
        );
      }
      return true;
    },
    [activeSchool.id, currentUserProfile?.uid, currentUserProfile?.fullName, authUserUid, demoMode]
  );

  const saveParentNotificationPreferences = useCallback(
    async (prefs: ParentNotificationPreferences): Promise<boolean> => {
      if (isSuperAdmin || isImpersonating) return false;
      const targetSchoolId = prefs.schoolId || activeSchool.id;
      if (!targetSchoolId || !prefs.studentId) return false;
      const fullPrefs: ParentNotificationPreferences = {
        ...prefs,
        id: prefs.studentId,
        schoolId: targetSchoolId,
        updatedAt: new Date().toISOString(),
      };
      setParentNotificationPrefsByStudent((prev) => ({
        ...prev,
        [prefs.studentId]: fullPrefs,
      }));
      if (!demoMode) {
        return await performSync('saveParentNotificationPreferences', () =>
          saveParentNotificationPrefsToFirestore(targetSchoolId, fullPrefs)
        );
      }
      return true;
    },
    [isSuperAdmin, isImpersonating, activeSchool.id, demoMode]
  );

  const dispatchQueueBatch = useCallback(
    async (
      itemsToDispatch: NotificationQueueItem[],
      options?: { simulateFailure?: boolean }
    ): Promise<{ sent: number; failed: number }> => {
      if (itemsToDispatch.length === 0) return { sent: 0, failed: 0 };
      const targetSchoolId = itemsToDispatch[0].schoolId;
      const isMockOrTest =
        notificationSettings.testMode ||
        notificationSettings.providerMode === 'mock' ||
        demoMode;

      // Enforce live carrier billing gate when live Twilio / Zong delivery is requested
      if (!isMockOrTest && !activeSchoolPlanAccess.canUseSmsNotifications) {
        const failedUpdated = itemsToDispatch.map((item) => ({
          ...item,
          status: 'Failed' as const,
          attempts: item.attempts + 1,
          errorMessage: 'Pro or Enterprise subscription required for live carrier SMS/WhatsApp delivery.',
          updatedAt: new Date().toISOString(),
        }));
        const failedIds = new Set(failedUpdated.map((f) => f.id));
        setNotificationQueue((prev) =>
          prev.map((q) => (failedIds.has(q.id) ? failedUpdated.find((f) => f.id === q.id)! : q))
        );
        if (!demoMode && targetSchoolId && !isDeviceOffline()) {
          await Promise.allSettled(
            failedUpdated.map((item) => saveNotificationQueueItemToFirestore(targetSchoolId, item))
          );
        }
        return { sent: 0, failed: failedUpdated.length };
      }

      try {
        const idToken = await auth.currentUser?.getIdToken().catch(() => null);
        if (idToken && !isDeviceOffline()) {
          const resp = await fetch('/api/send-notification', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              schoolId: targetSchoolId,
              providerMode: notificationSettings.providerMode,
              testMode: isMockOrTest,
              simulateFailure: Boolean(options?.simulateFailure),
              items: itemsToDispatch.map((item) => ({
                schoolId: item.schoolId,
                notificationId: item.id,
                channel: item.channel,
                recipientName: item.recipientName,
                recipientPhone: item.recipientPhone,
                recipientEmail: item.recipientEmail,
                messageBody: item.messageBody,
              })),
            }),
          });

          const data = await resp.json().catch(() => null);
          if (resp.ok && Array.isArray(data?.results)) {
            const byId = new Map<string, any>(
              data.results.map((r: any) => [String(r.notificationId), r])
            );
            const nowIso = new Date().toISOString();
            const updatedItems = itemsToDispatch.map((item) => {
              const r = byId.get(item.id);
              return {
                ...item,
                status: (r?.status === 'Sent' ? 'Sent' : 'Failed') as 'Sent' | 'Failed',
                providerUsed: r?.providerUsed || notificationSettings.providerMode,
                providerMessageId: r?.providerMessageId,
                errorMessage: r?.errorMessage,
                sentAt: r?.sentAt,
                attempts: item.attempts + 1,
                updatedAt: nowIso,
              };
            });
            const updatedIds = new Set(updatedItems.map((u) => u.id));
            setNotificationQueue((prev) =>
              prev.map((q) => (updatedIds.has(q.id) ? updatedItems.find((u) => u.id === q.id)! : q))
            );
            if (!demoMode && targetSchoolId && targetSchoolId !== 'sch_seld_khi_01') {
              await Promise.allSettled(
                updatedItems.map((u) => saveNotificationQueueItemToFirestore(targetSchoolId, u))
              );
            }
            return {
              sent: updatedItems.filter((u) => u.status === 'Sent').length,
              failed: updatedItems.filter((u) => u.status === 'Failed').length,
            };
          }
        }
      } catch (err) {
        logger.warn('[Notifications] Server dispatch fallback to TEST_MODE mock:', err);
      }

      // Console mock fallback when offline/demo or local without serverless auth token
      const nowIso = new Date().toISOString();
      const simulatedItems = itemsToDispatch.map((item) => {
        if (options?.simulateFailure) {
          return {
            ...item,
            status: 'Failed' as const,
            providerUsed: 'mock' as const,
            errorMessage: 'Simulated delivery failure (TEST_MODE)',
            attempts: item.attempts + 1,
            updatedAt: nowIso,
          };
        }
        console.info(
          `[TEST_MODE MOCK PROVIDER] channel=${item.channel.toUpperCase()} to=${item.recipientPhone || item.recipientEmail || 'N/A'} (${item.recipientName}) :: "${item.messageBody}"`
        );
        return {
          ...item,
          status: 'Sent' as const,
          providerUsed: 'mock' as const,
          providerMessageId: `mock_${item.channel}_${Date.now().toString(36)}`,
          sentAt: nowIso,
          attempts: item.attempts + 1,
          updatedAt: nowIso,
        };
      });
      const simIds = new Set(simulatedItems.map((s) => s.id));
      setNotificationQueue((prev) =>
        prev.map((q) => (simIds.has(q.id) ? simulatedItems.find((s) => s.id === q.id)! : q))
      );
      if (!demoMode && targetSchoolId && targetSchoolId !== 'sch_seld_khi_01' && !isDeviceOffline()) {
        await Promise.allSettled(
          simulatedItems.map((s) => saveNotificationQueueItemToFirestore(targetSchoolId, s))
        );
      }
      return {
        sent: simulatedItems.filter((s) => s.status === 'Sent').length,
        failed: simulatedItems.filter((s) => s.status === 'Failed').length,
      };
    },
    [
      notificationSettings.testMode,
      notificationSettings.providerMode,
      demoMode,
      activeSchoolPlanAccess.canUseSmsNotifications,
    ]
  );

  const sendCustomOrBulkNotifications = useCallback(
    async (params: {
      templateType: NotificationTemplateType;
      customMessage?: string;
      studentIds: string[];
      channelOverride?: NotificationChannel;
      triggerSource?: NotificationTriggerSource;
      variablesByStudentId?: Record<string, Record<string, string | number | undefined>>;
      dedupeKeyPrefix?: string;
      simulateFailure?: boolean;
    }): Promise<{ queued: number; sent: number; failed: number }> => {
      if (isSuperAdmin || isImpersonating || !activeSchool.id) {
        return { queued: 0, sent: 0, failed: 0 };
      }
      const isMockOrTest =
        notificationSettings.testMode || notificationSettings.providerMode === 'mock' || demoMode;
      const isManualTrigger =
        params.triggerSource === 'fee_manual' || params.triggerSource === 'custom_broadcast';
      if (isManualTrigger && !isMockOrTest) {
        if (!ensureFeatureAllowed('sms_notifications', 'SMS & WhatsApp Notifications')) {
          return { queued: 0, sent: 0, failed: 0 };
        }
      }

      const tpl =
        notificationTemplates.find((t) => t.type === params.templateType) ||
        buildDefaultNotificationTemplates(activeSchool.id).find(
          (t) => t.type === params.templateType
        )!;
      if (!tpl || !tpl.isEnabled) {
        return { queued: 0, sent: 0, failed: 0 };
      }

      const nowIso = new Date().toISOString();
      const newItems: NotificationQueueItem[] = [];

      for (const sid of params.studentIds) {
        const student = students.find((s) => s.id === sid);
        if (!student) continue;
        const pref = parentNotificationPrefsByStudent[student.id];
        const targets = params.channelOverride
          ? [
              {
                channel: params.channelOverride,
                phone: pref?.whatsappPhone || pref?.smsPhone || student.guardianPhone,
                email: pref?.email || student.parentEmail,
              },
            ]
          : resolveChannelsAndContactsForParent({
              templateType: params.templateType,
              defaultChannel: tpl.defaultChannel,
              student,
              preference: pref,
            });

        const studentVars = {
          studentName: student.fullName,
          className: `${student.grade}${student.section ? ` - ${student.section}` : ''}`,
          schoolName: activeSchool.name,
          customMessage: params.customMessage || '',
          ...(params.variablesByStudentId?.[student.id] || {}),
        };
        const renderedBody =
          params.templateType === 'custom' && params.customMessage
            ? renderNotificationTemplate(tpl.bodyTemplate, studentVars)
            : renderNotificationTemplate(tpl.bodyTemplate, studentVars);

        targets.forEach((target) => {
          const dedupeKey = params.dedupeKeyPrefix
            ? `${params.dedupeKeyPrefix}:${student.id}:${target.channel}`
            : undefined;
          if (
            dedupeKey &&
            notificationQueueRef.current.some(
              (existing) =>
                existing.dedupeKey === dedupeKey && existing.status !== 'Failed'
            )
          ) {
            return;
          }
          const notifId = `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
          newItems.push({
            id: notifId,
            schoolId: activeSchool.id,
            templateId: tpl.id,
            templateType: params.templateType,
            triggerSource: params.triggerSource || 'custom_broadcast',
            channel: target.channel,
            recipientName: pref?.parentName || student.fatherName || 'Parent / Guardian',
            recipientPhone: target.phone,
            recipientEmail: target.email,
            studentId: student.id,
            studentName: student.fullName,
            grNumber: student.grNumber,
            className: `${student.grade}${student.section ? ` - ${student.section}` : ''}`,
            messageBody: renderedBody,
            status: 'Pending',
            attempts: 0,
            dedupeKey,
            createdByUid: currentUserProfile?.uid || authUserUid || undefined,
            createdByName: currentUserProfile?.fullName || undefined,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        });
      }

      if (newItems.length === 0) return { queued: 0, sent: 0, failed: 0 };

      setNotificationQueue((prev) => [...newItems, ...prev]);
      if (!demoMode && activeSchool.id !== 'sch_seld_khi_01' && !isDeviceOffline()) {
        await Promise.allSettled(
          newItems.map((item) => saveNotificationQueueItemToFirestore(activeSchool.id, item))
        );
      }

      const dispatchResult = await dispatchQueueBatch(newItems, {
        simulateFailure: params.simulateFailure,
      });

      return {
        queued: newItems.length,
        sent: dispatchResult.sent,
        failed: dispatchResult.failed,
      };
    },
    [
      isSuperAdmin,
      isImpersonating,
      activeSchool.id,
      activeSchool.name,
      notificationSettings.testMode,
      notificationSettings.providerMode,
      demoMode,
      ensureFeatureAllowed,
      notificationTemplates,
      students,
      parentNotificationPrefsByStudent,
      currentUserProfile?.uid,
      currentUserProfile?.fullName,
      authUserUid,
      dispatchQueueBatch,
    ]
  );

  const sendFeeRemindersToDefaulters = useCallback(
    async (
      defaulters: Array<{ student: Student; expectedFee: number }>,
      monthLabel: string
    ): Promise<{ queued: number; sent: number; failed: number }> => {
      const varsByStudent: Record<string, Record<string, string | number>> = {};
      defaulters.forEach((d) => {
        varsByStudent[d.student.id] = {
          amountDue: (d.expectedFee || 0).toLocaleString(),
          month: monthLabel,
        };
      });
      return sendCustomOrBulkNotifications({
        templateType: 'fee_reminder',
        studentIds: defaulters.map((d) => d.student.id),
        triggerSource: 'fee_manual',
        variablesByStudentId: varsByStudent,
      });
    },
    [sendCustomOrBulkNotifications]
  );

  const triggerResultPublishedNotifications = useCallback(
    async (examId: string): Promise<{ queued: number; sent: number; failed: number }> => {
      const exam = exams.find((e) => e.id === examId);
      if (!exam) return { queued: 0, sent: 0, failed: 0 };
      const marksForExam = examMarks.filter((m) => m.examId === examId);
      if (marksForExam.length === 0) return { queued: 0, sent: 0, failed: 0 };

      const varsByStudent: Record<string, Record<string, string | number>> = {};
      const studentIds: string[] = [];
      marksForExam.forEach((m) => {
        const computed = computeStudentExamResult(exam, m.subjectMarks || {}, m.absentSubjects);
        studentIds.push(m.studentId);
        varsByStudent[m.studentId] = {
          examTitle: exam.title,
          percentage: computed.percentage,
          grade: computed.overallGrade,
          resultStatus: computed.resultStatus,
        };
      });

      return sendCustomOrBulkNotifications({
        templateType: 'result_published',
        studentIds,
        triggerSource: 'exam_auto',
        variablesByStudentId: varsByStudent,
        dedupeKeyPrefix: `result:${exam.id}`,
      });
    },
    [exams, examMarks, sendCustomOrBulkNotifications]
  );

  const retryFailedNotification = useCallback(
    async (notificationId: string): Promise<boolean> => {
      const item = notificationQueueRef.current.find((q) => q.id === notificationId);
      if (!item) return false;
      const result = await dispatchQueueBatch([item]);
      return result.sent > 0;
    },
    [dispatchQueueBatch]
  );

  // Scheduled Automatic Monthly Fee Defaulter Reminder Trigger (idempotent per month/student)
  const scheduledFeeTriggeredMonthRef = useRef<string | null>(null);
  useEffect(() => {
    const isAdminUser = userRole === 'admin' || userRole === 'principal';
    if (!isAdminUser || isSuperAdmin || isImpersonating) return;
    if (!activeSchool.id || activeSchool.id === 'sch_seld_khi_01') return;
    if (!notificationSettings.enabled || !notificationSettings.autoFeeReminderEnabled) return;

    const now = new Date();
    const targetDay = notificationSettings.autoFeeReminderDayOfMonth || 10;
    if (now.getDate() < targetDay) return;

    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    if (scheduledFeeTriggeredMonthRef.current === `${activeSchool.id}:${monthKey}`) return;
    if (students.length === 0 || feeStructures.length === 0) return;

    scheduledFeeTriggeredMonthRef.current = `${activeSchool.id}:${monthKey}`;
    const unpaidDefaulters = students
      .filter((s) => s.status === 'active')
      .map((student) => {
        const feeCalc = getExpectedClassMonthlyFee(student.classId, feeStructures);
        const discountCalc = calculateStudentDiscount(
          student,
          feeCalc.grossMonthlyFee,
          feeConcessions
        );
        const expected = Math.max(0, feeCalc.grossMonthlyFee - discountCalc.discountAmount);
        const paid = feePayments.some(
          (p) => p.studentId === student.id && p.month === monthKey && p.status === 'paid'
        );
        return { student, expectedFee: expected, paid };
      })
      .filter((row) => !row.paid && row.expectedFee > 0);

    if (unpaidDefaulters.length > 0) {
      const varsByStudent: Record<string, Record<string, string | number>> = {};
      unpaidDefaulters.forEach((d) => {
        varsByStudent[d.student.id] = {
          amountDue: d.expectedFee.toLocaleString(),
          month: monthKey,
        };
      });
      void sendCustomOrBulkNotifications({
        templateType: 'fee_reminder',
        studentIds: unpaidDefaulters.map((d) => d.student.id),
        triggerSource: 'fee_scheduled',
        variablesByStudentId: varsByStudent,
        dedupeKeyPrefix: `fee_auto:${monthKey}`,
      });
    }
  }, [
    userRole,
    isSuperAdmin,
    isImpersonating,
    activeSchool.id,
    notificationSettings.enabled,
    notificationSettings.autoFeeReminderEnabled,
    notificationSettings.autoFeeReminderDayOfMonth,
    students,
    feeStructures,
    feePayments,
    feeConcessions,
    sendCustomOrBulkNotifications,
  ]);

  // =========================================================================
  // Phase C: Internal Direct Messaging & Support Tickets (Real-Time onSnapshot)
  // =========================================================================
  const [chatThreads, setChatThreads] = useState<ChatThread[]>(() => {
    try {
      const saved = localStorage.getItem(SMS_CHATS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [chatMessagesById, setChatMessagesById] = useState<Record<string, ChatMessage[]>>(() => {
    try {
      const saved = localStorage.getItem(SMS_CHAT_MESSAGES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(() => {
    try {
      const saved = localStorage.getItem(SMS_SUPPORT_TICKETS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(SMS_CHATS_STORAGE_KEY, JSON.stringify(chatThreads));
    } catch {}
  }, [chatThreads]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_CHAT_MESSAGES_STORAGE_KEY, JSON.stringify(chatMessagesById));
    } catch {}
  }, [chatMessagesById]);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_SUPPORT_TICKETS_STORAGE_KEY, JSON.stringify(supportTickets));
    } catch {}
  }, [supportTickets]);

  const chatActorUid = useMemo(() => {
    if (authUserUid) return authUserUid;
    if (currentUserProfile?.uid) return currentUserProfile.uid;
    if (demoMode) {
      if (effectiveRole === 'admin' || effectiveRole === 'principal') return 'demo_school_admin';
      if (effectiveRole === 'teacher') return 'demo_teacher_1';
      if (effectiveRole === 'parent') return 'demo_parent_1';
      if (effectiveRole === 'super-admin') return 'demo_super_admin';
    }
    return '';
  }, [authUserUid, currentUserProfile?.uid, demoMode, effectiveRole]);

  const canAccessSupportTickets = useMemo(
    () =>
      canUserAccessSupportTickets({
        isSuperAdmin,
        isImpersonating,
        effectiveRole,
        activeSchoolId: activeSchool.id,
      }),
    [isSuperAdmin, isImpersonating, effectiveRole, activeSchool.id]
  );

  const canUpdateSupportTicketStatus = useMemo(
    () => canUserUpdateSupportTicketStatus({ isSuperAdmin, isImpersonating }),
    [isSuperAdmin, isImpersonating]
  );

  // Real-time Firestore listener: User Direct Chats
  useEffect(() => {
    if (
      demoMode ||
      isSuperAdmin ||
      isImpersonating ||
      effectiveRole === 'student' ||
      !chatActorUid ||
      !activeSchool.id ||
      activeSchool.id === 'sch_seld_khi_01' ||
      isDeviceOffline()
    ) {
      return;
    }

    const unsubscribe = subscribeToUserChatsInFirestore(
      { schoolId: activeSchool.id, uid: chatActorUid },
      (remoteThreads) => {
        setChatThreads(remoteThreads);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [demoMode, isSuperAdmin, isImpersonating, effectiveRole, chatActorUid, activeSchool.id, isOnline]);

  // Real-time Firestore listener: Active Chat Thread Messages
  useEffect(() => {
    if (
      demoMode ||
      !activeChatId ||
      isSuperAdmin ||
      isImpersonating ||
      effectiveRole === 'student' ||
      isDeviceOffline()
    ) {
      return;
    }

    const unsubscribe = subscribeToChatMessagesInFirestore(activeChatId, (remoteMessages) => {
      setChatMessagesById((prev) => ({
        ...prev,
        [activeChatId]: remoteMessages,
      }));
    });

    return () => {
      unsubscribe();
    };
  }, [demoMode, activeChatId, isSuperAdmin, isImpersonating, effectiveRole, isOnline]);

  // Real-time Firestore listener: Support Tickets (School Admin own school OR Super Admin all schools)
  useEffect(() => {
    if (demoMode || isImpersonating || isDeviceOffline()) return;
    const isAdminForTickets = effectiveRole === 'admin' || effectiveRole === 'principal';
    if (!isSuperAdmin && (!isAdminForTickets || !activeSchool.id || activeSchool.id === 'sch_seld_khi_01')) {
      return;
    }

    const unsubscribe = subscribeToSupportTicketsInFirestore(
      { isSuperAdmin, schoolId: activeSchool.id },
      (remoteTickets) => {
        setSupportTickets(remoteTickets);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [demoMode, isImpersonating, isSuperAdmin, effectiveRole, activeSchool.id, isOnline]);

  const activeChatMessages = useMemo<ChatMessage[]>(
    () => (activeChatId ? chatMessagesById[activeChatId] || [] : []),
    [activeChatId, chatMessagesById]
  );

  const visibleChatThreads = useMemo<ChatThread[]>(() => {
    if (isSuperAdmin || isImpersonating || effectiveRole === 'student') return [];
    const schoolId = activeSchool.id || '';
    return chatThreads
      .filter(
        (t) =>
          (!schoolId || t.schoolId === schoolId) &&
          (!chatActorUid || (t.participants || []).includes(chatActorUid))
      )
      .sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || ''));
  }, [chatThreads, isSuperAdmin, isImpersonating, effectiveRole, activeSchool.id, chatActorUid]);

  const unreadChatCount = useMemo(
    () => computeUnreadChatCount(visibleChatThreads, chatActorUid),
    [visibleChatThreads, chatActorUid]
  );

  const visibleSupportTickets = useMemo<SupportTicket[]>(() => {
    if (!canAccessSupportTickets) return [];
    if (isSuperAdmin) return supportTickets;
    return supportTickets.filter((t) => t.schoolId === activeSchool.id);
  }, [supportTickets, canAccessSupportTickets, isSuperAdmin, activeSchool.id]);

  const unreadSupportTicketsCount = useMemo(
    () =>
      computeUnreadSupportTicketCount({
        tickets: visibleSupportTickets,
        isSuperAdmin,
        isImpersonating,
        effectiveRole,
        activeSchoolId: activeSchool.id,
      }),
    [visibleSupportTickets, isSuperAdmin, isImpersonating, effectiveRole, activeSchool.id]
  );

  const markChatAsRead = useCallback(
    async (chatId: string): Promise<void> => {
      if (!chatId || !chatActorUid) return;
      const targetThread = chatThreads.find((t) => t.id === chatId);
      setChatThreads((prev) =>
        prev.map((t) =>
          t.id === chatId
            ? {
                ...t,
                unreadCountByUid: {
                  ...(t.unreadCountByUid || {}),
                  [chatActorUid]: 0,
                },
              }
            : t
        )
      );
      if (
        !demoMode &&
        targetThread &&
        targetThread.schoolId !== 'sch_seld_khi_01' &&
        !isDeviceOffline()
      ) {
        await markChatThreadReadInFirestore(targetThread, chatActorUid);
      }
    },
    [chatActorUid, chatThreads, demoMode]
  );

  const startOrOpenDirectChat = useCallback(
    (contact: ChatParticipantProfile): ChatThread | null => {
      if (
        isSuperAdmin ||
        isImpersonating ||
        !chatActorUid ||
        !activeSchool.id ||
        !canInitiateDirectChat(effectiveRole, contact.role)
      ) {
        return null;
      }
      const chatId = buildDirectChatId(activeSchool.id, chatActorUid, contact.uid);
      const existing = chatThreads.find((t) => t.id === chatId);
      if (existing) {
        setActiveChatId(existing.id);
        void markChatAsRead(existing.id);
        return existing;
      }

      const selfRole: ChatParticipantRole =
        effectiveRole === 'principal'
          ? 'principal'
          : effectiveRole === 'admin'
          ? 'admin'
          : effectiveRole === 'parent'
          ? 'parent'
          : 'teacher';
      const selfProfile: ChatParticipantProfile = {
        uid: chatActorUid,
        name:
          currentUserProfile?.fullName ||
          (selfRole === 'admin'
            ? 'School Admin'
            : selfRole === 'parent'
            ? 'Parent'
            : 'Teacher'),
        role: selfRole,
        email: currentUserProfile?.email,
        phone: currentUserProfile?.phone,
      };
      const nowIso = new Date().toISOString();
      const sortedParticipants = [chatActorUid, contact.uid].sort();
      const newThread: ChatThread = {
        id: chatId,
        schoolId: activeSchool.id,
        schoolName: activeSchool.name,
        participants: sortedParticipants,
        participantProfiles: {
          [chatActorUid]: selfProfile,
          [contact.uid]: contact,
        },
        lastMessage: 'Conversation started',
        lastMessageAt: nowIso,
        lastSenderUid: chatActorUid,
        unreadCountByUid: {
          [chatActorUid]: 0,
          [contact.uid]: 0,
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setChatThreads((prev) => [newThread, ...prev.filter((t) => t.id !== chatId)]);
      setActiveChatId(chatId);
      return newThread;
    },
    [
      isSuperAdmin,
      isImpersonating,
      chatActorUid,
      activeSchool.id,
      activeSchool.name,
      effectiveRole,
      chatThreads,
      currentUserProfile?.fullName,
      currentUserProfile?.email,
      currentUserProfile?.phone,
      markChatAsRead,
    ]
  );

  const sendDirectChatMessage = useCallback(
    async (params: {
      chatId: string;
      text: string;
      attachments?: ChatAttachment[];
    }): Promise<boolean> => {
      if (isSuperAdmin || isImpersonating || !chatActorUid || !activeSchool.id) {
        return false;
      }
      const trimmedText = params.text.trim();
      const attachments = params.attachments?.slice(0, 3) || [];
      if (!trimmedText && attachments.length === 0) return false;

      const thread = chatThreads.find((t) => t.id === params.chatId);
      if (!thread || !(thread.participants || []).includes(chatActorUid)) {
        return false;
      }

      const nowIso = new Date().toISOString();
      const selfRole: ChatParticipantRole =
        effectiveRole === 'principal'
          ? 'principal'
          : effectiveRole === 'admin'
          ? 'admin'
          : effectiveRole === 'parent'
          ? 'parent'
          : 'teacher';
      const senderName =
        currentUserProfile?.fullName ||
        (selfRole === 'admin'
          ? 'School Admin'
          : selfRole === 'parent'
          ? 'Parent'
          : 'Teacher');

      const message: ChatMessage = {
        id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        chatId: thread.id,
        schoolId: thread.schoolId,
        senderUid: chatActorUid,
        senderName,
        senderRole: selfRole,
        text: trimmedText || `[Attachment: ${attachments[0]?.name || 'File'}]`,
        attachments: attachments.length > 0 ? attachments : undefined,
        timestamp: nowIso,
      };

      const nextUnread = { ...(thread.unreadCountByUid || {}) };
      thread.participants.forEach((pid) => {
        nextUnread[pid] = pid === chatActorUid ? 0 : (Number(nextUnread[pid]) || 0) + 1;
      });

      const updatedThread: ChatThread = {
        ...thread,
        lastMessage: message.text.slice(0, 200),
        lastMessageAt: nowIso,
        lastSenderUid: chatActorUid,
        unreadCountByUid: nextUnread,
        updatedAt: nowIso,
      };

      setChatThreads((prev) =>
        [updatedThread, ...prev.filter((t) => t.id !== updatedThread.id)].sort((a, b) =>
          (b.lastMessageAt || '').localeCompare(a.lastMessageAt || '')
        )
      );
      setChatMessagesById((prev) => ({
        ...prev,
        [thread.id]: [...(prev[thread.id] || []), message],
      }));

      // Phase A notification integration for school members notifying recipients
      const recipientUid = thread.participants.find((pid) => pid !== chatActorUid);
      const recipientProfile = recipientUid ? thread.participantProfiles?.[recipientUid] : undefined;
      if (
        recipientProfile &&
        (selfRole === 'admin' || selfRole === 'principal' || selfRole === 'teacher') &&
        (recipientProfile.email || recipientProfile.phone)
      ) {
        const notifItem = buildChatMessageNotificationItem({
          schoolId: thread.schoolId,
          schoolName: activeSchool.name || thread.schoolName || 'PakEdu School',
          recipient: recipientProfile,
          senderUid: chatActorUid,
          senderName,
          messagePreview: message.text,
          chatId: thread.id,
        });
        setNotificationQueue((prev) => [notifItem, ...prev]);
        if (!demoMode && thread.schoolId !== 'sch_seld_khi_01' && !isDeviceOffline()) {
          void saveNotificationQueueItemToFirestore(thread.schoolId, notifItem).then(() =>
            dispatchQueueBatch([notifItem])
          );
        }
      }

      if (!demoMode && thread.schoolId !== 'sch_seld_khi_01' && !isDeviceOffline()) {
        return await performSync('sendDirectChatMessage', () =>
          upsertChatThreadAndSendMessageInFirestore(updatedThread, message)
        );
      }
      return true;
    },
    [
      isSuperAdmin,
      isImpersonating,
      chatActorUid,
      activeSchool.id,
      activeSchool.name,
      chatThreads,
      effectiveRole,
      currentUserProfile?.fullName,
      demoMode,
      dispatchQueueBatch,
    ]
  );

  const createSupportTicket = useCallback(
    async (params: {
      subject: string;
      description: string;
      category: SupportTicketCategory;
      priority: SupportTicketPriority;
      attachments?: ChatAttachment[];
    }): Promise<SupportTicket | null> => {
      if (
        isSuperAdmin ||
        isImpersonating ||
        !chatActorUid ||
        !activeSchool.id ||
        (effectiveRole !== 'admin' && effectiveRole !== 'principal')
      ) {
        return null;
      }

      const nowIso = new Date().toISOString();
      const ticket: SupportTicket = {
        id: `tkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        ticketNumber: buildSupportTicketNumber(),
        schoolId: activeSchool.id,
        schoolName: activeSchool.name || 'School',
        semisCode: activeSchool.semisCode,
        subject: params.subject.trim().slice(0, 200),
        description: params.description.trim().slice(0, 5000),
        category: params.category,
        priority: params.priority,
        status: 'open',
        createdByUid: chatActorUid,
        createdByName: currentUserProfile?.fullName || activeSchool.primaryAdminName || 'School Admin',
        createdByEmail: currentUserProfile?.email || activeSchool.primaryAdminEmail,
        createdByRole: effectiveRole === 'principal' ? 'principal' : 'admin',
        attachments: params.attachments?.slice(0, 3),
        replies: [],
        unreadBySuperAdmin: true,
        unreadBySchoolAdmin: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setSupportTickets((prev) => [ticket, ...prev]);

      // Notify via Phase A notification queue
      const notifItem = buildSupportTicketNotificationItem({
        ticket,
        eventTitle: 'New Support Ticket Submitted',
        actorUid: chatActorUid,
        actorName: ticket.createdByName,
        recipientName: 'PakEdu Super Admin Support',
        recipientEmail: 'owner@pakedu.com',
      });
      setNotificationQueue((prev) => [notifItem, ...prev]);

      if (!demoMode && activeSchool.id !== 'sch_seld_khi_01' && !isDeviceOffline()) {
        await performSync('createSupportTicket', async () => {
          await saveSupportTicketToFirestore(ticket);
          await saveNotificationQueueItemToFirestore(activeSchool.id, notifItem);
        });
        void dispatchQueueBatch([notifItem]);
      }

      return ticket;
    },
    [
      isSuperAdmin,
      isImpersonating,
      chatActorUid,
      activeSchool.id,
      activeSchool.name,
      activeSchool.semisCode,
      activeSchool.primaryAdminName,
      activeSchool.primaryAdminEmail,
      effectiveRole,
      currentUserProfile?.fullName,
      currentUserProfile?.email,
      demoMode,
      dispatchQueueBatch,
    ]
  );

  const replyToSupportTicket = useCallback(
    async (params: {
      ticketId: string;
      message: string;
      attachments?: ChatAttachment[];
    }): Promise<boolean> => {
      if (!canAccessSupportTickets || !chatActorUid) return false;
      const ticket = supportTickets.find((t) => t.id === params.ticketId);
      if (!ticket) return false;
      if (!isSuperAdmin && ticket.schoolId !== activeSchool.id) return false;

      const trimmedMsg = params.message.trim();
      if (!trimmedMsg && !(params.attachments && params.attachments.length > 0)) return false;

      const nowIso = new Date().toISOString();
      const senderRole: SupportTicketReply['senderRole'] = isSuperAdmin
        ? 'super-admin'
        : effectiveRole === 'principal'
        ? 'principal'
        : 'admin';
      const senderName =
        currentUserProfile?.fullName || (isSuperAdmin ? 'Portal Super Admin' : 'School Admin');

      const reply: SupportTicketReply = {
        id: `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        senderUid: chatActorUid,
        senderName,
        senderRole,
        message: trimmedMsg || '[Screenshot Attached]',
        attachments: params.attachments?.slice(0, 3),
        createdAt: nowIso,
      };

      const nextStatus: SupportTicketStatus =
        isSuperAdmin && ticket.status === 'open' ? 'in_progress' : ticket.status;

      const updatedTicket: SupportTicket = {
        ...ticket,
        status: nextStatus,
        replies: [...(ticket.replies || []), reply],
        unreadBySuperAdmin: isSuperAdmin ? false : true,
        unreadBySchoolAdmin: isSuperAdmin ? true : false,
        lastReplyAt: nowIso,
        updatedAt: nowIso,
      };

      setSupportTickets((prev) =>
        prev.map((t) => (t.id === updatedTicket.id ? updatedTicket : t))
      );

      // Phase A alert on ticket reply
      if (isSuperAdmin && updatedTicket.createdByEmail) {
        const notifItem = buildSupportTicketNotificationItem({
          ticket: updatedTicket,
          eventTitle: 'Super Admin Replied to Support Ticket',
          actorUid: chatActorUid,
          actorName: senderName,
          recipientName: updatedTicket.createdByName,
          recipientEmail: updatedTicket.createdByEmail,
        });
        setNotificationQueue((prev) => [notifItem, ...prev]);
        if (!demoMode && !isDeviceOffline()) {
          void saveNotificationQueueItemToFirestore(updatedTicket.schoolId, notifItem).then(() =>
            dispatchQueueBatch([notifItem])
          );
        }
      }

      if (!demoMode && !isDeviceOffline()) {
        return await performSync('replyToSupportTicket', () =>
          saveSupportTicketToFirestore(updatedTicket)
        );
      }
      return true;
    },
    [
      canAccessSupportTickets,
      chatActorUid,
      supportTickets,
      isSuperAdmin,
      activeSchool.id,
      effectiveRole,
      currentUserProfile?.fullName,
      demoMode,
      dispatchQueueBatch,
    ]
  );

  const updateSupportTicketStatus = useCallback(
    async (ticketId: string, status: SupportTicketStatus): Promise<boolean> => {
      if (!canUpdateSupportTicketStatus) return false;
      const ticket = supportTickets.find((t) => t.id === ticketId);
      if (!ticket) return false;

      const nowIso = new Date().toISOString();
      const updatedTicket: SupportTicket = {
        ...ticket,
        status,
        unreadBySchoolAdmin: true,
        unreadBySuperAdmin: false,
        updatedAt: nowIso,
      };

      setSupportTickets((prev) =>
        prev.map((t) => (t.id === updatedTicket.id ? updatedTicket : t))
      );

      if (updatedTicket.createdByEmail) {
        const notifItem = buildSupportTicketNotificationItem({
          ticket: updatedTicket,
          eventTitle: 'Support Ticket Status Updated',
          actorUid: chatActorUid || 'super_admin',
          actorName: currentUserProfile?.fullName || 'Portal Super Admin',
          recipientName: updatedTicket.createdByName,
          recipientEmail: updatedTicket.createdByEmail,
        });
        setNotificationQueue((prev) => [notifItem, ...prev]);
        if (!demoMode && !isDeviceOffline()) {
          void saveNotificationQueueItemToFirestore(updatedTicket.schoolId, notifItem).then(() =>
            dispatchQueueBatch([notifItem])
          );
        }
      }

      if (!demoMode && !isDeviceOffline()) {
        return await performSync('updateSupportTicketStatus', () =>
          saveSupportTicketToFirestore(updatedTicket)
        );
      }
      return true;
    },
    [
      canUpdateSupportTicketStatus,
      supportTickets,
      chatActorUid,
      currentUserProfile?.fullName,
      demoMode,
      dispatchQueueBatch,
    ]
  );

  const markSupportTicketRead = useCallback(
    async (ticketId: string): Promise<void> => {
      const ticket = supportTickets.find((t) => t.id === ticketId);
      if (!ticket) return;
      const needsUpdate = isSuperAdmin
        ? ticket.unreadBySuperAdmin
        : ticket.unreadBySchoolAdmin;
      if (!needsUpdate) return;

      const updated: SupportTicket = {
        ...ticket,
        unreadBySuperAdmin: isSuperAdmin ? false : ticket.unreadBySuperAdmin,
        unreadBySchoolAdmin: isSuperAdmin ? ticket.unreadBySchoolAdmin : false,
        updatedAt: new Date().toISOString(),
      };
      setSupportTickets((prev) => prev.map((t) => (t.id === ticketId ? updated : t)));
      if (!demoMode && !isDeviceOffline()) {
        void saveSupportTicketToFirestore(updated).catch(() => {});
      }
    },
    [supportTickets, isSuperAdmin, demoMode]
  );

  const approveSchoolPayment = useCallback(
    async (paymentId: string, reviewNotes?: string): Promise<boolean> => {
      if (!isSuperAdmin && !demoMode) return false;
      const target = billingPayments.find((p) => p.id === paymentId);
      if (!target) return false;

      const plan =
        subscriptionPlans.find((p) => p.id === target.planId) ||
        subscriptionPlans.find((p) => p.tier === target.tier) ||
        subscriptionPlans[0];
      if (!plan) return false;

      const nowIso = new Date().toISOString();
      const reviewerUid = currentUserProfile?.uid || authUserUid || 'super_admin';
      const reviewerName = currentUserProfile?.fullName || 'Portal Super Admin';

      const updatedPayment: BillingPaymentRecord = {
        ...target,
        status: 'succeeded',
        paidAt: nowIso,
        reviewedByUid: reviewerUid,
        reviewedByName: reviewerName,
        reviewedAt: nowIso,
        reviewNotes: (reviewNotes || '').trim() || 'Verified and approved by Super Admin',
        updatedAt: nowIso,
      };

      const nextSub = buildUpdatedSubscription({
        schoolId: target.schoolId,
        plan,
        billingCycle: target.billingCycle,
        paymentId: target.id,
        actorUid: reviewerUid,
        actorName: reviewerName,
      });

      setBillingPayments((prev) =>
        prev.map((p) => (p.id === target.id ? updatedPayment : p))
      );
      setSchoolSubscriptionsBySchool((prev) => ({
        ...prev,
        [target.schoolId]: nextSub,
      }));

      appendAuditLog({
        schoolId: target.schoolId,
        schoolName: target.schoolName,
        action: 'subscription_changed',
        description: `Approved ${target.gateway.toUpperCase()} payment (${target.transactionId || target.transactionRef}) — upgraded ${target.schoolName || target.schoolId} to ${plan.name} (${target.billingCycle})`,
        targetId: target.id,
        targetType: 'subscription',
        metadata: {
          planId: plan.id,
          amountPkr: target.amountPkr,
          gateway: target.gateway,
          transactionId: target.transactionId || target.transactionRef,
          reviewedByName: reviewerName,
        },
      });

      const matchingTicket = supportTickets.find(
        (t) => t.id === `tkt_pay_${target.id}` || t.description?.includes(target.id)
      );
      let resolvedTicket: SupportTicket | null = null;
      if (matchingTicket && matchingTicket.status !== 'resolved') {
        resolvedTicket = {
          ...matchingTicket,
          status: 'resolved',
          unreadBySuperAdmin: false,
          unreadBySchoolAdmin: true,
          lastReplyAt: nowIso,
          updatedAt: nowIso,
          replies: [
            ...(matchingTicket.replies || []),
            {
              id: `rep_ok_${Date.now().toString(36)}`,
              senderUid: reviewerUid,
              senderName: reviewerName,
              senderRole: 'super-admin',
              message: `Payment verified and approved. Subscription upgraded to ${plan.name} (${target.billingCycle}).`,
              createdAt: nowIso,
            },
          ],
        };
        setSupportTickets((prev) =>
          prev.map((t) => (t.id === resolvedTicket!.id ? resolvedTicket! : t))
        );
      }

      if (!demoMode) {
        return await performSync('approveSchoolPayment', async () => {
          await saveSchoolBillingPaymentToFirestore(updatedPayment);
          await saveSchoolSubscriptionToFirestore(nextSub);
          if (resolvedTicket && !isDeviceOffline()) {
            await saveSupportTicketToFirestore(resolvedTicket).catch(() => {});
          }
        });
      }
      return true;
    },
    [
      isSuperAdmin,
      demoMode,
      billingPayments,
      subscriptionPlans,
      currentUserProfile?.uid,
      currentUserProfile?.fullName,
      authUserUid,
      supportTickets,
      appendAuditLog,
    ]
  );

  const rejectSchoolPayment = useCallback(
    async (paymentId: string, reason: string): Promise<boolean> => {
      if (!isSuperAdmin && !demoMode) return false;
      const target = billingPayments.find((p) => p.id === paymentId);
      if (!target) return false;

      const cleanReason =
        (reason || '').trim() || 'Transaction ID / payment proof could not be verified.';
      const nowIso = new Date().toISOString();
      const reviewerUid = currentUserProfile?.uid || authUserUid || 'super_admin';
      const reviewerName = currentUserProfile?.fullName || 'Portal Super Admin';

      const updatedPayment: BillingPaymentRecord = {
        ...target,
        status: 'rejected',
        failureReason: cleanReason,
        reviewedByUid: reviewerUid,
        reviewedByName: reviewerName,
        reviewedAt: nowIso,
        reviewNotes: cleanReason,
        updatedAt: nowIso,
      };

      setBillingPayments((prev) =>
        prev.map((p) => (p.id === target.id ? updatedPayment : p))
      );

      appendAuditLog({
        schoolId: target.schoolId,
        schoolName: target.schoolName,
        action: 'subscription_changed',
        description: `Rejected ${target.gateway.toUpperCase()} payment (${target.transactionId || target.transactionRef}): ${cleanReason}`,
        targetId: target.id,
        targetType: 'subscription',
        metadata: {
          planId: target.planId,
          amountPkr: target.amountPkr,
          gateway: target.gateway,
          reason: cleanReason,
        },
      });

      const matchingTicket = supportTickets.find(
        (t) => t.id === `tkt_pay_${target.id}` || t.description?.includes(target.id)
      );
      let updatedTicket: SupportTicket | null = null;
      if (matchingTicket) {
        updatedTicket = {
          ...matchingTicket,
          status: 'closed',
          unreadBySuperAdmin: false,
          unreadBySchoolAdmin: true,
          lastReplyAt: nowIso,
          updatedAt: nowIso,
          replies: [
            ...(matchingTicket.replies || []),
            {
              id: `rep_rej_${Date.now().toString(36)}`,
              senderUid: reviewerUid,
              senderName: reviewerName,
              senderRole: 'super-admin',
              message: `Payment rejected: ${cleanReason}. Subscription was NOT changed; please re-submit valid proof or pay via Safepay.`,
              createdAt: nowIso,
            },
          ],
        };
        setSupportTickets((prev) =>
          prev.map((t) => (t.id === updatedTicket!.id ? updatedTicket! : t))
        );
      }

      if (!demoMode) {
        return await performSync('rejectSchoolPayment', async () => {
          await saveSchoolBillingPaymentToFirestore(updatedPayment);
          if (updatedTicket && !isDeviceOffline()) {
            await saveSupportTicketToFirestore(updatedTicket).catch(() => {});
          }
        });
      }
      return true;
    },
    [
      isSuperAdmin,
      demoMode,
      billingPayments,
      currentUserProfile?.uid,
      currentUserProfile?.fullName,
      authUserUid,
      supportTickets,
      appendAuditLog,
    ]
  );

  // =========================================================================
  // SEO & BLOG CMS STATE (Public published reads, Super Admin CRUD)
  // =========================================================================
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(() => {
    try {
      const saved = localStorage.getItem(SMS_BLOG_POSTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return mergeBlogPostsWithSeed(parsed, true);
        }
      }
    } catch {}
    return mergeBlogPostsWithSeed([], true);
  });
  const [loadingBlogPosts, setLoadingBlogPosts] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(SMS_BLOG_POSTS_STORAGE_KEY, JSON.stringify(blogPosts));
    } catch {}
  }, [blogPosts]);

  const refreshBlogPosts = useCallback(async () => {
    if (demoMode || isDeviceOffline()) return;
    setLoadingBlogPosts(true);
    try {
      const remote = isSuperAdmin
        ? await fetchAllBlogPostsForAdminFromFirestore()
        : await fetchPublishedBlogPostsFromFirestore();
      setBlogPosts((prev) => {
        const remoteIds = new Set(remote.map((r) => r.id));
        const localSeedOverrides = isSuperAdmin
          ? remote
          : [...remote, ...prev.filter((p) => !p.id.startsWith('seed_') && !remoteIds.has(p.id))];
        return mergeBlogPostsWithSeed(localSeedOverrides, true);
      });
    } catch {
      // Keep cached + seed posts gracefully
    } finally {
      setLoadingBlogPosts(false);
    }
  }, [demoMode, isSuperAdmin]);

  useEffect(() => {
    void refreshBlogPosts();
  }, [refreshBlogPosts]);

  const publishedBlogPosts = useMemo(
    () => mergeBlogPostsWithSeed(blogPosts, false),
    [blogPosts]
  );

  const saveBlogPost = useCallback(
    async (input: {
      id?: string;
      title: string;
      slug?: string;
      excerpt?: string;
      content: string;
      author?: string;
      featuredImage?: string;
      tags?: string[] | string;
      published: boolean;
      seoTitle?: string;
      seoDescription?: string;
      date?: string;
    }): Promise<BlogPost | null> => {
      if (!isSuperAdmin && !demoMode) return null;
      const validation = validateBlogPostInput(input);
      if (!validation.valid) {
        throw new Error(validation.error || 'Invalid blog article details.');
      }
      const nowIso = new Date().toISOString();
      const postId =
        input.id?.trim() ||
        `post_${slugifyBlogTitle(validation.normalized.slug).slice(0, 36)}_${Date.now().toString(36)}`;
      const existing = blogPosts.find((p) => p.id === postId);

      // Avoid slug collisions on distinct articles
      const conflictingSlug = blogPosts.find(
        (p) => p.id !== postId && p.slug === validation.normalized.slug
      );
      const uniqueSlug = conflictingSlug
        ? `${validation.normalized.slug}-${Date.now().toString(36).slice(-4)}`
        : validation.normalized.slug;

      const nextPost: BlogPost = {
        id: postId,
        title: validation.normalized.title,
        slug: uniqueSlug,
        excerpt: validation.normalized.excerpt,
        content: validation.normalized.content,
        author:
          (input.author || '').trim() ||
          currentUserProfile?.fullName ||
          'PakEdu Editorial Team',
        authorUid: currentUserProfile?.uid || authUserUid || 'super_admin',
        date: (input.date || '').trim() || existing?.date || nowIso.slice(0, 10),
        publishedAt: input.published
          ? existing?.publishedAt || nowIso
          : existing?.publishedAt || nowIso,
        featuredImage: sanitizeBlogFeaturedImageUrl(input.featuredImage),
        tags: validation.normalized.tags,
        published: Boolean(input.published),
        seoTitle: (input.seoTitle || '').trim() || validation.normalized.title,
        seoDescription: (input.seoDescription || '').trim() || validation.normalized.excerpt,
        readTimeMinutes: validation.normalized.readTimeMinutes,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      setBlogPosts((prev) => mergeBlogPostsWithSeed([nextPost, ...prev.filter((p) => p.id !== postId)], true));

      if (!demoMode && !isDeviceOffline()) {
        await performSync('saveBlogPost', () => saveBlogPostToFirestore(nextPost));
      }
      return nextPost;
    },
    [isSuperAdmin, demoMode, blogPosts, currentUserProfile?.fullName, currentUserProfile?.uid, authUserUid]
  );

  const deleteBlogPost = useCallback(
    async (postId: string): Promise<boolean> => {
      if (!isSuperAdmin && !demoMode) return false;
      if (!postId) return false;
      setBlogPosts((prev) => prev.filter((p) => p.id !== postId));
      if (!demoMode && !isDeviceOffline() && !postId.startsWith('seed_')) {
        return await performSync('deleteBlogPost', () => deleteBlogPostFromFirestore(postId));
      }
      return true;
    },
    [isSuperAdmin, demoMode]
  );

  // Sync Schools Directory & Registration Requests on mount / auth state / mode change
  useEffect(() => {
    if (demoMode || isDeviceOffline()) return;
    let cancelled = false;

    fetchSchoolsFromFirestore()
      .then((remoteSchools) => {
        if (cancelled) return;
        if (remoteSchools && remoteSchools.length > 0) {
          const filtered = remoteSchools.filter((s) => s.id && s.id !== 'sch_seld_khi_01');
          setRegisteredSchools(
            mergeQueueIntoCollection(['school', 'schoolLogo'], 'global', filtered, offlineQueueRef.current)
          );
        }
      })
      .catch((err) =>
        console.error('[Firestore][fetchSchools] School directory fetch error:', {
          path: 'schools',
          code: (err as any)?.code,
          uid: auth.currentUser?.uid || authUserUid,
          isSuperAdmin,
          err,
        })
      );

    fetchSchoolRegistrationRequestsFromFirestore()
      .then((remoteReqs) => {
        if (cancelled) return;
        if (remoteReqs && remoteReqs.length > 0) {
          setSchoolRegistrationRequests(remoteReqs);
        }
      })
      .catch((err) =>
        console.error('[Firestore][fetchSchoolRegistrationRequests] School requests fetch error:', {
          path: 'schoolRegistrationRequests',
          code: (err as any)?.code,
          uid: auth.currentUser?.uid || authUserUid,
          isSuperAdmin,
          err,
        })
      );

    if (isSuperAdmin) {
      fetchAllGlobalNoticesFromFirestore()
        .then((remoteNotices) => {
          if (!cancelled) {
            setGlobalNotices(
              mergeQueueIntoCollection(['globalNotice'], 'global', remoteNotices || [], offlineQueueRef.current)
            );
          }
        })
        .catch((err) =>
          console.error('[Firestore][fetchAllGlobalNotices] Global notices fetch error:', {
            path: 'globalNotices',
            code: (err as any)?.code,
            uid: auth.currentUser?.uid || authUserUid,
            isSuperAdmin,
            err,
          })
        );
    } else if (
      activeSchool.id &&
      activeSchool.id !== 'sch_seld_khi_01' &&
      currentUserProfile?.role !== 'parent' &&
      currentUserProfile?.role !== 'student'
    ) {
      fetchNoticesForSchoolFromFirestore(activeSchool.id)
        .then((remoteNotices) => {
          if (!cancelled) {
            setGlobalNotices(
              mergeQueueIntoCollection(
                ['globalNotice', 'noticeRead'],
                activeSchool.id,
                remoteNotices || [],
                offlineQueueRef.current
              )
            );
          }
        })
        .catch((err) => logger.warn('[Firestore] Notice: School notices fetch error:', err));
    }

    fetchSubscriptionPlansFromFirestore()
      .then((remotePlans) => {
        if (!cancelled && remotePlans && remotePlans.length > 0) {
          setSubscriptionPlans(mergeWithDefaultPlans(remotePlans));
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Plans fetch error:', err));

    return () => {
      cancelled = true;
    };
  }, [demoMode, authUserUid, currentUserProfile?.role, currentUserProfile?.status, isSuperAdmin, activeSchool.id, isOnline, mergeQueueIntoCollection]);

  // Super Admin Fleet Billing & Revenue Sync + Zero-PII Analytics Snapshots + Audit Logs
  useEffect(() => {
    if (demoMode || !isSuperAdmin || isDeviceOffline()) return;
    if (registeredSchools.length === 0) return;
    void loadAllSchoolsBillingData();
    void loadAllSchoolsAnalyticsSnapshots();
    void loadAllSchoolsAuditLogs();
  }, [
    demoMode,
    isSuperAdmin,
    registeredSchools,
    loadAllSchoolsBillingData,
    loadAllSchoolsAnalyticsSnapshots,
    loadAllSchoolsAuditLogs,
  ]);

  // Cloud Firestore Sync for active school subcollections when not in demo mode
  useEffect(() => {
    if (demoMode) return;
    if (!activeSchool.id || activeSchool.id === 'sch_seld_khi_01') return;
    if (isDeviceOffline()) return;

    let cancelled = false;
    const schoolId = activeSchool.id;
    const isParentSession = currentUserProfile?.role === 'parent';
    const isStudentSession = currentUserProfile?.role === 'student';

    // Strict Child/Self-Scoped Read-Only Sync for Parent & Student Accounts
    if (isParentSession || isStudentSession) {
      const scopedStudentId = isStudentSession
        ? currentUserProfile?.studentId || ''
        : currentUserProfile?.childStudentId || '';
      if (!scopedStudentId) {
        setStudents([]);
        setClasses([]);
        setAttendanceRegisters({});
        setFeeStructures([]);
        setFeePayments([]);
        setFeeConcessions([]);
        setExams([]);
        setExamMarks([]);
        setTimetableEntries([]);
        setHomeworkItems([]);
        setCertificates([]);
        setStudentPortalLinks({});
        setParentStudentLinks({});
        setSchoolLessonPlans([]);
        setSchoolQuestionPapers([]);
        setLoadingClasses(false);
        return () => {
          cancelled = true;
        };
      }

      setLoadingClasses(true);

      const loadScopedPortalData = async () => {
        try {
          const studentDoc = await fetchSingleStudentFromFirestore(schoolId, scopedStudentId);
          if (cancelled) return;
          setStudents(studentDoc ? [studentDoc] : []);

          if (isStudentSession) {
            if (studentDoc?.classId) {
              fetchSingleClassFromFirestore(schoolId, studentDoc.classId)
                .then((clsDoc) => {
                  if (!cancelled) setClasses(clsDoc ? [clsDoc] : []);
                })
                .catch(() => {})
                .finally(() => {
                  if (!cancelled) setLoadingClasses(false);
                });

              fetchAttendanceFromFirestore(schoolId, studentDoc.classId)
                .then((remoteAttendance) => {
                  if (!cancelled) setAttendanceRegisters(remoteAttendance || {});
                })
                .catch(() => {});

              fetchTimetableFromFirestore(schoolId, studentDoc.classId)
                .then((remoteTimetable) => {
                  if (!cancelled) setTimetableEntries(remoteTimetable || []);
                })
                .catch(() => {});

              fetchHomeworkFromFirestore(schoolId, studentDoc.classId)
                .then((remoteHomework) => {
                  if (!cancelled) setHomeworkItems(remoteHomework || []);
                })
                .catch(() => {});

              fetchSingleFeeStructureFromFirestore(schoolId, studentDoc.classId)
                .then((feeStruct) => {
                  if (!cancelled) setFeeStructures(feeStruct ? [feeStruct] : []);
                })
                .catch(() => {});
            } else {
              setClasses([]);
              setAttendanceRegisters({});
              setTimetableEntries([]);
              setHomeworkItems([]);
              setFeeStructures([]);
              setLoadingClasses(false);
            }
          } else {
            fetchClassesFromFirestore(schoolId)
              .then((remoteClasses) => {
                if (!cancelled) setClasses(remoteClasses || []);
              })
              .catch(() => {})
              .finally(() => {
                if (!cancelled) setLoadingClasses(false);
              });

            fetchAttendanceFromFirestore(schoolId)
              .then((remoteAttendance) => {
                if (!cancelled) setAttendanceRegisters(remoteAttendance || {});
              })
              .catch(() => {});

            fetchTimetableFromFirestore(schoolId)
              .then((remoteTimetable) => {
                if (!cancelled) setTimetableEntries(remoteTimetable || []);
              })
              .catch(() => {});

            fetchHomeworkFromFirestore(schoolId)
              .then((remoteHomework) => {
                if (!cancelled) setHomeworkItems(remoteHomework || []);
              })
              .catch(() => {});

            fetchFeeStructuresFromFirestore(schoolId)
              .then((remoteStructures) => {
                if (!cancelled) setFeeStructures(remoteStructures || []);
              })
              .catch(() => {});

            if (studentDoc?.classId) {
              fetchSharedLessonPlansForParentFromFirestore(schoolId, studentDoc.classId)
                .then((sharedPlans) => {
                  if (!cancelled) setSchoolLessonPlans(sharedPlans || []);
                })
                .catch(() => {
                  if (!cancelled) setSchoolLessonPlans([]);
                });
            } else {
              setSchoolLessonPlans([]);
            }
          }
        } catch {
          if (!cancelled) {
            setStudents([]);
            setLoadingClasses(false);
          }
        }
      };

      loadScopedPortalData();

      fetchChildFeePaymentsFromFirestore(schoolId, scopedStudentId)
        .then((remotePayments) => {
          if (!cancelled) setFeePayments(remotePayments || []);
        })
        .catch(() => {});

      fetchFeeConcessionsFromFirestore(schoolId)
        .then((remoteConcessions) => {
          if (!cancelled) setFeeConcessions(remoteConcessions || []);
        })
        .catch(() => {});

      fetchPublishedExamsFromFirestore(schoolId)
        .then((remoteExams) => {
          if (!cancelled) setExams(remoteExams || []);
        })
        .catch(() => {});

      fetchChildMarksFromFirestore(schoolId, scopedStudentId)
        .then((remoteMarks) => {
          if (!cancelled) setExamMarks(remoteMarks || []);
        })
        .catch(() => {});

      setCertificates([]);
      setTeachers([]);
      setJoinRequests([]);
      setStudentPortalLinks({});
      setParentStudentLinks({});
      setSalaryStructures([]);
      setPayslips([]);
      setSchoolLessonPlans([]);
      setSchoolQuestionPapers([]);
      setNotificationQueue([]);

      if (isParentSession && scopedStudentId) {
        fetchSingleParentNotificationPrefsFromFirestore(schoolId, scopedStudentId)
          .then((pref) => {
            if (!cancelled && pref) {
              setParentNotificationPrefsByStudent((prev) => ({
                ...prev,
                [scopedStudentId]: pref,
              }));
            }
          })
          .catch(() => {});
      }

      return () => {
        cancelled = true;
      };
    }

    // Strict Super Admin RBAC Isolation: Never query or expose tenant student/class/attendance/fee/exam/AI subcollections
    if (isSuperAdmin) {
      setClasses([]);
      setTeachers([]);
      setStudents([]);
      setAttendanceRegisters({});
      setJoinRequests([]);
      setFeeStructures([]);
      setFeePayments([]);
      setFeeConcessions([]);
      setExams([]);
      setExamMarks([]);
      setTimetableEntries([]);
      setHomeworkItems([]);
      setCertificates([]);
      setSalaryStructures([]);
      setPayslips([]);
      setSchoolLessonPlans([]);
      setSchoolQuestionPapers([]);
      setLoadingClasses(false);
      return () => {
        cancelled = true;
      };
    }

    // Reset school-scoped collections before loading when switching schools so stale data doesn't linger
    setLoadingClasses(true);

    // 2. Sync classes for active school (overlaying queued offline mutations)
    fetchClassesFromFirestore(schoolId)
      .then((remoteClasses) => {
        if (!cancelled) {
          setClasses(
            mergeQueueIntoCollection(['class'], schoolId, remoteClasses || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Classes fetch error:', err))
      .finally(() => {
        if (!cancelled) setLoadingClasses(false);
      });

    // 2b. Sync teachers for active school
    fetchTeachersFromFirestore(schoolId)
      .then((remoteTeachers) => {
        if (!cancelled) {
          setTeachers(
            mergeQueueIntoCollection(['teacher'], schoolId, remoteTeachers || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Teachers fetch error:', err));

    // 3. Sync students for active school (overlaying queued offline mutations)
    fetchStudentsFromFirestore(schoolId)
      .then((remoteStudents) => {
        if (!cancelled) {
          setStudents(
            mergeQueueIntoCollection(
              ['student', 'studentInvite'],
              schoolId,
              remoteStudents || [],
              offlineQueueRef.current
            )
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Students fetch error:', err));

    // 4. Sync attendance for active school (overlaying queued offline registers)
    fetchAttendanceFromFirestore(schoolId)
      .then((remoteAttendance) => {
        if (!cancelled) {
          setAttendanceRegisters(
            mergeQueueIntoAttendanceMap(schoolId, remoteAttendance || {}, offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Attendance fetch error:', err));

    // 5. Sync join requests for active school
    fetchJoinRequestsFromFirestore(schoolId)
      .then((remoteRequests) => {
        if (!cancelled) {
          setJoinRequests(remoteRequests || []);
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Join requests fetch error:', err));

    // 6. Sync fee structures for active school
    fetchFeeStructuresFromFirestore(schoolId)
      .then((remoteStructures) => {
        if (!cancelled) {
          setFeeStructures(
            mergeQueueIntoCollection(['feeStructure'], schoolId, remoteStructures || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Fee structures fetch error:', err));

    // 7. Sync fee payments for active school (overlaying queued offline fee payments)
    fetchFeePaymentsFromFirestore(schoolId)
      .then((remotePayments) => {
        if (!cancelled) {
          setFeePayments(
            mergeQueueIntoCollection(['feePayment'], schoolId, remotePayments || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Fee payments fetch error:', err));

    // 8. Sync fee concessions & discount rules for active school
    fetchFeeConcessionsFromFirestore(schoolId)
      .then((remoteConcessions) => {
        if (!cancelled) {
          setFeeConcessions(
            mergeQueueIntoCollection(['feeConcession'], schoolId, remoteConcessions || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Fee concessions fetch error:', err));

    // 9. Sync exams for active school
    fetchExamsFromFirestore(schoolId)
      .then((remoteExams) => {
        if (!cancelled) {
          setExams(
            mergeQueueIntoCollection(['exam'], schoolId, remoteExams || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Exams fetch error:', err));

    // 10. Sync exam marks for active school
    fetchMarksFromFirestore(schoolId)
      .then((remoteMarks) => {
        if (!cancelled) {
          setExamMarks(
            mergeQueueIntoCollection(['marks'], schoolId, remoteMarks || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Exam marks fetch error:', err));

    // 11. Sync Phase D: Timetable, Homework & Certificates
    fetchTimetableFromFirestore(schoolId)
      .then((remoteTimetable) => {
        if (!cancelled) {
          setTimetableEntries(
            mergeQueueIntoCollection(['timetable'], schoolId, remoteTimetable || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Timetable fetch error:', err));

    fetchHomeworkFromFirestore(schoolId)
      .then((remoteHomework) => {
        if (!cancelled) {
          setHomeworkItems(
            mergeQueueIntoCollection(['homework'], schoolId, remoteHomework || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Homework fetch error:', err));

    fetchCertificatesFromFirestore(schoolId)
      .then((remoteCertificates) => {
        if (!cancelled) {
          setCertificates(
            mergeQueueIntoCollection(['certificate'], schoolId, remoteCertificates || [], offlineQueueRef.current)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Certificates fetch error:', err));

    fetchStudentPortalLinksForSchoolFromFirestore(schoolId)
      .then((linksMap) => {
        if (!cancelled) {
          setStudentPortalLinks(linksMap || {});
        }
      })
      .catch(() => {});

    // 12. Sync Salary & Payroll (RBAC-enforced: Admin gets full payroll; Teacher gets ONLY own finalized payslips if enabled)
    const isAdminForSync =
      currentUserProfile?.role === 'admin' ||
      currentUserProfile?.role === 'principal' ||
      hasAdminCapabilities(null, currentUserProfile, registeredSchools);

    fetchPayrollSettingsFromFirestore(schoolId)
      .then((remoteSettings) => {
        if (cancelled) return;
        const resolvedSettings: PayrollSettings = remoteSettings || {
          id: 'config',
          schoolId,
          teacherPayslipAccessEnabled: true,
          defaultPaymentMethod: 'Bank Transfer',
        };
        setPayrollSettings(resolvedSettings);

        if (isAdminForSync) {
          fetchApprovedSchoolStaffUsersFromFirestore(schoolId)
            .then((staffList) => {
              if (!cancelled) {
                setApprovedSchoolStaffUsers(staffList || []);
                setStaffUsersBySchoolCache((prev) => ({ ...prev, [schoolId]: staffList || [] }));
              }
            })
            .catch(() => {});

          fetchSalaryStructuresFromFirestore(schoolId)
            .then((remoteStructures) => {
              if (!cancelled) {
                setSalaryStructures(
                  mergeQueueIntoCollection(
                    ['salaryStructure'],
                    schoolId,
                    remoteStructures || [],
                    offlineQueueRef.current
                  )
                );
              }
            })
            .catch((err) => logger.warn('[Firestore] Notice: Salary structures fetch error:', err));

          fetchPayslipsFromFirestore(schoolId)
            .then((remotePayslips) => {
              if (!cancelled) {
                setPayslips(
                  mergeQueueIntoCollection(
                    ['payslip'],
                    schoolId,
                    remotePayslips || [],
                    offlineQueueRef.current
                  )
                );
              }
            })
            .catch((err) => logger.warn('[Firestore] Notice: Payslips fetch error:', err));
          setOwnTeacherSalaryStructureState(null);
        } else {
          setSalaryStructures([]);
          setApprovedSchoolStaffUsers([]);
          fetchTeacherOwnSalaryStructureFromFirestore(schoolId, {
            uid: authUserUid || currentUserProfile?.uid,
            email: currentUserProfile?.email,
          })
            .then((ownStruct) => {
              if (!cancelled) {
                setOwnTeacherSalaryStructureState(ownStruct);
              }
            })
            .catch(() => {
              if (!cancelled) setOwnTeacherSalaryStructureState(null);
            });

          if (resolvedSettings.teacherPayslipAccessEnabled) {
            fetchTeacherOwnPayslipsFromFirestore(schoolId, {
              uid: authUserUid || currentUserProfile?.uid,
              email: currentUserProfile?.email,
            })
              .then((ownSlips) => {
                if (!cancelled) {
                  setPayslips(ownSlips || []);
                }
              })
              .catch(() => {
                if (!cancelled) setPayslips([]);
              });
          } else {
            setPayslips([]);
          }
        }
      })
      .catch(() => {
        if (!cancelled && !isAdminForSync) {
          setSalaryStructures([]);
          setPayslips([]);
        }
      });

    // 13. Sync School AI Lesson Plans & Question Papers (RBAC-enforced: Admin gets all; Teacher gets assigned classes only; Super Admin excluded above)
    const teacherAssignedClassIdsForAi = isAdminForSync
      ? undefined
      : Array.isArray(currentUserProfile?.assignedClassIds)
      ? currentUserProfile.assignedClassIds
      : [];

    fetchSchoolLessonPlansFromFirestore(schoolId, teacherAssignedClassIdsForAi)
      .then((remotePlans) => {
        if (!cancelled) {
          setSchoolLessonPlans(
            mergeQueueIntoCollection(
              ['schoolLessonPlan'],
              schoolId,
              remotePlans || [],
              offlineQueueRef.current
            )
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Lesson plans fetch error:', err));

    fetchSchoolQuestionPapersFromFirestore(schoolId, teacherAssignedClassIdsForAi)
      .then((remotePapers) => {
        if (!cancelled) {
          setSchoolQuestionPapers(
            mergeQueueIntoCollection(
              ['schoolQuestionPaper'],
              schoolId,
              remotePapers || [],
              offlineQueueRef.current
            )
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Question papers fetch error:', err));

    // 14. Sync School SaaS Subscription & Billing Payments (auto-assign 14-day Free Trial if missing)
    fetchSchoolSubscriptionFromFirestore(schoolId)
      .then((remoteSub) => {
        if (cancelled) return;
        if (remoteSub) {
          setSchoolSubscriptionsBySchool((prev) => ({
            ...prev,
            [schoolId]: remoteSub,
          }));
        } else if (isAdminForSync) {
          const trialPlan = subscriptionPlans.find((p) => p.tier === 'free_trial');
          const initialTrial = createTrialSubscriptionForSchool(schoolId, trialPlan);
          setSchoolSubscriptionsBySchool((prev) => ({
            ...prev,
            [schoolId]: initialTrial,
          }));
          void saveSchoolSubscriptionToFirestore(initialTrial).catch((e) =>
            logger.warn('[Billing] Auto trial init error:', e)
          );
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Subscription fetch error:', err));

    if (isAdminForSync) {
      fetchSchoolBillingPaymentsFromFirestore(schoolId)
        .then((remotePayments) => {
          if (!cancelled && Array.isArray(remotePayments)) {
            setBillingPayments((prev) => {
              const otherSchools = prev.filter((p) => p.schoolId !== schoolId);
              return [...remotePayments, ...otherSchools].sort((a, b) =>
                (b.createdAt || '').localeCompare(a.createdAt || '')
              );
            });
          }
        })
        .catch((err) => logger.warn('[Firestore] Notice: Billing payments fetch error:', err));
    }

    // 15. Sync Notification Templates, Settings, Queue & Parent Preferences
    fetchNotificationTemplatesFromFirestore(schoolId)
      .then((remoteTemplates) => {
        if (!cancelled) {
          setNotificationTemplates(mergeWithDefaultNotificationTemplates(schoolId, remoteTemplates));
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Notification templates fetch error:', err));

    fetchNotificationSettingsFromFirestore(schoolId)
      .then((remoteNotifSettings) => {
        if (!cancelled) {
          setNotificationSettings(remoteNotifSettings || buildDefaultNotificationSettings(schoolId));
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Notification settings fetch error:', err));

    fetchNotificationQueueFromFirestore(schoolId)
      .then((remoteQueue) => {
        if (!cancelled) setNotificationQueue(remoteQueue || []);
      })
      .catch((err) => logger.warn('[Firestore] Notice: Notification queue fetch error:', err));

    fetchAllParentNotificationPrefsFromFirestore(schoolId)
      .then((remotePrefs) => {
        if (!cancelled && Array.isArray(remotePrefs)) {
          const nextMap: Record<string, ParentNotificationPreferences> = {};
          remotePrefs.forEach((p) => {
            if (p.studentId) nextMap[p.studentId] = p;
          });
          setParentNotificationPrefsByStudent(nextMap);
        }
      })
      .catch((err) => logger.warn('[Firestore] Notice: Parent notification prefs fetch error:', err));

    const isAdmissionInchargeForSync = Boolean(currentUserProfile?.isAdmissionIncharge);
    if (isAdminForSync || isAdmissionInchargeForSync) {
      fetchBulkImportMappingsFromFirestore(schoolId)
        .then((remoteMappings) => {
          if (!cancelled && remoteMappings && Object.keys(remoteMappings).length > 0) {
            setBulkImportMappingsBySchool((prev) => ({
              ...prev,
              [schoolId]: {
                ...(prev[schoolId] || {}),
                ...remoteMappings,
              },
            }));
          }
        })
        .catch((err) => logger.warn('[Firestore] Notice: Import mappings fetch error:', err));
    }

    if (isAdminForSync) {
      fetchExportHistoryFromFirestore(schoolId)
        .then((remoteHistory) => {
          if (!cancelled && Array.isArray(remoteHistory)) {
            setExportHistoryBySchool((prev) => ({
              ...prev,
              [schoolId]: remoteHistory,
            }));
          }
        })
        .catch((err) => logger.warn('[Firestore] Notice: Export history fetch error:', err));

      fetchBackupScheduleSettingsFromFirestore(schoolId)
        .then((remoteSched) => {
          if (!cancelled && remoteSched) {
            setBackupScheduleBySchool((prev) => ({
              ...prev,
              [schoolId]: remoteSched,
            }));
          }
        })
        .catch((err) => logger.warn('[Firestore] Notice: Backup schedule fetch error:', err));

      fetchSchoolAnalyticsSnapshotsFromFirestore(schoolId)
        .then((remoteSnapshots) => {
          if (!cancelled && Array.isArray(remoteSnapshots)) {
            setAnalyticsSnapshotsBySchool((prev) => ({
              ...prev,
              [schoolId]: remoteSnapshots,
            }));
          }
        })
        .catch((err) => logger.warn('[Firestore] Notice: Analytics snapshots fetch error:', err));

      fetchAuditLogsFromFirestore(schoolId)
        .then((remoteLogs) => {
          if (!cancelled && Array.isArray(remoteLogs)) {
            setAuditLogsBySchool((prev) => ({
              ...prev,
              [schoolId]: remoteLogs,
            }));
          }
        })
        .catch((err) => logger.warn('[Firestore] Notice: Audit logs fetch error:', err));

      fetchAuditRetentionSettingsFromFirestore(schoolId)
        .then((remoteRetCfg) => {
          if (!cancelled && remoteRetCfg) {
            setAuditRetentionBySchool((prev) => ({
              ...prev,
              [schoolId]: remoteRetCfg,
            }));
          }
        })
        .catch((err) => logger.warn('[Firestore] Notice: Audit retention fetch error:', err));
    }

    return () => {
      cancelled = true;
    };
  }, [demoMode, activeSchool.id, authUserUid, currentUserProfile?.status, currentUserProfile?.role, currentUserProfile?.childStudentId, currentUserProfile?.studentId, currentUserProfile?.email, JSON.stringify(currentUserProfile?.assignedClassIds || []), isSuperAdmin, isOnline, registeredSchools, mergeQueueIntoCollection, mergeQueueIntoAttendanceMap]);

  // Register a new school as an Admin (with Primary Admin Selection)
  const registerNewSchool = (
    schoolData: Omit<School, 'id' | 'adminUids' | 'status'> & {
      status?: SchoolStatus;
      primaryAdminType?: PrimaryAdminType;
      primaryAdminName?: string;
      primaryAdminEmail?: string;
    },
    adminProfile: {
      fullName: string;
      email: string;
      phone?: string;
      designation?: string;
      uid?: string;
      primaryAdminType?: PrimaryAdminType;
      registeringUserRole?: 'admin' | 'teacher';
    }
  ): School => {
    const schoolId = `sch_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const adminUid = adminProfile.uid || `uid_admin_${Date.now().toString(36)}`;
    const primaryAdminType = adminProfile.primaryAdminType || schoolData.primaryAdminType || 'principal';
    const primaryAdminName = schoolData.primaryAdminName || adminProfile.fullName;
    const primaryAdminEmail = schoolData.primaryAdminEmail || adminProfile.email;
    const registeringRole: UserRole =
      adminProfile.registeringUserRole || (primaryAdminType === 'delegated' ? 'teacher' : 'admin');

    const newSchool: School = {
      ...schoolData,
      id: schoolId,
      adminUids: [adminUid],
      status: schoolData.status || 'active',
      primaryAdminType,
      primaryAdminName,
      primaryAdminEmail,
      createdAt: new Date().toISOString(),
    };

    setRegisteredSchools((prev) => [newSchool, ...prev]);
    setActiveSchool(newSchool);

    const newProfile: UserProfile = {
      uid: adminUid,
      email: adminProfile.email,
      fullName: adminProfile.fullName,
      role: registeringRole,
      schoolId: newSchool.id,
      schoolName: newSchool.name,
      semisCode: newSchool.semisCode,
      primaryAdminType,
      status: 'active',
      designation:
        adminProfile.designation ||
        (primaryAdminType === 'principal'
          ? 'Principal / Headmaster'
          : primaryAdminType === 'teacher_admin'
          ? 'Teacher & School Administrator'
          : 'School Staff / IT Incharge'),
      phone: adminProfile.phone,
      assignedClassIds: [],
      createdAt: new Date().toISOString(),
    };

    setCurrentUserProfile(newProfile);
    setUserRole(registeringRole);

    const freeTrialPlan = subscriptionPlans.find((p) => p.tier === 'free_trial');
    const trialSubscription = createTrialSubscriptionForSchool(newSchool.id, freeTrialPlan);
    setSchoolSubscriptionsBySchool((prev) => ({
      ...prev,
      [newSchool.id]: trialSubscription,
    }));

    if (!demoMode) {
      performSync('registerNewSchool', () =>
        Promise.all([
          saveSchoolToFirestore(newSchool),
          saveUserProfileToFirestore(newProfile),
          saveSchoolSubscriptionToFirestore(trialSubscription),
        ])
      );
    }

    return newSchool;
  };

  // Submit School Registration Request (Requires Super Admin Approval)
  const submitSchoolRegistration = (
    schoolData: Omit<School, 'id' | 'adminUids' | 'status'> & {
      id?: string;
      status?: SchoolStatus;
      primaryAdminType?: PrimaryAdminType;
      primaryAdminName?: string;
      primaryAdminEmail?: string;
    },
    adminProfile: {
      fullName: string;
      email: string;
      phone?: string;
      designation?: string;
      uid?: string;
      primaryAdminType?: PrimaryAdminType;
    },
    options?: {
      requestId?: string;
      skipFirestoreSync?: boolean;
    }
  ): SchoolRegistrationRequest => {
    const cleanSemis = (schoolData.semisCode || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    const schoolId =
      schoolData.id ||
      (cleanSemis ? `sch_${cleanSemis}` : `sch_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`);
    const adminUid = adminProfile.uid || `uid_admin_${Date.now().toString(36)}`;
    const primaryAdminType = adminProfile.primaryAdminType || schoolData.primaryAdminType || 'principal';
    const primaryAdminName = schoolData.primaryAdminName || adminProfile.fullName;
    const primaryAdminEmail = schoolData.primaryAdminEmail || adminProfile.email;

    const newSchool: School = {
      ...schoolData,
      id: schoolId,
      adminUids: [adminUid],
      status: 'pending_approval',
      primaryAdminType,
      primaryAdminName,
      primaryAdminEmail,
      createdAt: new Date().toISOString(),
    };

    const requestId =
      options?.requestId ||
      `sch_req_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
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
      primaryAdminType,
      adminUid,
      adminName: primaryAdminName,
      adminEmail: primaryAdminEmail,
      adminPhone: adminProfile.phone,
      adminDesignation:
        adminProfile.designation ||
        (primaryAdminType === 'principal' ? 'Principal / Headmaster' : 'School Administrator'),
      requestedAt: new Date().toISOString(),
      status: 'pending',
    };

    setSchoolRegistrationRequests((prev) => [newRequest, ...prev.filter((r) => r.id !== requestId)]);
    setRegisteredSchools((prev) => [newSchool, ...prev.filter((s) => s.id !== newSchool.id)]);
    setActiveSchool(newSchool);

    const baseAdminProfile: UserProfile = {
      uid: adminUid,
      email: adminProfile.email,
      fullName: adminProfile.fullName,
      role: 'admin',
      primaryAdminType,
      status: 'pending',
      designation:
        adminProfile.designation ||
        (primaryAdminType === 'principal' ? 'Principal / Headmaster' : 'School Administrator'),
      phone: adminProfile.phone,
      assignedClassIds: [],
      isSuperAdmin: false,
      isAdmissionIncharge: false,
      createdAt: new Date().toISOString(),
    };

    const pendingProfile: UserProfile = {
      ...baseAdminProfile,
      schoolId: newSchool.id,
      schoolName: newSchool.name,
      semisCode: newSchool.semisCode,
    };

    setCurrentUserProfile(pendingProfile);
    setUserRole('admin');

    const freeTrialPlan = subscriptionPlans.find((p) => p.tier === 'free_trial');
    const trialSubscription = createTrialSubscriptionForSchool(newSchool.id, freeTrialPlan);
    setSchoolSubscriptionsBySchool((prev) => ({
      ...prev,
      [newSchool.id]: trialSubscription,
    }));

    if (!demoMode && !options?.skipFirestoreSync) {
      performSync('submitSchoolRegistration', async () => {
        // Step 1: Ensure users/{uid} exists first
        await saveUserProfileToFirestore(baseAdminProfile);
        // Step 2: Create pending_approval school, registration request & initial 14-day Free Trial
        await Promise.all([
          saveSchoolToFirestore(newSchool),
          saveSchoolRegistrationRequestToFirestore(newRequest),
          saveSchoolSubscriptionToFirestore(trialSubscription),
        ]);
        // Step 3: Link users/{uid} with schoolId, schoolName & semisCode
        await saveUserProfileToFirestore(pendingProfile);
      });
    }

    return newRequest;
  };

  // Super Admin Approves School Registration
  const approveSchoolRegistration = (requestId: string) => {
    const target = schoolRegistrationRequests.find((r) => r.id === requestId);
    if (!target) return;

    const existingSchool = registeredSchools.find((s) => s.id === target.schoolId);
    const activatedSchool: School = existingSchool
      ? {
          ...existingSchool,
          status: 'active',
          adminUids:
            target.adminUid && !(existingSchool.adminUids || []).includes(target.adminUid)
              ? [...(existingSchool.adminUids || []), target.adminUid]
              : existingSchool.adminUids || (target.adminUid ? [target.adminUid] : []),
          primaryAdminType: existingSchool.primaryAdminType || target.primaryAdminType || 'principal',
          primaryAdminName: existingSchool.primaryAdminName || target.adminName,
          primaryAdminEmail: existingSchool.primaryAdminEmail || target.adminEmail,
        }
      : {
          id: target.schoolId,
          name: target.schoolName,
          semisCode: target.semisCode,
          board: target.board,
          district: target.district,
          taluka: target.taluka,
          adminUids: target.adminUid ? [target.adminUid] : [],
          activeAcademicYear: target.activeAcademicYear || '2025-2026',
          phone: target.phone,
          email: target.email,
          status: 'active',
          primaryAdminType: target.primaryAdminType || 'principal',
          primaryAdminName: target.adminName,
          primaryAdminEmail: target.adminEmail,
          createdAt: target.requestedAt || new Date().toISOString(),
        };

    const updatedRequest: SchoolRegistrationRequest = {
      ...target,
      status: 'approved',
      reviewedAt: new Date().toISOString(),
      reviewedBy: 'Portal Super Admin',
    };

    setSchoolRegistrationRequests((prev) =>
      prev.map((r) => (r.id === requestId ? updatedRequest : r))
    );

    setRegisteredSchools((prev) => {
      const exists = prev.some((s) => s.id === activatedSchool.id);
      return exists
        ? prev.map((s) => (s.id === activatedSchool.id ? activatedSchool : s))
        : [activatedSchool, ...prev];
    });

    if (activeSchool.id === target.schoolId) {
      setActiveSchool(activatedSchool);
    }

    // If applicant is currently logged in, activate their admin profile
    if (
      currentUserProfile &&
      (currentUserProfile.uid === target.adminUid || currentUserProfile.email === target.adminEmail)
    ) {
      setCurrentUserProfile((prev) =>
        prev
          ? {
              ...prev,
              status: 'active',
              role: 'admin',
              schoolId: target.schoolId,
              schoolName: target.schoolName,
              semisCode: target.semisCode,
            }
          : null
      );
      setUserRole('admin');
    }

    const freeTrialPlan = subscriptionPlans.find((p) => p.tier === 'free_trial');
    const existingSub = schoolSubscriptionsBySchool[target.schoolId];
    const ensuredTrialSub =
      existingSub || createTrialSubscriptionForSchool(target.schoolId, freeTrialPlan);
    if (!existingSub) {
      setSchoolSubscriptionsBySchool((prev) => ({
        ...prev,
        [target.schoolId]: ensuredTrialSub,
      }));
    }

    if (!demoMode) {
      const tagStep = async <T,>(stepName: string, docPath: string, fn: () => Promise<T>): Promise<T> => {
        try {
          return await fn();
        } catch (err) {
          throw classifyFirestoreError(err, stepName, docPath);
        }
      };

      performSync('approveSchoolRegistration', () =>
        Promise.all([
          tagStep(
            'approveSchoolRegistration:saveRequest',
            `schoolRegistrationRequests/${updatedRequest.id}`,
            () => saveSchoolRegistrationRequestToFirestore(updatedRequest)
          ),
          tagStep(
            'approveSchoolRegistration:saveSchool',
            `schools/${activatedSchool.id}`,
            () => saveSchoolToFirestore(activatedSchool)
          ),
          !existingSub
            ? tagStep(
                'approveSchoolRegistration:saveTrialSubscription',
                `schools/${ensuredTrialSub.schoolId}/subscription/${ensuredTrialSub.id || 'current'}`,
                () => saveSchoolSubscriptionToFirestore(ensuredTrialSub)
              )
            : Promise.resolve(),
          target.adminUid
            ? tagStep(
                'approveSchoolRegistration:activateAdminUser',
                `users/${target.adminUid}`,
                () =>
                  saveUserProfileToFirestore({
                    uid: target.adminUid,
                    email: target.adminEmail,
                    fullName: target.adminName,
                    role: 'admin',
                    schoolId: target.schoolId,
                    schoolName: target.schoolName,
                    semisCode: target.semisCode,
                    primaryAdminType: target.primaryAdminType || 'principal',
                    status: 'active',
                    designation: target.adminDesignation || 'Principal / Headmaster',
                    phone: target.adminPhone,
                    assignedClassIds: [],
                    createdAt: target.requestedAt,
                  })
              )
            : Promise.resolve(true),
        ])
      );
    }
  };

  // Super Admin Rejects School Registration
  const rejectSchoolRegistration = (requestId: string, reason?: string) => {
    const target = schoolRegistrationRequests.find((r) => r.id === requestId);
    if (!target) return;

    const updatedRequest: SchoolRegistrationRequest = {
      ...target,
      status: 'rejected',
      reviewedAt: new Date().toISOString(),
      reviewedBy: 'Portal Super Admin',
      rejectionReason: reason || 'Administrative Policy Review / Non-Compliant Details',
    };

    setSchoolRegistrationRequests((prev) =>
      prev.map((r) => (r.id === requestId ? updatedRequest : r))
    );

    setRegisteredSchools((prev) =>
      prev.map((s) =>
        s.id === target.schoolId ? { ...s, status: 'suspended', suspendedReason: reason } : s
      )
    );

    if (
      currentUserProfile &&
      (currentUserProfile.uid === target.adminUid || currentUserProfile.email === target.adminEmail)
    ) {
      setCurrentUserProfile((prev) => (prev ? { ...prev, status: 'rejected' } : null));
    }

    if (!demoMode) {
      performSync('rejectSchoolRegistration', () =>
        saveSchoolRegistrationRequestToFirestore(updatedRequest)
      );
    }
  };

  // Submit join request as a Teacher
  const submitJoinRequest = (
    requestData: Omit<TeacherJoinRequest, 'id' | 'requestedAt' | 'status'>,
    options?: {
      requestId?: string;
      skipFirestoreSync?: boolean;
    }
  ) => {
    const id =
      options?.requestId ||
      `req_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const newReq: TeacherJoinRequest = {
      ...requestData,
      id,
      requestedAt: new Date().toISOString(),
      status: 'pending',
    };

    setJoinRequests((prev) => [newReq, ...prev.filter((r) => r.id !== id)]);

    // Update current user profile to pending
    const updatedProfile: UserProfile = {
      uid: requestData.uid,
      email: requestData.email,
      fullName: requestData.fullName,
      fatherName: requestData.fatherName,
      role: 'teacher',
      schoolId: requestData.schoolId,
      schoolName: requestData.schoolName,
      semisCode: requestData.semisCode,
      status: 'pending',
      designation: requestData.designation,
      cnic: requestData.cnic,
      phone: requestData.phone,
      assignedClassIds: [],
      createdAt: new Date().toISOString(),
    };

    setCurrentUserProfile(updatedProfile);
    setUserRole('teacher');

    if (!demoMode && !options?.skipFirestoreSync) {
      performSync('submitJoinRequest', async () => {
        await saveUserProfileToFirestore(updatedProfile);
        await saveJoinRequestToFirestore(requestData.schoolId, newReq);
      });
    }
  };

  // Admin approves a teacher join request and assigns class(es)
  const approveJoinRequest = (
    requestId: string,
    assignedClassIds: string[],
    assignAsClassTeacherFor?: string
  ) => {
    if (blockSchoolMutation('approveJoinRequest')) return;
    if (!ensureFeatureAllowed('add_teacher', 'Approve Faculty Member')) return;
    const target = joinRequests.find((r) => r.id === requestId);
    if (!target) return;

    // 1. Mark request as approved
    setJoinRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'approved',
              reviewedAt: new Date().toISOString(),
              assignedClassIds,
            }
          : r
      )
    );

    // 2. Add as active teacher
    const newTeacher: TeacherInfo = {
      id: target.uid || `t_${Date.now().toString(36)}`,
      name: target.fullName,
      fatherName: target.fatherName,
      designation: target.designation,
      email: target.email,
      phone: target.phone,
      cnic: target.cnic,
      joiningDate: new Date().toISOString().split('T')[0],
      isAdmissionIncharge: false,
      status: 'active',
      assignedClasses: assignedClassIds,
    };

    setTeachers((prev) => [newTeacher, ...prev]);

    // 3. Assign as class teacher if specified
    if (assignAsClassTeacherFor) {
      setClasses((prev) =>
        prev.map((c) =>
          c.id === assignAsClassTeacherFor
            ? { ...c, classTeacherId: newTeacher.id, classTeacherName: newTeacher.name }
            : c
        )
      );
    }

    // 4. If current user is this applicant, make their profile active
    if (
      currentUserProfile &&
      (currentUserProfile.uid === target.uid || currentUserProfile.email === target.email)
    ) {
      setCurrentUserProfile((prev) =>
        prev
          ? {
              ...prev,
              status: 'active',
              role: 'teacher',
              fatherName: target.fatherName || prev.fatherName,
              semisCode: target.semisCode || prev.semisCode,
              cnic: target.cnic || prev.cnic,
              phone: target.phone || prev.phone,
              assignedClassIds,
            }
          : null
      );
      setUserRole('teacher');
    }

    // 5. Cloud Firestore persistence
    appendAuditLog({
      schoolId: target.schoolId,
      schoolName: target.schoolName,
      action: 'teacher_approved',
      description: `Teacher application approved for ${target.fullName} (${target.designation || 'Faculty'})`,
      targetId: newTeacher.id,
      targetType: 'teacher',
      metadata: { email: target.email, assignedClassIds },
    });

    if (!demoMode && target.schoolId) {
      performSync('approveJoinRequest', () =>
        Promise.all([
          saveTeacherToFirestore(target.schoolId, newTeacher),
          saveJoinRequestToFirestore(target.schoolId, {
            ...target,
            status: 'approved',
            reviewedAt: new Date().toISOString(),
            assignedClassIds,
          }),
          target.uid
            ? saveUserProfileToFirestore({
                uid: target.uid,
                email: target.email,
                fullName: target.fullName,
                fatherName: target.fatherName,
                role: 'teacher',
                schoolId: target.schoolId,
                schoolName: target.schoolName,
                semisCode: target.semisCode,
                status: 'active',
                designation: target.designation,
                phone: target.phone,
                cnic: target.cnic,
                assignedClassIds,
                createdAt: target.requestedAt,
              })
            : Promise.resolve(true),
        ])
      );
    }
  };

  // Admin rejects a join request
  const rejectJoinRequest = (requestId: string) => {
    if (blockSchoolMutation('rejectJoinRequest')) return;
    setJoinRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? { ...r, status: 'rejected', reviewedAt: new Date().toISOString() }
          : r
      )
    );

    const target = joinRequests.find((r) => r.id === requestId);
    if (target?.schoolId) {
      appendAuditLog({
        schoolId: target.schoolId,
        schoolName: target.schoolName,
        action: 'teacher_rejected',
        description: `Teacher join request rejected for ${target.fullName} (${target.email})`,
        targetId: target.id,
        targetType: 'teacher',
      });
    }
    if (
      target &&
      currentUserProfile &&
      (currentUserProfile.uid === target.uid || currentUserProfile.email === target.email)
    ) {
      setCurrentUserProfile((prev) =>
        prev ? { ...prev, status: 'rejected' } : null
      );
    }

    if (!demoMode && target?.schoolId) {
      performSync('rejectJoinRequest', () =>
        saveJoinRequestToFirestore(target.schoolId, {
          ...target,
          status: 'rejected',
          reviewedAt: new Date().toISOString(),
        })
      );
    }
  };

  // Filter pending join requests for the active school
  const pendingJoinRequests = useMemo(() => {
    return joinRequests.filter(
      (r) => r.status === 'pending' && r.schoolId === activeSchool.id
    );
  }, [joinRequests, activeSchool.id]);

  // Update Teacher Profile (Admin can edit any teacher; teachers see their own)
  const updateTeacherProfile = (teacherId: string, updates: Partial<TeacherInfo>) => {
    if (blockSchoolMutation('updateTeacherProfile')) return;
    const existing = teachers.find((t) => t.id === teacherId);
    const updatedTeacher = existing ? { ...existing, ...updates } : null;

    setTeachers((prev) =>
      prev.map((t) => (t.id === teacherId ? { ...t, ...updates } : t))
    );

    // If updating current logged in user's profile
    if (
      currentUserProfile &&
      (currentUserProfile.uid === teacherId || currentUserProfile.email === updates.email)
    ) {
      setCurrentUserProfile((prev) =>
        prev
          ? {
              ...prev,
              fullName: updates.name || prev.fullName,
              designation: updates.designation || prev.designation,
              phone: updates.phone || prev.phone,
              cnic: updates.cnic || prev.cnic,
              isAdmissionIncharge:
                updates.isAdmissionIncharge !== undefined
                  ? updates.isAdmissionIncharge
                  : prev.isAdmissionIncharge,
              assignedClassIds: updates.assignedClasses || prev.assignedClassIds,
            }
          : null
      );
    }

    if (!demoMode && activeSchool.id && updatedTeacher) {
      void performSync(
        'updateTeacherProfile',
        () => saveTeacherToFirestore(activeSchool.id, updatedTeacher),
        [
          {
            entityType: 'teacher',
            action: 'upsert',
            operation: 'updateTeacherProfile',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/teachers/${teacherId}`,
            recordId: teacherId,
            recordLabel: `Faculty · ${updatedTeacher.name}`,
            payload: updatedTeacher,
            baseUpdatedAt: normalizeTimestampValue((existing as any)?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
  };

  // Toggle Admission Incharge special role for a teacher
  const toggleAdmissionIncharge = (teacherId: string) => {
    if (blockSchoolMutation('toggleAdmissionIncharge')) return;
    const teacher = teachers.find((t) => t.id === teacherId);
    if (!teacher) return;
    const nextVal = !teacher.isAdmissionIncharge;
    updateTeacherProfile(teacherId, { isAdmissionIncharge: nextVal });
  };

  const addClass = (newClassData: Omit<ClassSection, 'id' | 'createdAt'>) => {
    if (blockSchoolMutation('addClass')) return;
    const id = `cls_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const newClass: ClassSection = {
      ...newClassData,
      id,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setClasses((prev) => [newClass, ...prev]);

    if (!demoMode && activeSchool.id) {
      void performSync(
        'addClass',
        () => saveClassToFirestore(activeSchool.id, newClass),
        [
          {
            entityType: 'class',
            action: 'upsert',
            operation: 'addClass',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/classes/${id}`,
            recordId: id,
            recordLabel: `Class · ${newClass.grade} - ${newClass.section}`,
            payload: newClass,
          },
        ]
      );
    }
  };

  const updateClass = (id: string, updated: Partial<ClassSection>) => {
    if (blockSchoolMutation('updateClass')) return;
    const existingClass = classes.find((c) => c.id === id);
    if (!existingClass) return;
    const merged = { ...existingClass, ...updated };
    setClasses((prev) => prev.map((c) => (c.id === id ? merged : c)));

    if (!demoMode && activeSchool.id) {
      void performSync(
        'updateClass',
        () => saveClassToFirestore(activeSchool.id, merged),
        [
          {
            entityType: 'class',
            action: 'upsert',
            operation: 'updateClass',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/classes/${id}`,
            recordId: id,
            recordLabel: `Class · ${merged.grade} - ${merged.section}`,
            payload: merged,
            baseUpdatedAt: normalizeTimestampValue((existingClass as any).updatedAt),
            baseSnapshot: existingClass,
          },
        ]
      );
    }
  };

  const deleteClass = (id: string) => {
    if (blockSchoolMutation('deleteClass')) return;
    const existingClass = classes.find((c) => c.id === id);
    setClasses((prev) => prev.filter((c) => c.id !== id));
    if (!demoMode && activeSchool.id) {
      void performSync(
        'deleteClass',
        () => deleteClassFromFirestore(activeSchool.id, id),
        [
          {
            entityType: 'class',
            action: 'delete',
            operation: 'deleteClass',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/classes/${id}`,
            recordId: id,
            recordLabel: `Delete Class · ${existingClass ? `${existingClass.grade} - ${existingClass.section}` : id}`,
            payload: { id },
            baseUpdatedAt: normalizeTimestampValue((existingClass as any)?.updatedAt),
            baseSnapshot: existingClass || null,
          },
        ]
      );
    }
  };

  const buildStudentLinkPayloads = (student: Student) => {
    if (!activeSchool.id || !student.grNumber) return null;
    const parentInviteCode = student.parentInviteCode || generateParentInviteCode(student.grNumber);
    const parentLinkId = buildParentLinkId(activeSchool.id, student.grNumber);
    const parentLink = {
      id: parentLinkId,
      schoolId: activeSchool.id,
      schoolName: activeSchool.name,
      semisCode: activeSchool.semisCode,
      studentId: student.id,
      studentName: student.fullName,
      classId: student.classId,
      grade: student.grade,
      section: student.section,
      grNumber: student.grNumber.trim().toUpperCase(),
      parentEmail: student.parentEmail?.trim().toLowerCase() || '',
      guardianPhone: student.guardianPhone || '',
      inviteCode: parentInviteCode,
      claimedByUid: student.parentUid,
      status: (student.parentUid ? 'linked' : 'available') as 'linked' | 'available',
    };

    const studentInviteCode = student.studentInviteCode || generateStudentInviteCode(student.grNumber);
    const linkIds = Array.from(
      new Set([
        buildParentLinkId(activeSchool.id, student.grNumber),
        ...(student.id ? [buildParentLinkId(activeSchool.id, student.id)] : []),
      ])
    );
    const primaryStudentLink: StudentPortalLink = {
      id: linkIds[0],
      schoolId: activeSchool.id,
      schoolName: activeSchool.name,
      semisCode: activeSchool.semisCode,
      studentId: student.id,
      studentName: student.fullName,
      classId: student.classId,
      grade: student.grade,
      section: student.section,
      grNumber: student.grNumber.trim().toUpperCase(),
      studentEmail: student.studentEmail?.trim().toLowerCase() || '',
      inviteCode: studentInviteCode,
      claimedByUid: student.studentUid,
      status: student.studentUid ? 'linked' : 'available',
    };
    const studentLinks = linkIds.map((docId) => ({ ...primaryStudentLink, id: docId }));
    return { parentLink, primaryStudentLink, studentLinks };
  };

  const syncParentLinkForStudent = (student: Student) => {
    if (demoMode || isDeviceOffline() || !activeSchool.id || !student.grNumber) return;
    const built = buildStudentLinkPayloads(student);
    if (!built) return;
    saveParentStudentLinkToFirestore(built.parentLink).catch((err) =>
      logger.warn('[ParentLink] Sync notice:', err)
    );
  };

  const syncStudentLinkForStudent = (student: Student) => {
    if (demoMode || !activeSchool.id || !student.grNumber) return;
    const built = buildStudentLinkPayloads(student);
    if (!built) return;
    setStudentPortalLinks((prev) => ({
      ...prev,
      [student.id]: prev[student.id]?.claimedByUid
        ? {
            ...built.primaryStudentLink,
            claimedByUid: prev[student.id].claimedByUid,
            status: 'linked',
          }
        : built.primaryStudentLink,
    }));
    if (isDeviceOffline()) return;
    Promise.all(built.studentLinks.map((lnk) => saveStudentPortalLinkToFirestore(lnk))).catch((err) =>
      logger.warn('[StudentLink] Sync notice:', err)
    );
  };

  const addStudent = (newStudentData: Omit<Student, 'id'>): Student | void => {
    if (blockSchoolMutation('addStudent')) return;
    if (!ensureFeatureAllowed('add_student', 'Student Admission')) return;
    const id = `std_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const inviteCode =
      newStudentData.parentInviteCode || generateParentInviteCode(newStudentData.grNumber);
    const studentInviteCode =
      newStudentData.studentInviteCode || generateStudentInviteCode(newStudentData.grNumber);
    const nowIso = new Date().toISOString();
    const newStudent: Student = {
      ...newStudentData,
      id,
      parentInviteCode: inviteCode,
      parentEmail: newStudentData.parentEmail?.trim().toLowerCase() || undefined,
      studentInviteCode,
      studentEmail: newStudentData.studentEmail?.trim().toLowerCase() || undefined,
    };
    setStudents((prev) => [newStudent, ...prev]);

    // DEBUG: Log newStudent keys and payload for Firestore rules validation
    console.log('[DEBUG newStudent keys]', Object.keys(newStudent));
    console.log('[DEBUG newStudent payload]', JSON.stringify(newStudent, null, 2));

    // Increment class student count
    setClasses((prev) =>
      prev.map((c) =>
        c.id === newStudent.classId
          ? { ...c, totalStudents: (c.totalStudents || 0) + 1 }
          : c
      )
    );

    if (!demoMode && activeSchool.id) {
      // Register portals with portal IDs that users will type during login
      // Portal IDs: PAK-{semisCode}-S-{grNumber} for students, PAK-{semisCode}-P-{grNumber} for parents
      // Also register GR-{grNumber} format for backward compatibility
      const semisCode = activeSchool.semisCode || '';
      const grNumber = newStudent.grNumber.trim().toUpperCase();
      
      const studentPortalId = semisCode ? `PAK-${semisCode}-S-${grNumber}` : `GR-${grNumber}`;
      const parentPortalId = semisCode ? `PAK-${semisCode}-P-${grNumber}` : `GR-${grNumber}`;
      
      savePortalLookupToFirestore(studentPortalId, { schoolId: activeSchool.id, role: 'student', recordId: grNumber });
      savePortalLookupToFirestore(parentPortalId, { schoolId: activeSchool.id, role: 'parent', recordId: grNumber });
      
      // Also register GR format for users who type just GR-...
      savePortalLookupToFirestore(`GR-${grNumber}`, { schoolId: activeSchool.id, role: 'student', recordId: grNumber });
      
      const builtLinks = buildStudentLinkPayloads(newStudent);
      syncStudentLinkForStudent(newStudent);

      const queueEntries: EnqueueOfflineMutationInput[] = [
        {
          entityType: 'student',
          action: 'upsert',
          operation: 'addStudent',
          schoolId: activeSchool.id,
          userId: authUserUid || undefined,
          docPath: `schools/${activeSchool.id}/students/${newStudent.id}`,
          recordId: newStudent.id,
          recordLabel: `Student Admission · ${newStudent.fullName} (GR ${newStudent.grNumber})`,
          payload: { ...newStudent, updatedAt: nowIso },
        },
        ...(builtLinks
          ? [
              {
                entityType: 'parentLink' as const,
                action: 'upsert' as const,
                operation: 'addStudent:parentLink',
                schoolId: activeSchool.id,
                userId: authUserUid || undefined,
                docPath: `parentLinks/${builtLinks.parentLink.id}`,
                recordId: builtLinks.parentLink.id,
                recordLabel: `Parent Portal Link · ${newStudent.grNumber}`,
                payload: builtLinks.parentLink,
              },
              ...builtLinks.studentLinks.map((lnk) => ({
                entityType: 'studentLink' as const,
                action: 'upsert' as const,
                operation: 'addStudent:studentLink',
                schoolId: activeSchool.id,
                userId: authUserUid || undefined,
                docPath: `studentLinks/${lnk.id}`,
                recordId: lnk.id,
                recordLabel: `Student Portal Link · ${newStudent.grNumber}`,
                payload: lnk,
              })),
            ]
          : []),
      ];

      void performSync(
        'addStudent',
        async () => {
          await saveStudentToFirestore(activeSchool.id, newStudent);
          syncParentLinkForStudent(newStudent);
        },
        queueEntries
      );
    }
    appendAuditLog({
      action: 'student_added',
      description: `Student ${newStudent.fullName} (${newStudent.grNumber}) admitted to ${newStudent.grade || 'Class'}${newStudent.section ? ` - ${newStudent.section}` : ''}`,
      targetId: newStudent.id,
      targetType: 'student',
      metadata: { grNumber: newStudent.grNumber, grade: newStudent.grade, section: newStudent.section },
    });
    return newStudent;
  };

  // Phase A Feature 3: Saved Bulk Import Mappings & Batch Import Actions
  const [bulkImportMappingsBySchool, setBulkImportMappingsBySchool] = useState<
    Record<string, Partial<Record<BulkImportEntityType, SavedColumnMappingProfile>>>
  >(() => {
    try {
      const saved = localStorage.getItem(SMS_BULK_IMPORT_MAPPINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_BULK_IMPORT_MAPPINGS_STORAGE_KEY,
        JSON.stringify(bulkImportMappingsBySchool)
      );
    } catch {}
  }, [bulkImportMappingsBySchool]);

  const bulkImportMappings = useMemo(
    () => (activeSchool.id ? bulkImportMappingsBySchool[activeSchool.id] || {} : {}),
    [bulkImportMappingsBySchool, activeSchool.id]
  );

  const saveBulkImportMapping = async (
    entityType: BulkImportEntityType,
    columnMap: Record<string, BulkImportFieldKey>
  ): Promise<void> => {
    if (!activeSchool.id) return;
    if (entityType === 'teachers') {
      const isSchoolAdminActor =
        !isSuperAdmin &&
        !isImpersonating &&
        (effectiveRole === 'admin' || effectiveRole === 'principal');
      if (!isSchoolAdminActor) return;
    } else if (!(canAdmitStudents || (!isSuperAdmin && !isImpersonating && (effectiveRole === 'admin' || effectiveRole === 'principal')))) {
      return;
    }

    const profile: SavedColumnMappingProfile = {
      id: entityType,
      schoolId: activeSchool.id,
      entityType,
      columnMap,
      updatedByUid: authUserUid || undefined,
      updatedAt: new Date().toISOString(),
    };

    setBulkImportMappingsBySchool((prev) => ({
      ...prev,
      [activeSchool.id]: {
        ...(prev[activeSchool.id] || {}),
        [entityType]: profile,
      },
    }));

    if (!demoMode && !isDeviceOffline()) {
      void saveBulkImportMappingToFirestore(activeSchool.id, profile).catch((err) =>
        logger.warn('[BulkImport] Failed to persist school mapping:', err)
      );
    }
  };

  const bulkImportStudents = async (
    items: Array<{ rowNumber: number; rawRow: Record<string, any>; record: Omit<Student, 'id'> }>,
    onProgress?: (progress: BulkImportProgress) => void
  ): Promise<BulkImportExecutionResult> => {
    const isAllowed =
      !isSuperAdmin &&
      !isImpersonating &&
      (effectiveRole === 'admin' || effectiveRole === 'principal' || canAdmitStudents);

    if (!isAllowed || blockSchoolMutation('bulkImportStudents')) {
      throw new Error(
        'Access Denied: Only School Admin or designated Admission Incharge can bulk import students.'
      );
    }
    if (!ensureFeatureAllowed('add_student', 'Bulk Student Import')) {
      throw new Error('Subscription plan limit reached for adding students.');
    }
    if (
      activeSchoolPlanAccess.maxStudents !== null &&
      students.length + items.length > activeSchoolPlanAccess.maxStudents
    ) {
      openUpgradeModal(
        'add_student',
        'Bulk Student Capacity Exceeded',
        `Your current ${activeSchoolPlanAccess.planName} plan allows up to ${activeSchoolPlanAccess.maxStudents} students (${students.length} enrolled, attempting to add ${items.length}). Upgrade your plan to import this batch.`
      );
      throw new Error(
        `Student capacity exceeded (max ${activeSchoolPlanAccess.maxStudents} on ${activeSchoolPlanAccess.planName} plan).`
      );
    }

    const batchSeed = Date.now().toString(36);
    const prepared = items.map((item, idx) => {
      const id = `std_${batchSeed}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
      const rec = item.record;
      const parentInviteCode = rec.parentInviteCode || generateParentInviteCode(rec.grNumber);
      const studentInviteCode = rec.studentInviteCode || generateStudentInviteCode(rec.grNumber);

      const student: Student = {
        ...rec,
        id,
        parentInviteCode,
        parentEmail: rec.parentEmail?.trim().toLowerCase() || undefined,
        studentInviteCode,
        studentEmail: rec.studentEmail?.trim().toLowerCase() || undefined,
      };
      return {
        rowNumber: item.rowNumber,
        rawRow: item.rawRow,
        student,
      };
    });

    if (demoMode || !activeSchool.id) {
      const batches = chunkArray(prepared, 500);
      const deltas: Record<string, number> = {};
      prepared.forEach(({ student }) => {
        deltas[student.classId] = (deltas[student.classId] || 0) + 1;
      });
      setStudents((prev) => [...prepared.map((p) => p.student), ...prev]);
      setClasses((prev) =>
        prev.map((c) =>
          deltas[c.id] ? { ...c, totalStudents: (c.totalStudents || 0) + deltas[c.id] } : c
        )
      );
      onProgress?.({
        processed: prepared.length,
        total: prepared.length,
        imported: prepared.length,
        failed: 0,
        batchIndex: batches.length || 1,
        totalBatches: batches.length || 1,
      });
      return {
        entityType: 'students',
        totalRows: prepared.length,
        validCount: prepared.length,
        importedCount: prepared.length,
        failedCount: 0,
        failedRows: [],
        classCountDeltas: deltas,
      };
    }

    emitSaveStatus('saving', 'Saving...', 'bulkImportStudents');
    try {
      const { importedStudents, failedRows, classCountDeltas } =
        await batchWriteStudentsToFirestore({
          schoolId: activeSchool.id,
          items: prepared,
          existingClasses: classes,
          onProgress,
        });

      if (importedStudents.length > 0) {
        setStudents((prev) => [...importedStudents, ...prev]);
        setClasses((prev) =>
          prev.map((c) =>
            classCountDeltas[c.id]
              ? { ...c, totalStudents: (c.totalStudents || 0) + classCountDeltas[c.id] }
              : c
          )
        );
        emitSaveStatus('saved', 'Saved successfully', 'bulkImportStudents', 3000);
      } else if (failedRows.length > 0) {
        emitSaveStatus(
          'error',
          `Save failed: ${failedRows.length} student row(s) failed`,
          'bulkImportStudents',
          5000
        );
      }

      return {
        entityType: 'students',
        totalRows: prepared.length,
        validCount: prepared.length,
        importedCount: importedStudents.length,
        failedCount: failedRows.length,
        failedRows,
        classCountDeltas,
      };
    } catch (err: any) {
      emitSaveStatus(
        'error',
        `Save failed: ${err?.message || 'Bulk student import failed'}`,
        'bulkImportStudents',
        5000
      );
      throw err;
    }
  };

  const bulkImportTeachers = async (
    items: Array<{ rowNumber: number; rawRow: Record<string, any>; record: Omit<TeacherInfo, 'id'> }>,
    onProgress?: (progress: BulkImportProgress) => void
  ): Promise<BulkImportExecutionResult> => {
    const isSchoolAdminOnly =
      !isSuperAdmin &&
      !isImpersonating &&
      (effectiveRole === 'admin' || effectiveRole === 'principal');

    if (!isSchoolAdminOnly || blockSchoolMutation('bulkImportTeachers')) {
      throw new Error('Access Denied: Only School Admin can bulk import teachers.');
    }
    if (!ensureFeatureAllowed('add_teacher', 'Bulk Faculty Import')) {
      throw new Error('Subscription plan limit reached for adding teachers.');
    }
    if (
      activeSchoolPlanAccess.maxTeachers !== null &&
      teachers.length + items.length > activeSchoolPlanAccess.maxTeachers
    ) {
      openUpgradeModal(
        'add_teacher',
        'Bulk Faculty Capacity Exceeded',
        `Your current ${activeSchoolPlanAccess.planName} plan allows up to ${activeSchoolPlanAccess.maxTeachers} teachers (${teachers.length} active, attempting to add ${items.length}). Upgrade your plan to import this batch.`
      );
      throw new Error(
        `Teacher capacity exceeded (max ${activeSchoolPlanAccess.maxTeachers} on ${activeSchoolPlanAccess.planName} plan).`
      );
    }

    const batchSeed = Date.now().toString(36);
    const prepared = items.map((item, idx) => {
      const id = `t_${batchSeed}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
      const teacher: TeacherInfo = {
        ...item.record,
        id,
      };
      return {
        rowNumber: item.rowNumber,
        rawRow: item.rawRow,
        teacher,
      };
    });

    if (demoMode || !activeSchool.id) {
      const batches = chunkArray(prepared, 500);
      setTeachers((prev) => [...prepared.map((p) => p.teacher), ...prev]);
      onProgress?.({
        processed: prepared.length,
        total: prepared.length,
        imported: prepared.length,
        failed: 0,
        batchIndex: batches.length || 1,
        totalBatches: batches.length || 1,
      });
      return {
        entityType: 'teachers',
        totalRows: prepared.length,
        validCount: prepared.length,
        importedCount: prepared.length,
        failedCount: 0,
        failedRows: [],
        classCountDeltas: {},
      };
    }

    emitSaveStatus('saving', 'Saving...', 'bulkImportTeachers');
    try {
      const { importedTeachers, failedRows } = await batchWriteTeachersToFirestore({
        schoolId: activeSchool.id,
        items: prepared,
        onProgress,
      });

      if (importedTeachers.length > 0) {
        setTeachers((prev) => [...importedTeachers, ...prev]);
        emitSaveStatus('saved', 'Saved successfully', 'bulkImportTeachers', 3000);
      } else if (failedRows.length > 0) {
        emitSaveStatus(
          'error',
          `Save failed: ${failedRows.length} teacher row(s) failed`,
          'bulkImportTeachers',
          5000
        );
      }

      return {
        entityType: 'teachers',
        totalRows: prepared.length,
        validCount: prepared.length,
        importedCount: importedTeachers.length,
        failedCount: failedRows.length,
        failedRows,
        classCountDeltas: {},
      };
    } catch (err: any) {
      emitSaveStatus(
        'error',
        `Save failed: ${err?.message || 'Bulk teacher import failed'}`,
        'bulkImportTeachers',
        5000
      );
      throw err;
    }
  };

  // =========================================================================
  // Data Backup & Export State, Firestore History, Support Export & Migration
  // =========================================================================
  const [exportHistoryBySchool, setExportHistoryBySchool] = useState<
    Record<string, ExportHistoryRecord[]>
  >(() => {
    try {
      const saved = localStorage.getItem(SMS_EXPORT_HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_EXPORT_HISTORY_STORAGE_KEY,
        JSON.stringify(exportHistoryBySchool)
      );
    } catch {}
  }, [exportHistoryBySchool]);

  const [backupScheduleBySchool, setBackupScheduleBySchool] = useState<
    Record<string, BackupScheduleSettings>
  >(() => {
    try {
      const saved = localStorage.getItem(SMS_BACKUP_SCHEDULE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        SMS_BACKUP_SCHEDULE_STORAGE_KEY,
        JSON.stringify(backupScheduleBySchool)
      );
    } catch {}
  }, [backupScheduleBySchool]);

  const canExportSchoolData = useMemo(() => {
    return canUserExportOrDownload({
      isSuperAdmin,
      isImpersonating,
      effectiveRole,
      activeSchoolId: activeSchool.id,
    });
  }, [isSuperAdmin, isImpersonating, effectiveRole, activeSchool.id]);

  const exportHistory = useMemo<ExportHistoryRecord[]>(
    () => (activeSchool.id ? exportHistoryBySchool[activeSchool.id] || [] : []),
    [exportHistoryBySchool, activeSchool.id]
  );

  const backupScheduleSettings = useMemo<BackupScheduleSettings>(() => {
    const sid = activeSchool.id || '';
    return (
      (sid ? backupScheduleBySchool[sid] : undefined) ||
      buildDefaultBackupScheduleSettings(
        sid,
        activeSchool.primaryAdminEmail || currentUserProfile?.email || ''
      )
    );
  }, [
    backupScheduleBySchool,
    activeSchool.id,
    activeSchool.primaryAdminEmail,
    currentUserProfile?.email,
  ]);

  const loadExportHistoryForSchool = useCallback(
    async (schoolId: string): Promise<ExportHistoryRecord[]> => {
      if (!schoolId) return [];
      if (demoMode || isDeviceOffline()) {
        return exportHistoryBySchool[schoolId] || [];
      }
      try {
        const list = await fetchExportHistoryFromFirestore(schoolId);
        setExportHistoryBySchool((prev) => ({
          ...prev,
          [schoolId]: list,
        }));
        return list;
      } catch (err) {
        logger.warn('[DataExport] Failed to load export history:', err);
        return exportHistoryBySchool[schoolId] || [];
      }
    },
    [demoMode, exportHistoryBySchool]
  );

  const saveBackupScheduleSettings = async (
    updates: Partial<BackupScheduleSettings>
  ): Promise<boolean> => {
    if (!canExportSchoolData || isSuperAdmin || isImpersonating || !activeSchool.id) {
      return false;
    }
    const merged: BackupScheduleSettings = {
      ...backupScheduleSettings,
      ...updates,
      id: 'config',
      schoolId: activeSchool.id,
      updatedByUid: authUserUid || currentUserProfile?.uid || 'admin',
      updatedByName: currentUserProfile?.fullName || 'School Administrator',
      updatedAt: new Date().toISOString(),
    };
    if (merged.enabled) {
      merged.nextRunAt = computeNextScheduledBackupIso(merged, new Date());
    }
    setBackupScheduleBySchool((prev) => ({
      ...prev,
      [activeSchool.id]: merged,
    }));

    if (!demoMode && !isDeviceOffline()) {
      try {
        await saveBackupScheduleSettingsToFirestore(activeSchool.id, merged);
      } catch (err) {
        logger.warn('[DataExport] Backup schedule Firestore sync warning:', err);
        return false;
      }
    }
    return true;
  };

  const fetchDatasetForExport = async (
    school: School,
    exportType: ExportDataType
  ): Promise<SchoolExportDataset> => {
    // Support Export for Super Admin or non-active school via secure server endpoint
    if (isSuperAdmin || school.id !== activeSchool.id) {
      if (demoMode) {
        return {
          school,
          classes: school.id === activeSchool.id ? classes : INITIAL_MOCK_CLASSES,
          students: school.id === activeSchool.id ? students : INITIAL_MOCK_STUDENTS,
          teachers: school.id === activeSchool.id ? teachers : INITIAL_MOCK_TEACHERS,
          feeStructures,
          feePayments: school.id === activeSchool.id ? feePayments : INITIAL_MOCK_FEE_PAYMENTS,
          feeConcessions,
          attendanceRegisters:
            school.id === activeSchool.id ? attendanceRegisters : INITIAL_MOCK_ATTENDANCE,
          exams: school.id === activeSchool.id ? exams : INITIAL_MOCK_EXAMS,
          examMarks: school.id === activeSchool.id ? examMarks : INITIAL_MOCK_EXAM_MARKS,
        };
      }
      const fbUser = auth.currentUser;
      const idToken = fbUser ? await fbUser.getIdToken() : '';
      if (!idToken) {
        throw new Error('Authentication token required for Super Admin support export.');
      }
      const response = await fetch('/api/export-school-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          schoolId: school.id,
          exportType,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.dataset) {
        throw new Error(
          data?.error || `Support export endpoint failed (HTTP ${response.status}).`
        );
      }
      return data.dataset as SchoolExportDataset;
    }

    return {
      school,
      classes,
      students,
      teachers,
      feeStructures,
      feePayments,
      feeConcessions,
      attendanceRegisters,
      exams,
      examMarks,
    };
  };

  const runSchoolDataExport = async (params: {
    targetSchool?: School;
    exportType: ExportDataType;
    format: ExportFileFormat;
    monthFilter?: string;
    onProgress?: (progress: ExportProgressState) => void;
  }): Promise<ExportHistoryRecord> => {
    const school = params.targetSchool || activeSchool;
    if (!school?.id) {
      throw new Error('No school selected for data export.');
    }

    const authorized = canUserExportOrDownload({
      isSuperAdmin,
      isImpersonating,
      effectiveRole,
      activeSchoolId: activeSchool.id,
      recordSchoolId: school.id,
    });
    if (!authorized) {
      throw new Error(
        'Access Denied: Only School Administrators or Super Admin (support mode) can export school data.'
      );
    }

    const exportId = `exp_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const nowIso = new Date().toISOString();
    const expiresAt = computeExportExpiryIso(nowIso);
    const accessToken = `${Math.random().toString(36).substring(2, 10)}${Date.now().toString(36)}`;
    const actorUid = auth.currentUser?.uid || authUserUid || currentUserProfile?.uid || 'admin';
    const ext = params.exportType === 'complete_backup' ? 'zip' : params.format === 'xlsx' ? 'xlsx' : 'csv';

    const pendingRecord: ExportHistoryRecord = {
      id: exportId,
      schoolId: school.id,
      schoolName: school.name,
      exportType: params.exportType,
      format: ext,
      status: 'pending',
      recordCount: 0,
      fileName: `pakedu-${school.semisCode || school.id}-${params.exportType}-${nowIso.split('T')[0]}.${ext}`,
      fileSize: 0,
      fileSizeLabel: '0 B',
      downloadUrl: `pakedu-export://${school.id}/${exportId}?expires=${encodeURIComponent(expiresAt)}&token=${accessToken}`,
      accessToken,
      requestedByUid: actorUid,
      requestedByName: currentUserProfile?.fullName || (isSuperAdmin ? 'Portal Super Admin' : 'School Admin'),
      requestedByRole: isSuperAdmin ? 'super-admin' : effectiveRole,
      monthFilter: params.monthFilter,
      createdAt: nowIso,
      expiresAt,
    };

    const upsertLocalRecord = (rec: ExportHistoryRecord) => {
      setExportHistoryBySchool((prev) => {
        const list = prev[school.id] || [];
        const exists = list.some((r) => r.id === rec.id);
        const nextList = exists
          ? list.map((r) => (r.id === rec.id ? rec : r))
          : [rec, ...list];
        return {
          ...prev,
          [school.id]: nextList.slice(0, 50),
        };
      });
    };

    upsertLocalRecord(pendingRecord);
    if (!demoMode && !isDeviceOffline()) {
      void saveExportHistoryRecordToFirestore(school.id, pendingRecord).catch((e) =>
        logger.warn('[DataExport] Pending history sync notice:', e)
      );
    }

    try {
      params.onProgress?.({
        processed: 0,
        total: 1,
        stage: 'Preparing export dataset...',
        percent: 5,
      });

      const dataset = await fetchDatasetForExport(school, params.exportType);
      const artifact = await generateExportArtifact({
        dataset,
        exportType: params.exportType,
        format: ext,
        monthFilter: params.monthFilter,
        onProgress: params.onProgress,
      });

      const fileSize = artifact.blob.size;
      const completedRecord: ExportHistoryRecord = {
        ...pendingRecord,
        status: 'completed',
        recordCount: artifact.recordCount,
        fileName: artifact.fileName,
        fileSize,
        fileSizeLabel: formatBytesLabel(fileSize),
        updatedAt: new Date().toISOString(),
      };

      await cacheExportArchiveBlob({
        exportId: completedRecord.id,
        schoolId: school.id,
        fileName: artifact.fileName,
        mimeType: artifact.mimeType,
        blob: artifact.blob,
        createdAt: completedRecord.createdAt,
        expiresAt: completedRecord.expiresAt,
      });

      upsertLocalRecord(completedRecord);
      if (!demoMode && !isDeviceOffline()) {
        await saveExportHistoryRecordToFirestore(school.id, completedRecord);
      }

      await saveFileUniversal(artifact.blob, artifact.fileName, artifact.mimeType);
      return completedRecord;
    } catch (err: any) {
      const failedRecord: ExportHistoryRecord = {
        ...pendingRecord,
        status: 'failed',
        errorMessage: err?.message || 'Export failed',
        updatedAt: new Date().toISOString(),
      };
      upsertLocalRecord(failedRecord);
      if (!demoMode && !isDeviceOffline()) {
        void saveExportHistoryRecordToFirestore(school.id, failedRecord).catch(() => {});
      }
      throw err;
    }
  };

  const downloadRecentExport = async (
    record: ExportHistoryRecord
  ): Promise<{ ok: boolean; reason?: string }> => {
    const authorized = canUserExportOrDownload({
      isSuperAdmin,
      isImpersonating,
      effectiveRole,
      activeSchoolId: activeSchool.id,
      recordSchoolId: record.schoolId,
    });
    if (!authorized) {
      return {
        ok: false,
        reason: 'Access Denied: You do not have permission to download this school export.',
      };
    }

    if (isExportLinkExpired(record)) {
      return {
        ok: false,
        reason: 'Download link expired (24-hour security expiration policy). Please generate a fresh export.',
      };
    }

    const cached = await getCachedExportArchiveBlob(record.id);
    if (cached) {
      await saveFileUniversal(cached.blob, cached.fileName, cached.mimeType);
      return { ok: true };
    }

    // Regenerate on-demand cleanly within the 24-hour window if cache is absent on current device
    const targetSchool =
      registeredSchools.find((s) => s.id === record.schoolId) ||
      (record.schoolId === activeSchool.id ? activeSchool : undefined);
    if (!targetSchool) {
      return {
        ok: false,
        reason: 'Target school record unavailable for re-download on this device.',
      };
    }

    const dataset = await fetchDatasetForExport(targetSchool, record.exportType);
    const artifact = await generateExportArtifact({
      dataset,
      exportType: record.exportType,
      format: record.format,
      monthFilter: record.monthFilter,
    });
    await saveFileUniversal(artifact.blob, record.fileName || artifact.fileName, artifact.mimeType);
    return { ok: true };
  };

  const importMigrationBackupData = async (params: {
    classesToCreate: ClassSection[];
    studentsToImport: Array<{ rowNumber: number; rawRow: Record<string, any>; record: Omit<Student, 'id'> }>;
    teachersToImport: Array<{ rowNumber: number; rawRow: Record<string, any>; record: Omit<TeacherInfo, 'id'> }>;
    onProgress?: (progress: BulkImportProgress) => void;
  }) => {
    const isSchoolAdminOnly =
      !isSuperAdmin &&
      !isImpersonating &&
      (effectiveRole === 'admin' || effectiveRole === 'principal');
    if (!isSchoolAdminOnly || blockSchoolMutation('importMigrationBackupData')) {
      throw new Error('Access Denied: Only School Administrators can migrate/import backup archives.');
    }

    let classesCreated = 0;
    if (params.classesToCreate.length > 0) {
      const existingIds = new Set(classes.map((c) => c.id));
      const newClasses = params.classesToCreate.filter((c) => !existingIds.has(c.id));
      if (newClasses.length > 0) {
        if (!demoMode && activeSchool.id) {
          await batchWriteClassesToFirestore(activeSchool.id, newClasses);
        }
        setClasses((prev) => [...prev, ...newClasses]);
        classesCreated = newClasses.length;
      }
    }

    let studentsImported = 0;
    let studentsFailed = 0;
    if (params.studentsToImport.length > 0) {
      const sRes = await bulkImportStudents(params.studentsToImport, params.onProgress);
      studentsImported = sRes.importedCount;
      studentsFailed = sRes.failedCount;
    }

    let teachersImported = 0;
    let teachersFailed = 0;
    if (params.teachersToImport.length > 0) {
      const tRes = await bulkImportTeachers(params.teachersToImport, params.onProgress);
      teachersImported = tRes.importedCount;
      teachersFailed = tRes.failedCount;
    }

    return {
      classesCreated,
      studentsImported,
      studentsFailed,
      teachersImported,
      teachersFailed,
    };
  };

  // Automatic Scheduled Backup Trigger (idempotent per nextRunAt window for School Admin)
  const scheduledBackupTriggeredKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const isAdminUser = effectiveRole === 'admin' || effectiveRole === 'principal';
    if (!isAdminUser || isSuperAdmin || isImpersonating) return;
    if (!activeSchool.id || activeSchool.id === 'sch_seld_khi_01') return;
    if (!backupScheduleSettings.enabled || !backupScheduleSettings.nextRunAt) return;

    const dueMs = Date.parse(backupScheduleSettings.nextRunAt);
    if (!Number.isFinite(dueMs) || Date.now() < dueMs) return;

    const cycleKey = `${activeSchool.id}:${backupScheduleSettings.nextRunAt}`;
    if (scheduledBackupTriggeredKeyRef.current === cycleKey) return;
    scheduledBackupTriggeredKeyRef.current = cycleKey;

    const nowIso = new Date().toISOString();
    const nextRunIso = computeNextScheduledBackupIso(backupScheduleSettings, new Date());
    void saveBackupScheduleSettings({
      lastRunAt: nowIso,
      nextRunAt: nextRunIso,
    });
    void runSchoolDataExport({
      exportType: backupScheduleSettings.exportType,
      format: backupScheduleSettings.format,
    }).catch((err) => logger.warn('[ScheduledBackup] Auto-backup notice:', err));
  }, [
    effectiveRole,
    isSuperAdmin,
    isImpersonating,
    activeSchool.id,
    backupScheduleSettings.enabled,
    backupScheduleSettings.nextRunAt,
    backupScheduleSettings.exportType,
    backupScheduleSettings.format,
  ]);

  const updateStudent = (id: string, updated: Partial<Student>) => {
    if (blockSchoolMutation('updateStudent')) return;
    const existing = students.find((s) => s.id === id);
    if (!existing) return;

    const oldClassId = existing.classId;
    const newClassId = updated.classId;

    const updatedStudent: Student = {
      ...existing,
      ...updated,
      parentInviteCode:
        updated.parentInviteCode ||
        existing.parentInviteCode ||
        generateParentInviteCode(updated.grNumber || existing.grNumber),
      parentEmail:
        updated.parentEmail !== undefined
          ? updated.parentEmail.trim().toLowerCase() || undefined
          : existing.parentEmail,
      studentInviteCode:
        updated.studentInviteCode ||
        existing.studentInviteCode ||
        generateStudentInviteCode(updated.grNumber || existing.grNumber),
      studentEmail:
        updated.studentEmail !== undefined
          ? updated.studentEmail.trim().toLowerCase() || undefined
          : existing.studentEmail,
    };

    setStudents((prev) =>
      prev.map((s) => (s.id === id ? updatedStudent : s))
    );

    // If class changed, adjust total students in both classes
    if (newClassId && newClassId !== oldClassId) {
      setClasses((prev) =>
        prev.map((c) => {
          if (c.id === oldClassId) {
            return { ...c, totalStudents: Math.max(0, (c.totalStudents || 1) - 1) };
          }
          if (c.id === newClassId) {
            return { ...c, totalStudents: (c.totalStudents || 0) + 1 };
          }
          return c;
        })
      );
    }

    if (!demoMode && activeSchool.id) {
      const builtLinks = buildStudentLinkPayloads(updatedStudent);
      syncStudentLinkForStudent(updatedStudent);

      // Create/update portalLookup entries for auto-school selection during login
      const semisCode = activeSchool.semisCode || '';
      const grNumber = updatedStudent.grNumber.trim().toUpperCase();
      if (semisCode && grNumber) {
        const studentPortalId = `PAK-${semisCode}-S-${grNumber}`;
        const parentPortalId = `PAK-${semisCode}-P-${grNumber}`;
        savePortalLookupToFirestore(studentPortalId, { schoolId: activeSchool.id, role: 'student', recordId: grNumber });
        savePortalLookupToFirestore(parentPortalId, { schoolId: activeSchool.id, role: 'parent', recordId: grNumber });
        // Also register GR format for backward compatibility
        savePortalLookupToFirestore(`GR-${grNumber}`, { schoolId: activeSchool.id, role: 'student', recordId: grNumber });
      }

      const queueEntries: EnqueueOfflineMutationInput[] = [
        {
          entityType: 'student',
          action: 'upsert',
          operation: 'updateStudent',
          schoolId: activeSchool.id,
          userId: authUserUid || undefined,
          docPath: `schools/${activeSchool.id}/students/${updatedStudent.id}`,
          recordId: updatedStudent.id,
          recordLabel: `Student Update · ${updatedStudent.fullName} (GR ${updatedStudent.grNumber})`,
          payload: updatedStudent,
          baseUpdatedAt: normalizeTimestampValue((existing as any).updatedAt),
          baseSnapshot: existing,
        },
        ...(builtLinks
          ? [
              {
                entityType: 'parentLink' as const,
                action: 'upsert' as const,
                operation: 'updateStudent:parentLink',
                schoolId: activeSchool.id,
                userId: authUserUid || undefined,
                docPath: `parentLinks/${builtLinks.parentLink.id}`,
                recordId: builtLinks.parentLink.id,
                recordLabel: `Parent Portal Link · ${updatedStudent.grNumber}`,
                payload: builtLinks.parentLink,
                baseUpdatedAt: normalizeTimestampValue((existing as any).updatedAt),
              },
              ...builtLinks.studentLinks.map((lnk) => ({
                entityType: 'studentLink' as const,
                action: 'upsert' as const,
                operation: 'updateStudent:studentLink',
                schoolId: activeSchool.id,
                userId: authUserUid || undefined,
                docPath: `studentLinks/${lnk.id}`,
                recordId: lnk.id,
                recordLabel: `Student Portal Link · ${updatedStudent.grNumber}`,
                payload: lnk,
                baseUpdatedAt: normalizeTimestampValue((existing as any).updatedAt),
              })),
            ]
          : []),
      ];

      void performSync(
        'updateStudent',
        async () => {
          await saveStudentToFirestore(activeSchool.id, updatedStudent);
          syncParentLinkForStudent(updatedStudent);
        },
        queueEntries
      );
    }
    appendAuditLog({
      action: 'student_edited',
      description: `Student ${updatedStudent.fullName} (${updatedStudent.grNumber}) profile updated`,
      targetId: updatedStudent.id,
      targetType: 'student',
      metadata: { updatedFields: Object.keys(updated).join(', ') },
    });
  };

  const deleteStudent = (id: string) => {
    if (blockSchoolMutation('deleteStudent')) return;
    const existing = students.find((s) => s.id === id);
    if (!existing) return;

    setStudents((prev) => prev.filter((s) => s.id !== id));

    // Decrement class student count
    setClasses((prev) =>
      prev.map((c) =>
        c.id === existing.classId
          ? { ...c, totalStudents: Math.max(0, (c.totalStudents || 1) - 1) }
          : c
      )
    );

    appendAuditLog({
      action: 'student_deleted',
      description: `Student ${existing.fullName} (${existing.grNumber}) deleted from ${existing.grade || 'Class'}`,
      targetId: id,
      targetType: 'student',
      metadata: { grNumber: existing.grNumber, grade: existing.grade },
    });

    if (!demoMode && activeSchool.id) {
      void performSync(
        'deleteStudent',
        () => deleteStudentFromFirestore(activeSchool.id, id),
        [
          {
            entityType: 'student',
            action: 'delete',
            operation: 'deleteStudent',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/students/${id}`,
            recordId: id,
            recordLabel: `Delete Student · ${existing.fullName} (GR ${existing.grNumber})`,
            payload: { id },
            baseUpdatedAt: normalizeTimestampValue((existing as any).updatedAt),
            baseSnapshot: existing,
          },
        ]
      );
    }
  };

  // Save or update attendance register (keyed by "YYYY-MM-DD_{classId}")
  const saveAttendance = (attendance: DailyClassAttendance) => {
    if (blockSchoolMutation('saveAttendance')) return;
    const existingAttendance = attendanceRegisters[attendance.id];
    const normalizedPayload = {
      ...attendance,
      schoolId: activeSchool.id || 'default_school',
      conductedBy: attendance.markedByName || 'Faculty',
      conductedByUid: attendance.markedByUid || 'system',
    };

    setAttendanceRegisters((prev) => ({
      ...prev,
      [attendance.id]: attendance,
    }));

    if (!demoMode && activeSchool.id) {
      void performSync(
        'saveAttendance',
        () => saveAttendanceToFirestore(activeSchool.id, attendance),
        [
          {
            entityType: 'attendance',
            action: 'upsert',
            operation: 'saveAttendance',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/attendance/${attendance.id}`,
            recordId: attendance.id,
            recordLabel: `Attendance · ${attendance.grade} - ${attendance.section} (${attendance.date})`,
            payload: normalizedPayload,
            baseUpdatedAt: normalizeTimestampValue((existingAttendance as any)?.updatedAt),
            baseSnapshot: existingAttendance
              ? {
                  ...existingAttendance,
                  schoolId: activeSchool.id,
                  conductedBy: existingAttendance.markedByName || 'Faculty',
                  conductedByUid: existingAttendance.markedByUid || 'system',
                }
              : null,
          },
        ]
      );
    }

    // Automatic Absent Alert Trigger (idempotent per attendance date + student + channel)
    const absentTemplate = notificationTemplates.find((t) => t.type === 'absent_alert');
    if (
      notificationSettings.enabled &&
      absentTemplate?.isEnabled &&
      absentTemplate?.autoTrigger
    ) {
      const absentStudentIds = Object.entries(attendance.records || {})
        .filter(([, rec]) => rec?.status === 'absent')
        .map(([studentId]) => studentId);
      if (absentStudentIds.length > 0) {
        const varsByStudent: Record<string, Record<string, string | number>> = {};
        absentStudentIds.forEach((studentId) => {
          varsByStudent[studentId] = {
            date: attendance.date,
            className: `${attendance.grade}${attendance.section ? ` - ${attendance.section}` : ''}`,
          };
        });
        void sendCustomOrBulkNotifications({
          templateType: 'absent_alert',
          studentIds: absentStudentIds,
          triggerSource: 'attendance_auto',
          variablesByStudentId: varsByStudent,
          dedupeKeyPrefix: `absent:${attendance.date}`,
        });
      }
    }
  };

  const getAttendance = (date: string, classId: string): DailyClassAttendance | undefined => {
    const id = `${date}_${classId}`;
    return attendanceRegisters[id];
  };

  // For Demo / Teacher View: Pick or construct active teacher safely
  const activeTeacher = useMemo<TeacherInfo>(() => {
    // If user has a real profile
    if (!demoMode && currentUserProfile) {
      const match = (teachers || []).find((t) => t.email === currentUserProfile.email || t.id === currentUserProfile.uid);
      if (match) return match;
      return {
        id: currentUserProfile.uid || 'current_user',
        name: currentUserProfile.fullName || 'Teacher',
        fatherName: currentUserProfile.fatherName,
        designation: currentUserProfile.designation || 'Teacher',
        email: currentUserProfile.email || '',
        phone: currentUserProfile.phone || '',
        cnic: currentUserProfile.cnic || '',
        joiningDate: currentUserProfile.joiningDate || new Date().toISOString().split('T')[0],
        assignedClasses: currentUserProfile.assignedClassIds || [],
      };
    }
    const fallback = (teachers && (teachers[1] || teachers[0])) || null;
    if (fallback) return fallback;
    return {
      id: 'default_teacher',
      name: 'Teacher',
      designation: 'Teacher',
      email: '',
      phone: '',
      cnic: '',
      joiningDate: '2025-01-01',
      assignedClasses: [],
    };
  }, [teachers, demoMode, currentUserProfile]);

  // Filtered classes by role: Admins see all classes; Teachers see assigned; Parents & Students see own class only; Super Admin & Read-Only view blocked
  const filteredClassesForUser = useMemo(() => {
    if (effectiveRole === 'super-admin' || isImpersonating) {
      return [];
    }
    if (effectiveRole === 'admin' || effectiveRole === 'principal') {
      return classes || [];
    }
    if (effectiveRole === 'parent' || effectiveRole === 'student') {
      const targetStuId =
        effectiveRole === 'student'
          ? currentUserProfile?.studentId
          : currentUserProfile?.childStudentId;
      const scopedStu = students.find((s) => s.id === targetStuId) || students[0];
      if (!scopedStu) return [];
      return (classes || []).filter((c) => c.id === scopedStu.classId);
    }
    if (!classes || !Array.isArray(classes)) return [];
    // Teacher view: filter by teacher assigned classes safely
    return classes.filter(
      (c) =>
        Boolean(c) && (
          (activeTeacher?.id && c.classTeacherId === activeTeacher.id) ||
          (Array.isArray(activeTeacher?.assignedClasses) && activeTeacher.assignedClasses.includes(c.id)) ||
          (Array.isArray(currentUserProfile?.assignedClassIds) && currentUserProfile.assignedClassIds.includes(c.id))
        )
    );
  }, [classes, students, effectiveRole, isImpersonating, activeTeacher, currentUserProfile]);

  // Filtered students by role: Admins see all; Teachers see assigned classes; Parents & Students see ONLY their own linked student; Super Admin & Read-Only view blocked
  const filteredStudentsForUser = useMemo(() => {
    if (effectiveRole === 'super-admin' || isImpersonating) {
      return [];
    }
    if (effectiveRole === 'admin' || effectiveRole === 'principal') {
      return students || [];
    }
    if (effectiveRole === 'parent') {
      if (!currentUserProfile?.childStudentId) return [];
      return (students || []).filter((s) => s.id === currentUserProfile.childStudentId);
    }
    if (effectiveRole === 'student') {
      if (!currentUserProfile?.studentId) return [];
      return (students || []).filter((s) => s.id === currentUserProfile.studentId);
    }
    if (!students || !Array.isArray(students)) return [];
    const teacherClassIds = new Set((filteredClassesForUser || []).map((c) => c?.id).filter(Boolean));
    return students.filter((s) => s && teacherClassIds.has(s.classId));
  }, [students, effectiveRole, isImpersonating, filteredClassesForUser, currentUserProfile?.childStudentId, currentUserProfile?.studentId]);

  const availableChatContacts = useMemo<ChatParticipantProfile[]>(() => {
    return resolveAvailableChatContacts({
      role: effectiveRole,
      isSuperAdmin,
      isImpersonating,
      currentUid: chatActorUid,
      school: activeSchool,
      classes,
      teachers,
      approvedSchoolStaffUsers,
      students,
      assignedStudents: filteredStudentsForUser,
      timetableEntries,
      demoMode,
    });
  }, [
    effectiveRole,
    isSuperAdmin,
    isImpersonating,
    chatActorUid,
    activeSchool,
    classes,
    teachers,
    approvedSchoolStaffUsers,
    students,
    filteredStudentsForUser,
    timetableEntries,
    demoMode,
  ]);

  // Real-time Today's Attendance Analytics
  const todayAttendanceStats = useMemo<TodayAttendanceStats>(() => {
    const todayDate = new Date().toISOString().split('T')[0];
    const todayRegisters = Object.values(attendanceRegisters).filter(
      (r) => r.date === todayDate
    );

    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLeave = 0;
    let totalLate = 0;
    let totalStudentsRecorded = 0;

    todayRegisters.forEach((reg) => {
      totalPresent += reg.summary.present || 0;
      totalAbsent += reg.summary.absent || 0;
      totalLeave += reg.summary.leave || 0;
      totalLate += reg.summary.late || 0;
      totalStudentsRecorded += reg.summary.total || 0;
    });

    const totalMarkedClasses = todayRegisters.length;
    const totalClasses = classes.length;

    const overallPercentage =
      totalStudentsRecorded > 0
        ? Math.round(((totalPresent + totalLate) / totalStudentsRecorded) * 100)
        : totalClasses > 0 && totalMarkedClasses > 0
        ? 93
        : 94; // Realistic base

    return {
      totalMarkedClasses,
      totalClasses,
      overallPercentage,
      totalPresent,
      totalAbsent,
      totalLeave,
      totalLate,
      totalStudentsRecorded,
    };
  }, [attendanceRegisters, classes.length]);

  const stats = useMemo(() => {
    const totalStudents = students.filter((s) => s.status === 'active').length;
    const totalClasses = classes.length;
    const totalTeachers = teachers.length;
    const averageClassSize = totalClasses > 0 ? Math.round(totalStudents / totalClasses) : 0;
    return {
      totalStudents,
      totalClasses,
      totalTeachers,
      averageClassSize,
    };
  }, [students, classes, teachers]);

  // Sync non-PII aggregated school analytics onto /schools/{schoolId}.analytics for Super Admin Platform Overview
  useEffect(() => {
    if (
      demoMode ||
      isSuperAdmin ||
      isImpersonating ||
      loadingClasses ||
      !activeSchool.id ||
      activeSchool.id === 'sch_seld_khi_01' ||
      currentUserProfile?.role === 'parent' ||
      currentUserProfile?.role === 'student' ||
      currentUserProfile?.status !== 'active'
    ) {
      return;
    }

    if (
      stats.totalStudents === 0 &&
      stats.totalClasses === 0 &&
      stats.totalTeachers === 0 &&
      feePayments.length === 0
    ) {
      return;
    }

    const totalRevenue = feePayments.reduce((sum, p) => sum + (Number(p.paidAmount) || 0), 0);
    const cur = activeSchool.analytics;
    const hasChanged =
      !cur ||
      cur.totalStudents !== stats.totalStudents ||
      cur.totalClasses !== stats.totalClasses ||
      cur.totalTeachers !== stats.totalTeachers ||
      cur.totalRevenue !== totalRevenue ||
      cur.todayAttendancePct !== todayAttendanceStats.overallPercentage;

    if (!hasChanged) return;

    const timer = setTimeout(() => {
      const nextAnalytics: SchoolAnalyticsSummary = {
        totalStudents: stats.totalStudents,
        totalClasses: stats.totalClasses,
        totalTeachers: stats.totalTeachers,
        totalRevenue,
        todayAttendancePct: todayAttendanceStats.overallPercentage,
        updatedAt: new Date().toISOString(),
      };
      setActiveSchool((prev) =>
        prev.id === activeSchool.id ? { ...prev, analytics: nextAnalytics } : prev
      );
      setRegisteredSchools((prev) =>
        prev.map((s) => (s.id === activeSchool.id ? { ...s, analytics: nextAnalytics } : s))
      );
      saveSchoolAnalyticsToFirestore(activeSchool.id, nextAnalytics).catch((err) =>
        logger.warn('[Firestore] Notice: School analytics sync error:', err)
      );

      // Also persist daily & monthly pre-calculated zero-PII snapshots when admin is signed in
      if (effectiveRole === 'admin' || effectiveRole === 'principal') {
        const monthlySnap = buildSchoolAnalyticsSnapshot({
          school: activeSchool,
          classes,
          students,
          teachers,
          feeStructures,
          feePayments,
          feeConcessions,
          attendanceRegisters,
          homeworkItems,
          granularity: 'monthly',
        });
        const dailySnap = buildSchoolAnalyticsSnapshot({
          school: activeSchool,
          classes,
          students,
          teachers,
          feeStructures,
          feePayments,
          feeConcessions,
          attendanceRegisters,
          homeworkItems,
          granularity: 'daily',
        });
        setAnalyticsSnapshotsBySchool((prev) => {
          const existing = (prev[activeSchool.id] || []).filter(
            (s) => s.id !== monthlySnap.id && s.id !== dailySnap.id
          );
          return {
            ...prev,
            [activeSchool.id]: [...existing, monthlySnap, dailySnap].sort((a, b) =>
              (a.periodKey || '').localeCompare(b.periodKey || '')
            ),
          };
        });
        Promise.all([
          saveSchoolAnalyticsSnapshotToFirestore(activeSchool.id, monthlySnap),
          saveSchoolAnalyticsSnapshotToFirestore(activeSchool.id, dailySnap),
        ]).catch((err) =>
          logger.warn('[Firestore] Notice: Analytics snapshot sync error:', err)
        );
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    demoMode,
    isSuperAdmin,
    isImpersonating,
    loadingClasses,
    activeSchool.id,
    activeSchool.analytics,
    currentUserProfile?.role,
    currentUserProfile?.status,
    effectiveRole,
    stats.totalStudents,
    stats.totalClasses,
    stats.totalTeachers,
    classes,
    students,
    teachers,
    feeStructures,
    feePayments,
    feeConcessions,
    attendanceRegisters,
    homeworkItems,
    todayAttendanceStats.overallPercentage,
  ]);

  const refreshSchoolAnalyticsSnapshot = useCallback(
    async (targetSchoolId?: string): Promise<boolean> => {
      if (isImpersonating) return false;
      const sid = targetSchoolId || activeSchool.id;
      if (!sid) return false;
      if (isSuperAdmin) {
        await loadAllSchoolsAnalyticsSnapshots();
        return true;
      }
      if (effectiveRole !== 'admin' && effectiveRole !== 'principal') return false;

      const monthlySnap = buildSchoolAnalyticsSnapshot({
        school: activeSchool,
        classes,
        students,
        teachers,
        feeStructures,
        feePayments,
        feeConcessions,
        attendanceRegisters,
        homeworkItems,
        granularity: 'monthly',
      });
      const dailySnap = buildSchoolAnalyticsSnapshot({
        school: activeSchool,
        classes,
        students,
        teachers,
        feeStructures,
        feePayments,
        feeConcessions,
        attendanceRegisters,
        homeworkItems,
        granularity: 'daily',
      });

      setAnalyticsSnapshotsBySchool((prev) => {
        const existing = (prev[sid] || []).filter(
          (s) => s.id !== monthlySnap.id && s.id !== dailySnap.id
        );
        return {
          ...prev,
          [sid]: [...existing, monthlySnap, dailySnap].sort((a, b) =>
            (a.periodKey || '').localeCompare(b.periodKey || '')
          ),
        };
      });

      if (demoMode || sid === 'sch_seld_khi_01' || isDeviceOffline()) {
        return true;
      }

      try {
        await Promise.all([
          saveSchoolAnalyticsSnapshotToFirestore(sid, monthlySnap),
          saveSchoolAnalyticsSnapshotToFirestore(sid, dailySnap),
        ]);
        return true;
      } catch (err) {
        logger.warn('[Firestore] Notice: Manual analytics snapshot refresh error:', err);
        return false;
      }
    },
    [
      isImpersonating,
      activeSchool,
      isSuperAdmin,
      effectiveRole,
      classes,
      students,
      teachers,
      feeStructures,
      feePayments,
      feeConcessions,
      attendanceRegisters,
      homeworkItems,
      demoMode,
      loadAllSchoolsAnalyticsSnapshots,
    ]
  );

  // Permission Guard: Only School Admin or designated Admission Incharge can admit/edit students (never Super Admin / Read-Only)
  const canAdmitStudents = useMemo(() => {
    if (isSuperAdmin || isImpersonating || effectiveRole === 'super-admin') return false;
    if (effectiveRole === 'admin' || effectiveRole === 'principal') return true;
    if (effectiveRole === 'teacher') {
      const currentTeacher = teachers.find(
        (t) => t.email === currentUserProfile?.email || t.id === currentUserProfile?.uid
      );
      return Boolean(currentTeacher?.isAdmissionIncharge || currentUserProfile?.isAdmissionIncharge);
    }
    return false;
  }, [isSuperAdmin, isImpersonating, effectiveRole, teachers, currentUserProfile]);

  // Fee Management Methods & Permissions
  const saveClassFeeStructure = async (
    structure: Omit<ClassFeeStructure, 'schoolId'>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveFeeStructure')) return false;
    const existing = feeStructures.find((f) => f.classId === structure.classId);
    const fullStructure: ClassFeeStructure = {
      ...structure,
      schoolId: activeSchool.id || 'default_school',
      updatedAt: new Date().toISOString(),
    };

    setFeeStructures((prev) => {
      const index = prev.findIndex((f) => f.classId === structure.classId);
      if (index >= 0) {
        const copy = [...prev];
        copy[index] = fullStructure;
        return copy;
      }
      return [...prev, fullStructure];
    });

    appendAuditLog({
      action: 'fee_structure_changed',
      description: `Fee structure ${existing ? 'updated' : 'created'} for ${fullStructure.grade} (Monthly Tuition: PKR ${fullStructure.monthlyTuitionFee})`,
      targetId: fullStructure.id || fullStructure.classId,
      targetType: 'fee_structure',
      metadata: { grade: fullStructure.grade, monthlyTuitionFee: fullStructure.monthlyTuitionFee },
    });

    if (!demoMode && activeSchool.id) {
      const docId = fullStructure.id || fullStructure.classId;
      return await performSync(
        'saveFeeStructure',
        () => saveFeeStructureToFirestore(activeSchool.id, fullStructure),
        [
          {
            entityType: 'feeStructure',
            action: 'upsert',
            operation: 'saveFeeStructure',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/feeStructures/${docId}`,
            recordId: docId,
            recordLabel: `Fee Structure · ${fullStructure.grade}`,
            payload: fullStructure,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const deleteClassFeeStructure = async (classId: string): Promise<boolean> => {
    if (blockSchoolMutation('deleteFeeStructure')) return false;
    const existing = feeStructures.find((f) => f.classId === classId || f.id === classId);
    setFeeStructures((prev) => prev.filter((f) => f.classId !== classId && f.id !== classId));
    appendAuditLog({
      action: 'fee_structure_changed',
      description: `Fee structure removed for ${existing?.grade || classId}`,
      targetId: classId,
      targetType: 'fee_structure',
    });
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'deleteFeeStructure',
        () => deleteFeeStructureFromFirestore(activeSchool.id, classId),
        [
          {
            entityType: 'feeStructure',
            action: 'delete',
            operation: 'deleteFeeStructure',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/feeStructures/${classId}`,
            recordId: classId,
            recordLabel: `Delete Fee Structure · ${existing?.grade || classId}`,
            payload: { id: classId },
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const recordFeePayment = async (
    payment: Omit<FeePayment, 'schoolId'>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveFeePayment')) return false;
    const existing = feePayments.find(
      (p) => p.id === payment.id || (p.studentId === payment.studentId && p.month === payment.month)
    );
    const fullPayment: FeePayment = {
      ...payment,
      schoolId: activeSchool.id || 'default_school',
      receiptNumber: payment.receiptNumber || '',
      paymentMethod: payment.paymentMethod || 'Cash',
      notes: payment.notes || '',
      installments: Array.isArray(payment.installments) ? payment.installments : [],
      updatedAt: new Date().toISOString(),
    };

    setFeePayments((prev) => {
      const index = prev.findIndex(
        (p) => p.id === payment.id || (p.studentId === payment.studentId && p.month === payment.month)
      );
      if (index >= 0) {
        const copy = [...prev];
        copy[index] = fullPayment;
        return copy;
      }
      return [fullPayment, ...prev];
    });

    appendAuditLog({
      action: 'fee_collected',
      description: `Fee payment (${fullPayment.status}) of PKR ${(Number(fullPayment.paidAmount) || 0).toLocaleString()} recorded for ${fullPayment.studentName} (${fullPayment.grNumber}) — ${fullPayment.monthLabel || fullPayment.month}`,
      targetId: fullPayment.id,
      targetType: 'fee',
      metadata: {
        studentId: fullPayment.studentId,
        paidAmount: fullPayment.paidAmount,
        status: fullPayment.status,
        method: fullPayment.paymentMethod,
      },
    });

    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveFeePayment',
        () => saveFeePaymentToFirestore(activeSchool.id, fullPayment),
        [
          {
            entityType: 'feePayment',
            action: 'upsert',
            operation: 'saveFeePayment',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/feePayments/${fullPayment.id}`,
            recordId: fullPayment.id,
            recordLabel: `Fee Payment · ${fullPayment.studentName} (${fullPayment.monthLabel || fullPayment.month})`,
            payload: fullPayment,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const recordBulkFeePayments = async (
    payments: Array<Omit<FeePayment, 'schoolId'>>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveBulkFeePayments')) return false;
    if (!payments.length) return true;
    const schoolId = activeSchool.id || 'default_school';
    const existingMap = new Map(feePayments.map((p) => [p.id, p]));
    const fullPayments: FeePayment[] = payments.map((p) => ({
      ...p,
      schoolId,
      receiptNumber: p.receiptNumber || '',
      paymentMethod: p.paymentMethod || 'Cash',
      notes: p.notes || '',
      installments: Array.isArray(p.installments) ? p.installments : [],
      updatedAt: new Date().toISOString(),
    }));

    setFeePayments((prev) => {
      const next = [...prev];
      fullPayments.forEach((fp) => {
        const index = next.findIndex(
          (p) => p.id === fp.id || (p.studentId === fp.studentId && p.month === fp.month)
        );
        if (index >= 0) {
          next[index] = fp;
        } else {
          next.unshift(fp);
        }
      });
      return next;
    });

    const totalBulkPaid = fullPayments.reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    appendAuditLog({
      action: 'fee_collected',
      description: `Bulk fee collection recorded for ${fullPayments.length} student(s) (Total PKR ${totalBulkPaid.toLocaleString()})`,
      targetId: fullPayments[0]?.id || 'bulk_fees',
      targetType: 'fee',
      metadata: { count: fullPayments.length, totalBulkPaid },
    });

    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveBulkFeePayments',
        () => Promise.all(fullPayments.map((fp) => saveFeePaymentToFirestore(activeSchool.id, fp))),
        fullPayments.map((fp) => {
          const existing = existingMap.get(fp.id);
          return {
            entityType: 'feePayment' as const,
            action: 'upsert' as const,
            operation: 'saveBulkFeePayments',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/feePayments/${fp.id}`,
            recordId: fp.id,
            recordLabel: `Fee Voucher · ${fp.studentName} (${fp.monthLabel || fp.month})`,
            payload: fp,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          };
        })
      );
    }
    return true;
  };

  const saveFeeConcessionRule = async (
    rule: Omit<FeeConcessionRule, 'schoolId'>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveFeeConcession')) return false;
    const existing = feeConcessions.find((r) => r.id === rule.id);
    const fullRule: FeeConcessionRule = {
      ...rule,
      schoolId: activeSchool.id || 'default_school',
      createdAt: rule.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setFeeConcessions((prev) => {
      const idx = prev.findIndex((r) => r.id === fullRule.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullRule;
        return copy;
      }
      return [fullRule, ...prev];
    });

    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveFeeConcession',
        () => saveFeeConcessionToFirestore(activeSchool.id, fullRule),
        [
          {
            entityType: 'feeConcession',
            action: 'upsert',
            operation: 'saveFeeConcession',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/feeConcessions/${fullRule.id}`,
            recordId: fullRule.id,
            recordLabel: `Fee Concession · ${fullRule.title}`,
            payload: fullRule,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const deleteFeeConcessionRule = async (concessionId: string): Promise<boolean> => {
    if (blockSchoolMutation('deleteFeeConcession')) return false;
    const existing = feeConcessions.find((r) => r.id === concessionId);
    setFeeConcessions((prev) => prev.filter((r) => r.id !== concessionId));
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'deleteFeeConcession',
        () => deleteFeeConcessionFromFirestore(activeSchool.id, concessionId),
        [
          {
            entityType: 'feeConcession',
            action: 'delete',
            operation: 'deleteFeeConcession',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/feeConcessions/${concessionId}`,
            recordId: concessionId,
            recordLabel: `Delete Fee Concession · ${existing?.title || concessionId}`,
            payload: { id: concessionId },
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const applyStudentConcession = async (
    studentId: string,
    rule: FeeConcessionRule | null
  ): Promise<boolean> => {
    if (blockSchoolMutation('applyStudentConcession')) return false;
    const existing = students.find((s) => s.id === studentId);
    if (!existing) return false;

    const updates: Partial<Student> = rule
      ? {
          concessionId: rule.id,
          concessionTitle: rule.title,
          concessionType: rule.discountType,
          concessionValue: rule.value,
        }
      : {
          concessionId: '',
          concessionTitle: '',
          concessionType: 'percentage',
          concessionValue: 0,
        };

    const updatedStudent: Student = { ...existing, ...updates };

    setStudents((prev) => prev.map((s) => (s.id === studentId ? updatedStudent : s)));

    if (!demoMode && activeSchool.id) {
      return await performSync(
        'applyStudentConcession',
        () => saveStudentToFirestore(activeSchool.id, updatedStudent),
        [
          {
            entityType: 'student',
            action: 'upsert',
            operation: 'applyStudentConcession',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/students/${updatedStudent.id}`,
            recordId: updatedStudent.id,
            recordLabel: `Student Concession · ${updatedStudent.fullName}`,
            payload: updatedStudent,
            baseUpdatedAt: normalizeTimestampValue((existing as any).updatedAt),
            baseSnapshot: existing,
          },
        ]
      );
    }
    return true;
  };

  const getFeeStructureForClass = (classId: string): ClassFeeStructure | undefined => {
    return feeStructures.find((f) => f.classId === classId);
  };

  const getStudentFeeStatus = (studentId: string, month: string): FeePayment | undefined => {
    return feePayments.find((p) => p.studentId === studentId && p.month === month);
  };

  const canManageFeeStructure = useMemo(() => {
    if (isSuperAdmin || isImpersonating || effectiveRole === 'super-admin') return false;
    return effectiveRole === 'admin' || effectiveRole === 'principal';
  }, [effectiveRole, isSuperAdmin, isImpersonating]);

  const canCollectFee = useMemo(() => {
    return canManageFeeStructure || canAdmitStudents;
  }, [canManageFeeStructure, canAdmitStudents]);

  // =========================================================================
  // Phase B: Exams & Results (Admin setup + Teacher assigned-class marks)
  // =========================================================================
  const canManageExams = useMemo(() => {
    if (isSuperAdmin || isImpersonating || effectiveRole === 'super-admin') return false;
    return effectiveRole === 'admin' || effectiveRole === 'principal';
  }, [effectiveRole, isSuperAdmin, isImpersonating]);

  const canEnterMarksForClass = (classId: string): boolean => {
    if (!classId || isSuperAdmin || isImpersonating || effectiveRole === 'super-admin') return false;
    if (canManageExams) return true;
    if (effectiveRole === 'teacher') {
      const assigned =
        activeTeacher?.assignedClasses?.length
          ? activeTeacher.assignedClasses
          : currentUserProfile?.assignedClassIds || [];
      return assigned.includes(classId);
    }
    return false;
  };

  const saveExam = async (examData: Omit<Exam, 'schoolId'>): Promise<boolean> => {
    if (blockSchoolMutation('saveExam')) return false;
    if (!canManageExams) {
      setSyncError({
        id: `rbac_exam_${Date.now()}`,
        message: 'Permission denied: Only School Administrators can create or edit exams.',
        reason: 'Only Admins can manage exam setup',
        operation: 'saveExam',
        retry: async () => {},
      });
      return false;
    }

    const existing = exams.find((e) => e.id === examData.id);
    const targetSchoolId = activeSchool.id || 'default_school';
    const fullExam: Exam = {
      ...examData,
      schoolId: targetSchoolId,
      createdByUid: examData.createdByUid || currentUserProfile?.uid || 'admin',
      createdByName: examData.createdByName || currentUserProfile?.fullName || 'School Admin',
      createdAt: examData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setExams((prev) => {
      const idx = prev.findIndex((e) => e.id === fullExam.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullExam;
        return copy;
      }
      return [fullExam, ...prev];
    });

    let savedOk = true;
    if (!demoMode && activeSchool.id) {
      savedOk = await performSync(
        'saveExam',
        () => saveExamToFirestore(activeSchool.id, fullExam),
        [
          {
            entityType: 'exam',
            action: 'upsert',
            operation: 'saveExam',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/exams/${fullExam.id}`,
            recordId: fullExam.id,
            recordLabel: `Exam · ${fullExam.title}`,
            payload: fullExam,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }

    const isPublishing = fullExam.status === 'published' && (!existing || existing.status !== 'published');
    appendAuditLog({
      action: isPublishing ? 'exam_published' : 'exam_created',
      description: isPublishing
        ? `Exam results published: ${fullExam.title} (${fullExam.termType})`
        : `Exam ${existing ? 'updated' : 'created'}: ${fullExam.title} (${fullExam.termType})`,
      targetId: fullExam.id,
      targetType: 'exam',
      metadata: { status: fullExam.status, termType: fullExam.termType },
    });

    // Auto-notify parents if exam transitioned to published and marks exist
    const resultTemplate = notificationTemplates.find((t) => t.type === 'result_published');
    if (
      savedOk &&
      fullExam.status === 'published' &&
      (!existing || existing.status !== 'published') &&
      notificationSettings.enabled &&
      resultTemplate?.isEnabled &&
      resultTemplate?.autoTrigger
    ) {
      void triggerResultPublishedNotifications(fullExam.id);
    }

    return savedOk;
  };

  const deleteExam = async (examId: string): Promise<boolean> => {
    if (blockSchoolMutation('deleteExam')) return false;
    if (!canManageExams) return false;
    const existingExam = exams.find((e) => e.id === examId);
    const linkedMarks = examMarks.filter((m) => m.examId === examId);
    setExams((prev) => prev.filter((e) => e.id !== examId));
    setExamMarks((prev) => prev.filter((m) => m.examId !== examId));

    if (!demoMode && activeSchool.id) {
      return await performSync(
        'deleteExam',
        async () => {
          await deleteExamFromFirestore(activeSchool.id, examId);
          await Promise.all(
            linkedMarks.map((m) => deleteStudentMarksFromFirestore(activeSchool.id, m.id))
          );
        },
        [
          {
            entityType: 'exam',
            action: 'delete',
            operation: 'deleteExam',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/exams/${examId}`,
            recordId: examId,
            recordLabel: `Delete Exam · ${existingExam?.title || examId}`,
            payload: { id: examId },
            baseUpdatedAt: normalizeTimestampValue(existingExam?.updatedAt),
            baseSnapshot: existingExam || null,
          },
          ...linkedMarks.map((m) => ({
            entityType: 'marks' as const,
            action: 'delete' as const,
            operation: 'deleteStudentMarks',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/marks/${m.id}`,
            recordId: m.id,
            recordLabel: `Delete Marks · ${m.studentName}`,
            payload: { id: m.id },
            baseUpdatedAt: normalizeTimestampValue(m.updatedAt),
            baseSnapshot: m,
          })),
        ]
      );
    }
    return true;
  };

  const saveStudentMarks = async (
    marksData: Omit<StudentExamMarks, 'schoolId'>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveStudentMarks')) return false;
    if (!canEnterMarksForClass(marksData.classId)) {
      setSyncError({
        id: `rbac_marks_${Date.now()}`,
        message: 'Permission denied: Teachers can only enter marks for their assigned classes.',
        reason: 'Class not assigned to teacher',
        operation: 'saveStudentMarks',
        retry: async () => {},
      });
      return false;
    }

    const existing = examMarks.find((m) => m.id === marksData.id);
    const fullMarks: StudentExamMarks = {
      ...marksData,
      schoolId: activeSchool.id || 'default_school',
      enteredByUid: marksData.enteredByUid || currentUserProfile?.uid || 'faculty',
      enteredByName: marksData.enteredByName || currentUserProfile?.fullName || 'Teacher',
      enteredAt: marksData.enteredAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setExamMarks((prev) => {
      const idx = prev.findIndex((m) => m.id === fullMarks.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullMarks;
        return copy;
      }
      return [fullMarks, ...prev];
    });

    appendAuditLog({
      action: 'marks_entered',
      description: `Marks saved for ${fullMarks.studentName} (${fullMarks.grade}): ${fullMarks.totalObtained}/${fullMarks.totalMax} (${fullMarks.percentage}%)`,
      targetId: fullMarks.id,
      targetType: 'marks',
      metadata: { examId: fullMarks.examId, studentId: fullMarks.studentId, percentage: fullMarks.percentage },
    });

    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveStudentMarks',
        () => saveStudentMarksToFirestore(activeSchool.id, fullMarks),
        [
          {
            entityType: 'marks',
            action: 'upsert',
            operation: 'saveStudentMarks',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/marks/${fullMarks.id}`,
            recordId: fullMarks.id,
            recordLabel: `Exam Marks · ${fullMarks.studentName} (${fullMarks.grade})`,
            payload: fullMarks,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const saveBulkStudentMarks = async (
    marksList: Array<Omit<StudentExamMarks, 'schoolId'>>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveBulkStudentMarks')) return false;
    if (marksList.length === 0) return true;
    const unauthorized = marksList.find((m) => !canEnterMarksForClass(m.classId));
    if (unauthorized) {
      setSyncError({
        id: `rbac_bulk_marks_${Date.now()}`,
        message: 'Permission denied: One or more classes are not assigned to your teaching profile.',
        reason: 'Assigned class scope required for marks entry',
        operation: 'saveBulkStudentMarks',
        retry: async () => {},
      });
      return false;
    }

    const existingMap = new Map(examMarks.map((m) => [m.id, m]));
    const nowIso = new Date().toISOString();
    const targetSchoolId = activeSchool.id || 'default_school';
    const fullRecords: StudentExamMarks[] = marksList.map((m) => ({
      ...m,
      schoolId: targetSchoolId,
      enteredByUid: m.enteredByUid || currentUserProfile?.uid || 'faculty',
      enteredByName: m.enteredByName || currentUserProfile?.fullName || 'Teacher',
      enteredAt: nowIso,
      updatedAt: nowIso,
    }));

    setExamMarks((prev) => {
      const next = [...prev];
      fullRecords.forEach((rec) => {
        const idx = next.findIndex((m) => m.id === rec.id);
        if (idx >= 0) {
          next[idx] = rec;
        } else {
          next.unshift(rec);
        }
      });
      return next;
    });

    appendAuditLog({
      action: 'marks_entered',
      description: `Bulk marks entered for ${fullRecords.length} student(s) (Exam ID: ${fullRecords[0]?.examId || 'N/A'})`,
      targetId: fullRecords[0]?.examId || 'bulk_marks',
      targetType: 'marks',
      metadata: { count: fullRecords.length, examId: fullRecords[0]?.examId },
    });

    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveBulkStudentMarks',
        () => Promise.all(fullRecords.map((rec) => saveStudentMarksToFirestore(activeSchool.id, rec))),
        fullRecords.map((rec) => {
          const existing = existingMap.get(rec.id);
          return {
            entityType: 'marks' as const,
            action: 'upsert' as const,
            operation: 'saveBulkStudentMarks',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/marks/${rec.id}`,
            recordId: rec.id,
            recordLabel: `Exam Marks · ${rec.studentName}`,
            payload: rec,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          };
        })
      );
    }
    return true;
  };

  const updateSchoolLogo = async (logoUrl: string): Promise<boolean> => {
    if (blockSchoolMutation('updateSchoolLogo')) return false;
    if (!canManageExams || !activeSchool.id) return false;
    const prevSchool = activeSchool;
    const updatedSchool: School = { ...activeSchool, logoUrl };
    setActiveSchool(updatedSchool);
    setRegisteredSchools((prev) =>
      prev.map((s) => (s.id === updatedSchool.id ? updatedSchool : s))
    );
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'updateSchoolLogo',
        () => saveSchoolToFirestore(updatedSchool),
        [
          {
            entityType: 'schoolLogo',
            action: 'upsert',
            operation: 'updateSchoolLogo',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}`,
            recordId: activeSchool.id,
            recordLabel: `School Logo · ${updatedSchool.name}`,
            payload: { id: activeSchool.id, logoUrl },
            baseUpdatedAt: normalizeTimestampValue((prevSchool as any)?.updatedAt),
            baseSnapshot: prevSchool,
          },
        ]
      );
    }
    return true;
  };

  // Phase C & S: Parent & Student Portal Invite & Verification Linking
  const generatePortalInvite = async (
    portalType: 'parent' | 'student',
    studentId: string,
    contactEmail?: string
  ): Promise<{ inviteCode: string; inviteUrl: string } | null> => {
    if (blockSchoolMutation(portalType === 'parent' ? 'generateParentInvite' : 'generateStudentInvite')) {
      return null;
    }
    if (!canManageExams && !canAdmitStudents) return null;
    const existing = students.find((s) => s.id === studentId);
    if (!existing) return null;

    const isStudentPortal = portalType === 'student';
    const inviteCode = isStudentPortal
      ? existing.studentInviteCode || generateStudentInviteCode(existing.grNumber)
      : existing.parentInviteCode || generateParentInviteCode(existing.grNumber);
    const cleanedEmail =
      contactEmail !== undefined
        ? contactEmail.trim().toLowerCase() || undefined
        : isStudentPortal
        ? existing.studentEmail
        : existing.parentEmail;

    const updatedStudent: Student = isStudentPortal
      ? {
          ...existing,
          studentInviteCode: inviteCode,
          studentEmail: cleanedEmail,
        }
      : {
          ...existing,
          parentInviteCode: inviteCode,
          parentEmail: cleanedEmail,
        };

    setStudents((prev) => prev.map((s) => (s.id === studentId ? updatedStudent : s)));

    if (!demoMode && activeSchool.id) {
      const baseLink = {
        id: buildParentLinkId(activeSchool.id, updatedStudent.grNumber),
        schoolId: activeSchool.id,
        schoolName: activeSchool.name,
        semisCode: activeSchool.semisCode,
        studentId: updatedStudent.id,
        studentName: updatedStudent.fullName,
        classId: updatedStudent.classId,
        grade: updatedStudent.grade,
        section: updatedStudent.section,
        grNumber: updatedStudent.grNumber.trim().toUpperCase(),
        inviteCode,
      };

      const linkIds = isStudentPortal
        ? Array.from(
            new Set([
              buildParentLinkId(activeSchool.id, updatedStudent.grNumber),
              buildParentLinkId(activeSchool.id, updatedStudent.id),
            ])
          )
        : [baseLink.id];

      const queueEntries: EnqueueOfflineMutationInput[] = [
        {
          entityType: 'student',
          action: 'upsert',
          operation: isStudentPortal ? 'generateStudentInvite' : 'generateParentInvite',
          schoolId: activeSchool.id,
          userId: authUserUid || undefined,
          docPath: `schools/${activeSchool.id}/students/${updatedStudent.id}`,
          recordId: updatedStudent.id,
          recordLabel: `Portal Invite · ${updatedStudent.fullName} (GR ${updatedStudent.grNumber})`,
          payload: updatedStudent,
          baseUpdatedAt: normalizeTimestampValue((existing as any).updatedAt),
          baseSnapshot: existing,
        },
        ...(isStudentPortal
          ? linkIds.map((docId) => ({
              entityType: 'studentLink' as const,
              action: 'upsert' as const,
              operation: 'generateStudentInvite:link',
              schoolId: activeSchool.id,
              userId: authUserUid || undefined,
              docPath: `studentLinks/${docId}`,
              recordId: docId,
              recordLabel: `Student Link · ${updatedStudent.grNumber}`,
              payload: {
                ...baseLink,
                id: docId,
                studentEmail: cleanedEmail || '',
                claimedByUid: updatedStudent.studentUid,
                status: updatedStudent.studentUid ? 'linked' : 'available',
              },
            }))
          : [
              {
                entityType: 'parentLink' as const,
                action: 'upsert' as const,
                operation: 'generateParentInvite:link',
                schoolId: activeSchool.id,
                userId: authUserUid || undefined,
                docPath: `parentLinks/${baseLink.id}`,
                recordId: baseLink.id,
                recordLabel: `Parent Link · ${updatedStudent.grNumber}`,
                payload: {
                  ...baseLink,
                  parentEmail: cleanedEmail || '',
                  guardianPhone: updatedStudent.guardianPhone || '',
                  claimedByUid: updatedStudent.parentUid,
                  status: updatedStudent.parentUid ? 'linked' : 'available',
                },
              },
            ]),
      ];

      const ok = await performSync(
        isStudentPortal ? 'generateStudentInvite' : 'generateParentInvite',
        async () => {
          await saveStudentToFirestore(activeSchool.id, updatedStudent);
          if (isStudentPortal) {
            const stuLink: StudentPortalLink = {
              ...baseLink,
              id: linkIds[0],
              studentEmail: cleanedEmail || '',
              claimedByUid: updatedStudent.studentUid,
              status: updatedStudent.studentUid ? 'linked' : 'available',
            };
            await Promise.all(
              linkIds.map((docId) =>
                saveStudentPortalLinkToFirestore({ ...stuLink, id: docId })
              )
            );
            setStudentPortalLinks((prev) => ({
              ...prev,
              [updatedStudent.id]: prev[updatedStudent.id]?.claimedByUid
                ? { ...stuLink, claimedByUid: prev[updatedStudent.id].claimedByUid, status: 'linked' }
                : stuLink,
            }));
          } else {
            await saveParentStudentLinkToFirestore({
              ...baseLink,
              parentEmail: cleanedEmail || '',
              guardianPhone: updatedStudent.guardianPhone || '',
              claimedByUid: updatedStudent.parentUid,
              status: updatedStudent.parentUid ? 'linked' : 'available',
            });
          }
        },
        queueEntries
      );
      if (!ok) return null;
    }

    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://pakedu.vercel.app';
    const paramName = isStudentPortal ? 'student_invite' : 'parent_invite';
    const inviteUrl = `${origin}/?${paramName}=${encodeURIComponent(inviteCode)}&school=${encodeURIComponent(activeSchool.id)}&gr=${encodeURIComponent(updatedStudent.grNumber)}`;
    return { inviteCode, inviteUrl };
  };

  const generateParentInviteForStudent = (studentId: string, parentEmail?: string) =>
    generatePortalInvite('parent', studentId, parentEmail);

  const generateStudentInviteForStudent = (studentId: string, studentEmail?: string) =>
    generatePortalInvite('student', studentId, studentEmail);

  const generateMissingStudentInvites = async (): Promise<number> => {
    if (blockSchoolMutation('generateMissingStudentInvites')) return 0;
    if (!canManageExams && !canAdmitStudents) return 0;
    const missing = students.filter((s) => !s.studentInviteCode && Boolean(s.grNumber));
    if (missing.length === 0) return 0;

    const existingMap = new Map(missing.map((s) => [s.id, s]));
    const updatedList = missing.map((s) => ({
      ...s,
      studentInviteCode: generateStudentInviteCode(s.grNumber),
    }));
    const updatedMap = new Map(updatedList.map((u) => [u.id, u]));

    setStudents((prev) => prev.map((s) => updatedMap.get(s.id) || s));

    if (!demoMode && activeSchool.id) {
      const queueEntries: EnqueueOfflineMutationInput[] = [];
      for (const stu of updatedList) {
        const prevStu = existingMap.get(stu.id);
        const built = buildStudentLinkPayloads(stu);
        queueEntries.push({
          entityType: 'student',
          action: 'upsert',
          operation: 'generateMissingStudentInvites',
          schoolId: activeSchool.id,
          userId: authUserUid || undefined,
          docPath: `schools/${activeSchool.id}/students/${stu.id}`,
          recordId: stu.id,
          recordLabel: `Student Invite · ${stu.fullName} (GR ${stu.grNumber})`,
          payload: stu,
          baseUpdatedAt: normalizeTimestampValue((prevStu as any)?.updatedAt),
          baseSnapshot: prevStu || null,
        });
        if (built) {
          built.studentLinks.forEach((lnk) => {
            queueEntries.push({
              entityType: 'studentLink',
              action: 'upsert',
              operation: 'generateMissingStudentInvites:link',
              schoolId: activeSchool.id,
              userId: authUserUid || undefined,
              docPath: `studentLinks/${lnk.id}`,
              recordId: lnk.id,
              recordLabel: `Student Portal Link · ${stu.grNumber}`,
              payload: lnk,
            });
          });
        }
      }

      await performSync(
        'generateMissingStudentInvites',
        async () => {
          await Promise.all(
            updatedList.map(async (stu) => {
              await saveStudentToFirestore(activeSchool.id, stu);
              syncStudentLinkForStudent(stu);
            })
          );
        },
        queueEntries
      );
    }
    return updatedList.length;
  };

  const ensureChildStudentInviteForParent = async (): Promise<{
    inviteCode: string;
    inviteUrl: string;
  } | null> => {
    const targetStu =
      students.find((s) => s.id === currentUserProfile?.childStudentId) || students[0];
    if (!targetStu || !targetStu.grNumber || !activeSchool.id) return null;

    const inviteCode =
      targetStu.studentInviteCode || generateStudentInviteCode(targetStu.grNumber);
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://pakedu.vercel.app';
    const inviteUrl = `${origin}/?student_invite=${encodeURIComponent(
      inviteCode
    )}&school=${encodeURIComponent(activeSchool.id)}&gr=${encodeURIComponent(
      targetStu.grNumber
    )}`;

    const updatedStu: Student = {
      ...targetStu,
      studentInviteCode: inviteCode,
    };

    if (!targetStu.studentInviteCode) {
      setStudents((prev) =>
        prev.map((s) => (s.id === targetStu.id ? updatedStu : s))
      );
      if (!demoMode) {
        try {
          await saveStudentInviteCodeOnlyToFirestore(activeSchool.id, updatedStu.id, inviteCode);
          const linkIds = Array.from(
            new Set([
              buildParentLinkId(activeSchool.id, updatedStu.grNumber),
              buildParentLinkId(activeSchool.id, updatedStu.id),
            ])
          );
          await Promise.all(
            linkIds.map((docId) =>
              saveStudentPortalLinkToFirestore({
                id: docId,
                schoolId: activeSchool.id,
                schoolName: activeSchool.name,
                semisCode: activeSchool.semisCode,
                studentId: updatedStu.id,
                studentName: updatedStu.fullName,
                classId: updatedStu.classId,
                grade: updatedStu.grade,
                section: updatedStu.section,
                grNumber: updatedStu.grNumber.trim().toUpperCase(),
                studentEmail: updatedStu.studentEmail?.trim().toLowerCase() || '',
                inviteCode,
                claimedByUid: updatedStu.studentUid,
                status: updatedStu.studentUid ? 'linked' : 'available',
              })
            )
          );
        } catch (err) {
          logger.warn('[ParentDashboard] Student invite init notice:', err);
        }
      }
    }

    return { inviteCode, inviteUrl };
  };

  const linkParentToStudent = async (params: {
    schoolId: string;
    grNumber: string;
    inviteCode?: string;
    phone?: string;
  }): Promise<UserProfile | null> => {
    const uid = currentUserProfile?.uid || authUserUid;
    if (!uid) return null;

    if (demoMode) {
      const targetStu = students.find(
        (s) => s.grNumber.trim().toUpperCase() === params.grNumber.trim().toUpperCase()
      );
      if (!targetStu) return null;
      const demoProfile: UserProfile = {
        ...currentUserProfile!,
        role: 'parent',
        status: 'active',
        schoolId: activeSchool.id,
        schoolName: activeSchool.name,
        semisCode: activeSchool.semisCode,
        childStudentId: targetStu.id,
        childGrNumber: targetStu.grNumber,
        childName: targetStu.fullName,
      };
      setCurrentUserProfile(demoProfile);
      setUserRole('parent');
      return demoProfile;
    }

    const claimedLink = await verifyAndClaimParentLink({
      schoolId: params.schoolId,
      grNumber: params.grNumber,
      uid,
      parentEmail: currentUserProfile?.email || undefined,
      parentPhone: params.phone || currentUserProfile?.phone,
      inviteCode: params.inviteCode,
    });

    const updatedParentProfile: UserProfile = {
      uid,
      email: currentUserProfile?.email || '',
      fullName: currentUserProfile?.fullName || 'Parent / Guardian',
      role: 'parent',
      schoolId: claimedLink.schoolId,
      schoolName: claimedLink.schoolName,
      semisCode: claimedLink.semisCode,
      status: 'active',
      phone: params.phone || currentUserProfile?.phone || '',
      assignedClassIds: [],
      isSuperAdmin: false,
      isAdmissionIncharge: false,
      childStudentId: claimedLink.studentId,
      childGrNumber: claimedLink.grNumber,
      childName: claimedLink.studentName,
      parentLinkId: claimedLink.id,
      linkedInviteCode: params.inviteCode?.trim().toUpperCase() || claimedLink.inviteCode,
      createdAt: currentUserProfile?.createdAt || new Date().toISOString(),
    };

    await saveUserProfileToFirestore(updatedParentProfile);
    setCurrentUserProfile(updatedParentProfile);
    setUserRole('parent');
    try {
      await authRefreshFn?.();
    } catch {
      // Non-fatal
    }
    return updatedParentProfile;
  };

  const linkStudentAccount = async (params: {
    schoolId: string;
    grNumber: string;
    inviteCode?: string;
  }): Promise<UserProfile | null> => {
    const uid = currentUserProfile?.uid || authUserUid;
    if (!uid) return null;

    if (demoMode) {
      const targetStu = students.find(
        (s) => s.grNumber.trim().toUpperCase() === params.grNumber.trim().toUpperCase()
      );
      if (!targetStu) return null;
      const demoProfile: UserProfile = {
        ...currentUserProfile!,
        role: 'student',
        status: 'active',
        schoolId: activeSchool.id,
        schoolName: activeSchool.name,
        semisCode: activeSchool.semisCode,
        studentId: targetStu.id,
        studentGrNumber: targetStu.grNumber,
        fullName: currentUserProfile?.fullName || targetStu.fullName,
      };
      setCurrentUserProfile(demoProfile);
      setUserRole('student');
      return demoProfile;
    }

    const claimedLink = await verifyAndClaimStudentLink({
      schoolId: params.schoolId,
      grNumber: params.grNumber,
      uid,
      studentEmail: currentUserProfile?.email || undefined,
      inviteCode: params.inviteCode,
    });

    const updatedStudentProfile: UserProfile = {
      uid,
      email: currentUserProfile?.email || '',
      fullName: currentUserProfile?.fullName || claimedLink.studentName || 'Student',
      role: 'student',
      schoolId: claimedLink.schoolId,
      schoolName: claimedLink.schoolName,
      semisCode: claimedLink.semisCode,
      status: 'active',
      assignedClassIds: [],
      isSuperAdmin: false,
      isAdmissionIncharge: false,
      studentId: claimedLink.studentId,
      studentGrNumber: claimedLink.grNumber,
      studentLinkId: claimedLink.id,
      linkedInviteCode: params.inviteCode?.trim().toUpperCase() || claimedLink.inviteCode,
      createdAt: currentUserProfile?.createdAt || new Date().toISOString(),
    };

    await saveUserProfileToFirestore(updatedStudentProfile);
    setCurrentUserProfile(updatedStudentProfile);
    setUserRole('student');
    try {
      await authRefreshFn?.();
    } catch {
      // Non-fatal
    }
    return updatedStudentProfile;
  };

  // =========================================================================
  // Phase D: Timetable, Homework & Certificates Management
  // =========================================================================
  const canManageTimetable = useMemo(() => {
    if (isSuperAdmin || isImpersonating || effectiveRole === 'super-admin') return false;
    return effectiveRole === 'admin' || effectiveRole === 'principal';
  }, [effectiveRole, isSuperAdmin, isImpersonating]);

  const canPostHomework = useMemo(() => {
    if (
      isSuperAdmin ||
      isImpersonating ||
      effectiveRole === 'super-admin' ||
      effectiveRole === 'parent' ||
      effectiveRole === 'student'
    ) {
      return false;
    }
    return canManageTimetable || effectiveRole === 'teacher';
  }, [effectiveRole, isSuperAdmin, isImpersonating, canManageTimetable]);

  const canManageCertificates = useMemo(() => {
    if (isSuperAdmin || isImpersonating || effectiveRole === 'super-admin') return false;
    return effectiveRole === 'admin' || effectiveRole === 'principal';
  }, [effectiveRole, isSuperAdmin, isImpersonating]);

  const saveTimetableEntry = async (
    entry: Omit<TimetableEntry, 'schoolId'>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveTimetableEntry')) return false;
    if (!canManageTimetable) return false;
    const existing = timetableEntries.find((t) => t.id === entry.id);
    const targetSchoolId = activeSchool.id || 'default_school';
    const fullEntry: TimetableEntry = {
      ...entry,
      schoolId: targetSchoolId,
      createdAt: entry.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setTimetableEntries((prev) => {
      const idx = prev.findIndex((t) => t.id === fullEntry.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullEntry;
        return copy;
      }
      return [fullEntry, ...prev];
    });
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveTimetableEntry',
        () => saveTimetableEntryToFirestore(activeSchool.id, fullEntry),
        [
          {
            entityType: 'timetable',
            action: 'upsert',
            operation: 'saveTimetableEntry',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/timetable/${fullEntry.id}`,
            recordId: fullEntry.id,
            recordLabel: `Timetable · ${fullEntry.day} Period ${fullEntry.periodNumber} (${fullEntry.subject})`,
            payload: fullEntry,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const deleteTimetableEntry = async (entryId: string): Promise<boolean> => {
    if (blockSchoolMutation('deleteTimetableEntry')) return false;
    if (!canManageTimetable) return false;
    const existing = timetableEntries.find((t) => t.id === entryId);
    setTimetableEntries((prev) => prev.filter((t) => t.id !== entryId));
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'deleteTimetableEntry',
        () => deleteTimetableEntryFromFirestore(activeSchool.id, entryId),
        [
          {
            entityType: 'timetable',
            action: 'delete',
            operation: 'deleteTimetableEntry',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/timetable/${entryId}`,
            recordId: entryId,
            recordLabel: `Delete Timetable · ${existing?.subject || entryId}`,
            payload: { id: entryId },
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const saveHomework = async (item: Omit<HomeworkItem, 'schoolId'>): Promise<boolean> => {
    if (blockSchoolMutation('saveHomework')) return false;
    if (!canPostHomework) return false;
    if (
      !canManageTimetable &&
      filteredClassesForUser.length > 0 &&
      !filteredClassesForUser.some((c) => c.id === item.classId)
    ) {
      return false;
    }
    const existing = homeworkItems.find((h) => h.id === item.id);
    const targetSchoolId = activeSchool.id || 'default_school';
    const fullItem: HomeworkItem = {
      ...item,
      schoolId: targetSchoolId,
      createdAt: item.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setHomeworkItems((prev) => {
      const idx = prev.findIndex((h) => h.id === fullItem.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullItem;
        return copy;
      }
      return [fullItem, ...prev];
    });
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveHomework',
        () => saveHomeworkToFirestore(activeSchool.id, fullItem),
        [
          {
            entityType: 'homework',
            action: 'upsert',
            operation: 'saveHomework',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/homework/${fullItem.id}`,
            recordId: fullItem.id,
            recordLabel: `Homework · ${fullItem.subject} (${fullItem.grade})`,
            payload: fullItem,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const deleteHomework = async (homeworkId: string): Promise<boolean> => {
    if (blockSchoolMutation('deleteHomework')) return false;
    if (!canPostHomework) return false;
    const existing = homeworkItems.find((h) => h.id === homeworkId);
    if (
      existing &&
      !canManageTimetable &&
      existing.teacherId !== currentUserProfile?.uid &&
      existing.teacherId !== activeTeacher?.id
    ) {
      return false;
    }
    setHomeworkItems((prev) => prev.filter((h) => h.id !== homeworkId));
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'deleteHomework',
        () => deleteHomeworkFromFirestore(activeSchool.id, homeworkId),
        [
          {
            entityType: 'homework',
            action: 'delete',
            operation: 'deleteHomework',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/homework/${homeworkId}`,
            recordId: homeworkId,
            recordLabel: `Delete Homework · ${existing?.subject || homeworkId}`,
            payload: { id: homeworkId },
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const saveCertificate = async (
    cert: Omit<StudentCertificate, 'schoolId'>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveCertificate')) return false;
    if (!canManageCertificates) return false;
    const existing = certificates.find((c) => c.id === cert.id);
    const targetSchoolId = activeSchool.id || 'default_school';
    const fullCert: StudentCertificate = {
      ...cert,
      schoolId: targetSchoolId,
      createdAt: cert.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setCertificates((prev) => {
      const idx = prev.findIndex((c) => c.id === fullCert.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullCert;
        return copy;
      }
      return [fullCert, ...prev];
    });
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveCertificate',
        () => saveCertificateToFirestore(activeSchool.id, fullCert),
        [
          {
            entityType: 'certificate',
            action: 'upsert',
            operation: 'saveCertificate',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/certificates/${fullCert.id}`,
            recordId: fullCert.id,
            recordLabel: `Certificate · ${fullCert.certificateNumber} (${fullCert.studentName})`,
            payload: fullCert,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const deleteCertificate = async (certificateId: string): Promise<boolean> => {
    if (blockSchoolMutation('deleteCertificate')) return false;
    if (!canManageCertificates) return false;
    const existing = certificates.find((c) => c.id === certificateId);
    setCertificates((prev) => prev.filter((c) => c.id !== certificateId));
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'deleteCertificate',
        () => deleteCertificateFromFirestore(activeSchool.id, certificateId),
        [
          {
            entityType: 'certificate',
            action: 'delete',
            operation: 'deleteCertificate',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/certificates/${certificateId}`,
            recordId: certificateId,
            recordLabel: `Delete Certificate · ${existing?.certificateNumber || certificateId}`,
            payload: { id: certificateId },
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  // =========================================================================
  // Salary & Payroll Management (School Admin & Super Admin + Scoped Teacher Self-Service)
  // =========================================================================
  const canAccessSalaryPayroll = useMemo(() => {
    if (isImpersonating) return false;
    if (effectiveRole === 'parent' || effectiveRole === 'student') return false;
    if (isSuperAdmin || effectiveRole === 'super-admin') return true;
    return effectiveRole === 'admin' || effectiveRole === 'principal';
  }, [isImpersonating, effectiveRole, isSuperAdmin]);

  const canViewOwnPayslips = useMemo(() => {
    if (effectiveRole === 'parent' || effectiveRole === 'student') return false;
    if (isSuperAdmin || isImpersonating) return false;
    return Boolean(payrollSettings.teacherPayslipAccessEnabled);
  }, [effectiveRole, isSuperAdmin, isImpersonating, payrollSettings.teacherPayslipAccessEnabled]);

  // Real-time Auto-Sync for Teacher's Own Salary Structure & Payslip Notifications
  useEffect(() => {
    if (demoMode || isSuperAdmin || !activeSchool.id || activeSchool.id === 'sch_seld_khi_01') {
      return;
    }
    const role = currentUserProfile?.role;
    if (role !== 'teacher') return;

    const uid = authUserUid || currentUserProfile?.uid;
    const email = currentUserProfile?.email;
    if (!uid && !email) return;

    const unsub = subscribeTeacherOwnPayrollFromFirestore(
      activeSchool.id,
      {
        uid,
        email,
        teacherId: activeTeacher?.id,
      },
      {
        onSalaryStructureChange: (struct) => {
          if (struct) {
            setOwnTeacherSalaryStructureState(struct);
          }
        },
        onPayslipsChange: (slips) => {
          if (payrollSettings.teacherPayslipAccessEnabled && Array.isArray(slips)) {
            setPayslips((prev) => {
              const other = prev.filter((p) => p.schoolId !== activeSchool.id);
              return [...slips, ...other];
            });
          }
        },
      }
    );

    return () => {
      unsub();
    };
  }, [
    demoMode,
    isSuperAdmin,
    activeSchool.id,
    currentUserProfile?.role,
    currentUserProfile?.uid,
    currentUserProfile?.email,
    authUserUid,
    activeTeacher?.id,
    payrollSettings.teacherPayslipAccessEnabled,
  ]);

  const approvedEmployeesForActiveSchool = useMemo<ApprovedSchoolEmployee[]>(() => {
    const combinedUsers: UserProfile[] = [...approvedSchoolStaffUsers];
    if (
      currentUserProfile &&
      currentUserProfile.status === 'active' &&
      (!activeSchool.id || !currentUserProfile.schoolId || currentUserProfile.schoolId === activeSchool.id) &&
      (currentUserProfile.role === 'teacher' ||
        currentUserProfile.role === 'admin' ||
        currentUserProfile.role === 'principal')
    ) {
      combinedUsers.push(currentUserProfile);
    }
    return buildApprovedSchoolEmployees({
      schoolId: activeSchool.id,
      teachers,
      staffUsers: combinedUsers,
    });
  }, [activeSchool.id, teachers, approvedSchoolStaffUsers, currentUserProfile]);

  const ownTeacherSalaryStructure = useMemo<SalaryStructure | null>(() => {
    if (effectiveRole === 'parent' || effectiveRole === 'student' || isSuperAdmin || isImpersonating) {
      return null;
    }
    if (ownTeacherSalaryStructureState && (!activeSchool.id || ownTeacherSalaryStructureState.schoolId === activeSchool.id)) {
      return ownTeacherSalaryStructureState;
    }
    const uid = (currentUserProfile?.uid || authUserUid || '').trim();
    const email = (currentUserProfile?.email || activeTeacher?.email || '').trim().toLowerCase();
    const tid = (activeTeacher?.id || '').trim();
    return (
      salaryStructures.find(
        (s) =>
          (!activeSchool.id || s.schoolId === activeSchool.id) &&
          ((uid && (s.employeeUid === uid || s.employeeId === uid)) ||
            (tid && (s.employeeId === tid || s.employeeUid === tid)) ||
            (email && (s.employeeEmail || '').trim().toLowerCase() === email))
      ) || null
    );
  }, [
    effectiveRole,
    isSuperAdmin,
    isImpersonating,
    ownTeacherSalaryStructureState,
    salaryStructures,
    activeSchool.id,
    currentUserProfile?.uid,
    currentUserProfile?.email,
    authUserUid,
    activeTeacher?.id,
    activeTeacher?.email,
  ]);

  const ackStorageKey = useMemo(() => {
    const uid = currentUserProfile?.uid || authUserUid || activeTeacher?.id || 'anon';
    return `pakedu_salary_struct_ack_${activeSchool.id || 'global'}_${uid}`;
  }, [activeSchool.id, currentUserProfile?.uid, authUserUid, activeTeacher?.id]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(ackStorageKey) || '';
      setAcknowledgedSalaryStamp(saved);
    } catch {
      setAcknowledgedSalaryStamp('');
    }
  }, [ackStorageKey]);

  const salaryUpdateStamp = useMemo(() => {
    if (!ownTeacherSalaryStructure) return '';
    return String(
      ownTeacherSalaryStructure.updatedAt ||
        ownTeacherSalaryStructure.createdAt ||
        ownTeacherSalaryStructure.netSalary
    );
  }, [ownTeacherSalaryStructure]);

  const hasUnreadSalaryStructureUpdate = useMemo(() => {
    if (!ownTeacherSalaryStructure || !salaryUpdateStamp) return false;
    return acknowledgedSalaryStamp !== salaryUpdateStamp;
  }, [ownTeacherSalaryStructure, salaryUpdateStamp, acknowledgedSalaryStamp]);

  const dismissTeacherSalaryNotification = () => {
    if (!salaryUpdateStamp) return;
    setAcknowledgedSalaryStamp(salaryUpdateStamp);
    try {
      localStorage.setItem(ackStorageKey, salaryUpdateStamp);
    } catch {
      // Ignore storage errors
    }
  };

  const ownTeacherPayslips = useMemo(() => {
    if (!canViewOwnPayslips) return [];
    return payslips.filter(
      (p) =>
        (p.isFinalized || p.status === 'paid' || p.status === 'finalized') &&
        (!activeSchool.id || p.schoolId === activeSchool.id) &&
        doesPayslipBelongToUser(p, {
          uid: currentUserProfile?.uid || authUserUid,
          email: currentUserProfile?.email || activeTeacher?.email,
          teacherId: activeTeacher?.id,
        })
    );
  }, [
    canViewOwnPayslips,
    payslips,
    activeSchool.id,
    currentUserProfile?.uid,
    currentUserProfile?.email,
    authUserUid,
    activeTeacher?.id,
    activeTeacher?.email,
  ]);

  const blockUnauthorizedPayrollMutation = (operation: string): boolean => {
    if (canAccessSalaryPayroll) return false;
    setSyncError({
      id: `rbac_payroll_${Date.now()}`,
      message: 'Access Restricted: Only School Admins and Super Admins can modify Salary & Payroll records.',
      reason: 'Insufficient Payroll Privileges',
      operation,
      retry: async () => {},
    });
    return true;
  };

  const saveSalaryStructure = async (
    structure: Omit<SalaryStructure, 'schoolId'>,
    overrideSchoolId?: string
  ): Promise<boolean> => {
    if (blockUnauthorizedPayrollMutation('saveSalaryStructure')) return false;
    const targetSchoolId = overrideSchoolId || activeSchool.id || 'default_school';

    // Strict Employee Verification: reject manually typed / unapproved employee names
    const schoolTeachersPool =
      targetSchoolId === activeSchool.id
        ? teachers
        : teachersBySchoolCache[targetSchoolId] || teachers;
    const schoolUsersPool =
      targetSchoolId === activeSchool.id
        ? approvedSchoolStaffUsers
        : staffUsersBySchoolCache[targetSchoolId] || [];
    const activeCandidates = buildApprovedSchoolEmployees({
      schoolId: targetSchoolId,
      teachers: schoolTeachersPool,
      staffUsers: [
        ...schoolUsersPool,
        ...(currentUserProfile &&
        currentUserProfile.status === 'active' &&
        currentUserProfile.schoolId === targetSchoolId
          ? [currentUserProfile]
          : []),
      ],
    });
    const validation = validateApprovedSalaryEmployee({
      employeeId: structure.employeeId || structure.id,
      employeeUid: structure.employeeUid,
      employeeEmail: structure.employeeEmail,
      approvedEmployees: activeCandidates,
    });
    if (!validation.valid || !validation.matchedEmployee) {
      setSyncError({
        id: `invalid_emp_salary_${Date.now()}`,
        message: EMPLOYEE_NOT_FOUND_IN_SCHOOL_ERROR,
        reason: EMPLOYEE_NOT_FOUND_IN_SCHOOL_ERROR,
        operation: 'saveSalaryStructure',
        retry: async () => {},
      });
      return false;
    }

    const verifiedEmp = validation.matchedEmployee;
    const docId = sanitizePayrollIdSegment(verifiedEmp.employeeId);
    const existing = salaryStructures.find(
      (s) => s.schoolId === targetSchoolId && (s.employeeId === docId || s.id === docId)
    );
    const nowIso = new Date().toISOString();
    const actorUid = currentUserProfile?.uid || authUserUid || 'admin';
    const actorName =
      currentUserProfile?.fullName || (isSuperAdmin ? 'Super Admin' : 'School Admin');
    const actionKind: 'created' | 'updated' = existing ? 'updated' : 'created';
    const newAuditEntry: SalaryStructureAuditEntry = {
      id: `audit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      action: actionKind,
      actorUid,
      actorName,
      timestamp: nowIso,
      basicSalary: structure.basicSalary,
      netSalary: structure.netSalary,
      note:
        actionKind === 'created'
          ? `Added salary structure (${verifiedEmp.designation})`
          : `Updated salary structure (Net: Rs. ${structure.netSalary.toLocaleString()})`,
    };
    const priorTrail = Array.isArray(existing?.auditTrail)
      ? existing.auditTrail
      : Array.isArray(structure.auditTrail)
      ? structure.auditTrail
      : [];
    const nextAuditTrail = [newAuditEntry, ...priorTrail].slice(0, 30);

    const fullStructure: SalaryStructure = {
      ...structure,
      id: docId,
      employeeId: docId,
      employeeUid: verifiedEmp.employeeUid || structure.employeeUid || docId,
      employeeName: verifiedEmp.employeeName,
      employeeEmail: (verifiedEmp.employeeEmail || structure.employeeEmail || '')
        .trim()
        .toLowerCase() || undefined,
      schoolId: targetSchoolId,
      createdByUid: existing?.createdByUid || structure.createdByUid || actorUid,
      createdByName: existing?.createdByName || structure.createdByName || actorName,
      updatedByUid: actorUid,
      updatedByName: actorName,
      lastAction: actionKind,
      auditTrail: nextAuditTrail,
      createdAt: existing?.createdAt || structure.createdAt || nowIso,
      updatedAt: nowIso,
    };

    setSalaryStructures((prev) => {
      const idx = prev.findIndex(
        (s) => s.schoolId === targetSchoolId && (s.employeeId === docId || s.id === docId)
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullStructure;
        return copy;
      }
      return [fullStructure, ...prev];
    });

    if (!demoMode && targetSchoolId && targetSchoolId !== 'default_school') {
      return await performSync(
        'saveSalaryStructure',
        () => saveSalaryStructureToFirestore(targetSchoolId, fullStructure),
        [
          {
            entityType: 'salaryStructure',
            action: 'upsert',
            operation: 'saveSalaryStructure',
            schoolId: targetSchoolId,
            userId: authUserUid || undefined,
            docPath: `schools/${targetSchoolId}/salaryStructures/${docId}`,
            recordId: docId,
            recordLabel: `Salary Structure · ${fullStructure.employeeName}`,
            payload: fullStructure,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const deleteSalaryStructure = async (
    employeeId: string,
    overrideSchoolId?: string
  ): Promise<boolean> => {
    if (blockUnauthorizedPayrollMutation('deleteSalaryStructure')) return false;
    const targetSchoolId = overrideSchoolId || activeSchool.id;
    const docId = sanitizePayrollIdSegment(employeeId);
    const existing = salaryStructures.find(
      (s) => s.schoolId === targetSchoolId && (s.employeeId === docId || s.id === docId)
    );
    setSalaryStructures((prev) =>
      prev.filter(
        (s) => !(s.schoolId === targetSchoolId && (s.employeeId === docId || s.id === docId))
      )
    );
    if (!demoMode && targetSchoolId) {
      return await performSync(
        'deleteSalaryStructure',
        () => deleteSalaryStructureFromFirestore(targetSchoolId, docId),
        [
          {
            entityType: 'salaryStructure',
            action: 'delete',
            operation: 'deleteSalaryStructure',
            schoolId: targetSchoolId,
            userId: authUserUid || undefined,
            docPath: `schools/${targetSchoolId}/salaryStructures/${docId}`,
            recordId: docId,
            recordLabel: `Delete Salary Structure · ${existing?.employeeName || docId}`,
            payload: { id: docId },
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const savePayslip = async (
    payslipInput: Omit<EmployeePayslip, 'schoolId'>,
    overrideSchoolId?: string
  ): Promise<boolean> => {
    if (blockUnauthorizedPayrollMutation('savePayslip')) return false;
    const targetSchoolId = overrideSchoolId || activeSchool.id || 'default_school';
    const existing = payslips.find(
      (p) => p.id === payslipInput.id && p.schoolId === targetSchoolId
    );
    const nowIso = new Date().toISOString();
    const isFinalized = Boolean(
      payslipInput.isFinalized || payslipInput.status === 'finalized' || payslipInput.status === 'paid'
    );
    const fullPayslip: EmployeePayslip = {
      ...payslipInput,
      schoolId: targetSchoolId,
      isFinalized,
      finalizedAt: isFinalized ? payslipInput.finalizedAt || nowIso : undefined,
      employeeEmail: payslipInput.employeeEmail
        ? payslipInput.employeeEmail.trim().toLowerCase()
        : undefined,
      generatedByUid:
        payslipInput.generatedByUid || currentUserProfile?.uid || authUserUid || 'admin',
      generatedByName:
        payslipInput.generatedByName ||
        currentUserProfile?.fullName ||
        (isSuperAdmin ? 'Super Admin' : 'School Admin'),
      createdAt: payslipInput.createdAt || existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    setPayslips((prev) => {
      const idx = prev.findIndex(
        (p) => p.id === fullPayslip.id && p.schoolId === targetSchoolId
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullPayslip;
        return copy;
      }
      return [fullPayslip, ...prev];
    });

    if (fullPayslip.status === 'paid') {
      appendAuditLog({
        schoolId: targetSchoolId,
        action: 'salary_paid',
        description: `Salary paid to ${fullPayslip.employeeName} (${fullPayslip.monthLabel}): PKR ${(Number(fullPayslip.netSalary) || 0).toLocaleString()}`,
        targetId: fullPayslip.id,
        targetType: 'salary',
        metadata: {
          employeeId: fullPayslip.employeeId,
          netSalary: fullPayslip.netSalary,
          monthLabel: fullPayslip.monthLabel,
        },
      });
    }

    if (!demoMode && targetSchoolId && targetSchoolId !== 'default_school') {
      return await performSync(
        'savePayslip',
        () => savePayslipToFirestore(targetSchoolId, fullPayslip),
        [
          {
            entityType: 'payslip',
            action: 'upsert',
            operation: 'savePayslip',
            schoolId: targetSchoolId,
            userId: authUserUid || undefined,
            docPath: `schools/${targetSchoolId}/payslips/${fullPayslip.id}`,
            recordId: fullPayslip.id,
            recordLabel: `Payslip · ${fullPayslip.employeeName} (${fullPayslip.monthLabel})`,
            payload: fullPayslip,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const saveBulkPayslips = async (
    payslipList: Array<Omit<EmployeePayslip, 'schoolId'>>,
    overrideSchoolId?: string
  ): Promise<boolean> => {
    if (blockUnauthorizedPayrollMutation('saveBulkPayslips')) return false;
    if (payslipList.length === 0) return true;
    const targetSchoolId = overrideSchoolId || activeSchool.id || 'default_school';
    const existingMap = new Map(
      payslips.filter((p) => p.schoolId === targetSchoolId).map((p) => [p.id, p])
    );
    const nowIso = new Date().toISOString();

    const fullRecords: EmployeePayslip[] = payslipList.map((p) => {
      const existing = existingMap.get(p.id);
      const isFinalized = Boolean(p.isFinalized || p.status === 'finalized' || p.status === 'paid');
      return {
        ...p,
        schoolId: targetSchoolId,
        isFinalized,
        finalizedAt: isFinalized ? p.finalizedAt || nowIso : undefined,
        employeeEmail: p.employeeEmail ? p.employeeEmail.trim().toLowerCase() : undefined,
        generatedByUid: p.generatedByUid || currentUserProfile?.uid || authUserUid || 'admin',
        generatedByName:
          p.generatedByName ||
          currentUserProfile?.fullName ||
          (isSuperAdmin ? 'Super Admin' : 'School Admin'),
        createdAt: p.createdAt || existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };
    });

    setPayslips((prev) => {
      const next = [...prev];
      fullRecords.forEach((rec) => {
        const idx = next.findIndex(
          (p) => p.id === rec.id && p.schoolId === targetSchoolId
        );
        if (idx >= 0) {
          next[idx] = rec;
        } else {
          next.unshift(rec);
        }
      });
      return next;
    });

    const paidCount = fullRecords.filter((r) => r.status === 'paid').length;
    if (paidCount > 0) {
      const totalNet = fullRecords
        .filter((r) => r.status === 'paid')
        .reduce((s, r) => s + (Number(r.netSalary) || 0), 0);
      appendAuditLog({
        schoolId: targetSchoolId,
        action: 'salary_paid',
        description: `Bulk salary disbursement marked Paid for ${paidCount} employee(s) (Total PKR ${totalNet.toLocaleString()})`,
        targetId: fullRecords[0]?.id || 'bulk_payroll',
        targetType: 'salary',
        metadata: { paidCount, totalNet },
      });
    }

    if (!demoMode && targetSchoolId && targetSchoolId !== 'default_school') {
      return await performSync(
        'saveBulkPayslips',
        () => Promise.all(fullRecords.map((rec) => savePayslipToFirestore(targetSchoolId, rec))),
        fullRecords.map((rec) => {
          const existing = existingMap.get(rec.id);
          return {
            entityType: 'payslip' as const,
            action: 'upsert' as const,
            operation: 'saveBulkPayslips',
            schoolId: targetSchoolId,
            userId: authUserUid || undefined,
            docPath: `schools/${targetSchoolId}/payslips/${rec.id}`,
            recordId: rec.id,
            recordLabel: `Payroll · ${rec.employeeName} (${rec.monthLabel})`,
            payload: rec,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          };
        })
      );
    }
    return true;
  };

  const deletePayslip = async (
    payslipId: string,
    overrideSchoolId?: string
  ): Promise<boolean> => {
    if (blockUnauthorizedPayrollMutation('deletePayslip')) return false;
    const targetSchoolId = overrideSchoolId || activeSchool.id;
    const existing = payslips.find(
      (p) => p.id === payslipId && (!targetSchoolId || p.schoolId === targetSchoolId)
    );
    setPayslips((prev) =>
      prev.filter((p) => !(p.id === payslipId && (!targetSchoolId || p.schoolId === targetSchoolId)))
    );
    if (!demoMode && targetSchoolId) {
      return await performSync(
        'deletePayslip',
        () => deletePayslipFromFirestore(targetSchoolId, payslipId),
        [
          {
            entityType: 'payslip',
            action: 'delete',
            operation: 'deletePayslip',
            schoolId: targetSchoolId,
            userId: authUserUid || undefined,
            docPath: `schools/${targetSchoolId}/payslips/${payslipId}`,
            recordId: payslipId,
            recordLabel: `Delete Payslip · ${existing?.employeeName || payslipId}`,
            payload: { id: payslipId },
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const updatePayrollSettings = async (
    updates: Partial<PayrollSettings>,
    overrideSchoolId?: string
  ): Promise<boolean> => {
    if (blockUnauthorizedPayrollMutation('savePayrollSettings')) return false;
    const targetSchoolId = overrideSchoolId || activeSchool.id || 'default_school';
    const nextSettings: PayrollSettings = {
      ...payrollSettings,
      ...updates,
      id: 'config',
      schoolId: targetSchoolId,
      teacherPayslipAccessEnabled:
        updates.teacherPayslipAccessEnabled !== undefined
          ? Boolean(updates.teacherPayslipAccessEnabled)
          : Boolean(payrollSettings.teacherPayslipAccessEnabled),
      updatedByUid: currentUserProfile?.uid || authUserUid || 'admin',
      updatedByName:
        currentUserProfile?.fullName || (isSuperAdmin ? 'Super Admin' : 'School Admin'),
      updatedAt: new Date().toISOString(),
    };
    setPayrollSettings(nextSettings);

    if (!demoMode && targetSchoolId && targetSchoolId !== 'default_school') {
      return await performSync(
        'savePayrollSettings',
        () => savePayrollSettingsToFirestore(targetSchoolId, nextSettings),
        [
          {
            entityType: 'payrollSettings',
            action: 'upsert',
            operation: 'savePayrollSettings',
            schoolId: targetSchoolId,
            userId: authUserUid || undefined,
            docPath: `schools/${targetSchoolId}/payrollSettings/config`,
            recordId: 'config',
            recordLabel: `Payroll Settings · Teacher Portal ${nextSettings.teacherPayslipAccessEnabled ? 'Enabled' : 'Disabled'}`,
            payload: nextSettings,
            baseUpdatedAt: normalizeTimestampValue(payrollSettings?.updatedAt),
            baseSnapshot: payrollSettings,
          },
        ]
      );
    }
    return true;
  };

  const loadSchoolPayrollData = useCallback(
    async (schoolId: string) => {
      const defaultConfig: PayrollSettings = {
        id: 'config',
        schoolId,
        teacherPayslipAccessEnabled: true,
        defaultPaymentMethod: 'Bank Transfer',
      };
      if (demoMode || !schoolId || isDeviceOffline()) {
        const scopedStructures = salaryStructures.filter((s) => s.schoolId === schoolId);
        const scopedPayslips = payslips.filter((p) => p.schoolId === schoolId);
        return {
          teachers: schoolId === INITIAL_MOCK_SCHOOL.id ? INITIAL_MOCK_TEACHERS : teachers,
          staffUsers: [],
          salaryStructures: scopedStructures,
          payslips: scopedPayslips,
          payrollSettings: payrollSettings.schoolId === schoolId ? payrollSettings : defaultConfig,
        };
      }

      const [remoteTeachers, remoteStaffUsers, remoteStructures, remotePayslips, remoteSettings] =
        await Promise.all([
          fetchTeachersFromFirestore(schoolId).catch(() => []),
          fetchApprovedSchoolStaffUsersFromFirestore(schoolId).catch(() => []),
          fetchSalaryStructuresFromFirestore(schoolId).catch(() => []),
          fetchPayslipsFromFirestore(schoolId).catch(() => []),
          fetchPayrollSettingsFromFirestore(schoolId).catch(() => null),
        ]);

      setTeachersBySchoolCache((prev) => ({ ...prev, [schoolId]: remoteTeachers || [] }));
      setStaffUsersBySchoolCache((prev) => ({ ...prev, [schoolId]: remoteStaffUsers || [] }));

      const mergedStructures = mergeQueueIntoCollection(
        ['salaryStructure'],
        schoolId,
        remoteStructures || [],
        offlineQueueRef.current
      );
      const mergedPayslips = mergeQueueIntoCollection(
        ['payslip'],
        schoolId,
        remotePayslips || [],
        offlineQueueRef.current
      );
      const resolvedSettings = remoteSettings || defaultConfig;

      setSalaryStructures((prev) => [
        ...mergedStructures,
        ...prev.filter((s) => s.schoolId !== schoolId),
      ]);
      setPayslips((prev) => [
        ...mergedPayslips,
        ...prev.filter((p) => p.schoolId !== schoolId),
      ]);
      setPayrollSettings(resolvedSettings);

      return {
        teachers: remoteTeachers || [],
        staffUsers: remoteStaffUsers || [],
        salaryStructures: mergedStructures,
        payslips: mergedPayslips,
        payrollSettings: resolvedSettings,
      };
    },
    [demoMode, teachers, salaryStructures, payslips, payrollSettings, mergeQueueIntoCollection]
  );

  // =========================================================================
  // School AI Integration: Lesson Plans & Question Papers (RBAC-enforced)
  // =========================================================================
  const canAccessSchoolAiContent = useMemo(() => {
    if (isSuperAdmin || isImpersonating || effectiveRole === 'super-admin') return false;
    return (
      effectiveRole === 'admin' ||
      effectiveRole === 'principal' ||
      effectiveRole === 'teacher'
    );
  }, [isSuperAdmin, isImpersonating, effectiveRole]);

  const assignedClassIdsForAi = useMemo(
    () => filteredClassesForUser.map((c) => c.id),
    [filteredClassesForUser]
  );

  const filteredLessonPlansForUser = useMemo(() => {
    const childClassId =
      effectiveRole === 'parent'
        ? students.find((s) => s.id === currentUserProfile?.childStudentId)?.classId ||
          students[0]?.classId
        : undefined;
    return filterLessonPlansForRole(schoolLessonPlans, {
      role: effectiveRole,
      isSuperAdmin,
      isReadOnlyImpersonation,
      assignedClassIds: assignedClassIdsForAi,
      childClassId,
    });
  }, [
    schoolLessonPlans,
    effectiveRole,
    isSuperAdmin,
    isReadOnlyImpersonation,
    assignedClassIdsForAi,
    students,
    currentUserProfile?.childStudentId,
  ]);

  const filteredQuestionPapersForUser = useMemo(() => {
    return filterQuestionPapersForRole(schoolQuestionPapers, {
      role: effectiveRole,
      isSuperAdmin,
      isReadOnlyImpersonation,
      assignedClassIds: assignedClassIdsForAi,
    });
  }, [
    schoolQuestionPapers,
    effectiveRole,
    isSuperAdmin,
    isReadOnlyImpersonation,
    assignedClassIdsForAi,
  ]);

  const canModifyClassAiRecord = (classId: string): boolean => {
    if (!canAccessSchoolAiContent || !classId) return false;
    if (effectiveRole === 'admin' || effectiveRole === 'principal') return true;
    return assignedClassIdsForAi.includes(classId);
  };

  const saveSchoolLessonPlan = async (
    planInput: Omit<SchoolLessonPlan, 'schoolId'>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveSchoolLessonPlan')) return false;
    if (!ensureFeatureAllowed('ai_lesson_planner', 'AI Lesson Planner')) return false;
    if (!canModifyClassAiRecord(planInput.classId)) {
      setSyncError({
        id: `rbac_lp_${Date.now()}`,
        message: 'Permission Denied: Teachers can only save lesson plans for their assigned classes.',
        reason: 'Assigned class scope required',
        operation: 'saveSchoolLessonPlan',
        retry: async () => {},
      });
      return false;
    }

    const existing = schoolLessonPlans.find((p) => p.id === planInput.id);
    const targetSchoolId = activeSchool.id || 'default_school';
    const fullPlan: SchoolLessonPlan = {
      ...planInput,
      schoolId: targetSchoolId,
      sharedWithParents: Boolean(planInput.sharedWithParents),
      sharedAt: planInput.sharedWithParents
        ? planInput.sharedAt || new Date().toISOString()
        : planInput.sharedAt,
      createdAt: planInput.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setSchoolLessonPlans((prev) => {
      const idx = prev.findIndex((p) => p.id === fullPlan.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullPlan;
        return copy;
      }
      return [fullPlan, ...prev];
    });

    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveSchoolLessonPlan',
        () => saveSchoolLessonPlanToFirestore(activeSchool.id, fullPlan),
        [
          {
            entityType: 'schoolLessonPlan',
            action: 'upsert',
            operation: 'saveSchoolLessonPlan',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/lessonPlans/${fullPlan.id}`,
            recordId: fullPlan.id,
            recordLabel: `Lesson Plan · ${fullPlan.subject} (${fullPlan.topic})`,
            payload: fullPlan,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const toggleShareLessonPlanWithParents = async (
    planId: string,
    shared: boolean
  ): Promise<boolean> => {
    const existing = schoolLessonPlans.find((p) => p.id === planId);
    if (!existing) return false;
    return saveSchoolLessonPlan({
      ...existing,
      sharedWithParents: shared,
      sharedAt: shared ? new Date().toISOString() : undefined,
    });
  };

  const deleteSchoolLessonPlan = async (planId: string): Promise<boolean> => {
    if (blockSchoolMutation('deleteSchoolLessonPlan')) return false;
    const existing = schoolLessonPlans.find((p) => p.id === planId);
    if (!existing || !canModifyClassAiRecord(existing.classId)) return false;

    setSchoolLessonPlans((prev) => prev.filter((p) => p.id !== planId));
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'deleteSchoolLessonPlan',
        () => deleteSchoolLessonPlanFromFirestore(activeSchool.id, planId),
        [
          {
            entityType: 'schoolLessonPlan',
            action: 'delete',
            operation: 'deleteSchoolLessonPlan',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/lessonPlans/${planId}`,
            recordId: planId,
            recordLabel: `Delete Lesson Plan · ${existing.topic}`,
            payload: { id: planId },
            baseUpdatedAt: normalizeTimestampValue(existing.updatedAt),
            baseSnapshot: existing,
          },
        ]
      );
    }
    return true;
  };

  const saveSchoolQuestionPaper = async (
    paperInput: Omit<SchoolQuestionPaper, 'schoolId'>
  ): Promise<boolean> => {
    if (blockSchoolMutation('saveSchoolQuestionPaper')) return false;
    if (!ensureFeatureAllowed('ai_question_paper', 'AI Question Paper Maker')) return false;
    if (!canModifyClassAiRecord(paperInput.classId)) {
      setSyncError({
        id: `rbac_qp_${Date.now()}`,
        message: 'Permission Denied: Teachers can only generate or attach question papers for their assigned classes.',
        reason: 'Assigned class scope required',
        operation: 'saveSchoolQuestionPaper',
        retry: async () => {},
      });
      return false;
    }

    const existing = schoolQuestionPapers.find((qp) => qp.id === paperInput.id);
    const targetSchoolId = activeSchool.id || 'default_school';
    const fullPaper: SchoolQuestionPaper = {
      ...paperInput,
      schoolId: targetSchoolId,
      attachedToExam: Boolean(paperInput.attachedToExam),
      attachedAt: paperInput.attachedToExam
        ? paperInput.attachedAt || new Date().toISOString()
        : paperInput.attachedAt,
      linkedLessonPlanIds: Array.isArray(paperInput.linkedLessonPlanIds)
        ? paperInput.linkedLessonPlanIds
        : [],
      createdAt: paperInput.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setSchoolQuestionPapers((prev) => {
      const idx = prev.findIndex((qp) => qp.id === fullPaper.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = fullPaper;
        return copy;
      }
      return [fullPaper, ...prev];
    });

    if (!demoMode && activeSchool.id) {
      return await performSync(
        'saveSchoolQuestionPaper',
        () => saveSchoolQuestionPaperToFirestore(activeSchool.id, fullPaper),
        [
          {
            entityType: 'schoolQuestionPaper',
            action: 'upsert',
            operation: 'saveSchoolQuestionPaper',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/questionPapers/${fullPaper.id}`,
            recordId: fullPaper.id,
            recordLabel: `Question Paper · ${fullPaper.subject} (${fullPaper.className})`,
            payload: fullPaper,
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const attachQuestionPaperToExam = async (
    paperId: string,
    examId: string,
    attach = true
  ): Promise<boolean> => {
    const existing = schoolQuestionPapers.find((qp) => qp.id === paperId);
    if (!existing) return false;
    const targetExam = exams.find((ex) => ex.id === examId);
    return saveSchoolQuestionPaper({
      ...existing,
      examId: attach ? examId : undefined,
      examTitle: attach ? targetExam?.title || existing.examTitle : undefined,
      attachedToExam: attach,
      attachedAt: attach ? new Date().toISOString() : undefined,
    });
  };

  const deleteSchoolQuestionPaper = async (paperId: string): Promise<boolean> => {
    if (blockSchoolMutation('deleteSchoolQuestionPaper')) return false;
    const existing = schoolQuestionPapers.find((qp) => qp.id === paperId);
    if (!existing || !canModifyClassAiRecord(existing.classId)) return false;

    setSchoolQuestionPapers((prev) => prev.filter((qp) => qp.id !== paperId));
    if (!demoMode && activeSchool.id) {
      return await performSync(
        'deleteSchoolQuestionPaper',
        () => deleteSchoolQuestionPaperFromFirestore(activeSchool.id, paperId),
        [
          {
            entityType: 'schoolQuestionPaper',
            action: 'delete',
            operation: 'deleteSchoolQuestionPaper',
            schoolId: activeSchool.id,
            userId: authUserUid || undefined,
            docPath: `schools/${activeSchool.id}/questionPapers/${paperId}`,
            recordId: paperId,
            recordLabel: `Delete Question Paper · ${existing.subject}`,
            payload: { id: paperId },
            baseUpdatedAt: normalizeTimestampValue(existing.updatedAt),
            baseSnapshot: existing,
          },
        ]
      );
    }
    return true;
  };

  // =========================================================================
  // Global Platform Notice Board (Super Admin -> School Admins)
  // =========================================================================
  const unreadNoticesCount = useMemo(() => {
    if (!activeSchool.id) return 0;
    return globalNotices.filter((n) => {
      const targeted =
        n.targetType === 'all' || (n.targetSchoolIds || []).includes(activeSchool.id);
      if (!targeted) return false;
      return !Boolean((n.readBySchools || {})[activeSchool.id]);
    }).length;
  }, [globalNotices, activeSchool.id]);

  const publishGlobalNotice = async (noticeInput: {
    title: string;
    message: string;
    priority: 'high' | 'medium' | 'low';
    date: string;
    targetType: 'all' | 'specific';
    targetSchoolIds: string[];
  }): Promise<boolean> => {
    if (!isSuperAdmin && !demoMode) return false;
    const nowIso = new Date().toISOString();
    const newNotice: GlobalNotice = {
      id: `notice_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`,
      title: noticeInput.title.trim(),
      message: noticeInput.message.trim(),
      priority: noticeInput.priority,
      date: noticeInput.date || nowIso.split('T')[0],
      targetType: noticeInput.targetType,
      targetSchoolIds: noticeInput.targetType === 'specific' ? noticeInput.targetSchoolIds : [],
      createdByUid: currentUserProfile?.uid || 'super_admin',
      createdByName: currentUserProfile?.fullName || 'Platform Super Admin',
      createdAt: nowIso,
      readBySchools: {},
    };
    setGlobalNotices((prev) => [newNotice, ...prev]);
    if (!demoMode) {
      return await performSync(
        'publishGlobalNotice',
        () => saveGlobalNoticeToFirestore(newNotice),
        [
          {
            entityType: 'globalNotice',
            action: 'upsert',
            operation: 'publishGlobalNotice',
            schoolId: 'global',
            userId: authUserUid || undefined,
            docPath: `globalNotices/${newNotice.id}`,
            recordId: newNotice.id,
            recordLabel: `Notice · ${newNotice.title}`,
            payload: newNotice,
          },
        ]
      );
    }
    return true;
  };

  const deleteGlobalNotice = async (noticeId: string): Promise<boolean> => {
    if (!isSuperAdmin && !demoMode) return false;
    const existing = globalNotices.find((n) => n.id === noticeId);
    setGlobalNotices((prev) => prev.filter((n) => n.id !== noticeId));
    if (!demoMode) {
      return await performSync(
        'deleteGlobalNotice',
        () => deleteGlobalNoticeFromFirestore(noticeId),
        [
          {
            entityType: 'globalNotice',
            action: 'delete',
            operation: 'deleteGlobalNotice',
            schoolId: 'global',
            userId: authUserUid || undefined,
            docPath: `globalNotices/${noticeId}`,
            recordId: noticeId,
            recordLabel: `Delete Notice · ${existing?.title || noticeId}`,
            payload: { id: noticeId },
            baseUpdatedAt: normalizeTimestampValue(existing?.updatedAt),
            baseSnapshot: existing || null,
          },
        ]
      );
    }
    return true;
  };

  const markNoticeAsRead = async (noticeId: string): Promise<boolean> => {
    if (
      !activeSchool.id ||
      isImpersonating ||
      (!demoMode && isSuperAdmin) ||
      effectiveRole === 'parent' ||
      effectiveRole === 'student'
    ) {
      return false;
    }
    const targetNotice = globalNotices.find((n) => n.id === noticeId);
    const existingReadBySchools = targetNotice?.readBySchools || {};
    const updatedReadBySchools = {
      ...existingReadBySchools,
      [activeSchool.id]: true,
    };
    setGlobalNotices((prev) =>
      prev.map((n) =>
        n.id === noticeId
          ? {
              ...n,
              readBySchools: updatedReadBySchools,
            }
          : n
      )
    );
    if (!demoMode) {
      return await performSync(
        'markNoticeAsRead',
        () => markGlobalNoticeAsReadInFirestore(noticeId, activeSchool.id, existingReadBySchools),
        [
          {
            entityType: 'noticeRead',
            action: 'upsert',
            operation: 'markNoticeAsRead',
            schoolId: 'global',
            userId: authUserUid || undefined,
            docPath: `globalNotices/${noticeId}`,
            recordId: noticeId,
            recordLabel: `Notice Read Receipt · ${targetNotice?.title || noticeId}`,
            payload: { readBySchools: updatedReadBySchools },
            baseUpdatedAt: normalizeTimestampValue(targetNotice?.updatedAt),
            baseSnapshot: targetNotice || null,
          },
        ]
      );
    }
    return true;
  };

  return (
    <SmsContext.Provider
      value={{
        syncError,
        clearSyncError,
        saveStatus,
        clearSaveStatus,
        superAdminSyncStatus,
        retrySuperAdminSync: async () =>
          retrySuperAdminSyncFn ? await retrySuperAdminSyncFn() : false,
        isPendingSync,
        isOnline,
        offlineQueue,
        pendingSyncCount,
        conflictItems,
        isSyncing,
        lastSyncSummary,
        lastSyncedAt,
        isSyncCenterOpen,
        setIsSyncCenterOpen,
        syncNow: () => syncNow({ backgroundAuto: false }),
        resolveSyncConflict,
        discardOfflineItem,
        clearLastSyncSummary,
        userRole: effectiveRole,
        setUserRole,
        demoMode,
        setDemoMode,
        currentUserProfile,
        setCurrentUserProfile,
        isSuperAdmin,
        isImpersonating,
        impersonateSchool,
        exitImpersonation,
        resetSmsSessionState,
        toggleSchoolStatus,
        activeSchool,
        setActiveSchool,
        registeredSchools,
        registerNewSchool,
        schoolRegistrationRequests,
        pendingSchoolRegistrationRequests,
        submitSchoolRegistration,
        approveSchoolRegistration,
        rejectSchoolRegistration,
        joinRequests,
        pendingJoinRequests,
        submitJoinRequest,
        approveJoinRequest,
        rejectJoinRequest,
        classes,
        loadingClasses,
        refreshActiveSchoolClasses,
        teachers,
        students,
        addClass,
        updateClass,
        deleteClass,
        addStudent,
        updateStudent,
        deleteStudent,
        filteredClassesForUser,
        filteredStudentsForUser,
        activeTeacher,
        updateTeacherProfile,
        toggleAdmissionIncharge,
        canAdmitStudents,
        bulkImportMappings,
        saveBulkImportMapping,
        bulkImportStudents,
        bulkImportTeachers,
        exportHistory,
        backupScheduleSettings,
        canExportSchoolData,
        loadExportHistoryForSchool,
        saveBackupScheduleSettings,
        runSchoolDataExport,
        downloadRecentExport,
        importMigrationBackupData,
        analyticsSnapshotsBySchool,
        activeSchoolAnalyticsSnapshots,
        loadingAnalyticsSnapshots,
        loadAllSchoolsAnalyticsSnapshots,
        refreshSchoolAnalyticsSnapshot,
        auditLogs,
        auditLogsBySchool,
        auditRetentionDays,
        loadingAuditLogs,
        loadAuditLogsForSchool,
        loadAllSchoolsAuditLogs,
        updateAuditRetentionDays,
        clearOldAuditLogs,
        chatThreads: visibleChatThreads,
        activeChatId,
        setActiveChatId,
        activeChatMessages,
        availableChatContacts,
        unreadChatCount,
        startOrOpenDirectChat,
        sendDirectChatMessage,
        markChatAsRead,
        supportTickets: visibleSupportTickets,
        unreadSupportTicketsCount,
        canAccessSupportTickets,
        canUpdateSupportTicketStatus,
        createSupportTicket,
        replyToSupportTicket,
        updateSupportTicketStatus,
        markSupportTicketRead,
        blogPosts,
        publishedBlogPosts,
        loadingBlogPosts,
        refreshBlogPosts,
        saveBlogPost,
        deleteBlogPost,
        feeStructures,
        feePayments,
        feeConcessions,
        saveClassFeeStructure,
        deleteClassFeeStructure,
        recordFeePayment,
        recordBulkFeePayments,
        saveFeeConcessionRule,
        deleteFeeConcessionRule,
        applyStudentConcession,
        getFeeStructureForClass,
        getStudentFeeStatus,
        canManageFeeStructure,
        canCollectFee,
        exams,
        examMarks,
        saveExam,
        deleteExam,
        saveStudentMarks,
        saveBulkStudentMarks,
        canManageExams,
        canEnterMarksForClass,
        updateSchoolLogo,
        generateParentInviteForStudent,
        linkParentToStudent,
        studentPortalLinks,
        parentStudentLinks,
        generateStudentInviteForStudent,
        generateMissingStudentInvites,
        ensureChildStudentInviteForParent,
        linkStudentAccount,
        timetableEntries,
        homeworkItems,
        certificates,
        saveTimetableEntry,
        deleteTimetableEntry,
        saveHomework,
        deleteHomework,
        saveCertificate,
        deleteCertificate,
        canManageTimetable,
        canPostHomework,
        canManageCertificates,
        approvedSchoolStaffUsers,
        approvedEmployeesForActiveSchool,
        salaryStructures,
        payslips,
        ownTeacherSalaryStructure,
        hasUnreadSalaryStructureUpdate,
        dismissTeacherSalaryNotification,
        ownTeacherPayslips,
        payrollSettings,
        canAccessSalaryPayroll,
        canViewOwnPayslips,
        saveSalaryStructure,
        deleteSalaryStructure,
        savePayslip,
        saveBulkPayslips,
        deletePayslip,
        updatePayrollSettings,
        loadSchoolPayrollData,
        schoolLessonPlans,
        schoolQuestionPapers,
        filteredLessonPlansForUser,
        filteredQuestionPapersForUser,
        canAccessSchoolAiContent,
        saveSchoolLessonPlan,
        toggleShareLessonPlanWithParents,
        deleteSchoolLessonPlan,
        saveSchoolQuestionPaper,
        attachQuestionPaperToExam,
        deleteSchoolQuestionPaper,
        isReadOnlyImpersonation,
        globalNotices,
        unreadNoticesCount,
        publishGlobalNotice,
        deleteGlobalNotice,
        markNoticeAsRead,
        subscriptionPlans,
        schoolSubscriptionsBySchool,
        billingPayments,
        activeSchoolSubscription,
        activeSchoolSubscriptionStatus,
        activeSchoolPlanAccess,
        billingRevenueMetrics,
        canManageSchoolBilling,
        isSubscriptionReadOnlyLocked,
        openUpgradeModal,
        openBillingCheckout,
        ensureFeatureAllowed,
        saveSubscriptionPlan,
        deleteSubscriptionPlan,
        updateSchoolSubscriptionBySuperAdmin,
        extendSchoolTrialDays,
        processSchoolSubscriptionPayment,
        pendingBillingPaymentsCount,
        approveSchoolPayment,
        rejectSchoolPayment,
        loadAllSchoolsBillingData,
        notificationTemplates,
        notificationSettings,
        notificationQueue,
        parentNotificationPrefsByStudent,
        ownParentNotificationPrefs,
        saveNotificationTemplate,
        deleteNotificationTemplate,
        saveNotificationSettings,
        saveParentNotificationPreferences,
        sendCustomOrBulkNotifications,
        sendFeeRemindersToDefaulters,
        triggerResultPublishedNotifications,
        retryFailedNotification,
        attendanceRegisters,
        saveAttendance,
        getAttendance,
        todayAttendanceStats,
        stats,
      }}
    >
      {/* Real-Time Data Save & Sync Status Toast */}
      {saveStatus && (
        <div
          data-testid="save-status-toast"
          role={saveStatus.phase === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`no-print fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-[9998] max-w-sm px-4 py-2.5 rounded-xl shadow-xl border flex items-center gap-2.5 text-xs sm:text-sm font-semibold animate-in fade-in slide-in-from-bottom-2 duration-150 ${
            saveStatus.phase === 'saving'
              ? 'bg-amber-50 dark:bg-amber-950/95 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100'
              : saveStatus.phase === 'saved'
              ? 'bg-emerald-600 dark:bg-emerald-700 border-emerald-500 text-white'
              : saveStatus.phase === 'offline'
              ? 'bg-orange-600 dark:bg-orange-700 border-orange-500 text-white'
              : 'bg-red-600 dark:bg-red-700 border-red-500 text-white'
          }`}
        >
          {saveStatus.phase === 'saving' && (
            <Loader2 className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 animate-spin" />
          )}
          {saveStatus.phase === 'saved' && (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-100" />
          )}
          {saveStatus.phase === 'offline' && (
            <AlertTriangle className="w-4 h-4 shrink-0 text-orange-100" />
          )}
          {saveStatus.phase === 'error' && (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-100" />
          )}
          <span className="truncate">{saveStatus.message}</span>
          {saveStatus.phase !== 'saving' && (
            <button
              type="button"
              onClick={clearSaveStatus}
              className={`ml-1 p-0.5 rounded transition cursor-pointer ${
                saveStatus.phase === 'saved'
                  ? 'text-emerald-100 hover:bg-emerald-700/60 hover:text-white'
                  : saveStatus.phase === 'offline'
                  ? 'text-orange-100 hover:bg-orange-700/60 hover:text-white'
                  : 'text-red-100 hover:bg-red-700/60 hover:text-white'
              }`}
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Cloud Sync Failure Toast Banner with Retry */}
      {syncError && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] max-w-2xl w-[94%] bg-red-600 text-white px-5 py-3.5 rounded-xl shadow-2xl border border-red-500/50 flex items-center justify-between gap-4 text-sm font-medium animate-in fade-in slide-in-from-top-2 duration-200"
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-200 mt-0.5" />
            <div className="min-w-0 space-y-1">
              <div className="break-words">
                <span className="font-bold">Cloud sync failed: </span>
                <span className="text-red-100">{syncError.reason}. </span>
                <span className="font-bold underline decoration-red-300">Your change is NOT saved.</span>
              </div>
              {(syncError.code || syncError.authDiagnostic) && (
                <div className="text-[11px] text-red-100/90 font-mono break-words">
                  {syncError.code ? `Code: ${syncError.code}` : ''}
                  {syncError.code && syncError.authDiagnostic ? ' · ' : ''}
                  {syncError.authDiagnostic || ''}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => syncError.retry()}
              className="px-3.5 py-1.5 bg-[#FFFDF9] text-red-700 hover:bg-red-50 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
            <button
              onClick={() => setSyncError(null)}
              className="p-1 hover:bg-red-700 rounded-md transition text-red-200 hover:text-white cursor-pointer"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Interactive Offline Sync Queue & Conflict Resolution Modal */}
      <OfflineSyncCenterModal
        isOpen={isSyncCenterOpen}
        onClose={() => setIsSyncCenterOpen(false)}
        isOnline={isOnline}
        offlineQueue={offlineQueue}
        isSyncing={isSyncing}
        lastSyncSummary={lastSyncSummary}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={() => syncNow({ backgroundAuto: false })}
        onResolveConflict={resolveSyncConflict}
        onDiscardItem={discardOfflineItem}
        onClearSummary={clearLastSyncSummary}
      />

      {/* SaaS Billing Plan Upgrade & Checkout Modals */}
      <UpgradeRequiredModal
        isOpen={upgradeModalState.isOpen}
        onClose={() => setUpgradeModalState((prev) => ({ ...prev, isOpen: false }))}
        onOpenCheckout={(suggestedPlanId) => openBillingCheckout(suggestedPlanId)}
        featureName={upgradeModalState.featureName}
        reason={upgradeModalState.reason}
        currentPlanName={activeSchoolPlanAccess.planName}
        requiredPlanName={upgradeModalState.requiredPlanName}
        isReadOnlyLocked={isSubscriptionReadOnlyLocked}
        canUpgrade={canManageSchoolBilling && !isSuperAdmin}
      />

      <BillingCheckoutModal
        isOpen={checkoutModalState.isOpen}
        onClose={() => setCheckoutModalState({ isOpen: false })}
        schoolId={activeSchool.id}
        schoolName={activeSchool.name}
        payerEmail={currentUserProfile?.email}
        payerName={currentUserProfile?.fullName}
        plans={subscriptionPlans}
        currentSubscription={activeSchoolSubscription}
        initialPlanId={checkoutModalState.initialPlanId}
        onPaymentCompleted={processSchoolSubscriptionPayment}
      />

      {children}
    </SmsContext.Provider>
  );
};

export const useSms = () => {
  const context = useContext(SmsContext);
  if (!context) {
    throw new Error('useSms must be used within an SmsProvider');
  }
  return context;
};
