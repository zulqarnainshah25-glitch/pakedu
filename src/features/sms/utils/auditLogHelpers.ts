import Papa from 'papaparse';
import type {
  AuditLogAction,
  AuditLogFilterState,
  AuditLogRecord,
  AuditLogRetentionSettings,
  AuditLogTargetType,
  UserRole,
} from '../types';

export const DEFAULT_AUDIT_RETENTION_DAYS = 365;
const MS_PER_DAY = 86_400_000;

export const AUDIT_ACTION_LABELS: Record<AuditLogAction, string> = {
  student_added: 'Student Added',
  student_edited: 'Student Edited',
  student_deleted: 'Student Deleted',
  fee_structure_changed: 'Fee Structure Changed',
  fee_collected: 'Fee Collected',
  teacher_approved: 'Teacher Approved',
  teacher_rejected: 'Teacher Rejected',
  salary_paid: 'Salary Paid',
  exam_created: 'Exam Created',
  exam_published: 'Exam Published',
  marks_entered: 'Marks Entered',
  subscription_changed: 'Subscription Changed',
  login: 'User Login',
  logout: 'User Logout',
};

export const ALL_AUDIT_ACTIONS: AuditLogAction[] = [
  'student_added',
  'student_edited',
  'student_deleted',
  'fee_structure_changed',
  'fee_collected',
  'teacher_approved',
  'teacher_rejected',
  'salary_paid',
  'exam_created',
  'exam_published',
  'marks_entered',
  'subscription_changed',
  'login',
  'logout',
];

export function sanitizeAuditMetadata(
  input?: Record<string, unknown>
): Record<string, string | number | boolean> | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [rawKey, rawVal] of Object.entries(input)) {
    const key = String(rawKey || '').trim().slice(0, 64);
    if (!key || rawVal === undefined || rawVal === null) continue;
    if (
      typeof rawVal === 'string' ||
      typeof rawVal === 'number' ||
      typeof rawVal === 'boolean'
    ) {
      if (typeof rawVal === 'number' && !Number.isFinite(rawVal)) continue;
      out[key] = typeof rawVal === 'string' ? rawVal.slice(0, 240) : rawVal;
    } else {
      try {
        out[key] = JSON.stringify(rawVal).slice(0, 240);
      } catch {
        // Ignore unserializable nested objects
      }
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function buildAuditLogEntry(params: {
  schoolId: string;
  schoolName?: string;
  action: AuditLogAction;
  description: string;
  performedByUid: string;
  performedByName: string;
  performedByRole: UserRole;
  targetId: string;
  targetType: AuditLogTargetType;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
  timestamp?: string;
}): AuditLogRecord {
  const nowIso = params.timestamp || new Date().toISOString();
  const id = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const metadata = sanitizeAuditMetadata(params.metadata);

  const record: AuditLogRecord = {
    id,
    schoolId: params.schoolId,
    schoolName: params.schoolName?.trim() || undefined,
    action: params.action,
    description: (params.description || AUDIT_ACTION_LABELS[params.action]).trim().slice(0, 1000),
    performedByUid: params.performedByUid || 'unknown',
    performedByName: (params.performedByName || 'Portal User').trim().slice(0, 200),
    performedByRole: params.performedByRole || 'admin',
    targetId: String(params.targetId || 'system').trim().slice(0, 200),
    targetType: params.targetType,
    timestamp: nowIso,
    ipAddress: params.ipAddress?.trim() || undefined,
    metadata,
  };
  return record;
}

export function createDefaultAuditFilterState(): AuditLogFilterState {
  return {
    action: 'ALL',
    performedByUid: 'ALL',
    schoolId: 'ALL',
    searchQuery: '',
  };
}

export function buildDefaultAuditRetentionSettings(
  schoolId: string
): AuditLogRetentionSettings {
  return {
    id: 'config',
    schoolId,
    retentionDays: DEFAULT_AUDIT_RETENTION_DAYS,
  };
}

export function canUserViewAuditLogs(params: {
  isSuperAdmin: boolean;
  isImpersonating: boolean;
  effectiveRole: UserRole;
  activeSchoolId?: string;
  targetSchoolId?: string;
}): boolean {
  const { isSuperAdmin, isImpersonating, effectiveRole, activeSchoolId, targetSchoolId } = params;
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
  if (targetSchoolId && activeSchoolId && targetSchoolId !== activeSchoolId) {
    return false;
  }
  return true;
}

export function canUserClearOldAuditLogs(params: {
  isSuperAdmin: boolean;
  isImpersonating: boolean;
}): boolean {
  return Boolean(params.isSuperAdmin && !params.isImpersonating);
}

export function filterAuditLogs(
  logs: AuditLogRecord[],
  filters: AuditLogFilterState
): AuditLogRecord[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return [...logs]
    .filter((log) => {
      if (filters.schoolId !== 'ALL' && log.schoolId !== filters.schoolId) {
        return false;
      }
      if (filters.action !== 'ALL' && log.action !== filters.action) {
        return false;
      }
      if (
        filters.performedByUid !== 'ALL' &&
        log.performedByUid !== filters.performedByUid
      ) {
        return false;
      }
      const datePart = (log.timestamp || '').slice(0, 10);
      if (filters.dateFrom && datePart && datePart < filters.dateFrom) {
        return false;
      }
      if (filters.dateTo && datePart && datePart > filters.dateTo) {
        return false;
      }
      if (query) {
        const haystack = [
          log.action,
          AUDIT_ACTION_LABELS[log.action] || '',
          log.description,
          log.performedByName,
          log.performedByUid,
          log.targetId,
          log.targetType,
          log.schoolName || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
}

export function computeAuditRetentionCutoffIso(
  retentionDays = DEFAULT_AUDIT_RETENTION_DAYS,
  refDate = new Date()
): string {
  const clampedDays = Math.min(3650, Math.max(7, Math.round(retentionDays || DEFAULT_AUDIT_RETENTION_DAYS)));
  const cutoffMs = refDate.getTime() - clampedDays * MS_PER_DAY;
  return new Date(cutoffMs).toISOString();
}

export function findExpiredAuditLogs(
  logs: AuditLogRecord[],
  retentionDays = DEFAULT_AUDIT_RETENTION_DAYS,
  refDate = new Date()
): AuditLogRecord[] {
  const cutoffIso = computeAuditRetentionCutoffIso(retentionDays, refDate);
  const cutoffMs = Date.parse(cutoffIso);
  return logs.filter((log) => {
    const tsMs = Date.parse(log.timestamp || '');
    return Number.isFinite(tsMs) && tsMs < cutoffMs;
  });
}

function neutralizeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function buildAuditLogsCsvBlob(logs: AuditLogRecord[]): Blob {
  const rows = logs.map((log) => ({
    Timestamp: neutralizeCsvCell(log.timestamp),
    'School ID': neutralizeCsvCell(log.schoolId),
    School: neutralizeCsvCell(log.schoolName || ''),
    Action: neutralizeCsvCell(AUDIT_ACTION_LABELS[log.action] || log.action),
    'Action Key': neutralizeCsvCell(log.action),
    Description: neutralizeCsvCell(log.description),
    'Performed By': neutralizeCsvCell(log.performedByName),
    'Actor UID': neutralizeCsvCell(log.performedByUid),
    Role: neutralizeCsvCell(log.performedByRole),
    'Target Type': neutralizeCsvCell(log.targetType),
    'Target ID': neutralizeCsvCell(log.targetId),
    'IP Address': neutralizeCsvCell(log.ipAddress || ''),
    Metadata: neutralizeCsvCell(log.metadata ? JSON.stringify(log.metadata) : ''),
  }));

  const csv = Papa.unparse(rows);
  return new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
}
