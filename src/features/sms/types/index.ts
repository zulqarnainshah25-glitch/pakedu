import type { GeneratedQuestionPaper } from '../../../utils/questionPaperLogic.js';

export type UserRole = 'admin' | 'principal' | 'teacher' | 'parent' | 'student' | 'super-admin';
export type MembershipStatus = 'none' | 'pending' | 'active' | 'rejected';
export type SchoolStatus = 'active' | 'suspended' | 'pending_approval';
export type PrimaryAdminType = 'principal' | 'teacher_admin' | 'delegated';

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  fatherName?: string;
  role: UserRole;
  schoolId?: string;
  schoolName?: string;
  semisCode?: string;
  status: MembershipStatus;
  isActive?: boolean;
  designation?: string;
  cnic?: string;
  phone?: string;
  assignedClassIds: string[];
  createdAt?: string;
  joiningDate?: string;
  isSuperAdmin?: boolean;
  isAdmissionIncharge?: boolean;
  primaryAdminType?: PrimaryAdminType;
  // Parent Portal Linkage Fields
  childStudentId?: string;
  childGrNumber?: string;
  childName?: string;
  parentLinkId?: string;
  linkedInviteCode?: string;
  // Student Portal Linkage Fields
  studentId?: string;
  studentGrNumber?: string;
  studentLinkId?: string;
}

export interface StudentPortalLink {
  id: string;                 // Deterministic: "${schoolId}__${sanitizedGrNumber}"
  schoolId: string;
  schoolName: string;
  semisCode?: string;
  studentId: string;
  studentName: string;
  classId: string;
  grade: string;
  section?: string;
  grNumber: string;
  studentEmail?: string;      // Lowercased login email set by Admin
  inviteCode: string;         // Admin-generated invite code (e.g., "STU-GR1042-7X4K")
  claimedByUid?: string;
  claimedAt?: string;
  status: 'available' | 'linked';
  updatedAt?: any;
}

export interface ParentStudentLink {
  id: string;                 // Deterministic: "${schoolId}__${sanitizedGrNumber}"
  schoolId: string;
  schoolName: string;
  semisCode?: string;
  studentId: string;
  studentName: string;
  classId: string;
  grade: string;
  section?: string;
  grNumber: string;
  parentEmail?: string;       // Lowercased email registered by Admin
  guardianPhone?: string;     // Guardian phone from student profile
  inviteCode: string;         // Admin-generated invite code (e.g., "PAR-GR1042-7X4K")
  claimedByUid?: string;
  claimedAt?: string;
  status: 'available' | 'linked';
  updatedAt?: any;
}

export interface SchoolRegistrationRequest {
  id: string;
  schoolId: string;
  schoolName: string;
  semisCode: string;
  board: 'Sindh STBB' | 'Punjab PTB' | 'Federal';
  district: string;
  taluka: string;
  activeAcademicYear: string;
  phone?: string;
  email?: string;
  primaryAdminType: PrimaryAdminType;
  adminUid: string;
  adminName: string;
  adminEmail: string;
  adminPhone?: string;
  adminDesignation?: string;
  requestedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface TeacherJoinRequest {
  id: string;
  uid: string;
  fullName: string;
  fatherName?: string;
  email: string;
  phone: string;
  cnic?: string;
  designation: string; // e.g., 'PST', 'JEST', 'EST', 'HST', 'Subject Specialist'
  schoolId: string;
  schoolName: string;
  semisCode: string;
  requestedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  assignedClassIds?: string[];
}

export interface SchoolAnalyticsSummary {
  totalStudents: number;
  totalClasses: number;
  totalTeachers: number;
  totalRevenue: number;
  todayAttendancePct: number;
  updatedAt?: string;
}

export interface School {
  id: string;
  name: string;
  semisCode: string;
  board: 'Sindh STBB' | 'Punjab PTB' | 'Federal';
  district: string;
  taluka: string;
  adminUids: string[];
  activeAcademicYear: string;
  phone?: string;
  email?: string;
  address?: string;
  status: SchoolStatus;
  primaryAdminType: PrimaryAdminType;
  primaryAdminName: string;
  primaryAdminEmail: string;
  logoUrl?: string;
  analytics?: SchoolAnalyticsSummary;
  createdAt?: string;
  suspendedReason?: string;
}

export type NoticePriority = 'high' | 'medium' | 'low';
export type NoticeAudience = 'all' | 'specific';

export interface GlobalNotice {
  id: string;
  title: string;
  message: string;
  priority: NoticePriority;
  date: string;                 // YYYY-MM-DD
  targetType: NoticeAudience;
  targetSchoolIds: string[];
  targetSchoolNames?: string[];
  createdByUid: string;
  createdByName: string;
  readBySchools: Record<string, boolean>;
  createdAt?: string;
  updatedAt?: any;
}

export interface TeacherInfo {
  id: string;
  name: string;
  fatherName?: string;
  designation: string; // e.g., 'HST (Science)', 'JEST', 'PST', 'Lecturer'
  email: string;
  phone?: string;
  cnic?: string;
  joiningDate?: string;
  isAdmissionIncharge?: boolean;
  status?: 'active' | 'on_leave' | 'resigned';
  assignedClasses: string[];
}

export interface ClassSection {
  id: string;
  grade: string;              // e.g., "Class 9", "Class 10", "Class 5"
  section: string;            // e.g., "A", "B", "Rose", "Jinnah"
  medium: 'English' | 'Urdu' | 'Sindhi';
  academicYear: string;       // e.g., "2025-2026"
  classTeacherId: string;     // Teacher ID or UID
  classTeacherName: string;
  roomNumber?: string;
  totalStudents: number;
  capacity?: number;
  createdAt: string;
}

export type ConcessionDiscountType = 'percentage' | 'fixed';

export interface FeeConcessionRule {
  id: string;
  schoolId: string;
  title: string;              // e.g. "Orphan Discount", "Staff Child", "Merit Scholarship"
  discountType: ConcessionDiscountType;
  value: number;              // e.g. 50 for 50%, 100 for 100%, or PKR fixed amount
  description?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: any;
}

export interface Student {
  id: string;
  grNumber: string;           // General Register / Admission Number
  fullName: string;
  fatherName: string;
  bFormNumber?: string;       // NADRA B-Form
  dob: string;
  gender: 'Male' | 'Female';
  classId: string;
  grade: string;
  section: string;
  admissionDate: string;
  status: 'active' | 'struck_off' | 'transferred' | 'graduated';
  guardianPhone: string;
  address?: string;
  // Permanent Fee Concession & Advance Balance Tracking
  concessionId?: string;
  concessionTitle?: string;
  concessionType?: ConcessionDiscountType;
  concessionValue?: number;
  advanceBalance?: number;
  // Student Photo & Parent/Student Portal Access Linkage
  photoUrl?: string;
  parentEmail?: string;
  parentUid?: string;
  parentInviteCode?: string;
  parentLinkedAt?: string;
  studentEmail?: string;
  studentUid?: string;
  studentInviteCode?: string;
  studentLinkedAt?: string;
  parentId?: string;
  studentId?: string;
}

export interface AttendanceRecord {
  status: 'present' | 'absent' | 'leave' | 'late';
  note?: string;
}

export interface DailyClassAttendance {
  id: string;                 // Composite: "YYYY-MM-DD_{classId}"
  date: string;               // YYYY-MM-DD
  classId: string;
  grade: string;
  section: string;
  markedByUid: string;
  markedByName: string;
  markedAt: string;
  records: Record<string, AttendanceRecord>;
  summary: {
    total: number;
    present: number;
    absent: number;
    leave: number;
    late: number;
    percentage: number;
  };
}

// =============================================================================
// Fee Management (Financials)
// =============================================================================
export interface CustomFeeCharge {
  id: string;
  title: string;
  amount: number;
}

export interface ClassFeeStructure {
  id: string;                 // typically matching classId
  schoolId: string;
  classId: string;
  grade: string;              // e.g. "Class 9"
  monthlyTuitionFee: number;
  admissionFee: number;
  examFee: number;
  customCharges: CustomFeeCharge[];
  academicYear: string;
  updatedAt?: any;
}

export type PaymentStatus = 'paid' | 'unpaid' | 'partial';
export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'EasyPaisa' | 'JazzCash' | 'Cheque';

export interface FeeInstallmentEntry {
  amount: number;
  date: string;
  method: PaymentMethod;
  receiptNumber: string;
  recordedByName?: string;
  note?: string;
}

export interface FeePayment {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  grNumber: string;
  classId: string;
  grade: string;
  section?: string;
  month: string;              // e.g. "2026-11" (YYYY-MM format for sorting & uniqueness)
  monthLabel: string;         // e.g. "November 2026"
  academicYear: string;
  baseAmount: number;
  customChargesAmount: number;
  discount: number;           // Concession / Scholarship amount in PKR
  concessionId?: string;
  concessionTitle?: string;
  concessionPercent?: number;
  netAmount: number;
  paidAmount: number;
  pendingBalance?: number;    // Remaining due when status === 'partial'
  advanceUsed?: number;       // Advance credit applied toward this month
  advanceGenerated?: number;  // Overpayment allocated forward as advance
  allocatedNextMonth?: string;// e.g. "2026-12"
  installments?: FeeInstallmentEntry[];
  status: PaymentStatus;
  paymentDate?: string;
  paymentMethod?: PaymentMethod;
  receiptNumber?: string;     // e.g. "RCPT-2026-001"
  notes?: string;
  recordedByUid?: string;
  recordedByName?: string;
  createdAt?: string;
  updatedAt?: any;
}

// =============================================================================
// Phase B: Exams & Results
// =============================================================================
export type ExamTermType = 'First Term' | 'Mid Term' | 'Annual' | 'Monthly Test' | 'Pre-Board';
export type ExamStatus = 'draft' | 'published' | 'archived';

export interface ExamSubject {
  id: string;
  name: string;
  totalMarks: number;
  passingMarks: number;
}

export interface Exam {
  id: string;
  schoolId: string;
  title: string;                // e.g. "First Term 2026"
  termType: ExamTermType;
  academicYear: string;         // e.g. "2025-2026"
  startDate?: string;
  endDate?: string;
  classIds: string[];           // Selected ClassSection IDs
  subjects: ExamSubject[];      // Configured subjects with max & passing marks
  status: ExamStatus;
  createdByUid?: string;
  createdByName?: string;
  createdAt?: string;
  updatedAt?: any;
}

export interface StudentExamMarks {
  id: string;                   // Composite: "${examId}_${studentId}"
  schoolId: string;
  examId: string;
  classId: string;
  studentId: string;
  studentName: string;
  grNumber: string;
  grade: string;
  section?: string;
  subjectMarks: Record<string, number | null>; // key: ExamSubject.id -> obtained marks (null = not entered / absent)
  absentSubjects?: string[];                   // ExamSubject.id list marked Absent
  remarks?: string;                            // Teacher's remarks
  totalObtained: number;
  totalMax: number;
  percentage: number;
  overallGrade: string;
  resultStatus: 'Pass' | 'Fail' | 'Pending';
  enteredByUid?: string;
  enteredByName?: string;
  enteredAt?: string;
  updatedAt?: any;
}

// =============================================================================
// Phase D: Timetable, Homework & Official Certificates
// =============================================================================
export type TimetableDay =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export interface TimetableEntry {
  id: string;
  schoolId: string;
  classId: string;
  grade: string;
  section?: string;
  day: TimetableDay;
  periodNumber: number;       // 1..10
  timeSlot?: string;          // e.g. "08:00 AM - 08:45 AM"
  subject: string;
  teacherId: string;
  teacherName: string;
  roomNumber?: string;
  createdAt?: string;
  updatedAt?: any;
}

export type HomeworkDuration =
  | '1 Day'
  | '2 Days'
  | '1 Week'
  | '1 Month'
  | 'Summer Vacation'
  | 'Winter Vacation';

export type HomeworkDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface HomeworkItem {
  id: string;
  schoolId: string;
  classId: string;
  grade: string;
  section?: string;
  subject: string;
  title?: string;
  description: string;
  duration?: HomeworkDuration | string;
  topics?: string;
  difficulty?: HomeworkDifficulty;
  content?: string;
  generatedAt?: string;
  generatedBy?: string;
  isAiGenerated?: boolean;
  assignedDate: string;       // YYYY-MM-DD
  dueDate: string;            // YYYY-MM-DD
  teacherId: string;
  teacherName: string;
  status?: 'active' | 'archived';
  createdAt?: string;
  updatedAt?: any;
}

export type CertificateType = 'transfer' | 'character';

export interface StudentCertificate {
  id: string;
  certificateNumber: string;  // e.g. "TC-2026-001" or "CC-2026-001"
  type: CertificateType;
  schoolId: string;
  studentId: string;
  studentName: string;
  fatherName: string;
  grNumber: string;
  classId: string;
  grade: string;
  section?: string;
  dob?: string;
  admissionDate?: string;
  leavingDate?: string;
  conduct: string;            // "Excellent" | "Very Good" | "Good"
  reasonForLeaving?: string;
  duesCleared: boolean;
  remarks?: string;
  issuedByUid?: string;
  issuedByName?: string;
  issueDate: string;          // YYYY-MM-DD
  createdAt?: string;
  updatedAt?: any;
}

// =============================================================================
// Salary & Payroll Management (Admin & Super Admin + Optional Teacher Payslip)
// =============================================================================
export type SalaryEmployeeType = 'teaching' | 'non_teaching';
export type PayslipStatus = 'draft' | 'finalized' | 'paid';
export type PayslipPaymentMethod = 'Bank Transfer' | 'Cash' | 'Cheque' | 'EasyPaisa' | 'JazzCash';

export interface SalaryLineItem {
  id: string;
  label: string;              // e.g., 'House Rent', 'Medical', 'Transport', 'Income Tax', 'Provident Fund', 'Loan'
  amount: number;
}

export interface SalaryStructureAuditEntry {
  id: string;
  action: 'created' | 'updated';
  actorUid: string;
  actorName: string;
  timestamp: string;
  basicSalary: number;
  netSalary: number;
  note?: string;
}

export interface SalaryStructure {
  id: string;                 // Matches employeeId (stored at schools/{schoolId}/salaryStructures/{employeeId})
  schoolId: string;
  employeeId: string;
  employeeUid?: string;       // Canonical Firebase Auth UID for Teacher self-service matching
  employeeName: string;
  employeeEmail?: string;     // Lowercased email for secondary teacher lookup
  designation: string;
  employeeType: SalaryEmployeeType;
  bpsGrade?: number;
  cnic?: string;
  phone?: string;
  bankName?: string;
  bankAccountTitle?: string;
  accountNumber?: string;
  basicSalary: number;
  allowances: SalaryLineItem[];
  deductions: SalaryLineItem[];
  totalAllowances: number;
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  notes?: string;
  createdByUid?: string;
  createdByName?: string;
  updatedByUid?: string;
  updatedByName?: string;
  lastAction?: 'created' | 'updated';
  auditTrail?: SalaryStructureAuditEntry[];
  createdAt?: string;
  updatedAt?: any;
}

export interface EmployeePayslip {
  id: string;                 // Deterministic: "${month}__${sanitizedEmployeeId}"
  payslipNumber: string;      // e.g., "PAY-202611-001"
  schoolId: string;
  month: string;              // "YYYY-MM", e.g., "2026-11"
  monthLabel: string;         // e.g., "November 2026"
  year: number;
  monthNumber: number;        // 1..12
  employeeId: string;
  employeeUid?: string;
  employeeName: string;
  employeeEmail?: string;
  designation: string;
  employeeType: SalaryEmployeeType;
  bpsGrade?: number;
  cnic?: string;
  phone?: string;
  bankName?: string;
  bankAccountTitle?: string;
  accountNumber?: string;
  basicSalary: number;
  allowances: SalaryLineItem[];
  deductions: SalaryLineItem[];
  totalAllowances: number;
  grossSalary: number;
  totalDeductions: number;
  adjustmentAmount: number;   // + Bonus / Overtime or - Extra Cut before finalizing
  adjustmentReason?: string;
  netSalary: number;          // max(0, (basicSalary + totalAllowances) - totalDeductions + adjustmentAmount)
  status: PayslipStatus;
  isFinalized: boolean;
  finalizedAt?: string;
  paymentDate?: string;
  paymentMethod?: PayslipPaymentMethod;
  transactionRef?: string;
  notes?: string;
  generatedByUid?: string;
  generatedByName?: string;
  createdAt?: string;
  updatedAt?: any;
}

export interface PayrollSettings {
  id: string;                 // 'config'
  schoolId: string;
  teacherPayslipAccessEnabled: boolean;
  defaultPaymentMethod?: PayslipPaymentMethod;
  updatedByUid?: string;
  updatedByName?: string;
  updatedAt?: any;
}

// =============================================================================
// School AI Integration: Class Lesson Plans & Exam Question Papers
// Stored at schools/{schoolId}/lessonPlans/{planId} and questionPapers/{paperId}
// =============================================================================
export type SchoolLessonSyllabusSource =
  | 'firestore'
  | 'google-sheet'
  | 'gemini-ai'
  | 'offline-template'
  | 'manual';

export interface SchoolLessonPlan {
  id: string;
  schoolId: string;
  classId: string;
  grade: string;
  section?: string;
  teacherId: string;
  teacherUid?: string;
  teacherName: string;
  board: 'Sindh STBB' | 'Punjab PTB';
  curriculumSection: 'Primary' | 'Middle' | 'Secondary' | 'Higher Secondary';
  subject: string;
  chapter: string;
  topic: string;
  duration: string;
  planType: 'Daily' | 'Weekly';
  syllabusSource?: SchoolLessonSyllabusSource;
  slos: string;
  previousKnowledge: string;
  teachingAids: string;
  introduction: string;
  procedure: string;
  teacherActivities: string;
  studentActivities: string;
  assessment: string;
  homework: string;
  vocabulary: string;
  lifeSkills: string;
  teacherReflection: string;
  questions?: string;
  exercise?: string;
  worksheetPrompt?: string;
  bloomAssessment?: string;
  sharedWithParents: boolean;
  sharedAt?: string;
  reviewedByAdmin?: boolean;
  adminReviewNote?: string;
  createdAt?: string;
  updatedAt?: any;
}

export type SchoolQuestionPaperDifficulty = 'Easy' | 'Medium' | 'Hard';
export type SchoolQuestionPaperLanguage = 'English' | 'Urdu' | 'Sindhi';

export interface SchoolQuestionPaper {
  id: string;
  schoolId: string;
  examId?: string;
  examTitle?: string;
  attachedToExam: boolean;
  attachedAt?: string;
  classId: string;
  className: string;
  grade: string;
  section?: string;
  subject: string;
  difficulty: SchoolQuestionPaperDifficulty;
  totalMarks: number;
  timeAllowed: string;
  language: SchoolQuestionPaperLanguage;
  syllabusCovered: string;
  linkedLessonPlanIds: string[];
  linkedLessonPlanTopics?: string[];
  generationSource?: 'gemini-ai' | 'offline-template';
  paper: GeneratedQuestionPaper;
  createdByUid: string;
  createdByName: string;
  createdAt?: string;
  updatedAt?: any;
}

// =============================================================================
// Platform SaaS Billing, Plans, Subscriptions & Payments
// Plans: platform/plans/items/{planId}
// School Subscription: schools/{schoolId}/subscription/current
// School Payments: schools/{schoolId}/payments/{paymentId}
// =============================================================================
export type SubscriptionTier = 'free_trial' | 'basic' | 'pro' | 'enterprise';
export type PlanDuration = 'trial' | 'monthly' | 'yearly';
export type SubscriptionStatus = 'trial' | 'active' | 'grace_period' | 'expired';
export type PaymentGatewayProvider =
  | 'safepay'
  | 'jazzcash'
  | 'easypaisa'
  | 'manual_super_admin';
export type BillingPaymentStatus =
  | 'pending'
  | 'pending_verification'
  | 'succeeded'
  | 'failed'
  | 'rejected'
  | 'refunded';

export type BillingFeatureKey =
  | 'add_student'
  | 'add_teacher'
  | 'ai_lesson_planner'
  | 'ai_question_paper'
  | 'sms_notifications'
  | 'priority_support'
  | 'write_school_data';

export interface SubscriptionPlanFeatures {
  aiLessonPlanner: boolean;
  aiQuestionPaper: boolean;
  smsNotifications: boolean;
  prioritySupport: boolean;
}

export interface SubscriptionPlan {
  id: string;
  tier: SubscriptionTier;
  name: string;
  description: string;
  pricePkr: number;
  yearlyPricePkr?: number;
  duration: PlanDuration;
  durationDays: number;
  maxStudents: number | null; // null = unlimited
  maxTeachers: number | null; // null = unlimited
  features: SubscriptionPlanFeatures;
  highlights?: string[];
  isActive: boolean;
  isDefaultTrial?: boolean;
  sortOrder?: number;
  createdAt?: string;
  updatedAt?: any;
}

export interface SchoolSubscription {
  id: string; // Always 'current'
  schoolId: string;
  planId: string;
  planName: string;
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  billingCycle: PlanDuration;
  pricePkr: number;
  startDate: string;
  expiresAt: string;
  gracePeriodDays: number; // Default: 7
  graceEndsAt: string;
  trialExtendedDays?: number;
  lastPaymentId?: string;
  updatedByUid?: string;
  updatedByName?: string;
  createdAt?: string;
  updatedAt?: any;
}

export interface BillingPaymentRecord {
  id: string;
  schoolId: string;
  schoolName?: string;
  planId: string;
  planName: string;
  tier: SubscriptionTier;
  billingCycle: 'monthly' | 'yearly';
  amountPkr: number;
  currency: 'PKR' | 'USD';
  gateway: PaymentGatewayProvider;
  status: BillingPaymentStatus;
  transactionRef: string;
  checkoutSessionId?: string;
  transactionId?: string;
  proofScreenshotDataUrl?: string;
  proofFileName?: string;
  walletNumber?: string;
  submittedAt?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  customerPhone?: string;
  customerEmail?: string;
  failureReason?: string;
  initiatedByUid?: string;
  initiatedByName?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt?: any;
}

// =============================================================================
// Phase A - Feature 2: SMS / WhatsApp / Email Notifications System
// Stored at:
//   schools/{schoolId}/notificationTemplates/{templateId}
//   schools/{schoolId}/notificationQueue/{notificationId}
//   schools/{schoolId}/notificationSettings/config
//   schools/{schoolId}/parentNotificationPrefs/{studentId}
// =============================================================================
export type NotificationTemplateType =
  | 'absent_alert'
  | 'fee_reminder'
  | 'result_published'
  | 'custom';

export type NotificationChannel = 'sms' | 'whatsapp' | 'email';
export type NotificationQueueStatus = 'Pending' | 'Sent' | 'Failed';
export type NotificationProviderMode = 'mock' | 'twilio' | 'zong';
export type NotificationTriggerSource =
  | 'attendance_auto'
  | 'fee_manual'
  | 'fee_scheduled'
  | 'exam_auto'
  | 'custom_broadcast'
  | 'chat_message'
  | 'support_ticket';

export interface NotificationTemplate {
  id: string;
  schoolId: string;
  type: NotificationTemplateType;
  name: string;
  bodyTemplate: string;
  defaultChannel: NotificationChannel;
  isEnabled: boolean;
  autoTrigger: boolean;
  createdAt?: string;
  updatedAt?: any;
}

export interface SchoolNotificationSettings {
  id: string; // 'config'
  schoolId: string;
  enabled: boolean;
  providerMode: NotificationProviderMode;
  testMode: boolean;
  autoFeeReminderEnabled: boolean;
  autoFeeReminderDayOfMonth?: number;
  updatedByUid?: string;
  updatedByName?: string;
  updatedAt?: any;
}

export interface ParentNotificationPreferences {
  id: string; // matches studentId
  schoolId: string;
  studentId: string;
  parentUid?: string;
  parentName?: string;
  channels: {
    sms: boolean;
    whatsapp: boolean;
    email: boolean;
  };
  alerts: {
    absentAlert: boolean;
    feeReminder: boolean;
    resultPublished: boolean;
    announcements: boolean;
  };
  smsPhone?: string;
  whatsappPhone?: string;
  email?: string;
  updatedAt?: any;
}

export interface NotificationQueueItem {
  id: string;
  schoolId: string;
  templateId: string;
  templateType: NotificationTemplateType;
  triggerSource: NotificationTriggerSource;
  channel: NotificationChannel;
  recipientName: string;
  recipientPhone?: string;
  recipientEmail?: string;
  studentId?: string;
  studentName?: string;
  grNumber?: string;
  className?: string;
  messageBody: string;
  status: NotificationQueueStatus;
  providerUsed?: NotificationProviderMode;
  providerMessageId?: string;
  errorMessage?: string;
  attempts: number;
  dedupeKey?: string;
  createdByUid?: string;
  createdByName?: string;
  createdAt: string;
  sentAt?: string;
  updatedAt?: any;
}

// =========================================================================
// Phase A Feature 3: Bulk Import (Students & Teachers) with Smart Mapping
// =========================================================================
export type BulkImportEntityType = 'students' | 'teachers';

export type StudentImportFieldKey =
  | 'fullName'
  | 'fatherName'
  | 'grNumber'
  | 'className'
  | 'section'
  | 'gender'
  | 'dob'
  | 'admissionDate'
  | 'guardianPhone'
  | 'bFormNumber'
  | 'address'
  | 'parentEmail'
  | 'studentEmail'
  | 'status';

export type TeacherImportFieldKey =
  | 'fullName'
  | 'fatherName'
  | 'designation'
  | 'email'
  | 'phone'
  | 'cnic'
  | 'joiningDate'
  | 'assignedClasses'
  | 'status';

export type BulkImportFieldKey = StudentImportFieldKey | TeacherImportFieldKey | 'ignore';

export interface ImportFieldDefinition {
  key: Exclude<BulkImportFieldKey, 'ignore'>;
  label: string;
  required: boolean;
  aliases: string[];
  example?: string;
}

export interface ColumnMappingMatch {
  sourceHeader: string;
  targetField: BulkImportFieldKey;
  confidence: number;
  matchSource: 'saved' | 'exact' | 'synonym' | 'fuzzy' | 'manual' | 'unmatched';
}

export interface SavedColumnMappingProfile {
  id: BulkImportEntityType;
  schoolId: string;
  entityType: BulkImportEntityType;
  columnMap: Record<string, BulkImportFieldKey>;
  updatedByUid?: string;
  updatedAt?: string;
}

export interface ParsedImportRowResult<T> {
  rowNumber: number; // 1-based sheet row number (2+ for data rows)
  rawRow: Record<string, any>;
  mappedValues: Record<string, string>;
  isValid: boolean;
  errors: string[];
  warnings: string[];
  record?: T;
}

export interface BulkImportProgress {
  processed: number;
  total: number;
  imported: number;
  failed: number;
  batchIndex: number;
  totalBatches: number;
}

export interface BulkImportFailedRow {
  rowNumber: number;
  rawRow: Record<string, any>;
  reasons: string[];
}

export interface BulkImportExecutionResult {
  entityType: BulkImportEntityType;
  totalRows: number;
  validCount: number;
  importedCount: number;
  failedCount: number;
  failedRows: BulkImportFailedRow[];
  classCountDeltas: Record<string, number>;
}

// =========================================================================
// Data Backup & Export (Students, Teachers, Fees, Attendance, Exams, ZIP)
// =========================================================================
export type ExportDataType =
  | 'students'
  | 'teachers'
  | 'fees'
  | 'attendance'
  | 'exams'
  | 'complete_backup';

export type ExportFileFormat = 'csv' | 'xlsx' | 'zip';
export type ExportHistoryStatus = 'pending' | 'completed' | 'failed';
export type BackupScheduleFrequency = 'daily' | 'weekly' | 'monthly';

export interface ExportHistoryRecord {
  id: string;
  schoolId: string;
  schoolName?: string;
  exportType: ExportDataType;
  format: ExportFileFormat;
  status: ExportHistoryStatus;
  recordCount: number;
  fileName: string;
  fileSize: number;
  fileSizeLabel: string;
  downloadUrl: string;
  accessToken: string;
  requestedByUid: string;
  requestedByName?: string;
  requestedByRole: UserRole;
  monthFilter?: string;
  errorMessage?: string;
  createdAt: string;
  expiresAt: string;
  updatedAt?: any;
}

export interface BackupScheduleSettings {
  id: string; // 'config'
  schoolId: string;
  enabled: boolean;
  frequency: BackupScheduleFrequency;
  dayOfWeek: number; // 0 (Sun) .. 6 (Sat)
  dayOfMonth: number; // 1..28
  exportType: ExportDataType;
  format: ExportFileFormat;
  recipientEmail: string;
  lastRunAt?: string;
  nextRunAt?: string;
  updatedByUid?: string;
  updatedByName?: string;
  updatedAt?: string;
}

export interface ExportProgressState {
  processed: number;
  total: number;
  stage: string;
  percent: number;
}

// =========================================================================
// Phase B: Advanced Analytics Dashboard & Custom Report Builder
// =========================================================================
export type AnalyticsDateRangePreset = 'this_month' | 'last_3_months' | 'this_year' | 'custom';

export interface AnalyticsDateRangeFilter {
  preset: AnalyticsDateRangePreset;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface AnalyticsMonthlyMetric {
  monthKey: string; // YYYY-MM
  monthLabel: string;
  attendancePct: number;
  markedAttendanceCount: number;
  feeCollected: number;
  feeExpected: number;
  feePending: number;
  totalStudents: number;
  newAdmissions: number;
}

export interface AnalyticsGenderMetric {
  name: 'Male' | 'Female';
  value: number;
  percentage: number;
}

export interface AnalyticsClassFeeDefaulter {
  classId: string;
  classLabel: string;
  studentCount: number;
  defaultersCount: number;
  pendingAmount: number;
  collectedAmount: number;
}

export interface AnalyticsClassSummaryItem {
  classId: string;
  classLabel: string;
  studentCount: number;
  attendancePct: number;
  daysMarked: number;
  totalHomework: number;
  activeHomework: number;
  completedHomework: number;
  homeworkCompletionPct: number;
}

export interface SchoolAnalyticsSnapshot {
  id: string; // 'monthly_YYYY-MM' | 'daily_YYYY-MM-DD'
  schoolId: string;
  schoolName?: string;
  granularity: 'daily' | 'monthly';
  periodKey: string; // YYYY-MM or YYYY-MM-DD
  periodLabel: string;
  totalStudents: number;
  activeStudents: number;
  totalTeachers: number;
  totalClasses: number;
  maleCount: number;
  femaleCount: number;
  attendancePct: number;
  attendanceDaysMarked: number;
  feeCollected: number;
  feePending: number;
  feeDefaultersCount: number;
  newAdmissionsCount: number;
  totalHomeworkCount: number;
  activeHomeworkCount: number;
  classFeeBreakdown?: AnalyticsClassFeeDefaulter[];
  classAttendanceBreakdown?: Array<{
    classId: string;
    classLabel: string;
    studentCount: number;
    attendancePct: number;
    totalHomework: number;
    activeHomework: number;
  }>;
  updatedAt: string;
}

export type CustomReportDataType = 'students' | 'fees' | 'attendance' | 'exams';

export interface CustomReportColumnDef {
  key: string;
  label: string;
  defaultSelected: boolean;
}

export interface CustomReportFilterState {
  classId: string;
  grade: string;
  feeStatus: 'ALL' | 'paid' | 'pending' | 'partial' | 'unpaid';
  attendanceBelowPct: number | null;
  gender: 'ALL' | 'Male' | 'Female';
  examId: string;
  resultStatus: 'ALL' | 'Pass' | 'Fail' | 'Pending';
  dateFrom?: string;
  dateTo?: string;
}

// =========================================================================
// Phase B: Immutable Audit Logs & Retention Policy
// =========================================================================
export type AuditLogAction =
  | 'student_added'
  | 'student_edited'
  | 'student_deleted'
  | 'fee_structure_changed'
  | 'fee_collected'
  | 'teacher_approved'
  | 'teacher_rejected'
  | 'salary_paid'
  | 'exam_created'
  | 'exam_published'
  | 'marks_entered'
  | 'subscription_changed'
  | 'login'
  | 'logout';

export type AuditLogTargetType =
  | 'student'
  | 'fee_structure'
  | 'fee'
  | 'teacher'
  | 'salary'
  | 'exam'
  | 'marks'
  | 'subscription'
  | 'auth';

export interface AuditLogRecord {
  id: string;
  schoolId: string;
  schoolName?: string;
  action: AuditLogAction;
  description: string;
  performedByUid: string;
  performedByName: string;
  performedByRole: UserRole;
  targetId: string;
  targetType: AuditLogTargetType;
  timestamp: string;
  ipAddress?: string;
  metadata?: Record<string, any>;
}

export interface AuditLogRetentionSettings {
  id: string; // 'config'
  schoolId: string;
  retentionDays: number; // default 365 (1 year)
  updatedByUid?: string;
  updatedByName?: string;
  updatedAt?: string;
}

export interface AuditLogFilterState {
  action: AuditLogAction | 'ALL';
  performedByUid: string;
  schoolId: string;
  dateFrom?: string;
  dateTo?: string;
  searchQuery: string;
}

// =========================================================================
// Phase C: Internal Direct Messaging & Support Tickets
// =========================================================================
export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
}

export type ChatParticipantRole = 'admin' | 'principal' | 'teacher' | 'parent';

export interface ChatParticipantProfile {
  uid: string;
  name: string;
  role: ChatParticipantRole;
  subtitle?: string;
  email?: string;
  phone?: string;
  studentId?: string;
}

export interface ChatThread {
  id: string; // deterministic: `${schoolId}__${uidA}__${uidB}`
  schoolId: string;
  schoolName?: string;
  participants: string[];
  participantProfiles: Record<string, ChatParticipantProfile>;
  lastMessage: string;
  lastMessageAt: string;
  lastSenderUid?: string;
  unreadCountByUid: Record<string, number>;
  createdAt: string;
  updatedAt?: any;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  schoolId: string;
  senderUid: string;
  senderName: string;
  senderRole: ChatParticipantRole;
  text: string;
  attachments?: ChatAttachment[];
  timestamp: string;
}

export type SupportTicketPriority = 'low' | 'medium' | 'high';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type SupportTicketCategory =
  | 'billing'
  | 'bug_report'
  | 'account_access'
  | 'feature_request'
  | 'general';

export interface SupportTicketReply {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: 'admin' | 'principal' | 'super-admin';
  message: string;
  attachments?: ChatAttachment[];
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  schoolId: string;
  schoolName: string;
  semisCode?: string;
  subject: string;
  description: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  createdByUid: string;
  createdByName: string;
  createdByEmail?: string;
  createdByRole: 'admin' | 'principal';
  attachments?: ChatAttachment[];
  replies: SupportTicketReply[];
  unreadBySuperAdmin: boolean;
  unreadBySchoolAdmin: boolean;
  lastReplyAt?: string;
  createdAt: string;
  updatedAt?: any;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  author: string;
  authorUid?: string;
  date: string;
  publishedAt?: string;
  featuredImage?: string;
  tags: string[];
  published: boolean;
  seoTitle?: string;
  seoDescription?: string;
  readTimeMinutes?: number;
  createdAt?: string;
  updatedAt?: string;
}

