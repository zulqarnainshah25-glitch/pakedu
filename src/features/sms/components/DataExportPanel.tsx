import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  FileSpreadsheet,
  FolderArchive,
  Users,
  GraduationCap,
  Banknote,
  CalendarCheck2,
  Award,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  CalendarClock,
  Upload,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { useSms } from '../context/SmsContext';
import type {
  BackupScheduleFrequency,
  ExportDataType,
  ExportFileFormat,
  ExportHistoryRecord,
  ExportProgressState,
  School,
} from '../types';
import {
  EXPORT_TYPE_LABELS,
  getExportRemainingLabel,
  isExportLinkExpired,
  parseExportedBackupForMigration,
  type MigrationImportPreview,
} from '../utils/dataExportHelpers';

interface DataExportPanelProps {
  targetSchool?: School;
  supportMode?: boolean;
}

export const DataExportPanel: React.FC<DataExportPanelProps> = ({
  targetSchool,
  supportMode = false,
}) => {
  const {
    activeSchool,
    registeredSchools,
    isSuperAdmin,
    isImpersonating,
    students,
    teachers,
    feePayments,
    examMarks,
    classes,
    exportHistory,
    backupScheduleSettings,
    canExportSchoolData,
    loadExportHistoryForSchool,
    saveBackupScheduleSettings,
    runSchoolDataExport,
    downloadRecentExport,
    importMigrationBackupData,
  } = useSms();

  const isStandaloneSuperAdmin = isSuperAdmin && !isImpersonating && !targetSchool;
  const effectiveSupportMode = supportMode || isStandaloneSuperAdmin;
  const [selectedSupportSchoolId, setSelectedSupportSchoolId] = useState<string>(
    () => registeredSchools[0]?.id || activeSchool.id || ''
  );

  useEffect(() => {
    if (
      isStandaloneSuperAdmin &&
      registeredSchools.length > 0 &&
      !registeredSchools.some((s) => s.id === selectedSupportSchoolId)
    ) {
      setSelectedSupportSchoolId(registeredSchools[0].id);
    }
  }, [isStandaloneSuperAdmin, registeredSchools, selectedSupportSchoolId]);

  const school = useMemo(() => {
    if (targetSchool) return targetSchool;
    if (isStandaloneSuperAdmin && registeredSchools.length > 0) {
      return (
        registeredSchools.find((s) => s.id === selectedSupportSchoolId) ||
        registeredSchools[0] ||
        activeSchool
      );
    }
    return activeSchool;
  }, [targetSchool, isStandaloneSuperAdmin, registeredSchools, selectedSupportSchoolId, activeSchool]);
  const [schoolScopedHistory, setSchoolScopedHistory] = useState<ExportHistoryRecord[]>([]);
  const [monthFilter, setMonthFilter] = useState<string>(new Date().toISOString().slice(0, 7));
  const [activeExportingType, setActiveExportingType] = useState<ExportDataType | null>(null);
  const [progress, setProgress] = useState<ExportProgressState | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Scheduled Backup state
  const [schedEnabled, setSchedEnabled] = useState(backupScheduleSettings.enabled);
  const [schedFrequency, setSchedFrequency] = useState<BackupScheduleFrequency>(
    backupScheduleSettings.frequency
  );
  const [schedDayOfWeek, setSchedDayOfWeek] = useState<number>(
    backupScheduleSettings.dayOfWeek ?? 1
  );
  const [schedDayOfMonth, setSchedDayOfMonth] = useState<number>(
    backupScheduleSettings.dayOfMonth ?? 1
  );
  const [schedExportType, setSchedExportType] = useState<ExportDataType>(
    backupScheduleSettings.exportType || 'complete_backup'
  );
  const [schedFormat, setSchedFormat] = useState<ExportFileFormat>(
    backupScheduleSettings.format || 'zip'
  );
  const [schedEmail, setSchedEmail] = useState<string>(
    backupScheduleSettings.recipientEmail || ''
  );
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);

  // Bonus Migration Import state
  const [migrationPreview, setMigrationPreview] = useState<MigrationImportPreview | null>(null);
  const [createMissingClasses, setCreateMissingClasses] = useState(true);
  const [isMigrating, setIsMigrating] = useState(false);

  useEffect(() => {
    setSchedEnabled(backupScheduleSettings.enabled);
    setSchedFrequency(backupScheduleSettings.frequency);
    setSchedDayOfWeek(backupScheduleSettings.dayOfWeek ?? 1);
    setSchedDayOfMonth(backupScheduleSettings.dayOfMonth ?? 1);
    setSchedExportType(backupScheduleSettings.exportType || 'complete_backup');
    setSchedFormat(backupScheduleSettings.format || 'zip');
    setSchedEmail(backupScheduleSettings.recipientEmail || '');
  }, [backupScheduleSettings]);

  useEffect(() => {
    if (!school?.id) return;
    if (effectiveSupportMode || school.id !== activeSchool.id) {
      void loadExportHistoryForSchool(school.id).then((list) => {
        setSchoolScopedHistory(list || []);
      });
    }
  }, [school?.id, activeSchool.id, effectiveSupportMode, loadExportHistoryForSchool]);

  const displayedHistory = useMemo(() => {
    if (effectiveSupportMode && school?.id && school.id !== activeSchool.id) {
      return schoolScopedHistory.length > 0 ? schoolScopedHistory : exportHistory;
    }
    return exportHistory;
  }, [effectiveSupportMode, school?.id, activeSchool.id, schoolScopedHistory, exportHistory]);

  if (!canExportSchoolData) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2.5">
        <Lock className="w-4 h-4 shrink-0" />
        <span>
          <strong>Access Restricted:</strong> Data Export &amp; Backup is exclusively restricted to verified School Administrators and Portal Super Admin (support mode).
        </span>
      </div>
    );
  }

  const handleRunExport = async (exportType: ExportDataType, format: ExportFileFormat) => {
    if (!school?.id) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setActiveExportingType(exportType);
    setProgress({
      processed: 0,
      total: 1,
      stage: `Initializing ${EXPORT_TYPE_LABELS[exportType]}...`,
      percent: 5,
    });

    try {
      const record = await runSchoolDataExport({
        targetSchool: school,
        exportType,
        format,
        monthFilter: exportType === 'attendance' || exportType === 'fees' ? monthFilter : undefined,
        onProgress: (p) => setProgress(p),
      });

      if (effectiveSupportMode) {
        setSchoolScopedHistory((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
      }

      setStatusMessage(
        `${EXPORT_TYPE_LABELS[exportType]} exported (${record.recordCount} records · ${record.fileSizeLabel}). Download link active for 24 hours.`
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to generate data export.');
    } finally {
      setActiveExportingType(null);
      setProgress(null);
    }
  };

  const handleDownloadRecent = async (record: ExportHistoryRecord) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setDownloadingId(record.id);
    try {
      const res = await downloadRecentExport(record);
      if (!res.ok) {
        setErrorMessage(res.reason || 'Unable to download export.');
      } else {
        setStatusMessage(`Downloaded ${record.fileName} cleanly.`);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSchedule(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const ok = await saveBackupScheduleSettings({
        enabled: schedEnabled,
        frequency: schedFrequency,
        dayOfWeek: schedDayOfWeek,
        dayOfMonth: schedDayOfMonth,
        exportType: schedExportType,
        format: schedExportType === 'complete_backup' ? 'zip' : schedFormat,
        recipientEmail: schedEmail.trim().toLowerCase(),
      });
      if (ok) {
        setStatusMessage('Scheduled automatic backup configuration saved to Firestore.');
      } else {
        setErrorMessage('Failed to save backup schedule settings.');
      }
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const handleMigrationFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const buffer = await file.arrayBuffer();
      const preview = await parseExportedBackupForMigration(file.name, buffer, classes);
      setMigrationPreview(preview);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to read exported migration archive.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRunMigrationImport = async () => {
    if (!migrationPreview) return;
    setIsMigrating(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const summary = await importMigrationBackupData({
        classesToCreate: createMissingClasses ? migrationPreview.classes : [],
        studentsToImport: migrationPreview.students.map((rec, idx) => ({
          rowNumber: idx + 2,
          rawRow: rec as any,
          record: rec,
        })),
        teachersToImport: migrationPreview.teachers.map((rec, idx) => ({
          rowNumber: idx + 2,
          rawRow: rec as any,
          record: rec,
        })),
      });
      setStatusMessage(
        `Migration complete: ${summary.classesCreated} classes ensured, ${summary.studentsImported} students & ${summary.teachersImported} teachers imported.`
      );
      setMigrationPreview(null);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Migration import failed.');
    } finally {
      setIsMigrating(false);
    }
  };

  const exportCatalog: Array<{
    type: ExportDataType;
    title: string;
    subtitle: string;
    countLabel: string;
    icon: React.ReactNode;
    isZip?: boolean;
  }> = [
    {
      type: 'students',
      title: '1. Student List',
      subtitle: 'Full GR register, guardian phones, B-Form, concessions & portal invite codes',
      countLabel: effectiveSupportMode ? 'School Scope' : `${students.length} students`,
      icon: <GraduationCap className="w-4 h-4 text-[#7F1D1D] dark:text-[#FCA5A5]" />,
    },
    {
      type: 'teachers',
      title: '2. Teacher List',
      subtitle: 'Faculty roster, designations, CNIC, joining dates & assigned classes',
      countLabel: effectiveSupportMode ? 'School Scope' : `${teachers.length} teachers`,
      icon: <Users className="w-4 h-4 text-[#7F1D1D] dark:text-[#FCA5A5]" />,
    },
    {
      type: 'fees',
      title: '3. Fee Collection Report',
      subtitle: 'All fee vouchers, payments, partial balances, concessions & receipts',
      countLabel: effectiveSupportMode ? 'School Scope' : `${feePayments.length} vouchers`,
      icon: <Banknote className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />,
    },
    {
      type: 'attendance',
      title: '4. Monthly Attendance Report',
      subtitle: 'Student-wise Present, Absent, Leave, Late & attendance percentage summary',
      countLabel: `Period: ${monthFilter === 'all' ? 'All Months' : monthFilter}`,
      icon: <CalendarCheck2 className="w-4 h-4 text-[#C2410C]" />,
    },
    {
      type: 'exams',
      title: '5. Exam Results',
      subtitle: 'Complete marks ledger, subject breakdown, percentages, grades & pass/fail',
      countLabel: effectiveSupportMode ? 'School Scope' : `${examMarks.length} mark sheets`,
      icon: <Award className="w-4 h-4 text-amber-700 dark:text-amber-400" />,
    },
    {
      type: 'complete_backup',
      title: '6. Complete School Backup (ZIP)',
      subtitle: 'Bundled CSV sheets, lossless JSON migration bundle & school manifest',
      countLabel: 'All Modules + Migration Bundle',
      icon: <FolderArchive className="w-4 h-4 text-[#7F1D1D] dark:text-[#FED7AA]" />,
      isZip: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-2">
                <FolderArchive className="w-5 h-5 text-[#7F1D1D]" />
                <span>Data Backup &amp; Export Center</span>
              </h2>
              {effectiveSupportMode && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#FEF2F2] text-[#7F1D1D] border border-[#FECACA] text-[10px] font-bold uppercase">
                  Super Admin Support Export
                </span>
              )}
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] mt-1">
              {school.name} (SEMIS {school.semisCode || 'N/A'}) · Export institutional records cleanly for archival backups or school migration.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {isStandaloneSuperAdmin && registeredSchools.length > 0 && (
              <div className="flex items-center gap-2">
                <label className="font-semibold text-[#57534E] dark:text-[#D6CCC2] whitespace-nowrap">
                  Target School:
                </label>
                <select
                  aria-label="Target school for export"
                  value={school.id}
                  onChange={(e) => setSelectedSupportSchoolId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.2)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-bold"
                >
                  {registeredSchools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.district})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label className="font-semibold text-[#57534E] dark:text-[#D6CCC2] whitespace-nowrap">
              Month Filter:
            </label>
            <input
              type="month"
              value={monthFilter === 'all' ? '' : monthFilter}
              onChange={(e) => setMonthFilter(e.target.value || 'all')}
              className="px-2.5 py-1.5 rounded-lg border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.2)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold"
            />
            {monthFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setMonthFilter('all')}
                className="px-2 py-1 rounded-lg bg-[#F3EFEA] dark:bg-[#2C1215] text-[11px] font-semibold cursor-pointer"
              >
                All
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {activeExportingType && progress && (
          <div className="mt-4 p-3.5 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/60 border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#7F1D1D]" />
                <span>{progress.stage}</span>
              </span>
              <span className="font-mono">{progress.percent}%</span>
            </div>
            <div className="w-full h-2.5 bg-[#E7E0D4] dark:bg-[#190D0E] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#7F1D1D] transition-all duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 6 Export Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {exportCatalog.map((item) => {
          const busy = activeExportingType !== null;
          return (
            <div
              key={item.type}
              className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm text-[#1C1917] dark:text-[#FAF8F5]">
                    {item.icon}
                    <span>{item.title}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#F3EFEA] dark:bg-[#2C1215] text-[10px] font-semibold text-[#57534E] dark:text-[#D6CCC2]">
                    {item.countLabel}
                  </span>
                </div>
                <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] leading-relaxed">
                  {item.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E7E0D4]/60 dark:border-[rgba(255,253,249,0.08)]">
                {item.isZip ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRunExport('complete_backup', 'zip')}
                    className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition"
                  >
                    <FolderArchive className="w-3.5 h-3.5" />
                    <span>Download Complete Backup (.ZIP)</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRunExport(item.type, 'csv')}
                      className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRunExport(item.type, 'xlsx')}
                      className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215] hover:bg-[#F3EFEA] text-[#58181D] dark:text-[#FED7AA] border border-[#D6CCC2] dark:border-[#7F1D1D]/60 disabled:opacity-50 text-xs font-semibold cursor-pointer transition"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Exports History (24-Hour Security Expiration) */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#7F1D1D]" />
              <span>Recent Exports &amp; Download Links</span>
            </h3>
            <p className="text-[11px] text-[#57534E] dark:text-[#D6CCC2]">
              Stored in Firestore (`schools/&#123;schoolId&#125;/exportHistory`) · Download links expire automatically after 24 hours.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#78716C]">
            {displayedHistory.length} recorded export(s)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[680px] w-full text-xs text-left">
            <thead className="bg-[#FAF8F5] dark:bg-[#2C1215]/70 text-[11px] uppercase text-[#57534E] dark:text-[#D6CCC2]">
              <tr>
                <th className="py-2.5 px-4">Export Type</th>
                <th className="py-2.5 px-4">Records &amp; Size</th>
                <th className="py-2.5 px-4">Created</th>
                <th className="py-2.5 px-4">Status &amp; Expiry</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E0D4]/60 dark:divide-[rgba(255,253,249,0.08)]">
              {displayedHistory.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#78716C]">
                    No exports generated yet. Choose any dataset above to create your first backup.
                  </td>
                </tr>
              ) : (
                displayedHistory.slice(0, 15).map((rec) => {
                  const expired = isExportLinkExpired(rec);
                  return (
                    <tr key={rec.id} className="hover:bg-[#FAF8F5]/50 dark:hover:bg-[#2C1215]/20">
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                          {EXPORT_TYPE_LABELS[rec.exportType] || rec.exportType}
                        </div>
                        <div className="text-[11px] font-mono text-[#78716C]">
                          {rec.fileName} · {rec.format.toUpperCase()}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-mono">
                        <div>{rec.recordCount.toLocaleString()} rows</div>
                        <div className="text-[11px] text-[#78716C]">{rec.fileSizeLabel}</div>
                      </td>
                      <td className="py-2.5 px-4 text-[#57534E] dark:text-[#D6CCC2]">
                        <div>{new Date(rec.createdAt).toLocaleString()}</div>
                        <div className="text-[10px] text-[#78716C]">
                          By: {rec.requestedByName || rec.requestedByRole}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 space-y-1">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            rec.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : rec.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {rec.status}
                        </span>
                        <div
                          className={`text-[10px] font-semibold ${
                            expired ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {getExportRemainingLabel(rec.expiresAt)}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={
                            expired ||
                            rec.status !== 'completed' ||
                            downloadingId === rec.id
                          }
                          onClick={() => handleDownloadRecent(rec)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#7F1D1D] hover:bg-[#651414] disabled:bg-stone-200 disabled:text-stone-500 text-white text-[11px] font-bold cursor-pointer disabled:cursor-not-allowed transition"
                        >
                          <Download className="w-3 h-3" />
                          <span>{expired ? 'Expired' : downloadingId === rec.id ? 'Preparing...' : 'Download'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scheduled Backups + Bonus School Migration Import (School Admin Only) */}
      {!supportMode && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Scheduled Backups Card */}
          <form
            onSubmit={handleSaveSchedule}
            className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#7F1D1D]" />
                  <span>Scheduled Automatic Backups</span>
                </h3>
                <p className="text-[11px] text-[#57534E] dark:text-[#D6CCC2]">
                  Configure recurring weekly/monthly archive snapshots stored per school.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={schedEnabled}
                  onChange={(e) => setSchedEnabled(e.target.checked)}
                  className="rounded text-[#7F1D1D]"
                />
                <span>{schedEnabled ? 'Enabled' : 'Disabled'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#57534E] mb-1">Cadence</label>
                <select
                  value={schedFrequency}
                  onChange={(e) => setSchedFrequency(e.target.value as BackupScheduleFrequency)}
                  className="w-full px-2.5 py-2 rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] dark:bg-[#2C1215] font-semibold"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              {schedFrequency === 'weekly' && (
                <div>
                  <label className="block font-semibold text-[#57534E] mb-1">Day of Week</label>
                  <select
                    value={schedDayOfWeek}
                    onChange={(e) => setSchedDayOfWeek(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] dark:bg-[#2C1215] font-semibold"
                  >
                    <option value={1}>Monday</option>
                    <option value={2}>Tuesday</option>
                    <option value={3}>Wednesday</option>
                    <option value={4}>Thursday</option>
                    <option value={5}>Friday</option>
                    <option value={6}>Saturday</option>
                    <option value={0}>Sunday</option>
                  </select>
                </div>
              )}

              {schedFrequency === 'monthly' && (
                <div>
                  <label className="block font-semibold text-[#57534E] mb-1">Day of Month</label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={schedDayOfMonth}
                    onChange={(e) => setSchedDayOfMonth(Number(e.target.value) || 1)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] dark:bg-[#2C1215] font-semibold"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-[#57534E] mb-1">Dataset &amp; Format</label>
                <select
                  value={schedExportType}
                  onChange={(e) => setSchedExportType(e.target.value as ExportDataType)}
                  className="w-full px-2.5 py-2 rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] dark:bg-[#2C1215] font-semibold"
                >
                  <option value="complete_backup">Complete Backup (ZIP)</option>
                  <option value="students">Student List (CSV/Excel)</option>
                  <option value="fees">Fee Collection Report</option>
                  <option value="attendance">Attendance Report</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#57534E] mb-1">Admin Email Target</label>
                <input
                  type="email"
                  value={schedEmail}
                  onChange={(e) => setSchedEmail(e.target.value)}
                  placeholder="principal@school.edu.pk"
                  className="w-full px-2.5 py-2 rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] dark:bg-[#2C1215]"
                />
              </div>
            </div>

            {backupScheduleSettings.nextRunAt && schedEnabled && (
              <div className="text-[11px] text-[#57534E] font-mono">
                Next scheduled run: {new Date(backupScheduleSettings.nextRunAt).toLocaleString()}
              </div>
            )}

            <button
              type="submit"
              disabled={isSavingSchedule}
              className="px-4 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition"
            >
              {isSavingSchedule ? 'Saving Schedule...' : 'Save Backup Schedule'}
            </button>
          </form>

          {/* Bonus Migration Import Card */}
          <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#7F1D1D]" />
                <span>School Migration Import (From Previous Export)</span>
              </h3>
              <p className="text-[11px] text-[#57534E] dark:text-[#D6CCC2] mt-0.5">
                Migrate classes, students, and teachers from a previously exported PakEdu ZIP backup, JSON bundle, or CSV/Excel export file.
              </p>
            </div>

            <label className="block border-2 border-dashed border-[#D6CCC2] dark:border-[#7F1D1D]/50 hover:border-[#7F1D1D] rounded-xl p-4 text-center bg-[#FAF8F5] dark:bg-[#2C1215]/30 cursor-pointer transition">
              <input
                type="file"
                accept=".zip,.json,.csv,.xlsx,.xls"
                onChange={handleMigrationFileSelect}
                className="hidden"
              />
              <Upload className="w-6 h-6 text-[#7F1D1D] mx-auto mb-1.5" />
              <div className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Select Previously Exported Backup (.zip, .json, .csv, .xlsx)
              </div>
            </label>

            {migrationPreview && (
              <div className="p-3.5 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215]/60 border border-[#D6CCC2] space-y-2.5 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Ready: {migrationPreview.sourceLabel}</span>
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[#57534E] dark:text-[#D6CCC2]">
                  {migrationPreview.classes.length} classes · {migrationPreview.students.length} students ·{' '}
                  {migrationPreview.teachers.length} teachers detected
                </div>
                {migrationPreview.classes.length > 0 && (
                  <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                    <input
                      type="checkbox"
                      checked={createMissingClasses}
                      onChange={(e) => setCreateMissingClasses(e.target.checked)}
                      className="rounded text-[#7F1D1D]"
                    />
                    <span>Auto-create missing class sections in {school.name}</span>
                  </label>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isMigrating}
                    onClick={handleRunMigrationImport}
                    className="px-3.5 py-1.5 rounded-lg bg-[#7F1D1D] hover:bg-[#651414] disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                  >
                    {isMigrating ? 'Migrating Records...' : 'Migrate Backup Into School'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMigrationPreview(null)}
                    className="px-3 py-1.5 rounded-lg bg-[#F3EFEA] dark:bg-[#2C1215] text-xs font-semibold cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
