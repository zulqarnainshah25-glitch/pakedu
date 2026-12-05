import {
  NotificationChannel,
  NotificationTemplate,
  NotificationTemplateType,
  ParentNotificationPreferences,
  SchoolNotificationSettings,
  Student,
  UserProfile,
} from '../types/index.js';

export function buildDefaultNotificationTemplates(schoolId: string): NotificationTemplate[] {
  const safeSchoolId = schoolId || 'default_school';
  return [
    {
      id: 'absent_alert',
      schoolId: safeSchoolId,
      type: 'absent_alert',
      name: 'Absent Alert',
      bodyTemplate:
        'Dear Parent, your child {{studentName}} ({{className}}) was marked ABSENT on {{date}}. Kindly notify {{schoolName}} if on leave.',
      defaultChannel: 'sms',
      isEnabled: true,
      autoTrigger: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'fee_reminder',
      schoolId: safeSchoolId,
      type: 'fee_reminder',
      name: 'Fee Reminder',
      bodyTemplate:
        'Dear Parent, pending fee of Rs. {{amountDue}} for {{studentName}} ({{className}}, {{month}}) is due. Please clear dues at {{schoolName}}.',
      defaultChannel: 'sms',
      isEnabled: true,
      autoTrigger: false,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'result_published',
      schoolId: safeSchoolId,
      type: 'result_published',
      name: 'Result Published',
      bodyTemplate:
        'Dear Parent, {{examTitle}} results are published by {{schoolName}}. {{studentName}} ({{className}}) achieved {{percentage}}% (Grade {{grade}}, {{resultStatus}}). Check Parent Portal.',
      defaultChannel: 'whatsapp',
      isEnabled: true,
      autoTrigger: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'custom',
      schoolId: safeSchoolId,
      type: 'custom',
      name: 'Custom Notice',
      bodyTemplate: 'Official notice from {{schoolName}}: {{customMessage}}',
      defaultChannel: 'sms',
      isEnabled: true,
      autoTrigger: false,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];
}

export function buildDefaultNotificationSettings(
  schoolId: string
): SchoolNotificationSettings {
  return {
    id: 'config',
    schoolId: schoolId || 'default_school',
    enabled: true,
    providerMode: 'mock',
    testMode: true,
    autoFeeReminderEnabled: false,
    autoFeeReminderDayOfMonth: 10,
  };
}

export function mergeWithDefaultNotificationTemplates(
  schoolId: string,
  templates?: NotificationTemplate[] | null
): NotificationTemplate[] {
  const defaults = buildDefaultNotificationTemplates(schoolId);
  const byId = new Map<string, NotificationTemplate>();
  defaults.forEach((tpl) => byId.set(tpl.id, tpl));

  (templates || []).forEach((tpl) => {
    if (!tpl || !tpl.id) return;
    const base = byId.get(tpl.id);
    byId.set(tpl.id, {
      ...(base || {}),
      ...tpl,
      schoolId: schoolId || tpl.schoolId || 'default_school',
    });
  });

  const order: NotificationTemplateType[] = [
    'absent_alert',
    'fee_reminder',
    'result_published',
    'custom',
  ];

  return Array.from(byId.values()).sort((a, b) => {
    const idxA = order.indexOf(a.type);
    const idxB = order.indexOf(b.type);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB) || a.name.localeCompare(b.name);
  });
}

export function renderNotificationTemplate(
  bodyTemplate: string,
  variables: Record<string, string | number | undefined | null>
): string {
  const raw = String(bodyTemplate || '');
  return raw
    .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
      const value = variables[key];
      if (value === undefined || value === null || String(value).trim() === '') {
        return '';
      }
      return String(value).trim();
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function normalizePakistaniPhone(rawPhone?: string | null): string | null {
  if (!rawPhone || typeof rawPhone !== 'string') return null;
  const cleaned = rawPhone.replace(/[\s\-()]/g, '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'n/a') return null;

  if (cleaned.startsWith('+')) {
    const digits = cleaned.slice(1).replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null;
  }

  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.startsWith('00')) {
    const rest = digitsOnly.slice(2);
    return rest.length >= 10 && rest.length <= 15 ? `+${rest}` : null;
  }
  if (digitsOnly.startsWith('92') && digitsOnly.length >= 12) {
    return `+${digitsOnly}`;
  }
  if (digitsOnly.startsWith('03') && digitsOnly.length === 11) {
    return `+92${digitsOnly.slice(1)}`;
  }
  if (digitsOnly.startsWith('3') && digitsOnly.length === 10) {
    return `+92${digitsOnly}`;
  }
  return digitsOnly.length >= 10 && digitsOnly.length <= 15 ? `+${digitsOnly}` : null;
}

export function buildDefaultParentNotificationPreferences(params: {
  schoolId: string;
  student: Pick<Student, 'id' | 'fatherName' | 'guardianPhone' | 'parentEmail'>;
  parentProfile?: Pick<UserProfile, 'uid' | 'fullName' | 'phone' | 'email'> | null;
}): ParentNotificationPreferences {
  const { schoolId, student, parentProfile } = params;
  const fallbackPhone = parentProfile?.phone || student.guardianPhone || '';
  const fallbackEmail = parentProfile?.email || student.parentEmail || '';
  return {
    id: student.id,
    schoolId,
    studentId: student.id,
    parentUid: parentProfile?.uid,
    parentName: parentProfile?.fullName || student.fatherName || 'Parent / Guardian',
    channels: {
      sms: true,
      whatsapp: false,
      email: Boolean(fallbackEmail),
    },
    alerts: {
      absentAlert: true,
      feeReminder: true,
      resultPublished: true,
      announcements: true,
    },
    smsPhone: fallbackPhone,
    whatsappPhone: fallbackPhone,
    email: fallbackEmail,
    updatedAt: new Date().toISOString(),
  };
}

export function resolveChannelsAndContactsForParent(params: {
  templateType: NotificationTemplateType;
  defaultChannel: NotificationChannel;
  student: Pick<Student, 'id' | 'fatherName' | 'guardianPhone' | 'parentEmail'>;
  preference?: ParentNotificationPreferences | null;
}): Array<{ channel: NotificationChannel; phone?: string; email?: string }> {
  const { templateType, defaultChannel, student, preference } = params;

  if (preference) {
    if (templateType === 'absent_alert' && !preference.alerts.absentAlert) return [];
    if (templateType === 'fee_reminder' && !preference.alerts.feeReminder) return [];
    if (templateType === 'result_published' && !preference.alerts.resultPublished) return [];
    if (templateType === 'custom' && !preference.alerts.announcements) return [];

    const resolved: Array<{ channel: NotificationChannel; phone?: string; email?: string }> = [];
    const smsPhone = normalizePakistaniPhone(preference.smsPhone || student.guardianPhone);
    const waPhone = normalizePakistaniPhone(preference.whatsappPhone || preference.smsPhone || student.guardianPhone);
    const email = (preference.email || student.parentEmail || '').trim();

    if (preference.channels.sms && smsPhone) {
      resolved.push({ channel: 'sms', phone: smsPhone });
    }
    if (preference.channels.whatsapp && waPhone) {
      resolved.push({ channel: 'whatsapp', phone: waPhone });
    }
    if (preference.channels.email && email && email.includes('@')) {
      resolved.push({ channel: 'email', email });
    }
    return resolved;
  }

  // Fallback to student's default guardian phone / email using template's default channel
  const phone = normalizePakistaniPhone(student.guardianPhone);
  const email = (student.parentEmail || '').trim();

  if (defaultChannel === 'email') {
    if (email && email.includes('@')) return [{ channel: 'email', email }];
    if (phone) return [{ channel: 'sms', phone }];
    return [];
  }

  if (phone) {
    return [{ channel: defaultChannel, phone }];
  }
  if (email && email.includes('@')) {
    return [{ channel: 'email', email }];
  }
  return [];
}
