import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Search,
  Download,
  RefreshCw,
  Trash2,
  Filter,
  Lock,
  Clock,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useSms } from '../context/SmsContext';
import type { AuditLogAction, AuditLogFilterState } from '../types';
import {
  ALL_AUDIT_ACTIONS,
  AUDIT_ACTION_LABELS,
  buildAuditLogsCsvBlob,
  canUserClearOldAuditLogs,
  canUserViewAuditLogs,
  createDefaultAuditFilterState,
  filterAuditLogs,
  findExpiredAuditLogs,
} from '../utils/auditLogHelpers';
import { saveFileUniversal } from '../../cv-builder/lib/mobileFileSaver';

const PAGE_SIZE = 25;

const ACTION_BADGE_CLASSES: Record<AuditLogAction, string> = {
  student_added: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  student_edited: 'bg-amber-50 text-amber-800 border-amber-200',
  student_deleted: 'bg-rose-50 text-rose-800 border-rose-200',
  fee_structure_changed: 'bg-[#F3EFEA] text-[#58181D] border-[#E7E0D4]',
  fee_collected: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  teacher_approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  teacher_rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  salary_paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  exam_created: 'bg-amber-50 text-amber-800 border-amber-200',
  exam_published: 'bg-[#7F1D1D]/10 text-[#7F1D1D] border-[#7F1D1D]/30',
  marks_entered: 'bg-[#F3EFEA] text-[#1C1917] border-[#E7E0D4]',
  subscription_changed: 'bg-[#C2410C]/10 text-[#9A3412] border-[#C2410C]/30',
  login: 'bg-[#FAF8F5] text-[#57534E] border-[#E7E0D4]',
  logout: 'bg-[#FAF8F5] text-[#57534E] border-[#E7E0D4]',
};

export const AuditLogViewerPanel: React.FC<{
  mode?: 'auto' | 'super_admin' | 'school';
}> = ({ mode = 'auto' }) => {
  const {
    userRole,
    isSuperAdmin,
    isImpersonating,
    activeSchool,
    registeredSchools,
    auditLogs,
    auditRetentionDays,
    loadingAuditLogs,
    loadAuditLogsForSchool,
    loadAllSchoolsAuditLogs,
    updateAuditRetentionDays,
    clearOldAuditLogs,
  } = useSms();

  const canView = canUserViewAuditLogs({
    isSuperAdmin,
    isImpersonating,
    effectiveRole: userRole,
    activeSchoolId: activeSchool.id,
  });

  const canClearOld = canUserClearOldAuditLogs({
    isSuperAdmin,
    isImpersonating,
  });

  const isSuperView = (mode === 'super_admin' || isSuperAdmin) && !isImpersonating;

  const [filters, setFilters] = useState<AuditLogFilterState>(() =>
    createDefaultAuditFilterState()
  );
  const [retentionInputDays, setRetentionInputDays] = useState<number>(
    auditRetentionDays || 365
  );
  const [page, setPage] = useState(1);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const [isClearing, setIsClearing] = useState(false);

  const actorOptions = useMemo(() => {
    const map = new Map<string, string>();
    auditLogs.forEach((log) => {
      if (log.performedByUid && !map.has(log.performedByUid)) {
        map.set(
          log.performedByUid,
          `${log.performedByName} (${log.performedByRole})`
        );
      }
    });
    return Array.from(map.entries()).map(([uid, label]) => ({ uid, label }));
  }, [auditLogs]);

  const filteredLogs = useMemo(
    () => filterAuditLogs(auditLogs, filters),
    [auditLogs, filters]
  );

  const expiredPreviewCount = useMemo(
    () => findExpiredAuditLogs(auditLogs, auditRetentionDays).length,
    [auditLogs, auditRetentionDays]
  );

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedLogs = filteredLogs.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  if (!canView) {
    return (
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-[#7F1D1D] mx-auto" />
        <h3 className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
          Audit Logs Restricted to Administrators
        </h3>
        <p className="text-xs text-[#57534E] dark:text-[#D6CCC2]">
          Only verified School Administrators (own school) and Super Admin (platform-wide) can inspect audit trails.
        </p>
      </div>
    );
  }

  const handleRefresh = async () => {
    setStatusMessage(null);
    if (isSuperView) {
      await loadAllSchoolsAuditLogs();
    } else {
      await loadAuditLogsForSchool(activeSchool.id);
    }
  };

  const handleExportCsv = async () => {
    const blob = buildAuditLogsCsvBlob(filteredLogs);
    const stamp = new Date().toISOString().split('T')[0];
    const scopeSlug = isSuperView
      ? filters.schoolId !== 'ALL'
        ? filters.schoolId
        : 'all-schools'
      : activeSchool.id || 'school';
    const fileName = `pakedu-audit-logs-${scopeSlug}-${stamp}.csv`;
    await saveFileUniversal(blob, fileName, 'text/csv;charset=utf-8;');
    setStatusMessage({
      type: 'success',
      text: `Exported ${filteredLogs.length} immutable audit record(s) to ${fileName}.`,
    });
  };

  const handleSaveRetention = async () => {
    const ok = await updateAuditRetentionDays(
      retentionInputDays,
      isSuperView && filters.schoolId !== 'ALL' ? filters.schoolId : undefined
    );
    if (ok) {
      setStatusMessage({
        type: 'success',
        text: `Audit retention policy updated to ${retentionInputDays} days.`,
      });
    } else {
      setStatusMessage({
        type: 'error',
        text: 'Unable to update retention policy.',
      });
    }
  };

  const handleClearOldLogs = async () => {
    if (!canClearOld) return;
    setIsClearing(true);
    setStatusMessage(null);
    try {
      const removed = await clearOldAuditLogs(
        filters.schoolId !== 'ALL' ? filters.schoolId : undefined
      );
      setStatusMessage({
        type: removed > 0 ? 'success' : 'info',
        text:
          removed > 0
            ? `Cleared ${removed} archived audit log(s) older than ${auditRetentionDays} days.`
            : `No audit logs are older than the ${auditRetentionDays}-day retention cutoff.`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to clear expired audit logs.',
      });
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Top Actions */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#7F1D1D]" />
              <h2 className="text-base sm:text-lg font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                {isSuperView ? 'Platform-Wide Audit Logs' : 'School Audit Logs'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#7F1D1D]/10 text-[#7F1D1D] dark:text-[#FCA5A5] flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>Immutable Append-Only</span>
              </span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] mt-1">
              {isSuperView
                ? `Tracking critical actions across ${registeredSchools.length} school(s) · Retention: ${auditRetentionDays} days`
                : `Critical activity trail for ${activeSchool.name} · Retention Policy: ${auditRetentionDays} days`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loadingAuditLogs}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.16)] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#7F1D1D] flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAuditLogs ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV ({filteredLogs.length})</span>
            </button>

            {canClearOld && (
              <button
                type="button"
                onClick={handleClearOldLogs}
                disabled={isClearing}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {isClearing
                    ? 'Clearing...'
                    : `Clear Old Logs${expiredPreviewCount > 0 ? ` (${expiredPreviewCount})` : ''}`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Retention Policy Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.10)] text-xs">
          <div className="flex items-center gap-2 text-[#57534E] dark:text-[#D6CCC2]">
            <Clock className="w-4 h-4 text-[#C2410C]" />
            <span>
              Retention Window: <strong>{auditRetentionDays} days</strong> (default 1 year / 365 days). Logs cannot be edited after creation.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Audit retention policy days"
              value={retentionInputDays}
              onChange={(e) => setRetentionInputDays(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value={90}>90 Days</option>
              <option value={180}>180 Days</option>
              <option value={365}>1 Year (365 Days)</option>
              <option value={730}>2 Years (730 Days)</option>
            </select>
            <button
              type="button"
              onClick={handleSaveRetention}
              className="px-3 py-1.5 rounded-lg bg-[#7F1D1D] hover:bg-[#58181D] text-white text-xs font-bold transition cursor-pointer"
            >
              Save Policy
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : statusMessage.type === 'info'
                ? 'bg-[#FAF8F5] border-[#E7E0D4] text-[#57534E]'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}
      </div>

      {/* Filters Card */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold uppercase tracking-wider text-[#57534E] flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#C2410C]" />
            <span>Filter Audit Trail</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilters(createDefaultAuditFilterState());
              setPage(1);
            }}
            className="text-[11px] font-bold text-[#7F1D1D] dark:text-[#FCA5A5] hover:underline cursor-pointer"
          >
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {/* Search */}
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search description, actor, target ID..."
              value={filters.searchQuery}
              onChange={(e) => {
                setFilters((f) => ({ ...f, searchQuery: e.target.value }));
                setPage(1);
              }}
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5]"
            />
          </div>

          {/* Action Type */}
          <div>
            <select
              aria-label="Filter by action type"
              value={filters.action}
              onChange={(e) => {
                setFilters((f) => ({
                  ...f,
                  action: e.target.value as AuditLogFilterState['action'],
                }));
                setPage(1);
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="ALL">All Actions</option>
              {ALL_AUDIT_ACTIONS.map((act) => (
                <option key={act} value={act}>
                  {AUDIT_ACTION_LABELS[act]}
                </option>
              ))}
            </select>
          </div>

          {/* Performed By User */}
          <div>
            <select
              aria-label="Filter by user"
              value={filters.performedByUid}
              onChange={(e) => {
                setFilters((f) => ({ ...f, performedByUid: e.target.value }));
                setPage(1);
              }}
              className="w-full px-2.5 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="ALL">All Users ({actorOptions.length})</option>
              {actorOptions.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>

          {/* Date From */}
          <div>
            <input
              type="date"
              aria-label="Date from"
              value={filters.dateFrom || ''}
              onChange={(e) => {
                setFilters((f) => ({ ...f, dateFrom: e.target.value || undefined }));
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
            />
          </div>

          {/* Date To */}
          <div>
            <input
              type="date"
              aria-label="Date to"
              value={filters.dateTo || ''}
              onChange={(e) => {
                setFilters((f) => ({ ...f, dateTo: e.target.value || undefined }));
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]"
            />
          </div>
        </div>

        {isSuperView && (
          <div className="pt-1 flex items-center gap-2">
            <label className="text-[11px] font-bold text-[#57534E]">School Scope:</label>
            <select
              value={filters.schoolId}
              onChange={(e) => {
                setFilters((f) => ({ ...f, schoolId: e.target.value }));
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="ALL">All Schools ({registeredSchools.length})</option>
              {registeredSchools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.district})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Audit Log Table */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-[780px] w-full text-xs text-left">
            <thead className="bg-[#F3EFEA] dark:bg-[#2C1215] text-[11px] uppercase text-[#57534E] dark:text-[#D6CCC2]">
              <tr>
                <th className="py-3 px-4 font-bold">Timestamp</th>
                <th className="py-3 px-4 font-bold">Action</th>
                <th className="py-3 px-4 font-bold">Description</th>
                <th className="py-3 px-4 font-bold">Performed By</th>
                <th className="py-3 px-4 font-bold">Target</th>
                {isSuperView && <th className="py-3 px-4 font-bold">School</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E0D4] dark:divide-[rgba(255,253,249,0.10)]">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={isSuperView ? 6 : 5}
                    className="py-12 text-center text-[#78716C]"
                  >
                    No audit log entries match the selected filters yet.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-[#FAF8F5] dark:hover:bg-[#2C1215]/40 transition align-top"
                  >
                    <td className="py-3 px-4 font-mono text-[11px] text-[#57534E] dark:text-[#D6CCC2] whitespace-nowrap">
                      {log.timestamp ? new Date(log.timestamp).toLocaleString() : '-'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${
                          ACTION_BADGE_CLASSES[log.action] || 'bg-[#FAF8F5] text-[#57534E] border-[#E7E0D4]'
                        }`}
                      >
                        {AUDIT_ACTION_LABELS[log.action] || log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#1C1917] dark:text-[#FAF8F5] font-medium max-w-md">
                      <div>{log.description}</div>
                      {log.metadata && Object.keys(log.metadata).length > 0 && (
                        <div className="mt-1 text-[10px] font-mono text-[#78716C] break-all">
                          {Object.entries(log.metadata)
                            .map(([k, v]) => `${k}: ${String(v)}`)
                            .join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        {log.performedByName}
                      </div>
                      <div className="text-[10px] uppercase tracking-wider text-[#78716C]">
                        {log.performedByRole}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold uppercase text-[10px] text-[#7F1D1D] dark:text-[#FCA5A5]">
                        {log.targetType}
                      </div>
                      <div className="font-mono text-[11px] text-[#57534E] dark:text-[#D6CCC2]">
                        {log.targetId}
                      </div>
                    </td>
                    {isSuperView && (
                      <td className="py-3 px-4 text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2] whitespace-nowrap">
                        {log.schoolName || log.schoolId}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filteredLogs.length > PAGE_SIZE && (
          <div className="px-4 py-3 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.10)] flex items-center justify-between text-xs text-[#57534E]">
            <span>
              Page {safePage} of {totalPages} ({filteredLogs.length} entries)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-[#E7E0D4] disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded-lg border border-[#E7E0D4] disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
