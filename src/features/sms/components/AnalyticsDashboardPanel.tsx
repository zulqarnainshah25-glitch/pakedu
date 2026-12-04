import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  Users,
  Banknote,
  AlertTriangle,
  Calendar,
  RefreshCw,
  Building2,
  BookOpen,
  ShieldCheck,
  SlidersHorizontal,
  BarChart3,
} from 'lucide-react';
import { useSms } from '../context/SmsContext';
import type { AnalyticsDateRangePreset } from '../types';
import {
  aggregateSuperAdminAnalytics,
  buildTeacherClassAnalytics,
  computeSchoolAnalyticsMetrics,
  resolveAnalyticsDateRange,
  toIsoDate,
} from '../utils/analyticsHelpers';
import { CustomReportBuilderPanel } from './CustomReportBuilderPanel';

const DATE_PRESET_OPTIONS: Array<{ id: AnalyticsDateRangePreset; label: string }> = [
  { id: 'this_month', label: 'This Month' },
  { id: 'last_3_months', label: 'Last 3 Months' },
  { id: 'this_year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
];

const PIE_GENDER_COLORS = ['#7F1D1D', '#C2410C'];

export const AnalyticsDashboardPanel: React.FC<{
  mode?: 'auto' | 'super_admin' | 'school';
}> = ({ mode = 'auto' }) => {
  const {
    userRole: effectiveRole,
    isSuperAdmin,
    isImpersonating,
    activeSchool,
    registeredSchools,
    classes,
    filteredClassesForUser,
    students,
    teachers,
    feeStructures,
    feePayments,
    feeConcessions,
    attendanceRegisters,
    homeworkItems,
    analyticsSnapshotsBySchool,
    activeSchoolAnalyticsSnapshots,
    loadingAnalyticsSnapshots,
    refreshSchoolAnalyticsSnapshot,
  } = useSms();

  const resolvedMode: 'super_admin' | 'school_admin' | 'teacher' | 'restricted' = useMemo(() => {
    if (mode === 'super_admin' || (isSuperAdmin && !isImpersonating && mode === 'auto')) {
      return 'super_admin';
    }
    if (
      effectiveRole === 'admin' ||
      effectiveRole === 'principal' ||
      isReadOnlyFallback(isImpersonating, isSuperAdmin)
    ) {
      return 'school_admin';
    }
    if (effectiveRole === 'teacher') {
      return 'teacher';
    }
    return 'restricted';
  }, [mode, isSuperAdmin, isImpersonating, effectiveRole]);

  const [preset, setPreset] = useState<AnalyticsDateRangePreset>('this_year');
  const [customStart, setCustomStart] = useState<string>(() => {
    const dt = new Date();
    dt.setMonth(dt.getMonth() - 5, 1);
    return toIsoDate(dt);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => toIsoDate(new Date()));
  const [selectedSuperSchoolId, setSelectedSuperSchoolId] = useState<string>('ALL');
  const [schoolSectionTab, setSchoolSectionTab] = useState<'charts' | 'custom_reports'>('charts');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const dateRange = useMemo(
    () => resolveAnalyticsDateRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  // School Admin computed metrics (merges live records + pre-calculated monthly snapshots)
  const schoolMetrics = useMemo(() => {
    if (resolvedMode !== 'school_admin') return null;
    return computeSchoolAnalyticsMetrics({
      school: activeSchool,
      classes,
      students,
      teachers,
      feeStructures,
      feePayments,
      feeConcessions,
      attendanceRegisters,
      homeworkItems,
      snapshots: activeSchoolAnalyticsSnapshots,
      dateRange,
    });
  }, [
    resolvedMode,
    activeSchool,
    classes,
    students,
    teachers,
    feeStructures,
    feePayments,
    feeConcessions,
    attendanceRegisters,
    homeworkItems,
    activeSchoolAnalyticsSnapshots,
    dateRange,
  ]);

  // Super Admin aggregated or per-school zero-PII metrics
  const superMetrics = useMemo(() => {
    if (resolvedMode !== 'super_admin') return null;
    return aggregateSuperAdminAnalytics({
      registeredSchools,
      snapshotsBySchool: analyticsSnapshotsBySchool,
      selectedSchoolId: selectedSuperSchoolId,
      dateRange,
    });
  }, [
    resolvedMode,
    registeredSchools,
    analyticsSnapshotsBySchool,
    selectedSuperSchoolId,
    dateRange,
  ]);

  // Teacher assigned-class basic analytics only
  const teacherMetrics = useMemo(() => {
    if (resolvedMode !== 'teacher') return null;
    return buildTeacherClassAnalytics({
      assignedClasses: filteredClassesForUser,
      students,
      attendanceRegisters,
      homeworkItems,
      dateRange,
    });
  }, [resolvedMode, filteredClassesForUser, students, attendanceRegisters, homeworkItems, dateRange]);

  const handleRefreshSnapshot = async () => {
    setIsRefreshing(true);
    try {
      await refreshSchoolAnalyticsSnapshot(
        resolvedMode === 'super_admin' && selectedSuperSchoolId !== 'ALL'
          ? selectedSuperSchoolId
          : undefined
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  if (resolvedMode === 'restricted') {
    return (
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-8 text-center text-xs text-[#57534E] dark:text-[#D6CCC2]">
        Analytics dashboard access is restricted to Administrators, Super Admin, and assigned Class Teachers.
      </div>
    );
  }

  // =========================================================================
  // TEACHER VIEW: Assigned Classes Attendance & Homework Activity Only
  // =========================================================================
  if (resolvedMode === 'teacher' && teacherMetrics) {
    return (
      <div className="space-y-5">
        <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#7F1D1D]" />
                <span>Class Analytics (Assigned Classes)</span>
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#D6CCC2]">
                Attendance &amp; homework activity scoped exclusively to your assigned sections ({dateRange.startDate} to {dateRange.endDate}).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {DATE_PRESET_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreset(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    preset === opt.id
                      ? 'bg-[#7F1D1D] text-white'
                      : 'bg-[#FAF8F5] dark:bg-[#2C1215] text-[#57534E] dark:text-[#D6CCC2] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#57534E] dark:text-[#D6CCC2]">From:</span>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
                />
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#57534E] dark:text-[#D6CCC2]">To:</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/60 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.12)]">
              <div className="text-[11px] font-bold uppercase text-[#57534E] dark:text-[#D6CCC2]">Assigned Classes</div>
              <div className="text-2xl font-extrabold text-[#1C1917] dark:text-[#FAF8F5] mt-1">
                {teacherMetrics.classSummaries.length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/60 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.12)]">
              <div className="text-[11px] font-bold uppercase text-[#57534E] dark:text-[#D6CCC2]">Assigned Students</div>
              <div className="text-2xl font-extrabold text-[#1C1917] dark:text-[#FAF8F5] mt-1">
                {teacherMetrics.totalAssignedStudents}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/60 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.12)]">
              <div className="text-[11px] font-bold uppercase text-[#57534E] dark:text-[#D6CCC2]">Class Attendance</div>
              <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
                {teacherMetrics.overallAttendancePct}%
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/60 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.12)]">
              <div className="text-[11px] font-bold uppercase text-[#57534E] dark:text-[#D6CCC2]">Homework Completion</div>
              <div className="text-2xl font-extrabold text-[#C2410C] mt-1">
                {teacherMetrics.homeworkCompletionPct}%
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#D6CCC2]">
                {teacherMetrics.totalHomeworkAssigned} task(s) in period
              </div>
            </div>
          </div>
        </div>

        {teacherMetrics.classSummaries.length === 0 ? (
          <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-8 text-center text-xs text-[#78716C] dark:text-[#D6CCC2]">
            No assigned classes found for your account yet. Contact School Admin to assign sections.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs min-w-0">
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] mb-3">
                Attendance % by Assigned Class
              </h3>
              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teacherMetrics.classSummaries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E0D4" />
                    <XAxis dataKey="classLabel" tick={{ fontSize: 11, fill: '#57534E' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#57534E' }} />
                    <Tooltip formatter={(val: unknown) => `${val ?? 0}%`} />
                    <Bar dataKey="attendancePct" name="Attendance %" fill="#7F1D1D" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs min-w-0">
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] mb-3 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#C2410C]" />
                <span>Homework Assigned vs Completed / Past-Due</span>
              </h3>
              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teacherMetrics.classSummaries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E0D4" />
                    <XAxis dataKey="classLabel" tick={{ fontSize: 11, fill: '#57534E' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#57534E' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="activeHomework" name="Active Homework" fill="#D97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completedHomework" name="Completed / Due Closed" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // ADMIN & SUPER ADMIN VIEW
  // =========================================================================
  const isSuper = resolvedMode === 'super_admin' && superMetrics !== null;
  const monthlySeries = isSuper
    ? superMetrics.monthlySeries
    : schoolMetrics?.monthlySeries || [];
  const genderBreakdown = isSuper
    ? superMetrics.genderBreakdown
    : schoolMetrics?.genderBreakdown || [];
  const defaulterSeries = isSuper
    ? superMetrics.feeDefaultersBreakdown
    : schoolMetrics?.classFeeDefaulters || [];

  const headlineTotalStudents = isSuper
    ? superMetrics.totalStudents
    : schoolMetrics?.kpis.activeStudents ?? 0;
  const headlineAttendancePct = isSuper
    ? superMetrics.averageAttendancePct
    : schoolMetrics?.kpis.overallAttendancePct ?? 0;
  const headlineCollected = isSuper
    ? superMetrics.totalRevenue
    : schoolMetrics?.kpis.totalFeeCollected ?? 0;
  const headlinePending = isSuper
    ? superMetrics.totalPendingFees
    : schoolMetrics?.kpis.totalFeePending ?? 0;

  return (
    <div className="space-y-5">
      {/* Control Header */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#7F1D1D]" />
              <h2 className="text-base sm:text-lg font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                {isSuper
                  ? 'Platform & School Analytics Intelligence'
                  : 'School Analytics & Insights'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                <span>
                  {isSuper
                    ? 'Zero-PII Snapshots'
                    : `${activeSchoolAnalyticsSnapshots.length} Snapshot(s) Synced`}
                </span>
              </span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] mt-1">
              {isSuper
                ? `Scope: ${superMetrics.scopeLabel} · Window: ${dateRange.startDate} to ${dateRange.endDate}`
                : `${activeSchool.name} · Active range: ${dateRange.startDate} to ${dateRange.endDate}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* School Admin Sub-Tabs: Visual Charts vs Custom Report Builder */}
            {!isSuper && !isImpersonating && (
              <div className="flex items-center bg-[#FAF8F5] dark:bg-[#2C1215] p-1 rounded-xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]">
                <button
                  type="button"
                  onClick={() => setSchoolSectionTab('charts')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    schoolSectionTab === 'charts'
                      ? 'bg-[#7F1D1D] text-white'
                      : 'text-[#57534E] dark:text-[#D6CCC2]'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Analytics</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSchoolSectionTab('custom_reports')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    schoolSectionTab === 'custom_reports'
                      ? 'bg-[#C2410C] text-white'
                      : 'text-[#57534E] dark:text-[#D6CCC2]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Custom Reports</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleRefreshSnapshot}
              disabled={isRefreshing || loadingAnalyticsSnapshots}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.16)] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#7F1D1D] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isRefreshing || loadingAnalyticsSnapshots ? 'animate-spin' : ''
                }`}
              />
              <span>Sync Snapshots</span>
            </button>
          </div>
        </div>

        {/* Filters Row: Date Range Presets + Super Admin School Selector */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.10)]">
          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#C2410C] mr-1" />
            {DATE_PRESET_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPreset(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  preset === opt.id
                    ? 'bg-[#7F1D1D] text-white shadow-2xs'
                    : 'bg-[#FAF8F5] dark:bg-[#2C1215]/70 text-[#57534E] dark:text-[#D6CCC2] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] hover:border-[#C2410C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {isSuper && (
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#7F1D1D]" />
              <select
                aria-label="Filter Super Admin analytics by school"
                value={selectedSuperSchoolId}
                onChange={(e) => setSelectedSuperSchoolId(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]"
              >
                <option value="ALL">
                  All Schools Aggregated ({registeredSchools.length})
                </option>
                {registeredSchools.map((sch) => (
                  <option key={sch.id} value={sch.id}>
                    {sch.name} ({sch.district})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#57534E] dark:text-[#D6CCC2]">
              <span>From:</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#57534E] dark:text-[#D6CCC2]">
              <span>To:</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </label>
          </div>
        )}
      </div>

      {/* Render Custom Report Builder Tab if School Admin selected it */}
      {!isSuper && !isImpersonating && schoolSectionTab === 'custom_reports' ? (
        <CustomReportBuilderPanel />
      ) : (
        <>
          {/* Headline KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#57534E] dark:text-[#D6CCC2]">
                  Active Enrollment
                </span>
                <Users className="w-4 h-4 text-[#7F1D1D] dark:text-[#FCA5A5]" />
              </div>
              <div className="text-2xl font-extrabold text-[#1C1917] dark:text-[#FAF8F5] mt-1">
                {headlineTotalStudents.toLocaleString()}
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#D6CCC2] mt-1">
                {isSuper
                  ? `Across ${superMetrics.schoolsCount} school(s) · ${superMetrics.totalTeachers} faculty`
                  : `+${schoolMetrics?.kpis.newAdmissionsInPeriod ?? 0} admitted in range`}
              </div>
            </div>

            <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                  Attendance Rate
                </span>
                <TrendingUp className="w-4 h-4 text-emerald-700" />
              </div>
              <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
                {headlineAttendancePct}%
              </div>
              <div className="text-[11px] text-[#57534E] mt-1">
                Weighted daily attendance ratio
              </div>
            </div>

            <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                  Fee Collection
                </span>
                <Banknote className="w-4 h-4 text-[#C2410C]" />
              </div>
              <div className="text-2xl font-extrabold text-[#1C1917] dark:text-[#FAF8F5] mt-1 font-mono">
                Rs. {headlineCollected.toLocaleString()}
              </div>
              <div className="text-[11px] text-[#57534E] mt-1">
                {isSuper
                  ? 'Aggregated school fee snapshots'
                  : `${schoolMetrics?.kpis.collectionRatePct ?? 0}% collection efficiency`}
              </div>
            </div>

            <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                  Pending Dues / Defaulters
                </span>
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-400 mt-1 font-mono">
                Rs. {headlinePending.toLocaleString()}
              </div>
              <div className="text-[11px] text-[#57534E] mt-1">
                {isSuper
                  ? `${defaulterSeries.reduce((s, d) => s + d.defaultersCount, 0)} defaulter record(s)`
                  : `${schoolMetrics?.kpis.feeDefaultersCount ?? 0} pending student(s)`}
              </div>
            </div>
          </div>

          {/* Charts Row 1: Attendance Trend (Line) + Fee Collection Trend (Bar) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                    Attendance Trend
                  </h3>
                  <p className="text-[11px] text-[#57534E]">
                    Monthly attendance percentage ({monthlySeries.length}-month trend)
                  </p>
                </div>
              </div>
              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E0D4" />
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#57534E' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#57534E' }} />
                    <Tooltip formatter={(v: unknown) => [`${v ?? 0}%`, 'Attendance']} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line
                      type="monotone"
                      dataKey="attendancePct"
                      name="Attendance %"
                      stroke="#7F1D1D"
                      strokeWidth={3}
                      dot={{ r: 4, fill: '#C2410C' }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs min-w-0">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                    Fee Collection Trend
                  </h3>
                  <p className="text-[11px] text-[#57534E]">
                    Monthly fee collected vs pending (PKR)
                  </p>
                </div>
              </div>
              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E0D4" />
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#57534E' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#57534E' }} />
                    <Tooltip
                      formatter={(val: unknown) => `Rs. ${Number(val ?? 0).toLocaleString()}`}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="feeCollected"
                      name="Collected (PKR)"
                      fill="#059669"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="feePending"
                      name="Pending (PKR)"
                      fill="#C2410C"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2: Student Growth (Area) + Gender Breakdown (Pie) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs min-w-0">
              <div className="mb-3">
                <h3 className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                  Student Growth Over Time
                </h3>
                <p className="text-[11px] text-[#57534E]">
                  Cumulative active enrollment across monthly snapshots
                </p>
              </div>
              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlySeries}>
                    <defs>
                      <linearGradient id="pakeduGrowthFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#C2410C" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#C2410C" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E0D4" />
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#57534E' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#57534E' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area
                      type="monotone"
                      dataKey="totalStudents"
                      name="Total Enrolled"
                      stroke="#7F1D1D"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#pakeduGrowthFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs min-w-0">
              <div className="mb-3">
                <h3 className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                  Gender Breakdown
                </h3>
                <p className="text-[11px] text-[#57534E]">
                  Male vs Female student ratio (zero PII)
                </p>
              </div>
              {genderBreakdown.every((g) => g.value === 0) ? (
                <div className="h-[230px] flex items-center justify-center text-xs text-[#78716C] text-center px-4">
                  Gender snapshot counts will appear after enrollment sync.
                </div>
              ) : (
                <div className="h-[230px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={genderBreakdown}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={4}
                        label={(entry: { name?: string; percent?: number }) =>
                          `${entry.name || ''} ${Math.round((entry.percent || 0) * 100)}%`
                        }
                      >
                        {genderBreakdown.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={PIE_GENDER_COLORS[idx % PIE_GENDER_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown, name: unknown) => [
                          `${Number(val ?? 0)} student(s)`,
                          String(name || ''),
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.10)] text-xs">
                {genderBreakdown.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between px-2">
                    <span className="flex items-center gap-1.5 font-semibold text-[#57534E]">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: PIE_GENDER_COLORS[idx] }}
                      />
                      {item.name}
                    </span>
                    <span className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      {item.value} ({item.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Chart Row 3: Fee Defaulters by Class (or School for Super Admin All-Schools) */}
          <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                  {isSuper && selectedSuperSchoolId === 'ALL'
                    ? 'Pending Fees & Defaulters by School'
                    : 'Fee Defaulters — Pending Fees by Class'}
                </h3>
                <p className="text-[11px] text-[#57534E]">
                  Outstanding dues (PKR) from pre-calculated balances
                </p>
              </div>
            </div>

            {defaulterSeries.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#78716C]">
                No pending fee defaulters recorded in this period.
              </div>
            ) : (
              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={defaulterSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E0D4" />
                    <XAxis dataKey="classLabel" tick={{ fontSize: 11, fill: '#57534E' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#57534E' }} />
                    <Tooltip
                      formatter={(val: unknown) => `Rs. ${Number(val ?? 0).toLocaleString()}`}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="pendingAmount"
                      name="Pending Dues (PKR)"
                      fill="#B45309"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="collectedAmount"
                      name="Collected (PKR)"
                      fill="#7F1D1D"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Also keep Custom Report Builder accessible directly below for School Admins */}
          {!isSuper && !isImpersonating && <CustomReportBuilderPanel />}
        </>
      )}
    </div>
  );
};

function isReadOnlyFallback(isImpersonating: boolean, isSuperAdmin: boolean): boolean {
  return Boolean(isImpersonating && isSuperAdmin);
}
