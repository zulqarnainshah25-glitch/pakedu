import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Filter,
  SlidersHorizontal,
  CheckSquare,
  Square,
  Download,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useSms } from '../context/SmsContext';
import type { CustomReportDataType, CustomReportFilterState } from '../types';
import {
  CUSTOM_REPORT_COLUMNS,
  buildCustomReportCsvBlob,
  buildCustomReportDataset,
  buildCustomReportPdfBlob,
  createDefaultCustomReportFilter,
  toMonthKey,
} from '../utils/analyticsHelpers';
import { saveFileUniversal } from '../../cv-builder/lib/mobileFileSaver';

const DATA_TYPE_OPTIONS: Array<{
  id: CustomReportDataType;
  label: string;
  description: string;
}> = [
  { id: 'students', label: 'Students', description: 'Enrollment, class, fee status & attendance' },
  { id: 'fees', label: 'Fees', description: 'Monthly receipts, pending balances & defaulters' },
  { id: 'attendance', label: 'Attendance', description: 'Daily registers & overall attendance %' },
  { id: 'exams', label: 'Exams', description: 'Subject totals, grades & pass/fail outcomes' },
];

export const CustomReportBuilderPanel: React.FC = () => {
  const {
    activeSchool,
    classes,
    students,
    feeStructures,
    feePayments,
    feeConcessions,
    attendanceRegisters,
    exams,
    examMarks,
    userRole: effectiveRole,
    isSuperAdmin,
    isImpersonating,
  } = useSms();

  const isSchoolAdminOnly =
    !isSuperAdmin &&
    !isImpersonating &&
    (effectiveRole === 'admin' || effectiveRole === 'principal');

  const [dataType, setDataType] = useState<CustomReportDataType>('students');
  const [selectedColumnsByType, setSelectedColumnsByType] = useState<
    Record<CustomReportDataType, string[]>
  >(() => ({
    students: CUSTOM_REPORT_COLUMNS.students
      .filter((c) => c.defaultSelected)
      .map((c) => c.key),
    fees: CUSTOM_REPORT_COLUMNS.fees
      .filter((c) => c.defaultSelected)
      .map((c) => c.key),
    attendance: CUSTOM_REPORT_COLUMNS.attendance
      .filter((c) => c.defaultSelected)
      .map((c) => c.key),
    exams: CUSTOM_REPORT_COLUMNS.exams
      .filter((c) => c.defaultSelected)
      .map((c) => c.key),
  }));

  const [filters, setFilters] = useState<CustomReportFilterState>(() =>
    createDefaultCustomReportFilter()
  );
  const [targetMonthKey, setTargetMonthKey] = useState<string>(() => toMonthKey(new Date()));
  const [exportStatus, setExportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const uniqueGrades = useMemo(() => {
    const set = new Set<string>();
    classes.forEach((c) => {
      if (c.grade) set.add(c.grade);
    });
    students.forEach((s) => {
      if (s.grade) set.add(s.grade);
    });
    return Array.from(set).sort();
  }, [classes, students]);

  const currentColumnDefs = CUSTOM_REPORT_COLUMNS[dataType];
  const selectedColumnKeys = selectedColumnsByType[dataType] || [];

  const toggleColumn = (key: string) => {
    setSelectedColumnsByType((prev) => {
      const current = prev[dataType] || [];
      const exists = current.includes(key);
      if (exists && current.length <= 1) {
        return prev; // Keep at least one column selected
      }
      return {
        ...prev,
        [dataType]: exists ? current.filter((k) => k !== key) : [...current, key],
      };
    });
  };

  const selectAllColumns = () => {
    setSelectedColumnsByType((prev) => ({
      ...prev,
      [dataType]: currentColumnDefs.map((c) => c.key),
    }));
  };

  const resetColumnsToDefault = () => {
    setSelectedColumnsByType((prev) => ({
      ...prev,
      [dataType]: currentColumnDefs.filter((c) => c.defaultSelected).map((c) => c.key),
    }));
  };

  const reportDataset = useMemo(() => {
    return buildCustomReportDataset({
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
      targetMonthKey,
    });
  }, [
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
    targetMonthKey,
  ]);

  const filterSummaryText = useMemo(() => {
    const parts: string[] = [];
    if (filters.grade !== 'ALL') parts.push(`Grade: ${filters.grade}`);
    if (filters.classId !== 'ALL') {
      const cls = classes.find((c) => c.id === filters.classId);
      parts.push(`Class: ${cls ? `${cls.grade}${cls.section ? ` - ${cls.section}` : ''}` : filters.classId}`);
    }
    if (filters.feeStatus !== 'ALL') parts.push(`Fee: ${filters.feeStatus}`);
    if (filters.attendanceBelowPct !== null) {
      parts.push(`Attendance < ${filters.attendanceBelowPct}%`);
    }
    if (filters.gender !== 'ALL') parts.push(`Gender: ${filters.gender}`);
    if (filters.examId !== 'ALL') {
      const ex = exams.find((e) => e.id === filters.examId);
      parts.push(`Exam: ${ex?.title || filters.examId}`);
    }
    if (filters.resultStatus !== 'ALL') parts.push(`Result: ${filters.resultStatus}`);
    if (filters.dateFrom || filters.dateTo) {
      parts.push(`Dates: ${filters.dateFrom || '...'} to ${filters.dateTo || '...'}`);
    }
    return parts.length > 0 ? parts.join(' | ') : 'All Records';
  }, [filters, classes, exams]);

  if (!isSchoolAdminOnly) {
    return null;
  }

  const handleExport = async (format: 'csv' | 'pdf') => {
    setIsExporting(true);
    setExportStatus(null);
    try {
      const slug = (activeSchool.name || 'school')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 28) || 'school';
      const dateStamp = new Date().toISOString().split('T')[0];

      if (format === 'csv') {
        const blob = buildCustomReportCsvBlob(reportDataset.columns, reportDataset.rows);
        const fileName = `pakedu-${slug}-custom-${dataType}-${dateStamp}.csv`;
        await saveFileUniversal(blob, fileName, 'text/csv;charset=utf-8;');
        setExportStatus({
          type: 'success',
          message: `Exported ${reportDataset.rows.length} row(s) to CSV (${fileName}).`,
        });
      } else {
        const reportLabel =
          DATA_TYPE_OPTIONS.find((d) => d.id === dataType)?.label || dataType;
        const blob = buildCustomReportPdfBlob({
          schoolName: activeSchool.name || 'PakEdu School',
          reportTitle: `Custom ${reportLabel} Report`,
          filterSummary: filterSummaryText,
          columns: reportDataset.columns,
          rows: reportDataset.rows,
        });
        const fileName = `pakedu-${slug}-custom-${dataType}-${dateStamp}.pdf`;
        await saveFileUniversal(blob, fileName, 'application/pdf');
        setExportStatus({
          type: 'success',
          message: `Exported ${reportDataset.rows.length} row(s) to PDF (${fileName}).`,
        });
      }
    } catch (err: any) {
      setExportStatus({
        type: 'error',
        message: err?.message || 'Unable to generate custom report export.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] pb-4">
        <div>
          <h3 className="text-base font-extrabold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#7F1D1D]" />
            <span>Custom Report Builder</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#7F1D1D]/10 text-[#7F1D1D] dark:text-[#FCA5A5]">
              Admin Only
            </span>
          </h3>
          <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] mt-0.5">
            Choose a module, pick columns, apply conditional filters, and export as CSV or PDF.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('csv')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('pdf')}
            className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#58181D] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {exportStatus && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            exportStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          {exportStatus.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{exportStatus.message}</span>
        </div>
      )}

      {/* Step 1: Data Type */}
      <div className="space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-[#57534E] dark:text-[#D6CCC2]">
          1. Select Data Type
        </label>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {DATA_TYPE_OPTIONS.map((opt) => {
            const active = dataType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDataType(opt.id)}
                className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                  active
                    ? 'bg-[#7F1D1D] text-white border-[#7F1D1D] shadow-xs'
                    : 'bg-[#FAF8F5] dark:bg-[#2C1215]/60 text-[#1C1917] dark:text-[#FAF8F5] border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] hover:border-[#C2410C]'
                }`}
              >
                <div className="text-xs font-extrabold">{opt.label}</div>
                <div
                  className={`text-[11px] mt-0.5 ${
                    active ? 'text-[#FED7AA]' : 'text-[#57534E] dark:text-[#D6CCC2]'
                  }`}
                >
                  {opt.description}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Columns Selector */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-[#57534E] dark:text-[#D6CCC2]">
            2. Select Columns ({reportDataset.columns.length} active)
          </label>
          <div className="flex items-center gap-3 text-[11px] font-bold">
            <button
              type="button"
              onClick={selectAllColumns}
              className="text-[#7F1D1D] dark:text-[#FCA5A5] hover:underline cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={resetColumnsToDefault}
              className="text-[#57534E] dark:text-[#D6CCC2] hover:underline cursor-pointer"
            >
              Reset Defaults
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {currentColumnDefs.map((col) => {
            const selected = selectedColumnKeys.includes(col.key);
            return (
              <button
                key={col.key}
                type="button"
                onClick={() => toggleColumn(col.key)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  selected
                    ? 'bg-[#C2410C]/10 border-[#C2410C] text-[#9A3412] dark:text-[#FDBA74]'
                    : 'bg-[#FAF8F5] dark:bg-[#2C1215]/40 border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-[#57534E] dark:text-[#D6CCC2]'
                }`}
              >
                {selected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-[#C2410C]" />
                ) : (
                  <Square className="w-3.5 h-3.5" />
                )}
                <span>{col.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Filters */}
      <div className="bg-[#FAF8F5] dark:bg-[#2C1215]/50 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#57534E] dark:text-[#D6CCC2] flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#C2410C]" />
            <span>3. Apply Filters</span>
          </div>
          <button
            type="button"
            onClick={() => setFilters(createDefaultCustomReportFilter())}
            className="text-[11px] font-bold text-[#7F1D1D] dark:text-[#FCA5A5] hover:underline cursor-pointer"
          >
            Clear All Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Grade Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
              Grade
            </label>
            <select
              value={filters.grade}
              onChange={(e) => setFilters((f) => ({ ...f, grade: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="ALL">All Grades</option>
              {uniqueGrades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* Class Section Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
              Class Section
            </label>
            <select
              value={filters.classId}
              onChange={(e) => setFilters((f) => ({ ...f, classId: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="ALL">All Sections</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.grade}
                  {c.section ? ` - ${c.section}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Fee Status Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
              Fee Status ({targetMonthKey})
            </label>
            <select
              value={filters.feeStatus}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  feeStatus: e.target.value as CustomReportFilterState['feeStatus'],
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="ALL">All Fee Statuses</option>
              <option value="pending">Fee Pending (Unpaid / Partial)</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial Only</option>
              <option value="unpaid">Unpaid Only</option>
            </select>
          </div>

          {/* Attendance Threshold Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
              Attendance Threshold
            </label>
            <select
              value={filters.attendanceBelowPct === null ? 'ALL' : String(filters.attendanceBelowPct)}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  attendanceBelowPct: e.target.value === 'ALL' ? null : Number(e.target.value),
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="ALL">All Attendance Levels</option>
              <option value="75">Attendance below 75%</option>
              <option value="85">Attendance below 85%</option>
              <option value="60">Attendance below 60%</option>
            </select>
          </div>

          {/* Gender */}
          <div>
            <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
              Gender
            </label>
            <select
              value={filters.gender}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  gender: e.target.value as CustomReportFilterState['gender'],
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="ALL">All Genders</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </div>

          {/* Target Month (Students & Fees) */}
          {(dataType === 'students' || dataType === 'fees') && (
            <div>
              <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
                Fee Reference Month
              </label>
              <input
                type="month"
                value={targetMonthKey}
                onChange={(e) => setTargetMonthKey(e.target.value || toMonthKey(new Date()))}
                className="w-full px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>
          )}

          {/* Exam filters */}
          {dataType === 'exams' && (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
                  Exam
                </label>
                <select
                  value={filters.examId}
                  onChange={(e) => setFilters((f) => ({ ...f, examId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
                >
                  <option value="ALL">All Exams</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
                  Result Status
                </label>
                <select
                  value={filters.resultStatus}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      resultStatus: e.target.value as CustomReportFilterState['resultStatus'],
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
                >
                  <option value="ALL">All Results</option>
                  <option value="Pass">Pass</option>
                  <option value="Fail">Fail</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>
            </>
          )}

          {/* Date Range for Attendance/Fees */}
          {(dataType === 'attendance' || dataType === 'fees') && (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
                  Date From
                </label>
                <input
                  type="date"
                  value={filters.dateFrom || ''}
                  onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value || undefined }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] mb-1">
                  Date To
                </label>
                <input
                  type="date"
                  value={filters.dateTo || ''}
                  onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value || undefined }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Step 4: Live Preview */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            Preview ({reportDataset.rows.length} matching record
            {reportDataset.rows.length === 1 ? '' : 's'})
          </span>
          <span className="text-[11px] text-[#57534E] dark:text-[#D6CCC2]">
            Showing first {Math.min(12, reportDataset.rows.length)} rows · Full dataset included on export
          </span>
        </div>

        <div className="border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-[600px] w-full text-xs text-left">
              <thead className="bg-[#F3EFEA] dark:bg-[#2C1215] text-[11px] uppercase text-[#57534E] dark:text-[#D6CCC2]">
                <tr>
                  {reportDataset.columns.map((col) => (
                    <th key={col.key} className="py-2.5 px-3 font-bold whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D4] dark:divide-[rgba(255,253,249,0.10)]">
                {reportDataset.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, reportDataset.columns.length)}
                      className="py-8 text-center text-[#78716C]"
                    >
                      No records matched your current filter combination.
                    </td>
                  </tr>
                ) : (
                  reportDataset.rows.slice(0, 12).map((row, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-[#FAF8F5] dark:hover:bg-[#2C1215]/40 transition"
                    >
                      {reportDataset.columns.map((col) => (
                        <td
                          key={col.key}
                          className="py-2.5 px-3 text-[#1C1917] dark:text-[#FAF8F5] whitespace-nowrap"
                        >
                          {String(row[col.label] ?? '-')}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
