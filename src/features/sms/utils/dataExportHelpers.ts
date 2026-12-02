import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import type {
  BackupScheduleFrequency,
  BackupScheduleSettings,
  ClassSection,
  DailyClassAttendance,
  Exam,
  ExportDataType,
  ExportFileFormat,
  ExportHistoryRecord,
  ExportProgressState,
  FeeConcessionRule,
  FeePayment,
  ClassFeeStructure,
  School,
  Student,
  StudentExamMarks,
  TeacherInfo,
  UserRole,
} from '../types';
import { chunkArray, parseCsvText, parseWorkbookArrayBuffer } from './bulkImportHelpers';

export const EXPORT_LINK_EXPIRY_HOURS = 24;
export const EXPORT_BATCH_THRESHOLD = 500;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

export const EXPORT_TYPE_LABELS: Record<ExportDataType, string> = {
  students: 'Student List',
  teachers: 'Teacher List',
  fees: 'Fee Collection Report',
  attendance: 'Monthly Attendance Summary',
  exams: 'Exam Results',
  complete_backup: 'Complete School Backup (ZIP)',
};

export interface SchoolExportDataset {
  school: School;
  classes: ClassSection[];
  students: Student[];
  teachers: TeacherInfo[];
  feeStructures?: ClassFeeStructure[];
  feePayments: FeePayment[];
  feeConcessions?: FeeConcessionRule[];
  attendanceRegisters: Record<string, DailyClassAttendance>;
  exams: Exam[];
  examMarks: StudentExamMarks[];
}

export function formatBytesLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function computeExportExpiryIso(createdAtIso: string, hours = EXPORT_LINK_EXPIRY_HOURS): string {
  const baseMs = Date.parse(createdAtIso);
  const start = Number.isFinite(baseMs) ? baseMs : Date.now();
  return new Date(start + hours * MS_PER_HOUR).toISOString();
}

export function isExportLinkExpired(record: Pick<ExportHistoryRecord, 'expiresAt'>, nowMs = Date.now()): boolean {
  const expMs = Date.parse(record.expiresAt || '');
  if (!Number.isFinite(expMs)) return true;
  return nowMs >= expMs;
}

export function getExportRemainingLabel(expiresAtIso: string, nowMs = Date.now()): string {
  const expMs = Date.parse(expiresAtIso || '');
  if (!Number.isFinite(expMs) || nowMs >= expMs) return 'Expired (24h limit reached)';
  const diffMs = expMs - nowMs;
  const hrs = Math.floor(diffMs / MS_PER_HOUR);
  const mins = Math.max(1, Math.floor((diffMs % MS_PER_HOUR) / 60_000));
  if (hrs <= 0) return `${mins}m left`;
  return `${hrs}h ${mins}m left`;
}

export function canUserExportOrDownload(params: {
  isSuperAdmin: boolean;
  isImpersonating: boolean;
  effectiveRole: UserRole;
  activeSchoolId?: string;
  recordSchoolId?: string;
}): boolean {
  const { isSuperAdmin, isImpersonating, effectiveRole, activeSchoolId, recordSchoolId } = params;
  // Super Admin can export/download for any school in support mode (unless actively impersonating)
  if (isSuperAdmin && !isImpersonating) {
    return true;
  }
  if (isImpersonating) {
    return false;
  }
  const isSchoolAdmin = effectiveRole === 'admin' || effectiveRole === 'principal';
  if (!isSchoolAdmin) {
    return false;
  }
  if (recordSchoolId && activeSchoolId && recordSchoolId !== activeSchoolId) {
    return false;
  }
  return true;
}

export function buildDefaultBackupScheduleSettings(schoolId: string, recipientEmail = ''): BackupScheduleSettings {
  return {
    id: 'config',
    schoolId,
    enabled: false,
    frequency: 'weekly',
    dayOfWeek: 1, // Monday
    dayOfMonth: 1,
    exportType: 'complete_backup',
    format: 'zip',
    recipientEmail,
  };
}

export function computeNextScheduledBackupIso(
  settings: Pick<BackupScheduleSettings, 'frequency' | 'dayOfWeek' | 'dayOfMonth'>,
  fromDate = new Date()
): string {
  const next = new Date(fromDate.getTime());
  next.setUTCHours(8, 0, 0, 0);
  if (settings.frequency === 'daily') {
    if (next.getTime() <= fromDate.getTime()) {
      next.setUTCDate(next.getUTCDate() + 1);
    }
    return next.toISOString();
  }
  if (settings.frequency === 'monthly') {
    const targetDay = Math.min(28, Math.max(1, Math.round(settings.dayOfMonth || 1)));
    next.setUTCDate(targetDay);
    if (next.getTime() <= fromDate.getTime()) {
      next.setUTCMonth(next.getUTCMonth() + 1);
      next.setUTCDate(targetDay);
    }
    return next.toISOString();
  }
  // weekly
  const targetDow = Math.min(6, Math.max(0, Math.round(settings.dayOfWeek ?? 1)));
  const currentDow = next.getUTCDay();
  let deltaDays = (targetDow - currentDow + 7) % 7;
  if (deltaDays === 0 && next.getTime() <= fromDate.getTime()) {
    deltaDays = 7;
  }
  next.setUTCDate(next.getUTCDate() + deltaDays);
  return next.toISOString();
}

export async function processRowsInBatches<TIn, TOut>(
  items: TIn[],
  mapper: (item: TIn, index: number) => TOut,
  stageLabel: string,
  onProgress?: (progress: ExportProgressState) => void
): Promise<TOut[]> {
  if (items.length < EXPORT_BATCH_THRESHOLD) {
    const result = items.map(mapper);
    onProgress?.({
      processed: items.length,
      total: items.length,
      stage: stageLabel,
      percent: 100,
    });
    return result;
  }

  const chunks = chunkArray(items, EXPORT_BATCH_THRESHOLD);
  const output: TOut[] = [];
  let offset = 0;

  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    for (let j = 0; j < chunk.length; j += 1) {
      output.push(mapper(chunk[j], offset + j));
    }
    offset += chunk.length;
    onProgress?.({
      processed: offset,
      total: items.length,
      stage: stageLabel,
      percent: Math.round((offset / items.length) * 100),
    });
    if (i < chunks.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  return output;
}

// =========================================================================
// 1. Student List Export Builder (Primary Priority)
// =========================================================================
export function buildStudentExportRows(
  students: Student[],
  classes: ClassSection[]
): Array<Record<string, any>> {
  const classMap = new Map(classes.map((c) => [c.id, c]));
  return students.map((s) => {
    const cls = classMap.get(s.classId);
    return {
      'Student ID': s.id,
      'GR Number': s.grNumber,
      'Full Name': s.fullName,
      'Father Name': s.fatherName,
      Gender: s.gender,
      'Date of Birth': s.dob || '',
      'Admission Date': s.admissionDate || '',
      'Class ID': s.classId,
      Grade: s.grade || cls?.grade || '',
      Section: s.section || cls?.section || '',
      'Guardian Phone': s.guardianPhone || '',
      'B-Form Number': s.bFormNumber || '',
      Address: s.address || '',
      Status: s.status || 'active',
      'Concession Title': s.concessionTitle || '',
      'Concession Type': s.concessionType || '',
      'Concession Value': s.concessionValue ?? '',
      'Advance Balance (PKR)': s.advanceBalance ?? 0,
      'Parent Email': s.parentEmail || '',
      'Parent Invite Code': s.parentInviteCode || '',
      'Student Email': s.studentEmail || '',
      'Student Invite Code': s.studentInviteCode || '',
    };
  });
}

// =========================================================================
// 2. Teacher List Export Builder
// =========================================================================
export function buildTeacherExportRows(
  teachers: TeacherInfo[],
  classes: ClassSection[]
): Array<Record<string, any>> {
  const classMap = new Map(classes.map((c) => [c.id, `${c.grade} - ${c.section}`]));
  return teachers.map((t) => {
    const assignedLabels = (t.assignedClasses || [])
      .map((cid) => classMap.get(cid) || cid)
      .join(', ');
    return {
      'Teacher ID': t.id,
      'Full Name': t.name,
      'Father Name': t.fatherName || '',
      Designation: t.designation || '',
      Email: t.email || '',
      Phone: t.phone || '',
      CNIC: t.cnic || '',
      'Joining Date': t.joiningDate || '',
      Status: t.status || 'active',
      'Admission Incharge': t.isAdmissionIncharge ? 'Yes' : 'No',
      'Assigned Class IDs': (t.assignedClasses || []).join(', '),
      'Assigned Classes': assignedLabels,
    };
  });
}

// =========================================================================
// 3. Fee Collection Report Export Builder
// =========================================================================
export function buildFeeExportRows(
  feePayments: FeePayment[],
  classes: ClassSection[],
  monthFilter?: string
): Array<Record<string, any>> {
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const filtered =
    monthFilter && monthFilter !== 'all'
      ? feePayments.filter((p) => p.month === monthFilter)
      : feePayments;

  return filtered.map((p) => {
    const cls = classMap.get(p.classId);
    return {
      'Payment ID': p.id,
      'Receipt Number': p.receiptNumber || '',
      'GR Number': p.grNumber || '',
      'Student Name': p.studentName || '',
      Grade: p.grade || cls?.grade || '',
      Section: p.section || cls?.section || '',
      'Academic Year': p.academicYear || '',
      Month: p.month || '',
      'Month Label': p.monthLabel || '',
      'Base Fee (PKR)': p.baseAmount ?? 0,
      'Custom Charges (PKR)': p.customChargesAmount ?? 0,
      'Discount (PKR)': p.discount ?? 0,
      'Concession Title': p.concessionTitle || '',
      'Net Payable (PKR)': p.netAmount ?? 0,
      'Paid Amount (PKR)': p.paidAmount ?? 0,
      'Pending Balance (PKR)': p.pendingBalance ?? 0,
      'Advance Used (PKR)': p.advanceUsed ?? 0,
      'Advance Generated (PKR)': p.advanceGenerated ?? 0,
      Status: p.status,
      'Payment Method': p.paymentMethod || '',
      'Payment Date': p.paymentDate || '',
      'Recorded By': p.recordedByName || '',
      Notes: p.notes || '',
    };
  });
}

// =========================================================================
// 4. Monthly Attendance Report Export Builder
// =========================================================================
export function buildAttendanceExportRows(
  attendanceRegisters: Record<string, DailyClassAttendance>,
  students: Student[],
  classes: ClassSection[],
  monthFilter?: string
): Array<Record<string, any>> {
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const registers = Object.values(attendanceRegisters || {}).filter((reg) => {
    if (!reg || !reg.date) return false;
    if (monthFilter && monthFilter !== 'all') {
      return reg.date.startsWith(monthFilter);
    }
    return true;
  });

  const statsByStudent = new Map<
    string,
    { present: number; absent: number; leave: number; late: number; total: number }
  >();

  registers.forEach((reg) => {
    Object.entries(reg.records || {}).forEach(([studentId, rec]) => {
      const current = statsByStudent.get(studentId) || {
        present: 0,
        absent: 0,
        leave: 0,
        late: 0,
        total: 0,
      };
      current.total += 1;
      if (rec?.status === 'present') current.present += 1;
      else if (rec?.status === 'absent') current.absent += 1;
      else if (rec?.status === 'leave') current.leave += 1;
      else if (rec?.status === 'late') current.late += 1;
      statsByStudent.set(studentId, current);
    });
  });

  const periodLabel = monthFilter && monthFilter !== 'all' ? monthFilter : 'All Recorded Months';

  return students.map((s) => {
    const cls = classMap.get(s.classId);
    const agg = statsByStudent.get(s.id) || {
      present: 0,
      absent: 0,
      leave: 0,
      late: 0,
      total: 0,
    };
    const attended = agg.present + agg.late;
    const pct = agg.total > 0 ? Number(((attended / agg.total) * 100).toFixed(1)) : 0;
    return {
      Period: periodLabel,
      'Student ID': s.id,
      'GR Number': s.grNumber,
      'Student Name': s.fullName,
      'Father Name': s.fatherName,
      Grade: s.grade || cls?.grade || '',
      Section: s.section || cls?.section || '',
      'Total Days Marked': agg.total,
      Present: agg.present,
      Absent: agg.absent,
      Leave: agg.leave,
      Late: agg.late,
      'Attendance %': pct,
    };
  });
}

// =========================================================================
// 5. Exam Results Export Builder
// =========================================================================
export function buildExamExportRows(
  examMarks: StudentExamMarks[],
  exams: Exam[],
  classes: ClassSection[]
): Array<Record<string, any>> {
  const examMap = new Map(exams.map((e) => [e.id, e]));
  const classMap = new Map(classes.map((c) => [c.id, c]));

  return examMarks.map((mark) => {
    const exam = examMap.get(mark.examId);
    const cls = classMap.get(mark.classId);
    const subjectNames = new Map((exam?.subjects || []).map((s) => [s.id, s.name]));
    const subjectBreakdown = Object.entries(mark.subjectMarks || {})
      .map(([subId, val]) => `${subjectNames.get(subId) || subId}: ${val ?? 'Absent'}`)
      .join('; ');

    return {
      'Mark Record ID': mark.id,
      'Exam ID': mark.examId,
      'Exam Title': exam?.title || mark.examId,
      'Term Type': exam?.termType || '',
      'Academic Year': exam?.academicYear || '',
      'Student ID': mark.studentId,
      'GR Number': mark.grNumber,
      'Student Name': mark.studentName,
      Grade: mark.grade || cls?.grade || '',
      Section: mark.section || cls?.section || '',
      'Subject Marks': subjectBreakdown,
      'Total Obtained': mark.totalObtained,
      'Total Maximum': mark.totalMax,
      'Percentage %': Number((mark.percentage || 0).toFixed(2)),
      'Overall Grade': mark.overallGrade,
      'Result Status': mark.resultStatus,
      Remarks: mark.remarks || '',
      'Entered By': mark.enteredByName || '',
      'Entered At': mark.enteredAt || '',
    };
  });
}

// =========================================================================
// File Generators (CSV, XLSX, Complete ZIP Backup)
// =========================================================================
export function buildCsvBlobFromRows(rows: Array<Record<string, any>>): Blob {
  const safeRows = rows.length > 0 ? rows : [{ Notice: 'No records available for selected criteria.' }];
  const csv = '\uFEFF' + Papa.unparse(safeRows);
  return new Blob([csv], { type: 'text/csv;charset=utf-8' });
}

export function buildExcelBlobFromRows(
  rows: Array<Record<string, any>>,
  sheetName: string
): Blob {
  const safeRows = rows.length > 0 ? rows : [{ Notice: 'No records available for selected criteria.' }];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  const wb = XLSX.utils.book_new();
  const cleanSheetName = (sheetName || 'Export').replace(/[\\/?*[\]:]/g, '_').slice(0, 31);
  XLSX.utils.book_append_sheet(wb, ws, cleanSheetName);
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function generateExportArtifact(params: {
  dataset: SchoolExportDataset;
  exportType: ExportDataType;
  format: ExportFileFormat;
  monthFilter?: string;
  onProgress?: (progress: ExportProgressState) => void;
}): Promise<{
  blob: Blob;
  fileName: string;
  mimeType: string;
  recordCount: number;
}> {
  const { dataset, exportType, format, monthFilter, onProgress } = params;
  const schoolSlug = (dataset.school.semisCode || dataset.school.id || 'school')
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  const dateStamp = new Date().toISOString().split('T')[0];

  if (exportType === 'complete_backup' || format === 'zip') {
    onProgress?.({ processed: 0, total: 6, stage: 'Preparing school manifest', percent: 5 });
    const zip = new JSZip();

    const studentRows = await processRowsInBatches(
      dataset.students,
      (s) => buildStudentExportRows([s], dataset.classes)[0],
      'Exporting student list',
      (p) =>
        onProgress?.({
          processed: p.processed,
          total: Math.max(1, dataset.students.length),
          stage: `Exporting students (${p.processed}/${dataset.students.length})...`,
          percent: Math.min(30, Math.max(10, Math.round(p.percent * 0.3))),
        })
    );
    const teacherRows = buildTeacherExportRows(dataset.teachers, dataset.classes);
    const feeRows = buildFeeExportRows(dataset.feePayments, dataset.classes, monthFilter);
    const attendanceRows = buildAttendanceExportRows(
      dataset.attendanceRegisters,
      dataset.students,
      dataset.classes,
      monthFilter
    );
    const examRows = buildExamExportRows(dataset.examMarks, dataset.exams, dataset.classes);
    const classRows = dataset.classes.map((c) => ({
      'Class ID': c.id,
      Grade: c.grade,
      Section: c.section,
      Medium: c.medium,
      'Academic Year': c.academicYear,
      'Class Teacher': c.classTeacherName,
      'Room Number': c.roomNumber || '',
      'Total Students': c.totalStudents,
    }));

    const totalRecords =
      studentRows.length +
      teacherRows.length +
      feeRows.length +
      attendanceRows.length +
      examRows.length +
      classRows.length;

    const manifest = {
      schemaVersion: 'pakedu-backup-v1',
      exportedAt: new Date().toISOString(),
      school: {
        id: dataset.school.id,
        name: dataset.school.name,
        semisCode: dataset.school.semisCode,
        board: dataset.school.board,
        district: dataset.school.district,
        taluka: dataset.school.taluka,
        activeAcademicYear: dataset.school.activeAcademicYear,
      },
      counts: {
        classes: classRows.length,
        students: studentRows.length,
        teachers: teacherRows.length,
        feePayments: feeRows.length,
        attendanceSummaryRows: attendanceRows.length,
        examMarks: examRows.length,
      },
    };

    zip.file('manifest.json', JSON.stringify(manifest, null, 2));
    zip.file(
      'json/backup_bundle.json',
      JSON.stringify(
        {
          manifest,
          classes: dataset.classes,
          students: dataset.students,
          teachers: dataset.teachers,
          feeStructures: dataset.feeStructures || [],
          feePayments: dataset.feePayments,
          feeConcessions: dataset.feeConcessions || [],
          exams: dataset.exams,
          examMarks: dataset.examMarks,
          attendanceRegisters: dataset.attendanceRegisters,
        },
        null,
        2
      )
    );
    zip.file('csv/students.csv', Papa.unparse(studentRows.length ? studentRows : []));
    zip.file('csv/teachers.csv', Papa.unparse(teacherRows.length ? teacherRows : []));
    zip.file('csv/classes.csv', Papa.unparse(classRows.length ? classRows : []));
    zip.file('csv/fee_collections.csv', Papa.unparse(feeRows.length ? feeRows : []));
    zip.file('csv/attendance_monthly_summary.csv', Papa.unparse(attendanceRows.length ? attendanceRows : []));
    zip.file('csv/exam_results.csv', Papa.unparse(examRows.length ? examRows : []));

    onProgress?.({
      processed: totalRecords,
      total: Math.max(1, totalRecords),
      stage: 'Compressing complete backup ZIP archive...',
      percent: 85,
    });

    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    onProgress?.({
      processed: totalRecords,
      total: Math.max(1, totalRecords),
      stage: 'Archive ready',
      percent: 100,
    });

    return {
      blob,
      fileName: `pakedu-${schoolSlug}-complete-backup-${dateStamp}.zip`,
      mimeType: 'application/zip',
      recordCount: totalRecords,
    };
  }

  let rows: Array<Record<string, any>> = [];
  let sheetLabel = EXPORT_TYPE_LABELS[exportType];

  if (exportType === 'students') {
    rows = await processRowsInBatches(
      dataset.students,
      (s) => buildStudentExportRows([s], dataset.classes)[0],
      'Exporting Student List',
      onProgress
    );
  } else if (exportType === 'teachers') {
    rows = await processRowsInBatches(
      dataset.teachers,
      (t) => buildTeacherExportRows([t], dataset.classes)[0],
      'Exporting Teacher List',
      onProgress
    );
  } else if (exportType === 'fees') {
    const filtered =
      monthFilter && monthFilter !== 'all'
        ? dataset.feePayments.filter((p) => p.month === monthFilter)
        : dataset.feePayments;
    rows = await processRowsInBatches(
      filtered,
      (p) => buildFeeExportRows([p], dataset.classes)[0],
      'Exporting Fee Collections',
      onProgress
    );
  } else if (exportType === 'attendance') {
    const summaryRows = buildAttendanceExportRows(
      dataset.attendanceRegisters,
      dataset.students,
      dataset.classes,
      monthFilter
    );
    rows = await processRowsInBatches(
      summaryRows,
      (r) => r,
      'Compiling Monthly Attendance Summary',
      onProgress
    );
  } else if (exportType === 'exams') {
    rows = await processRowsInBatches(
      dataset.examMarks,
      (m) => buildExamExportRows([m], dataset.exams, dataset.classes)[0],
      'Exporting Exam Results',
      onProgress
    );
  }

  const ext: 'csv' | 'xlsx' = format === 'xlsx' ? 'xlsx' : 'csv';
  const blob =
    ext === 'xlsx' ? buildExcelBlobFromRows(rows, sheetLabel) : buildCsvBlobFromRows(rows);

  return {
    blob,
    fileName: `pakedu-${schoolSlug}-${exportType}-${dateStamp}.${ext}`,
    mimeType:
      ext === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'text/csv;charset=utf-8',
    recordCount: rows.length,
  };
}

// =========================================================================
// Bonus Feature: Parse Previously Exported Files / Complete ZIP for Migration
// =========================================================================
export interface MigrationImportPreview {
  sourceLabel: string;
  classes: ClassSection[];
  students: Array<Omit<Student, 'id'>>;
  teachers: Array<Omit<TeacherInfo, 'id'>>;
  warnings: string[];
}

export async function parseExportedBackupForMigration(
  fileName: string,
  arrayBuffer: ArrayBuffer,
  targetClasses: ClassSection[]
): Promise<MigrationImportPreview> {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const warnings: string[] = [];

  const mapRowStudents = (rows: Record<string, any>[]): Array<Omit<Student, 'id'>> => {
    const classById = new Map(targetClasses.map((c) => [c.id, c]));
    const classByLabel = new Map(
      targetClasses.map((c) => [`${c.grade}`.trim().toLowerCase() + '::' + `${c.section}`.trim().toLowerCase(), c])
    );

    return rows
      .filter((r) => (r['Full Name'] || r.fullName) && (r['GR Number'] || r.grNumber))
      .map((r) => {
        const grade = String(r['Grade'] || r.grade || 'Class 1').trim();
        const section = String(r['Section'] || r.section || 'A').trim();
        const rawClassId = String(r['Class ID'] || r.classId || '').trim();
        const matchedClass =
          classById.get(rawClassId) ||
          classByLabel.get(`${grade.toLowerCase()}::${section.toLowerCase()}`) ||
          targetClasses[0];

        if (!matchedClass) {
          warnings.push(`No matching class in destination school for ${r['Full Name'] || r.fullName}; create classes first.`);
        }

        const genderRaw = String(r['Gender'] || r.gender || 'Male').toLowerCase();
        const gender: 'Male' | 'Female' = genderRaw.startsWith('f') ? 'Female' : 'Male';
        const grNumber = String(r['GR Number'] || r.grNumber).trim();

        return {
          grNumber,
          fullName: String(r['Full Name'] || r.fullName).trim(),
          fatherName: String(r['Father Name'] || r.fatherName || 'Not Provided').trim() || 'Not Provided',
          gender,
          dob: String(r['Date of Birth'] || r.dob || '2011-01-01').trim() || '2011-01-01',
          admissionDate:
            String(r['Admission Date'] || r.admissionDate || new Date().toISOString().split('T')[0]).trim(),
          classId: matchedClass?.id || rawClassId || `cls_migrated_${grade.toLowerCase().replace(/[^a-z0-9]/g, '')}_${section.toLowerCase()}`,
          grade: matchedClass?.grade || grade,
          section: matchedClass?.section || section,
          guardianPhone: String(r['Guardian Phone'] || r.guardianPhone || '0300-0000000').trim() || '0300-0000000',
          bFormNumber: String(r['B-Form Number'] || r.bFormNumber || '').trim() || undefined,
          address: String(r['Address'] || r.address || '').trim() || undefined,
          status: ((r['Status'] || r.status || 'active') as Student['status']) || 'active',
          parentEmail: String(r['Parent Email'] || r.parentEmail || '').trim().toLowerCase() || undefined,
          studentEmail: String(r['Student Email'] || r.studentEmail || '').trim().toLowerCase() || undefined,
        };
      });
  };

  const mapRowTeachers = (rows: Record<string, any>[]): Array<Omit<TeacherInfo, 'id'>> => {
    return rows
      .filter((r) => r['Full Name'] || r.name || r.fullName)
      .map((r) => {
        const rawIds = String(r['Assigned Class IDs'] || '');
        const assignedClasses = Array.isArray(r.assignedClasses)
          ? r.assignedClasses
          : rawIds
              .split(/[,;]+/)
              .map((s) => s.trim())
              .filter(Boolean);
        return {
          name: String(r['Full Name'] || r.name || r.fullName).trim(),
          fatherName: String(r['Father Name'] || r.fatherName || '').trim() || undefined,
          designation: String(r['Designation'] || r.designation || 'Subject Teacher').trim(),
          email: String(r['Email'] || r.email || '').trim().toLowerCase(),
          phone: String(r['Phone'] || r.phone || '').trim() || undefined,
          cnic: String(r['CNIC'] || r.cnic || '').trim() || undefined,
          joiningDate: String(r['Joining Date'] || r.joiningDate || '').trim() || undefined,
          status: ((r['Status'] || r.status || 'active') as TeacherInfo['status']) || 'active',
          isAdmissionIncharge: false,
          assignedClasses,
        };
      });
  };

  if (ext === 'zip') {
    const zip = await JSZip.loadAsync(arrayBuffer);
    const bundleFile = zip.file('json/backup_bundle.json');
    if (bundleFile) {
      const jsonText = await bundleFile.async('string');
      const parsed = JSON.parse(jsonText);
      const bundleClasses: ClassSection[] = Array.isArray(parsed.classes) ? parsed.classes : [];
      const students = mapRowStudents(Array.isArray(parsed.students) ? parsed.students : []);
      const teachers = mapRowTeachers(Array.isArray(parsed.teachers) ? parsed.teachers : []);
      return {
        sourceLabel: `${parsed?.manifest?.school?.name || 'PakEdu Backup ZIP'}`,
        classes: bundleClasses,
        students,
        teachers,
        warnings,
      };
    }

    const studentsCsvFile = zip.file('csv/students.csv');
    const teachersCsvFile = zip.file('csv/teachers.csv');
    const studentRows = studentsCsvFile
      ? parseCsvText(await studentsCsvFile.async('string')).rows
      : [];
    const teacherRows = teachersCsvFile
      ? parseCsvText(await teachersCsvFile.async('string')).rows
      : [];

    return {
      sourceLabel: fileName,
      classes: [],
      students: mapRowStudents(studentRows),
      teachers: mapRowTeachers(teacherRows),
      warnings,
    };
  }

  if (ext === 'json') {
    const text = new TextDecoder('utf-8').decode(arrayBuffer);
    const parsed = JSON.parse(text);
    const students = mapRowStudents(Array.isArray(parsed.students) ? parsed.students : []);
    const teachers = mapRowTeachers(Array.isArray(parsed.teachers) ? parsed.teachers : []);
    return {
      sourceLabel: parsed?.manifest?.school?.name || fileName,
      classes: Array.isArray(parsed.classes) ? parsed.classes : [],
      students,
      teachers,
      warnings,
    };
  }

  if (ext === 'csv') {
    const text = new TextDecoder('utf-8').decode(arrayBuffer);
    const parsed = parseCsvText(text);
    const isTeacherCsv = parsed.headers.some((h) => h === 'Teacher ID' || h === 'Designation');
    return isTeacherCsv
      ? { sourceLabel: fileName, classes: [], students: [], teachers: mapRowTeachers(parsed.rows), warnings }
      : { sourceLabel: fileName, classes: [], students: mapRowStudents(parsed.rows), teachers: [], warnings };
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const { data } = parseWorkbookArrayBuffer(arrayBuffer);
    const isTeacherSheet = data.headers.some((h) => h === 'Teacher ID' || h === 'Designation');
    return isTeacherSheet
      ? { sourceLabel: fileName, classes: [], students: [], teachers: mapRowTeachers(data.rows), warnings }
      : { sourceLabel: fileName, classes: [], students: mapRowStudents(data.rows), teachers: [], warnings };
  }

  throw new Error('Unsupported migration archive format. Upload a .zip, .json, .csv, or .xlsx/.xls file.');
}
