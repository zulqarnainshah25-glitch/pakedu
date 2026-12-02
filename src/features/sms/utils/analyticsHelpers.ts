import Papa from 'papaparse';
import { jsPDF } from 'jspdf';
import type {
  AnalyticsClassFeeDefaulter,
  AnalyticsClassSummaryItem,
  AnalyticsDateRangeFilter,
  AnalyticsDateRangePreset,
  AnalyticsGenderMetric,
  AnalyticsMonthlyMetric,
  ClassFeeStructure,
  ClassSection,
  CustomReportColumnDef,
  CustomReportDataType,
  CustomReportFilterState,
  DailyClassAttendance,
  Exam,
  FeeConcessionRule,
  FeePayment,
  HomeworkItem,
  School,
  SchoolAnalyticsSnapshot,
  Student,
  StudentExamMarks,
  TeacherInfo,
} from '../types';
import { calculateStudentDiscount } from './feeCalculations';

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const BANNED_PII_SNAPSHOT_KEYS = new Set([
  'fullname',
  'studentname',
  'fathername',
  'guardianphone',
  'phone',
  'email',
  'parentemail',
  'studentemail',
  'bformnumber',
  'cnic',
  'address',
  'grnumber',
  'records',
]);

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || '').trim());
  if (!match) return monthKey || 'N/A';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const label = MONTH_SHORT_NAMES[monthIdx] || match[2];
  return `${label} ${year}`;
}

export function getLastNMonthKeys(count = 6, refDate = new Date()): string[] {
  const safeCount = Math.min(24, Math.max(1, Math.round(count)));
  const out: string[] = [];
  for (let i = safeCount - 1; i >= 0; i -= 1) {
    const dt = new Date(refDate.getFullYear(), refDate.getMonth() - i, 1);
    out.push(toMonthKey(dt));
  }
  return out;
}

export function enumerateMonthKeys(startDateIso: string, endDateIso: string): string[] {
  const sMatch = /^(\d{4})-(\d{2})/.exec(startDateIso || '');
  const eMatch = /^(\d{4})-(\d{2})/.exec(endDateIso || '');
  if (!sMatch || !eMatch) return getLastNMonthKeys(6);

  let y = Number(sMatch[1]);
  let m = Number(sMatch[2]) - 1;
  const endY = Number(eMatch[1]);
  const endM = Number(eMatch[2]) - 1;

  if (y * 12 + m > endY * 12 + endM) {
    return [toMonthKey(new Date(endY, endM, 1))];
  }

  const out: string[] = [];
  while (y * 12 + m <= endY * 12 + endM && out.length < 24) {
    out.push(`${y}-${String(m + 1).padStart(2, '0')}`);
    m += 1;
    if (m >= 12) {
      m = 0;
      y += 1;
    }
  }
  return out;
}

export function resolveAnalyticsDateRange(
  preset: AnalyticsDateRangePreset,
  customStart?: string,
  customEnd?: string,
  refDate = new Date()
): AnalyticsDateRangeFilter & { monthKeys: string[]; trendMonthKeys: string[] } {
  const currentMonthStart = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
  const currentMonthEnd = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0);

  let startDate = toIsoDate(currentMonthStart);
  let endDate = toIsoDate(currentMonthEnd);

  if (preset === 'last_3_months') {
    const start = new Date(refDate.getFullYear(), refDate.getMonth() - 2, 1);
    startDate = toIsoDate(start);
    endDate = toIsoDate(currentMonthEnd);
  } else if (preset === 'this_year') {
    const start = new Date(refDate.getFullYear(), 0, 1);
    startDate = toIsoDate(start);
    endDate = toIsoDate(currentMonthEnd);
  } else if (preset === 'custom') {
    const sValid = /^\d{4}-\d{2}-\d{2}$/.test(customStart || '');
    const eValid = /^\d{4}-\d{2}-\d{2}$/.test(customEnd || '');
    const s = sValid ? (customStart as string) : toIsoDate(new Date(refDate.getFullYear(), refDate.getMonth() - 5, 1));
    const e = eValid ? (customEnd as string) : toIsoDate(currentMonthEnd);
    if (s <= e) {
      startDate = s;
      endDate = e;
    } else {
      startDate = e;
      endDate = s;
    }
  }

  const monthKeys = enumerateMonthKeys(startDate, endDate);
  // Keep trend charts rich (at least last 6 months when viewing This Month or narrow ranges)
  const trendMonthKeys =
    preset === 'this_month'
      ? getLastNMonthKeys(6, refDate)
      : monthKeys.length >= 2
      ? monthKeys
      : getLastNMonthKeys(6, refDate);

  return {
    preset,
    startDate,
    endDate,
    monthKeys,
    trendMonthKeys,
  };
}

export function computeStudentAttendanceStats(
  studentId: string,
  attendanceRegisters: Record<string, DailyClassAttendance>,
  startDate?: string,
  endDate?: string
): {
  presentDays: number;
  absentDays: number;
  lateDays: number;
  leaveDays: number;
  totalMarked: number;
  attendancePct: number;
} {
  let presentDays = 0;
  let absentDays = 0;
  let lateDays = 0;
  let leaveDays = 0;

  Object.values(attendanceRegisters || {}).forEach((reg) => {
    if (!reg || !reg.records) return;
    if (startDate && reg.date < startDate) return;
    if (endDate && reg.date > endDate) return;
    const entry = reg.records[studentId];
    if (!entry) return;
    if (entry.status === 'present') presentDays += 1;
    else if (entry.status === 'late') lateDays += 1;
    else if (entry.status === 'leave') leaveDays += 1;
    else if (entry.status === 'absent') absentDays += 1;
  });

  const totalMarked = presentDays + absentDays + lateDays + leaveDays;
  const attendancePct =
    totalMarked > 0 ? Math.round(((presentDays + lateDays) / totalMarked) * 100) : 100;

  return {
    presentDays,
    absentDays,
    lateDays,
    leaveDays,
    totalMarked,
    attendancePct,
  };
}

export function computeStudentExpectedMonthlyFee(
  student: Student,
  feeStructures: ClassFeeStructure[],
  feeConcessions: FeeConcessionRule[]
): number {
  const struct = feeStructures.find((f) => f.classId === student.classId);
  const customChargesTotal = (struct?.customCharges || []).reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0
  );
  const gross = (struct?.monthlyTuitionFee ?? 1500) + customChargesTotal;
  const disc = calculateStudentDiscount(student, gross, feeConcessions);
  return Math.max(0, gross - disc.discountAmount);
}

export function computeStudentMonthFeeStatus(params: {
  student: Student;
  monthKey: string;
  feeStructures: ClassFeeStructure[];
  feePayments: FeePayment[];
  feeConcessions: FeeConcessionRule[];
}): {
  status: 'paid' | 'partial' | 'pending';
  netExpected: number;
  paidAmount: number;
  pendingAmount: number;
} {
  const { student, monthKey, feeStructures, feePayments, feeConcessions } = params;
  const monthRec = feePayments.find(
    (p) => p.studentId === student.id && p.month === monthKey
  );
  const baseExpected = computeStudentExpectedMonthlyFee(student, feeStructures, feeConcessions);

  if (monthRec) {
    const netExpected = Number(monthRec.netAmount) || baseExpected;
    const paidAmount = Number(monthRec.paidAmount) || 0;
    if (monthRec.status === 'paid' || paidAmount >= netExpected) {
      return {
        status: 'paid',
        netExpected,
        paidAmount,
        pendingAmount: 0,
      };
    }
    const pendingAmount = Math.max(0, netExpected - paidAmount);
    return {
      status: monthRec.status === 'partial' || paidAmount > 0 ? 'partial' : 'pending',
      netExpected,
      paidAmount,
      pendingAmount,
    };
  }

  return {
    status: 'pending',
    netExpected: baseExpected,
    paidAmount: 0,
    pendingAmount: baseExpected,
  };
}

export function computeClassFeeDefaulters(params: {
  classes: ClassSection[];
  students: Student[];
  feeStructures: ClassFeeStructure[];
  feePayments: FeePayment[];
  feeConcessions: FeeConcessionRule[];
  targetMonthKey: string;
}): AnalyticsClassFeeDefaulter[] {
  const { classes, students, feeStructures, feePayments, feeConcessions, targetMonthKey } = params;
  const activeStudents = students.filter((s) => s.status === 'active');

  const classMap = new Map<string, AnalyticsClassFeeDefaulter>();
  classes.forEach((cls) => {
    classMap.set(cls.id, {
      classId: cls.id,
      classLabel: `${cls.grade}${cls.section ? ` - ${cls.section}` : ''}`,
      studentCount: 0,
      defaultersCount: 0,
      pendingAmount: 0,
      collectedAmount: 0,
    });
  });

  activeStudents.forEach((stu) => {
    const label = `${stu.grade || 'Class'}${stu.section ? ` - ${stu.section}` : ''}`;
    if (!classMap.has(stu.classId)) {
      classMap.set(stu.classId, {
        classId: stu.classId,
        classLabel: label,
        studentCount: 0,
        defaultersCount: 0,
        pendingAmount: 0,
        collectedAmount: 0,
      });
    }
    const bucket = classMap.get(stu.classId)!;
    bucket.studentCount += 1;

    const feeInfo = computeStudentMonthFeeStatus({
      student: stu,
      monthKey: targetMonthKey,
      feeStructures,
      feePayments,
      feeConcessions,
    });
    bucket.collectedAmount += feeInfo.paidAmount;
    if (feeInfo.status !== 'paid' && feeInfo.pendingAmount > 0) {
      bucket.defaultersCount += 1;
      bucket.pendingAmount += feeInfo.pendingAmount;
    }
  });

  return Array.from(classMap.values())
    .filter((row) => row.studentCount > 0 || row.pendingAmount > 0 || row.collectedAmount > 0)
    .sort((a, b) => b.pendingAmount - a.pendingAmount);
}

export function computeSchoolAnalyticsMetrics(params: {
  school: School;
  classes: ClassSection[];
  students: Student[];
  teachers: TeacherInfo[];
  feeStructures: ClassFeeStructure[];
  feePayments: FeePayment[];
  feeConcessions: FeeConcessionRule[];
  attendanceRegisters: Record<string, DailyClassAttendance>;
  homeworkItems?: HomeworkItem[];
  snapshots?: SchoolAnalyticsSnapshot[];
  dateRange: AnalyticsDateRangeFilter;
  refDate?: Date;
}): {
  monthlySeries: AnalyticsMonthlyMetric[];
  genderBreakdown: AnalyticsGenderMetric[];
  classFeeDefaulters: AnalyticsClassFeeDefaulter[];
  kpis: {
    totalStudents: number;
    activeStudents: number;
    totalTeachers: number;
    totalClasses: number;
    overallAttendancePct: number;
    totalFeeCollected: number;
    totalFeePending: number;
    feeDefaultersCount: number;
    collectionRatePct: number;
    newAdmissionsInPeriod: number;
  };
} {
  const {
    classes,
    students,
    teachers,
    feeStructures,
    feePayments,
    feeConcessions,
    attendanceRegisters,
    snapshots = [],
    dateRange,
    refDate = new Date(),
  } = params;

  const resolved = resolveAnalyticsDateRange(
    dateRange.preset,
    dateRange.startDate,
    dateRange.endDate,
    refDate
  );

  const activeStudents = students.filter((s) => s.status === 'active');
  const activeCount = activeStudents.length;

  const maleCount = activeStudents.filter((s) => s.gender === 'Male').length;
  const femaleCount = activeStudents.filter((s) => s.gender === 'Female').length;
  const genderTotal = maleCount + femaleCount;

  const genderBreakdown: AnalyticsGenderMetric[] = [
    {
      name: 'Male',
      value: maleCount,
      percentage: genderTotal > 0 ? Math.round((maleCount / genderTotal) * 100) : 0,
    },
    {
      name: 'Female',
      value: femaleCount,
      percentage: genderTotal > 0 ? Math.round((femaleCount / genderTotal) * 100) : 0,
    },
  ];

  const snapshotByMonth = new Map<string, SchoolAnalyticsSnapshot>();
  snapshots.forEach((snap) => {
    if (snap.granularity === 'monthly' && snap.periodKey) {
      snapshotByMonth.set(snap.periodKey, snap);
    }
  });

  const registersList = Object.values(attendanceRegisters || {});
  const currentMonthKey = toMonthKey(refDate);

  const monthlySeries: AnalyticsMonthlyMetric[] = resolved.trendMonthKeys.map((monthKey) => {
    const snap = snapshotByMonth.get(monthKey);
    const monthRegs = registersList.filter((r) => (r.date || '').startsWith(monthKey));

    let attPresent = 0;
    let attTotal = 0;
    monthRegs.forEach((reg) => {
      attPresent += (reg.summary?.present || 0) + (reg.summary?.late || 0);
      attTotal += reg.summary?.total || 0;
    });

    const attendancePct =
      attTotal > 0
        ? Math.round((attPresent / attTotal) * 100)
        : snap?.attendancePct ?? 0;

    const monthPayments = feePayments.filter((p) => p.month === monthKey);
    const paymentCollected = monthPayments.reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const feeCollected =
      monthPayments.length > 0 ? paymentCollected : snap?.feeCollected ?? 0;

    const monthDefaulters = computeClassFeeDefaulters({
      classes,
      students: activeStudents,
      feeStructures,
      feePayments,
      feeConcessions,
      targetMonthKey: monthKey,
    });
    const computedPending = monthDefaulters.reduce((s, d) => s + d.pendingAmount, 0);
    const feePending =
      monthKey === currentMonthKey || monthPayments.length > 0
        ? computedPending
        : snap?.feePending ?? computedPending;

    const monthEndDate = `${monthKey}-31`;
    const newAdmissions = students.filter(
      (s) => s.admissionDate && s.admissionDate.startsWith(monthKey)
    ).length;

    // Count students whose admissionDate <= monthEndDate (if admissionDates are present)
    const studentsWithDates = activeStudents.filter((s) => Boolean(s.admissionDate));
    const cumulativeActive =
      studentsWithDates.length > 0
        ? activeStudents.filter((s) => !s.admissionDate || s.admissionDate <= monthEndDate).length
        : activeCount;

    const totalStudentsForMonth =
      monthKey === currentMonthKey
        ? activeCount
        : snap?.activeStudents ?? cumulativeActive;

    return {
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      attendancePct,
      markedAttendanceCount: monthRegs.length > 0 ? monthRegs.length : snap?.attendanceDaysMarked ?? 0,
      feeCollected,
      feeExpected: feeCollected + feePending,
      feePending,
      totalStudents: totalStudentsForMonth,
      newAdmissions:
        newAdmissions > 0 ? newAdmissions : snap?.newAdmissionsCount ?? 0,
    };
  });

  // KPIs scoped specifically to the selected dateRange [startDate .. endDate]
  const filteredRegs = registersList.filter(
    (r) => r.date >= resolved.startDate && r.date <= resolved.endDate
  );
  let periodPresent = 0;
  let periodTotal = 0;
  filteredRegs.forEach((reg) => {
    periodPresent += (reg.summary?.present || 0) + (reg.summary?.late || 0);
    periodTotal += reg.summary?.total || 0;
  });
  const overallAttendancePct =
    periodTotal > 0 ? Math.round((periodPresent / periodTotal) * 100) : 0;

  const allowedMonthSet = new Set(resolved.monthKeys);
  const periodPayments = feePayments.filter((p) => {
    if (p.month && allowedMonthSet.has(p.month)) return true;
    if (p.paymentDate && p.paymentDate >= resolved.startDate && p.paymentDate <= resolved.endDate) {
      return true;
    }
    return false;
  });
  const totalFeeCollected = periodPayments.reduce(
    (sum, p) => sum + (Number(p.paidAmount) || 0),
    0
  );

  // Class Fee Defaulters reflects target end month (or current month if in range)
  const targetDefaulterMonth =
    resolved.monthKeys[resolved.monthKeys.length - 1] || currentMonthKey;
  const classFeeDefaulters = computeClassFeeDefaulters({
    classes,
    students: activeStudents,
    feeStructures,
    feePayments,
    feeConcessions,
    targetMonthKey: targetDefaulterMonth,
  });
  const totalFeePending = classFeeDefaulters.reduce((sum, d) => sum + d.pendingAmount, 0);
  const feeDefaultersCount = classFeeDefaulters.reduce((sum, d) => sum + d.defaultersCount, 0);
  const totalExpected = totalFeeCollected + totalFeePending;
  const collectionRatePct =
    totalExpected > 0 ? Math.round((totalFeeCollected / totalExpected) * 100) : 100;

  const newAdmissionsInPeriod = students.filter(
    (s) =>
      s.admissionDate &&
      s.admissionDate >= resolved.startDate &&
      s.admissionDate <= resolved.endDate
  ).length;

  return {
    monthlySeries,
    genderBreakdown,
    classFeeDefaulters,
    kpis: {
      totalStudents: students.length,
      activeStudents: activeCount,
      totalTeachers: teachers.length,
      totalClasses: classes.length,
      overallAttendancePct,
      totalFeeCollected,
      totalFeePending,
      feeDefaultersCount,
      collectionRatePct,
      newAdmissionsInPeriod,
    },
  };
}

export function buildSchoolAnalyticsSnapshot(params: {
  school: School;
  classes: ClassSection[];
  students: Student[];
  teachers: TeacherInfo[];
  feeStructures: ClassFeeStructure[];
  feePayments: FeePayment[];
  feeConcessions: FeeConcessionRule[];
  attendanceRegisters: Record<string, DailyClassAttendance>;
  homeworkItems?: HomeworkItem[];
  granularity: 'daily' | 'monthly';
  refDate?: Date;
}): SchoolAnalyticsSnapshot {
  const {
    school,
    classes,
    students,
    teachers,
    feeStructures,
    feePayments,
    feeConcessions,
    attendanceRegisters,
    homeworkItems = [],
    granularity,
    refDate = new Date(),
  } = params;

  const monthKey = toMonthKey(refDate);
  const dayKey = toIsoDate(refDate);
  const periodKey = granularity === 'daily' ? dayKey : monthKey;
  const id = `${granularity}_${periodKey}`;
  const activeStudents = students.filter((s) => s.status === 'active');

  const maleCount = activeStudents.filter((s) => s.gender === 'Male').length;
  const femaleCount = activeStudents.filter((s) => s.gender === 'Female').length;

  const matchingRegs = Object.values(attendanceRegisters || {}).filter((r) =>
    granularity === 'daily' ? r.date === dayKey : (r.date || '').startsWith(monthKey)
  );
  let attPresent = 0;
  let attTotal = 0;
  matchingRegs.forEach((reg) => {
    attPresent += (reg.summary?.present || 0) + (reg.summary?.late || 0);
    attTotal += reg.summary?.total || 0;
  });
  const attendancePct = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : 0;

  const monthPayments = feePayments.filter((p) => p.month === monthKey);
  const feeCollected = monthPayments.reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
  const classFeeBreakdown = computeClassFeeDefaulters({
    classes,
    students: activeStudents,
    feeStructures,
    feePayments,
    feeConcessions,
    targetMonthKey: monthKey,
  });
  const feePending = classFeeBreakdown.reduce((s, d) => s + d.pendingAmount, 0);
  const feeDefaultersCount = classFeeBreakdown.reduce((s, d) => s + d.defaultersCount, 0);

  const newAdmissionsCount = students.filter(
    (s) => s.admissionDate && s.admissionDate.startsWith(monthKey)
  ).length;

  const activeHomeworkCount = homeworkItems.filter(
    (h) => (h.status || 'active') === 'active'
  ).length;

  const classAttendanceBreakdown = classes.map((cls) => {
    const classStudents = activeStudents.filter((s) => s.classId === cls.id).length;
    const classRegs = matchingRegs.filter((r) => r.classId === cls.id);
    let cPresent = 0;
    let cTotal = 0;
    classRegs.forEach((reg) => {
      cPresent += (reg.summary?.present || 0) + (reg.summary?.late || 0);
      cTotal += reg.summary?.total || 0;
    });
    const classHw = homeworkItems.filter((h) => h.classId === cls.id);
    return {
      classId: cls.id,
      classLabel: `${cls.grade}${cls.section ? ` - ${cls.section}` : ''}`,
      studentCount: classStudents,
      attendancePct: cTotal > 0 ? Math.round((cPresent / cTotal) * 100) : 0,
      totalHomework: classHw.length,
      activeHomework: classHw.filter((h) => (h.status || 'active') === 'active').length,
    };
  });

  return {
    id,
    schoolId: school.id,
    schoolName: school.name,
    granularity,
    periodKey,
    periodLabel: granularity === 'daily' ? dayKey : formatMonthLabel(monthKey),
    totalStudents: students.length,
    activeStudents: activeStudents.length,
    totalTeachers: teachers.length,
    totalClasses: classes.length,
    maleCount,
    femaleCount,
    attendancePct,
    attendanceDaysMarked: matchingRegs.length,
    feeCollected,
    feePending,
    feeDefaultersCount,
    newAdmissionsCount,
    totalHomeworkCount: homeworkItems.length,
    activeHomeworkCount,
    classFeeBreakdown,
    classAttendanceBreakdown,
    updatedAt: new Date().toISOString(),
  };
}

export function assertSnapshotContainsNoPii(value: unknown, path = 'snapshot'): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertSnapshotContainsNoPii(item, `${path}[${idx}]`));
    return;
  }
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (BANNED_PII_SNAPSHOT_KEYS.has(key.toLowerCase())) {
      throw new Error(`Security violation: PII field "${key}" detected at ${path}.${key}`);
    }
    assertSnapshotContainsNoPii(val, `${path}.${key}`);
  }
}

export function buildTeacherClassAnalytics(params: {
  assignedClasses: ClassSection[];
  students: Student[];
  attendanceRegisters: Record<string, DailyClassAttendance>;
  homeworkItems: HomeworkItem[];
  dateRange: AnalyticsDateRangeFilter;
}): {
  classSummaries: AnalyticsClassSummaryItem[];
  overallAttendancePct: number;
  totalAssignedStudents: number;
  totalHomeworkAssigned: number;
  homeworkCompletionPct: number;
} {
  const { assignedClasses, students, attendanceRegisters, homeworkItems, dateRange } = params;
  const resolved = resolveAnalyticsDateRange(
    dateRange.preset,
    dateRange.startDate,
    dateRange.endDate
  );

  if (assignedClasses.length === 0) {
    return {
      classSummaries: [],
      overallAttendancePct: 0,
      totalAssignedStudents: 0,
      totalHomeworkAssigned: 0,
      homeworkCompletionPct: 0,
    };
  }

  const todayIso = toIsoDate(new Date());
  const regsList = Object.values(attendanceRegisters || {}).filter(
    (r) => r.date >= resolved.startDate && r.date <= resolved.endDate
  );

  let totalPresentAll = 0;
  let totalMarkedAll = 0;
  let totalStudentsAll = 0;
  let totalHwAll = 0;
  let totalCompletedHwAll = 0;

  const classSummaries: AnalyticsClassSummaryItem[] = assignedClasses.map((cls) => {
    const classStudents = students.filter(
      (s) => s.classId === cls.id && s.status === 'active'
    );
    const studentCount = classStudents.length || cls.totalStudents || 0;
    totalStudentsAll += studentCount;

    const classRegs = regsList.filter((r) => r.classId === cls.id);
    let cPresent = 0;
    let cTotal = 0;
    classRegs.forEach((r) => {
      cPresent += (r.summary?.present || 0) + (r.summary?.late || 0);
      cTotal += r.summary?.total || 0;
    });
    totalPresentAll += cPresent;
    totalMarkedAll += cTotal;

    const classHomework = homeworkItems.filter(
      (h) =>
        h.classId === cls.id &&
        (!h.assignedDate ||
          (h.assignedDate >= resolved.startDate && h.assignedDate <= resolved.endDate))
    );
    const completedHomework = classHomework.filter(
      (h) => h.status === 'archived' || (h.dueDate && h.dueDate < todayIso)
    ).length;
    const activeHomework = classHomework.length - completedHomework;
    const homeworkCompletionPct =
      classHomework.length > 0
        ? Math.round((completedHomework / classHomework.length) * 100)
        : 0;

    totalHwAll += classHomework.length;
    totalCompletedHwAll += completedHomework;

    return {
      classId: cls.id,
      classLabel: `${cls.grade}${cls.section ? ` - ${cls.section}` : ''}`,
      studentCount,
      attendancePct: cTotal > 0 ? Math.round((cPresent / cTotal) * 100) : 0,
      daysMarked: classRegs.length,
      totalHomework: classHomework.length,
      activeHomework,
      completedHomework,
      homeworkCompletionPct,
    };
  });

  return {
    classSummaries,
    overallAttendancePct:
      totalMarkedAll > 0 ? Math.round((totalPresentAll / totalMarkedAll) * 100) : 0,
    totalAssignedStudents: totalStudentsAll,
    totalHomeworkAssigned: totalHwAll,
    homeworkCompletionPct:
      totalHwAll > 0 ? Math.round((totalCompletedHwAll / totalHwAll) * 100) : 0,
  };
}

export function aggregateSuperAdminAnalytics(params: {
  registeredSchools: School[];
  snapshotsBySchool: Record<string, SchoolAnalyticsSnapshot[]>;
  selectedSchoolId: string; // 'ALL' or specific schoolId
  dateRange: AnalyticsDateRangeFilter;
  refDate?: Date;
}): {
  scopeLabel: string;
  schoolsCount: number;
  activeSchoolsCount: number;
  totalStudents: number;
  totalTeachers: number;
  totalClasses: number;
  totalRevenue: number;
  totalPendingFees: number;
  averageAttendancePct: number;
  monthlySeries: AnalyticsMonthlyMetric[];
  genderBreakdown: AnalyticsGenderMetric[];
  feeDefaultersBreakdown: AnalyticsClassFeeDefaulter[];
  schoolSnapshotsSummary: Array<{
    schoolId: string;
    schoolName: string;
    district: string;
    totalStudents: number;
    totalTeachers: number;
    attendancePct: number;
    feeCollected: number;
    feePending: number;
    defaultersCount: number;
    updatedAt?: string;
  }>;
} {
  const {
    registeredSchools,
    snapshotsBySchool,
    selectedSchoolId,
    dateRange,
    refDate = new Date(),
  } = params;

  const targetSchools =
    selectedSchoolId && selectedSchoolId !== 'ALL'
      ? registeredSchools.filter((s) => s.id === selectedSchoolId)
      : registeredSchools;

  const resolved = resolveAnalyticsDateRange(
    dateRange.preset,
    dateRange.startDate,
    dateRange.endDate,
    refDate
  );
  const currentMonthKey = toMonthKey(refDate);
  const allowedMonthSet = new Set(resolved.monthKeys);

  let totalStudents = 0;
  let totalTeachers = 0;
  let totalClasses = 0;
  let totalRevenue = 0;
  let totalPendingFees = 0;
  let weightedAttNumerator = 0;
  let weightedAttDenominator = 0;
  let maleTotal = 0;
  let femaleTotal = 0;

  const defaulterBars: AnalyticsClassFeeDefaulter[] = [];
  const schoolSnapshotsSummary: Array<{
    schoolId: string;
    schoolName: string;
    district: string;
    totalStudents: number;
    totalTeachers: number;
    attendancePct: number;
    feeCollected: number;
    feePending: number;
    defaultersCount: number;
    updatedAt?: string;
  }> = [];

  const monthAggregator = new Map<
    string,
    {
      attNumerator: number;
      attDenominator: number;
      attDays: number;
      feeCollected: number;
      feePending: number;
      totalStudents: number;
      newAdmissions: number;
    }
  >();
  resolved.trendMonthKeys.forEach((mk) => {
    monthAggregator.set(mk, {
      attNumerator: 0,
      attDenominator: 0,
      attDays: 0,
      feeCollected: 0,
      feePending: 0,
      totalStudents: 0,
      newAdmissions: 0,
    });
  });

  targetSchools.forEach((school) => {
    const schoolSnaps = [...(snapshotsBySchool[school.id] || [])].sort((a, b) =>
      (b.updatedAt || '').localeCompare(a.updatedAt || '')
    );
    const monthlySnaps = schoolSnaps.filter((s) => s.granularity === 'monthly');
    const latestSnap =
      monthlySnaps.find((s) => s.periodKey === currentMonthKey) ||
      schoolSnaps[0] ||
      null;

    const stuCount = latestSnap?.activeStudents ?? school.analytics?.totalStudents ?? 0;
    const teachCount = latestSnap?.totalTeachers ?? school.analytics?.totalTeachers ?? 0;
    const clsCount = latestSnap?.totalClasses ?? school.analytics?.totalClasses ?? 0;
    const attPct = latestSnap?.attendancePct ?? school.analytics?.todayAttendancePct ?? 0;

    // Sum fee revenue across snapshots in selected months, falling back to school.analytics.totalRevenue
    const matchingMonthSnaps = monthlySnaps.filter((s) => allowedMonthSet.has(s.periodKey));
    const schoolPeriodRevenue =
      matchingMonthSnaps.length > 0
        ? matchingMonthSnaps.reduce((s, item) => s + (item.feeCollected || 0), 0)
        : school.analytics?.totalRevenue || 0;

    const schoolPending = latestSnap?.feePending || 0;
    const schoolDefaulters = latestSnap?.feeDefaultersCount || 0;

    totalStudents += stuCount;
    totalTeachers += teachCount;
    totalClasses += clsCount;
    totalRevenue += schoolPeriodRevenue;
    totalPendingFees += schoolPending;

    if (attPct > 0 || stuCount > 0) {
      const weight = Math.max(1, stuCount);
      weightedAttNumerator += attPct * weight;
      weightedAttDenominator += weight;
    }

    maleTotal += latestSnap?.maleCount || 0;
    femaleTotal += latestSnap?.femaleCount || 0;

    if (selectedSchoolId !== 'ALL' && latestSnap?.classFeeBreakdown?.length) {
      latestSnap.classFeeBreakdown.forEach((cRow) => {
        defaulterBars.push(cRow);
      });
    } else if (schoolPending > 0 || stuCount > 0) {
      defaulterBars.push({
        classId: school.id,
        classLabel: school.name.length > 22 ? `${school.name.slice(0, 20)}...` : school.name,
        studentCount: stuCount,
        defaultersCount: schoolDefaulters,
        pendingAmount: schoolPending,
        collectedAmount: schoolPeriodRevenue,
      });
    }

    schoolSnapshotsSummary.push({
      schoolId: school.id,
      schoolName: school.name,
      district: school.district,
      totalStudents: stuCount,
      totalTeachers: teachCount,
      attendancePct: attPct,
      feeCollected: schoolPeriodRevenue,
      feePending: schoolPending,
      defaultersCount: schoolDefaulters,
      updatedAt: latestSnap?.updatedAt || school.analytics?.updatedAt,
    });

    resolved.trendMonthKeys.forEach((mk) => {
      const agg = monthAggregator.get(mk)!;
      const snapForMonth = monthlySnaps.find((s) => s.periodKey === mk);
      if (snapForMonth) {
        const w = Math.max(1, snapForMonth.activeStudents || stuCount || 1);
        agg.attNumerator += (snapForMonth.attendancePct || 0) * w;
        agg.attDenominator += w;
        agg.attDays += snapForMonth.attendanceDaysMarked || 0;
        agg.feeCollected += snapForMonth.feeCollected || 0;
        agg.feePending += snapForMonth.feePending || 0;
        agg.totalStudents += snapForMonth.activeStudents || 0;
        agg.newAdmissions += snapForMonth.newAdmissionsCount || 0;
      } else if (mk === currentMonthKey) {
        const w = Math.max(1, stuCount || 1);
        agg.attNumerator += attPct * w;
        agg.attDenominator += w;
        agg.feeCollected += school.analytics?.totalRevenue || 0;
        agg.feePending += schoolPending;
        agg.totalStudents += stuCount;
      }
    });
  });

  const monthlySeries: AnalyticsMonthlyMetric[] = resolved.trendMonthKeys.map((mk) => {
    const agg = monthAggregator.get(mk)!;
    return {
      monthKey: mk,
      monthLabel: formatMonthLabel(mk),
      attendancePct:
        agg.attDenominator > 0 ? Math.round(agg.attNumerator / agg.attDenominator) : 0,
      markedAttendanceCount: agg.attDays,
      feeCollected: agg.feeCollected,
      feeExpected: agg.feeCollected + agg.feePending,
      feePending: agg.feePending,
      totalStudents: agg.totalStudents,
      newAdmissions: agg.newAdmissions,
    };
  });

  const genderTotal = maleTotal + femaleTotal;
  const genderBreakdown: AnalyticsGenderMetric[] = [
    {
      name: 'Male',
      value: maleTotal,
      percentage: genderTotal > 0 ? Math.round((maleTotal / genderTotal) * 100) : 0,
    },
    {
      name: 'Female',
      value: femaleTotal,
      percentage: genderTotal > 0 ? Math.round((femaleTotal / genderTotal) * 100) : 0,
    },
  ];

  const scopeLabel =
    selectedSchoolId !== 'ALL' && targetSchools[0]
      ? targetSchools[0].name
      : 'All Schools (Platform Aggregate)';

  return {
    scopeLabel,
    schoolsCount: targetSchools.length,
    activeSchoolsCount: targetSchools.filter((s) => s.status === 'active').length,
    totalStudents,
    totalTeachers,
    totalClasses,
    totalRevenue,
    totalPendingFees,
    averageAttendancePct:
      weightedAttDenominator > 0
        ? Math.round(weightedAttNumerator / weightedAttDenominator)
        : 0,
    monthlySeries,
    genderBreakdown,
    feeDefaultersBreakdown: defaulterBars
      .filter((r) => r.pendingAmount > 0 || selectedSchoolId === 'ALL')
      .sort((a, b) => b.pendingAmount - a.pendingAmount)
      .slice(0, 12),
    schoolSnapshotsSummary: schoolSnapshotsSummary.sort(
      (a, b) => b.totalStudents - a.totalStudents
    ),
  };
}

// =========================================================================
// Custom Report Builder (Admin Only) — Columns, Filtering, CSV & PDF Export
// =========================================================================

export const CUSTOM_REPORT_COLUMNS: Record<CustomReportDataType, CustomReportColumnDef[]> = {
  students: [
    { key: 'fullName', label: 'Student Name', defaultSelected: true },
    { key: 'fatherName', label: 'Father Name', defaultSelected: true },
    { key: 'grNumber', label: 'GR Number', defaultSelected: true },
    { key: 'classLabel', label: 'Class', defaultSelected: true },
    { key: 'gender', label: 'Gender', defaultSelected: false },
    { key: 'feeStatus', label: 'Fee Status', defaultSelected: true },
    { key: 'pendingFeePkr', label: 'Pending Fee (PKR)', defaultSelected: true },
    { key: 'attendancePct', label: 'Attendance %', defaultSelected: true },
    { key: 'guardianPhone', label: 'Guardian Phone', defaultSelected: false },
    { key: 'admissionDate', label: 'Admission Date', defaultSelected: false },
    { key: 'status', label: 'Enrollment Status', defaultSelected: false },
  ],
  fees: [
    { key: 'studentName', label: 'Student Name', defaultSelected: true },
    { key: 'grNumber', label: 'GR Number', defaultSelected: true },
    { key: 'classLabel', label: 'Class', defaultSelected: true },
    { key: 'monthLabel', label: 'Month', defaultSelected: true },
    { key: 'netAmount', label: 'Net Fee (PKR)', defaultSelected: true },
    { key: 'paidAmount', label: 'Paid (PKR)', defaultSelected: true },
    { key: 'pendingBalance', label: 'Pending (PKR)', defaultSelected: true },
    { key: 'status', label: 'Fee Status', defaultSelected: true },
    { key: 'paymentMethod', label: 'Method', defaultSelected: false },
    { key: 'receiptNumber', label: 'Receipt #', defaultSelected: false },
    { key: 'paymentDate', label: 'Payment Date', defaultSelected: false },
  ],
  attendance: [
    { key: 'date', label: 'Date', defaultSelected: true },
    { key: 'classLabel', label: 'Class', defaultSelected: true },
    { key: 'studentName', label: 'Student Name', defaultSelected: true },
    { key: 'grNumber', label: 'GR Number', defaultSelected: true },
    { key: 'dayStatus', label: 'Day Status', defaultSelected: true },
    { key: 'overallAttendancePct', label: 'Overall Attendance %', defaultSelected: true },
    { key: 'markedByName', label: 'Marked By', defaultSelected: false },
  ],
  exams: [
    { key: 'examTitle', label: 'Exam Title', defaultSelected: true },
    { key: 'termType', label: 'Term', defaultSelected: false },
    { key: 'studentName', label: 'Student Name', defaultSelected: true },
    { key: 'grNumber', label: 'GR Number', defaultSelected: true },
    { key: 'classLabel', label: 'Class', defaultSelected: true },
    { key: 'totalObtained', label: 'Obtained Marks', defaultSelected: true },
    { key: 'totalMax', label: 'Max Marks', defaultSelected: true },
    { key: 'percentage', label: 'Percentage %', defaultSelected: true },
    { key: 'overallGrade', label: 'Grade', defaultSelected: true },
    { key: 'resultStatus', label: 'Result Status', defaultSelected: true },
  ],
};

export function createDefaultCustomReportFilter(): CustomReportFilterState {
  return {
    classId: 'ALL',
    grade: 'ALL',
    feeStatus: 'ALL',
    attendanceBelowPct: null,
    gender: 'ALL',
    examId: 'ALL',
    resultStatus: 'ALL',
  };
}

export function buildCustomReportDataset(params: {
  dataType: CustomReportDataType;
  selectedColumnKeys: string[];
  filters: CustomReportFilterState;
  classes: ClassSection[];
  students: Student[];
  feeStructures: ClassFeeStructure[];
  feePayments: FeePayment[];
  feeConcessions: FeeConcessionRule[];
  attendanceRegisters: Record<string, DailyClassAttendance>;
  exams: Exam[];
  examMarks: StudentExamMarks[];
  targetMonthKey?: string;
}): {
  columns: CustomReportColumnDef[];
  rows: Array<Record<string, string | number>>;
} {
  const {
    dataType,
    selectedColumnKeys,
    filters,
    classes,
    students,
    feeStructures,
    feePayments,
    feeConcessions,
    attendanceRegisters,
    exams,
    examMarks,
    targetMonthKey = toMonthKey(new Date()),
  } = params;

  const columnDefs = CUSTOM_REPORT_COLUMNS[dataType];
  const selectedCols = columnDefs.filter((c) => selectedColumnKeys.includes(c.key));
  const effectiveCols = selectedCols.length > 0 ? selectedCols : columnDefs.filter((c) => c.defaultSelected);

  const classMap = new Map(classes.map((c) => [c.id, c]));
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const examMap = new Map(exams.map((e) => [e.id, e]));

  const attendanceCache = new Map<string, number>();
  const getStudentAttPct = (studentId: string): number => {
    if (!attendanceCache.has(studentId)) {
      attendanceCache.set(
        studentId,
        computeStudentAttendanceStats(
          studentId,
          attendanceRegisters,
          filters.dateFrom,
          filters.dateTo
        ).attendancePct
      );
    }
    return attendanceCache.get(studentId)!;
  };

  const matchesClassOrGrade = (classId?: string, grade?: string) => {
    if (filters.classId !== 'ALL' && classId !== filters.classId) return false;
    if (filters.grade !== 'ALL') {
      const clsGrade = grade || (classId ? classMap.get(classId)?.grade : '') || '';
      if (clsGrade !== filters.grade) return false;
    }
    return true;
  };

  const matchesFeeStatus = (status: 'paid' | 'partial' | 'pending' | 'unpaid') => {
    if (filters.feeStatus === 'ALL') return true;
    if (filters.feeStatus === 'pending') {
      return status === 'pending' || status === 'partial' || status === 'unpaid';
    }
    if (filters.feeStatus === 'unpaid') {
      return status === 'pending' || status === 'unpaid';
    }
    return status === filters.feeStatus;
  };

  const rawRecords: Array<Record<string, string | number>> = [];

  if (dataType === 'students') {
    students.forEach((stu) => {
      const cls = classMap.get(stu.classId);
      const grade = stu.grade || cls?.grade || '';
      const section = stu.section || cls?.section || '';
      if (!matchesClassOrGrade(stu.classId, grade)) return;
      if (filters.gender !== 'ALL' && stu.gender !== filters.gender) return;

      const feeInfo = computeStudentMonthFeeStatus({
        student: stu,
        monthKey: targetMonthKey,
        feeStructures,
        feePayments,
        feeConcessions,
      });
      if (!matchesFeeStatus(feeInfo.status)) return;

      const attPct = getStudentAttPct(stu.id);
      if (filters.attendanceBelowPct !== null && attPct >= filters.attendanceBelowPct) {
        return;
      }

      rawRecords.push({
        fullName: stu.fullName,
        fatherName: stu.fatherName || '',
        grNumber: stu.grNumber,
        classLabel: `${grade}${section ? ` - ${section}` : ''}`,
        gender: stu.gender,
        feeStatus: feeInfo.status === 'paid' ? 'Paid' : feeInfo.status === 'partial' ? 'Partial' : 'Pending',
        pendingFeePkr: feeInfo.pendingAmount,
        attendancePct: `${attPct}%`,
        guardianPhone: stu.guardianPhone || '',
        admissionDate: stu.admissionDate || '',
        status: stu.status || 'active',
      });
    });
  } else if (dataType === 'fees') {
    const activeStuIds = new Set<string>();
    feePayments.forEach((p) => {
      if (!matchesClassOrGrade(p.classId, p.grade)) return;
      if (!matchesFeeStatus(p.status)) return;
      if (filters.dateFrom && p.paymentDate && p.paymentDate < filters.dateFrom) return;
      if (filters.dateTo && p.paymentDate && p.paymentDate > filters.dateTo) return;

      const stu = studentMap.get(p.studentId);
      if (filters.gender !== 'ALL' && stu && stu.gender !== filters.gender) return;
      const attPct = getStudentAttPct(p.studentId);
      if (filters.attendanceBelowPct !== null && attPct >= filters.attendanceBelowPct) return;

      activeStuIds.add(`${p.studentId}__${p.month}`);
      const pendingBal = p.pendingBalance ?? Math.max(0, (Number(p.netAmount) || 0) - (Number(p.paidAmount) || 0));

      rawRecords.push({
        studentName: p.studentName,
        grNumber: p.grNumber,
        classLabel: `${p.grade}${p.section ? ` - ${p.section}` : ''}`,
        monthLabel: p.monthLabel || p.month,
        netAmount: Number(p.netAmount) || 0,
        paidAmount: Number(p.paidAmount) || 0,
        pendingBalance: pendingBal,
        status: p.status === 'paid' ? 'Paid' : p.status === 'partial' ? 'Partial' : 'Pending',
        paymentMethod: p.paymentMethod || '-',
        receiptNumber: p.receiptNumber || '-',
        paymentDate: p.paymentDate || '-',
      });
    });

    // Include active students without a paid receipt for targetMonthKey when feeStatus is ALL or pending/unpaid
    if (filters.feeStatus === 'ALL' || filters.feeStatus === 'pending' || filters.feeStatus === 'unpaid') {
      students
        .filter((s) => s.status === 'active')
        .forEach((stu) => {
          if (activeStuIds.has(`${stu.id}__${targetMonthKey}`)) return;
          const cls = classMap.get(stu.classId);
          const grade = stu.grade || cls?.grade || '';
          const section = stu.section || cls?.section || '';
          if (!matchesClassOrGrade(stu.classId, grade)) return;
          if (filters.gender !== 'ALL' && stu.gender !== filters.gender) return;
          const attPct = getStudentAttPct(stu.id);
          if (filters.attendanceBelowPct !== null && attPct >= filters.attendanceBelowPct) return;

          const feeInfo = computeStudentMonthFeeStatus({
            student: stu,
            monthKey: targetMonthKey,
            feeStructures,
            feePayments,
            feeConcessions,
          });
          if (!matchesFeeStatus(feeInfo.status)) return;

          rawRecords.push({
            studentName: stu.fullName,
            grNumber: stu.grNumber,
            classLabel: `${grade}${section ? ` - ${section}` : ''}`,
            monthLabel: formatMonthLabel(targetMonthKey),
            netAmount: feeInfo.netExpected,
            paidAmount: feeInfo.paidAmount,
            pendingBalance: feeInfo.pendingAmount,
            status: 'Pending',
            paymentMethod: '-',
            receiptNumber: '-',
            paymentDate: '-',
          });
        });
    }
  } else if (dataType === 'attendance') {
    const registers = Object.values(attendanceRegisters || {}).sort((a, b) =>
      (b.date || '').localeCompare(a.date || '')
    );
    registers.forEach((reg) => {
      if (!matchesClassOrGrade(reg.classId, reg.grade)) return;
      if (filters.dateFrom && reg.date < filters.dateFrom) return;
      if (filters.dateTo && reg.date > filters.dateTo) return;

      Object.entries(reg.records || {}).forEach(([studentId, rec]) => {
        const stu = studentMap.get(studentId);
        if (!stu) return;
        if (filters.gender !== 'ALL' && stu.gender !== filters.gender) return;

        const attPct = getStudentAttPct(studentId);
        if (filters.attendanceBelowPct !== null && attPct >= filters.attendanceBelowPct) {
          return;
        }

        rawRecords.push({
          date: reg.date,
          classLabel: `${reg.grade}${reg.section ? ` - ${reg.section}` : ''}`,
          studentName: stu.fullName,
          grNumber: stu.grNumber,
          dayStatus: rec.status.toUpperCase(),
          overallAttendancePct: `${attPct}%`,
          markedByName: reg.markedByName || 'Teacher',
        });
      });
    });
  } else if (dataType === 'exams') {
    examMarks.forEach((m) => {
      if (filters.examId !== 'ALL' && m.examId !== filters.examId) return;
      if (filters.resultStatus !== 'ALL' && m.resultStatus !== filters.resultStatus) return;
      if (!matchesClassOrGrade(m.classId, m.grade)) return;

      const stu = studentMap.get(m.studentId);
      if (filters.gender !== 'ALL' && stu && stu.gender !== filters.gender) return;
      const attPct = getStudentAttPct(m.studentId);
      if (filters.attendanceBelowPct !== null && attPct >= filters.attendanceBelowPct) return;

      const exam = examMap.get(m.examId);
      rawRecords.push({
        examTitle: exam?.title || m.examId,
        termType: exam?.termType || '-',
        studentName: m.studentName,
        grNumber: m.grNumber,
        classLabel: `${m.grade}${m.section ? ` - ${m.section}` : ''}`,
        totalObtained: m.totalObtained,
        totalMax: m.totalMax,
        percentage: `${m.percentage}%`,
        overallGrade: m.overallGrade,
        resultStatus: m.resultStatus,
      });
    });
  }

  const rows = rawRecords.map((rec) => {
    const projected: Record<string, string | number> = {};
    effectiveCols.forEach((col) => {
      projected[col.label] = rec[col.key] ?? '';
    });
    return projected;
  });

  return {
    columns: effectiveCols,
    rows,
  };
}

function sanitizeCsvValue(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function buildCustomReportCsvBlob(
  columns: CustomReportColumnDef[],
  rows: Array<Record<string, string | number>>
): Blob {
  const safeRows = rows.map((row) => {
    const out: Record<string, string> = {};
    columns.forEach((col) => {
      out[col.label] = sanitizeCsvValue(row[col.label]);
    });
    return out;
  });
  const csv = Papa.unparse(safeRows.length > 0 ? safeRows : [], {
    columns: columns.map((c) => c.label),
  });
  return new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
}

export function buildCustomReportPdfBlob(params: {
  schoolName: string;
  reportTitle: string;
  filterSummary: string;
  columns: CustomReportColumnDef[];
  rows: Array<Record<string, string | number>>;
}): Blob {
  const { schoolName, reportTitle, filterSummary, columns, rows } = params;
  const orientation = columns.length > 6 ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 10;
  const usableWidth = pageWidth - marginX * 2;

  const drawHeader = (pageNumber: number) => {
    pdf.setFillColor(127, 29, 29); // Deep Burgundy #7F1D1D
    pdf.rect(0, 0, pageWidth, 22, 'F');
    pdf.setTextColor(255, 253, 249);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.text(schoolName || 'PakEdu School Management Portal', marginX, 9.5);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.text(`${reportTitle}  |  Generated: ${new Date().toLocaleDateString()}  |  Page ${pageNumber}`, marginX, 16);

    pdf.setTextColor(87, 83, 78);
    pdf.setFontSize(8);
    pdf.text(`Filters: ${filterSummary || 'All Records'} (${rows.length} rows)`, marginX, 27);
  };

  let pageNumber = 1;
  drawHeader(pageNumber);

  const colCount = Math.max(1, columns.length);
  const colWidth = usableWidth / colCount;
  let y = 32;

  const drawTableHeader = () => {
    pdf.setFillColor(243, 239, 234); // #F3EFEA Warm Sand
    pdf.rect(marginX, y, usableWidth, 7.5, 'F');
    pdf.setTextColor(44, 18, 21);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    columns.forEach((col, idx) => {
      const maxChars = Math.max(6, Math.floor((colWidth - 2) / 1.7));
      const label = col.label.length > maxChars ? `${col.label.slice(0, maxChars - 1)}…` : col.label;
      pdf.text(label, marginX + idx * colWidth + 1.5, y + 5);
    });
    y += 7.5;
  };

  drawTableHeader();

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);

  if (rows.length === 0) {
    pdf.setTextColor(120, 113, 108);
    pdf.text('No records matched the selected filters.', marginX + 2, y + 7);
  } else {
    rows.forEach((row, rIdx) => {
      if (y + 7 > pageHeight - 12) {
        pdf.addPage();
        pageNumber += 1;
        drawHeader(pageNumber);
        y = 32;
        drawTableHeader();
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.5);
      }

      if (rIdx % 2 === 1) {
        pdf.setFillColor(250, 248, 245); // #FAF8F5 Warm Ivory
        pdf.rect(marginX, y, usableWidth, 6.5, 'F');
      }

      pdf.setTextColor(28, 25, 23);
      columns.forEach((col, idx) => {
        const raw = row[col.label] ?? '';
        const textVal = String(raw);
        const maxChars = Math.max(6, Math.floor((colWidth - 2) / 1.65));
        const clipped =
          textVal.length > maxChars ? `${textVal.slice(0, maxChars - 1)}…` : textVal;
        pdf.text(clipped, marginX + idx * colWidth + 1.5, y + 4.5);
      });
      y += 6.5;
    });
  }

  return pdf.output('blob');
}
