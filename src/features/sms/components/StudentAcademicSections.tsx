import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  Clock,
  Download,
  GraduationCap,
  Loader2,
  Printer,
  Receipt,
  X,
} from 'lucide-react';
import {
  Exam,
  HomeworkItem,
  School,
  Student,
  StudentExamMarks,
  TimetableDay,
  TimetableEntry,
} from '../types';
import {
  StudentAttendanceSummary,
  TIMETABLE_DAY_ORDER,
} from '../utils/portalCalculations';
import { calculateStudentFeeLedger } from '../utils/feeCalculations';
import { computeStudentExamResult } from '../utils/examCalculations';
import { exportA4ElementAsPdf } from '../../../utils/mobilePdfExport';
import { getHomeworkDirectionProps } from '../../../utils/homeworkAiHelpers';
import {
  HomeworkPrintModal,
  type PrintableHomeworkData,
} from './HomeworkPrintModal';

export const AttendanceLogSection: React.FC<{
  attendanceStats: StudentAttendanceSummary;
  selectedAttendanceMonth: string;
  onMonthChange: (month: string) => void;
}> = ({ attendanceStats, selectedAttendanceMonth, onMonthChange }) => (
  <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <CalendarCheck2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
        <h2 className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
          Attendance Summary &amp; Register History
        </h2>
      </div>
      <input
        type="month"
        value={selectedAttendanceMonth}
        onChange={(e) => onMonthChange(e.target.value)}
        className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5]"
      />
    </div>

    {attendanceStats.recentRows.length === 0 ? (
      <div className="p-6 text-center text-xs text-[#78716C] border border-dashed border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl">
        No attendance logs recorded yet for this month.
      </div>
    ) : (
      <div className="overflow-x-auto max-h-64">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#FAF8F5] dark:bg-[#2C1215]/80 text-[#57534E] dark:text-[#D6CCC2] uppercase text-[10px]">
            <tr>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Attendance Status</th>
              <th className="py-2.5 px-3">Teacher Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7E0D4] dark:divide-[rgba(255,253,249,0.10)]">
            {attendanceStats.recentRows.map((r) => (
              <tr key={r.date}>
                <td className="py-2 px-3 font-mono font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                  {r.date}
                </td>
                <td className="py-2 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      r.status === 'present'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : r.status === 'late'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : r.status === 'leave'
                        ? 'bg-[#FFF7ED] text-[#C2410C] dark:bg-[#7C2D12]/60 dark:text-[#FDBA74]'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="py-2 px-3 text-[#57534E] dark:text-[#D6CCC2]">
                  {r.note || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
);

export const TimetableAndHomeworkSection: React.FC<{
  timetableEntries: TimetableEntry[];
  homeworkItems: HomeworkItem[];
  classLabel: string;
  schoolName?: string;
}> = ({ timetableEntries, homeworkItems, classLabel, schoolName }) => {
  const [selectedDay, setSelectedDay] = useState<'All' | TimetableDay>('All');
  const [printModalHomework, setPrintModalHomework] =
    useState<PrintableHomeworkData | null>(null);
  const displayedTimetable =
    selectedDay === 'All'
      ? timetableEntries
      : timetableEntries.filter((t) => t.day === selectedDay);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-[#C2410C] dark:text-[#FDBA74]" />
            <h2 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              Class Timetable (Read-Only)
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-[#78716C]">
            {displayedTimetable.length} periods
          </span>
        </div>

        {timetableEntries.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {(['All', ...TIMETABLE_DAY_ORDER] as Array<'All' | TimetableDay>).map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  selectedDay === day
                    ? 'bg-[#C2410C] text-white'
                    : 'bg-[#F3EFEA] dark:bg-[#2C1215] text-[#57534E] dark:text-[#E7E0D4] hover:bg-[#E7E0D4] dark:hover:bg-[#4A1C20]'
                }`}
              >
                {day === 'All' ? 'Full Week' : day.slice(0, 3)}
              </button>
            ))}
          </div>
        )}

        {displayedTimetable.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#78716C] dark:text-[#D6CCC2] border border-dashed border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl">
            Timetable schedule has not been published for this selection yet.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-64">
            <table className="min-w-[420px] w-full text-xs text-left">
              <thead className="bg-[#FAF8F5] dark:bg-[#2C1215]/70 text-[10px] uppercase text-[#57534E] dark:text-[#D6CCC2]">
                <tr>
                  <th className="py-2 px-3">Day</th>
                  <th className="py-2 px-3">Period</th>
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Teacher</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D4] dark:divide-[rgba(255,253,249,0.10)]">
                {displayedTimetable.map((slot) => (
                  <tr key={slot.id}>
                    <td className="py-2 px-3 font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                      {slot.day}
                    </td>
                    <td className="py-2 px-3 font-mono text-[#7F1D1D] dark:text-[#FCA5A5]">
                      P{slot.periodNumber}
                      {slot.timeSlot ? (
                        <span className="block text-[9px] text-[#78716C] dark:text-[#D6CCC2] font-sans">
                          {slot.timeSlot}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2 px-3 font-semibold text-[#1C1917] dark:text-[#FAF8F5]">{slot.subject}</td>
                    <td className="py-2 px-3 text-[#57534E] dark:text-[#D6CCC2]">{slot.teacherName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              Daily Homework Diary
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-[#78716C] dark:text-[#D6CCC2]">
            {homeworkItems.length} assigned
          </span>
        </div>

        {homeworkItems.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#78716C] dark:text-[#D6CCC2] border border-dashed border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl">
            No active homework assigned for {classLabel}.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {homeworkItems.map((hw) => {
              const bodyText = hw.content || hw.description;
              const contentDir = getHomeworkDirectionProps(bodyText);
              const titleDir = getHomeworkDirectionProps(hw.title || bodyText);
              const topicsDir = getHomeworkDirectionProps(hw.topics);
              return (
                <div
                  key={hw.id}
                  className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/60 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        {hw.subject}
                      </span>
                      {hw.duration && (
                        <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                          {hw.duration}
                        </span>
                      )}
                      {hw.difficulty && (
                        <span className="px-2 py-0.5 rounded bg-[#FEF2F2] dark:bg-[#3F1014] text-[#7F1D1D] dark:text-[#FCA5A5] text-[10px] font-bold">
                          {hw.difficulty}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-[#57534E] dark:text-[#D6CCC2]">
                      <Clock className="w-3 h-3" />
                      Due: {hw.dueDate}
                    </span>
                  </div>
                  {hw.title && (
                    <div
                      dir={titleDir.dir}
                      className={`${titleDir.directionClass} text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]`}
                    >
                      {hw.title}
                    </div>
                  )}
                  {hw.topics && (
                    <div className="text-[10px] text-[#78716C] dark:text-[#D6CCC2]">
                      <strong>Topics:</strong>{' '}
                      <span dir={topicsDir.dir} className={topicsDir.directionClass}>
                        {hw.topics}
                      </span>
                    </div>
                  )}
                  <p
                    dir={contentDir.dir}
                    className={`${contentDir.directionClass} text-[11px] text-[#57534E] dark:text-[#E7E0D4] leading-snug whitespace-pre-line`}
                  >
                    {bodyText}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {hw.teacherName ? (
                      <div className="text-[10px] text-[#78716C] dark:text-[#D6CCC2]">
                        Assigned by: {hw.teacherName}
                      </div>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => setPrintModalHomework(hw)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] hover:border-[#C2410C] text-[10px] font-bold text-[#1C1917] dark:text-[#FAF8F5] transition cursor-pointer"
                      title="Print or download homework PDF"
                    >
                      <Printer className="w-3 h-3" />
                      <span>PDF / Print</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <HomeworkPrintModal
        homework={printModalHomework}
        schoolName={schoolName}
        onClose={() => setPrintModalHomework(null)}
      />
    </div>
  );
};

export const FeeStatusSection: React.FC<{
  feeLedger: ReturnType<typeof calculateStudentFeeLedger>;
}> = ({ feeLedger }) => (
  <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Receipt className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
        <h2 className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
          Fee Status &amp; Payment Receipts (Read-Only)
        </h2>
      </div>
      {feeLedger.activeConcession.concessionTitle && (
        <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-bold">
          Approved Concession: {feeLedger.activeConcession.concessionTitle}
        </span>
      )}
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
      <div className="p-3.5 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/70 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]">
        <span className="text-[10px] font-bold uppercase text-[#78716C] dark:text-[#D6CCC2] block">Total Due</span>
        <strong className="text-base font-mono text-[#1C1917] dark:text-[#FAF8F5]">
          Rs. {feeLedger.totalDue.toLocaleString()}
        </strong>
      </div>
      <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
        <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400 block">Total Paid</span>
        <strong className="text-base font-mono text-emerald-700 dark:text-emerald-300">
          Rs. {feeLedger.totalPaid.toLocaleString()}
        </strong>
      </div>
      <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
        <span className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-400 block">Pending Balance</span>
        <strong className="text-base font-mono text-rose-700 dark:text-rose-300">
          Rs. {feeLedger.pendingBalance.toLocaleString()}
        </strong>
      </div>
      <div className="p-3.5 rounded-xl bg-[#FFF7ED]/70 dark:bg-[#7C2D12]/30 border border-[#FED7AA] dark:border-[#C2410C]/50">
        <span className="text-[10px] font-bold uppercase text-[#C2410C] dark:text-[#FDBA74] block">Advance Credit</span>
        <strong className="text-base font-mono text-[#C2410C] dark:text-[#FDBA74]">
          Rs. {feeLedger.advanceBalance.toLocaleString()}
        </strong>
      </div>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-[#FAF8F5] dark:bg-[#2C1215]/80 text-[#57534E] dark:text-[#D6CCC2] uppercase text-[10px]">
          <tr>
            <th className="py-2.5 px-3">Billing Month</th>
            <th className="py-2.5 px-3 text-right">Net Due</th>
            <th className="py-2.5 px-3 text-right">Paid</th>
            <th className="py-2.5 px-3 text-right">Pending Balance</th>
            <th className="py-2.5 px-3">Receipt #</th>
            <th className="py-2.5 px-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E7E0D4] dark:divide-[rgba(255,253,249,0.10)]">
          {feeLedger.rows.map((row) => (
            <tr key={row.month}>
              <td className="py-2.5 px-3 font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                {row.monthLabel}
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                Rs. {row.netDue.toLocaleString()}
              </td>
              <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                Rs. {row.paidAmount.toLocaleString()}
              </td>
              <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                Rs. {row.pendingBalance.toLocaleString()}
              </td>
              <td className="py-2.5 px-3 font-mono text-[#57534E]">
                {row.receiptNumber || '—'}
              </td>
              <td className="py-2.5 px-3">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    row.status === 'paid'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : row.status === 'partial'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : row.status === 'advance_credit'
                      ? 'bg-[#FFF7ED] text-[#C2410C] dark:bg-[#7C2D12]/60 dark:text-[#FDBA74]'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {row.status.replace('_', ' ')}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

export const PublishedExamsSection: React.FC<{
  publishedExams: Exam[];
  examMarks: StudentExamMarks[];
  studentId: string;
  onSelectExamForPrint: (exam: Exam) => void;
}> = ({ publishedExams, examMarks, studentId, onSelectExamForPrint }) => (
  <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
    <div className="flex items-center gap-2">
      <Award className="w-5 h-5 text-[#7F1D1D] dark:text-[#FCA5A5]" />
      <h2 className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
        Published Exam Results &amp; Report Cards (PDF)
      </h2>
    </div>

    {publishedExams.length === 0 ? (
      <div className="p-8 text-center text-xs text-[#78716C] border border-dashed border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl">
        No published examination results available yet.
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {publishedExams.map((ex) => {
          const record = examMarks.find(
            (m) => m.examId === ex.id && m.studentId === studentId
          );
          const computed = computeStudentExamResult(
            ex,
            record?.subjectMarks || {},
            record?.absentSubjects || []
          );
          return (
            <div
              key={ex.id}
              className="p-5 rounded-2xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5]/70 dark:bg-[#2C1215]/50 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    {ex.title}
                  </h3>
                  <p className="text-[11px] text-[#57534E]">
                    {ex.termType} · Session {ex.academicYear}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    computed.resultStatus === 'Pass'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : computed.resultStatus === 'Fail'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-[#E7E0D4] text-[#57534E]'
                  }`}
                >
                  {computed.resultStatus}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs bg-[#FFFDF9] dark:bg-[#211415] p-3 rounded-xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]">
                <div>
                  <span className="text-[10px] text-[#78716C] block">Marks</span>
                  <strong className="font-mono text-[#1C1917] dark:text-[#FAF8F5]">
                    {computed.hasEnteredAnyMarks
                      ? `${computed.totalObtained} / ${computed.totalMax}`
                      : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#78716C] block">Percentage</span>
                  <strong className="font-mono text-[#1C1917] dark:text-[#FAF8F5]">
                    {computed.hasEnteredAnyMarks ? `${computed.percentage.toFixed(1)}%` : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#78716C] block">Grade</span>
                  <strong className="text-[#7F1D1D] dark:text-[#FCA5A5]">
                    {computed.overallGrade}
                  </strong>
                </div>
              </div>

              {record?.remarks && (
                <p className="text-[11px] italic text-[#57534E] dark:text-[#E7E0D4]">
                  Teacher Remarks: &ldquo;{record.remarks}&rdquo;
                </p>
              )}

              <button
                type="button"
                onClick={() => onSelectExamForPrint(ex)}
                className="w-full min-h-[42px] py-2.5 bg-[#7F1D1D] hover:bg-[#651414] text-white rounded-xl text-xs font-bold shadow-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>View &amp; Download Report Card (PDF)</span>
              </button>
            </div>
          );
        })}
      </div>
    )}
  </div>
);

export const ReportCardPrintModal: React.FC<{
  exam: Exam;
  student: Student;
  activeSchool: School;
  examMarks: StudentExamMarks[];
  attendanceStats: StudentAttendanceSummary;
  onClose: () => void;
  onPrint: () => void;
}> = ({ exam, student, activeSchool, examMarks, attendanceStats, onClose, onPrint }) => {
  const [savingReportPdf, setSavingReportPdf] = useState(false);
  const reportCardSheetRef = React.useRef<HTMLDivElement | null>(null);

  const record = examMarks.find(
    (m) => m.examId === exam.id && m.studentId === student.id
  );
  const result = computeStudentExamResult(
    exam,
    record?.subjectMarks || {},
    record?.absentSubjects || []
  );
  const remarks =
    record?.remarks ||
    result.suggestedRemark ||
    'Consistent attendance and steady effort encouraged.';

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-6 print:static print:bg-transparent print:p-0 print:block"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-[#FFFDF9] text-[#1C1917] rounded-2xl shadow-2xl flex flex-col overflow-hidden print:max-w-none print:max-h-none print:shadow-none print:rounded-none print:overflow-visible print:block"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="print:hidden shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#E7E0D4] bg-[#FFFDF9]">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#7F1D1D]" />
            <h3 className="text-base font-bold text-[#1C1917]">
              Official Report Card — {student.fullName} ({exam.title})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                if (!reportCardSheetRef.current) return;
                setSavingReportPdf(true);
                try {
                  await exportA4ElementAsPdf(
                    reportCardSheetRef.current,
                    `Report-Card-${student.grNumber}-${exam.title.replace(/\s+/g, '-')}.pdf`
                  );
                } catch {
                  onPrint();
                } finally {
                  setSavingReportPdf(false);
                }
              }}
              disabled={savingReportPdf}
              className="min-h-[40px] px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {savingReportPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{savingReportPdf ? 'Saving PDF...' : 'Save / Share PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="min-h-[40px] px-4 py-2 bg-[#7F1D1D] hover:bg-[#651414] text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save as PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 py-2 bg-[#F3EFEA] hover:bg-[#E7E0D4] text-[#44403C] font-semibold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 p-4 sm:p-6 print:overflow-visible print:p-0">
          <div
            ref={reportCardSheetRef}
            className="printable-a4-sheet bg-white text-[#1C1917] p-6 sm:p-8 border-2 border-[#1C1917] rounded-xl"
          >
            <div className="flex items-center justify-between gap-4 border-b-2 border-[#1C1917] pb-4">
              <div className="flex items-center gap-4">
                {activeSchool.logoUrl ? (
                  <img
                    src={activeSchool.logoUrl}
                    alt="School Logo"
                    className="w-16 h-16 object-contain rounded-xl border border-[#D6CCC2] bg-white p-1 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-emerald-900 text-amber-300 flex flex-col items-center justify-center border-2 border-emerald-700 shrink-0">
                    <GraduationCap className="w-8 h-8" />
                    <span className="text-[8px] font-black uppercase text-white">SELD</span>
                  </div>
                )}
                <div>
                  <div className="text-[10px] font-bold tracking-widest text-emerald-800 uppercase">
                    GOVERNMENT OF SINDH · SCHOOL EDUCATION &amp; LITERACY DEPARTMENT
                  </div>
                  <h2 className="text-xl font-black text-[#1C1917] uppercase">
                    {activeSchool.name}
                  </h2>
                  <div className="text-xs text-[#57534E] font-medium">
                    SEMIS Code: <strong className="font-mono text-[#1C1917]">{activeSchool.semisCode}</strong> · {activeSchool.district}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="px-3 py-1 rounded bg-[#2C1215] text-white text-[10px] font-black uppercase inline-block">
                  PROGRESS REPORT CARD
                </div>
                <div className="text-sm font-black text-[#7F1D1D] mt-1">
                  {exam.title}
                </div>
                <div className="text-[11px] text-[#57534E]">
                  Session: {exam.academicYear}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5 p-4 bg-slate-50 rounded-xl border border-[#E7E0D4] text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#57534E] block">Student Name</span>
                <strong className="text-[#1C1917]">{student.fullName}</strong>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-[#57534E] block">Father&apos;s Name</span>
                <strong className="text-[#1C1917]">{student.fatherName}</strong>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-[#57534E] block">GR Number</span>
                <strong className="font-mono text-[#1C1917]">{student.grNumber}</strong>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-[#57534E] block">Class &amp; Section</span>
                <strong className="text-[#1C1917]">{student.grade} - {student.section}</strong>
              </div>
            </div>

            <table className="w-full text-xs border-collapse border border-[#C2B7A8]">
              <thead>
                <tr className="bg-slate-100 text-[#1C1917]">
                  <th className="py-2 px-3 border border-[#C2B7A8] text-left">Subject</th>
                  <th className="py-2 px-3 border border-[#C2B7A8] text-center">Total Marks</th>
                  <th className="py-2 px-3 border border-[#C2B7A8] text-center">Passing Marks</th>
                  <th className="py-2 px-3 border border-[#C2B7A8] text-center">Marks Obtained</th>
                  <th className="py-2 px-3 border border-[#C2B7A8] text-center">%</th>
                  <th className="py-2 px-3 border border-[#C2B7A8] text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {result.subjectRows.map((row) => (
                  <tr key={row.subjectId}>
                    <td className="py-2 px-3 border border-[#D6CCC2] font-bold text-[#1C1917]">{row.subjectName}</td>
                    <td className="py-2 px-3 border border-[#D6CCC2] text-center font-mono">{row.totalMarks}</td>
                    <td className="py-2 px-3 border border-[#D6CCC2] text-center font-mono text-[#57534E]">{row.passingMarks}</td>
                    <td className="py-2 px-3 border border-[#D6CCC2] text-center font-mono font-bold">
                      {row.isAbsent ? 'AB' : row.obtainedMarks !== null ? row.obtainedMarks : '—'}
                    </td>
                    <td className="py-2 px-3 border border-[#D6CCC2] text-center font-mono">
                      {row.isEntered ? `${row.percentage.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-2 px-3 border border-[#D6CCC2] text-center font-bold uppercase text-[10px]">
                      {row.status}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#2C1215] text-white font-bold">
                  <td className="py-2.5 px-3 border border-[#1C1917] uppercase">Grand Aggregate</td>
                  <td className="py-2.5 px-3 border border-[#1C1917] text-center font-mono">{result.totalMax}</td>
                  <td className="py-2.5 px-3 border border-[#1C1917] text-center">—</td>
                  <td className="py-2.5 px-3 border border-[#1C1917] text-center font-mono">
                    {result.hasEnteredAnyMarks ? result.totalObtained : '—'}
                  </td>
                  <td className="py-2.5 px-3 border border-[#1C1917] text-center font-mono">
                    {result.hasEnteredAnyMarks ? `${result.percentage.toFixed(2)}%` : '—'}
                  </td>
                  <td className="py-2.5 px-3 border border-[#1C1917] text-center uppercase">{result.resultStatus}</td>
                </tr>
              </tbody>
            </table>

            <div className="grid grid-cols-3 gap-3 mt-4 text-center text-xs">
              <div className="p-3 rounded-xl border border-[#D6CCC2] bg-slate-50">
                <span className="text-[10px] font-bold uppercase text-[#57534E] block">Percentage</span>
                <strong className="text-base font-black">{result.hasEnteredAnyMarks ? `${result.percentage.toFixed(2)}%` : '—'}</strong>
              </div>
              <div className="p-3 rounded-xl border border-[#D6CCC2] bg-slate-50">
                <span className="text-[10px] font-bold uppercase text-[#57534E] block">Grade</span>
                <strong className="text-base font-black text-[#7F1D1D]">{result.overallGrade}</strong>
              </div>
              <div className="p-3 rounded-xl border border-[#D6CCC2] bg-slate-50">
                <span className="text-[10px] font-bold uppercase text-[#57534E] block">Monthly Attendance</span>
                <strong className="text-base font-black text-emerald-700">
                  {attendanceStats.monthTotal > 0 ? `${attendanceStats.monthPercentage}%` : '—'}
                </strong>
              </div>
            </div>

            <div className="mt-4 p-3.5 rounded-xl border border-[#D6CCC2] bg-slate-50 text-xs">
              <span className="text-[10px] font-bold uppercase text-[#57534E] block mb-1">Teacher&apos;s Remarks</span>
              <p className="italic font-medium text-[#1C1917]">&ldquo;{remarks}&rdquo;</p>
            </div>
          </div>
        </div>

        <div className="print:hidden shrink-0 flex items-center justify-end gap-2.5 px-6 py-3.5 border-t border-[#E7E0D4] bg-[#FAF8F5]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#FFFDF9] hover:bg-[#F3EFEA] border border-[#D6CCC2] text-[#44403C] font-semibold text-xs rounded-xl transition cursor-pointer"
          >
            Close / Cancel
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="px-4 py-2 bg-[#7F1D1D] hover:bg-[#651414] text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
