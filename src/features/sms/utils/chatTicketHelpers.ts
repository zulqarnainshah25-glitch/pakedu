import type {
  ChatAttachment,
  ChatParticipantProfile,
  ChatParticipantRole,
  ChatThread,
  ClassSection,
  NotificationQueueItem,
  School,
  Student,
  SupportTicket,
  SupportTicketPriority,
  SupportTicketStatus,
  TeacherInfo,
  TimetableEntry,
  UserProfile,
  UserRole,
} from '../types';

export const MAX_CHAT_ATTACHMENT_BYTES = 500 * 1024; // 500 KB binary (~680 KB base64)
export const MAX_ATTACHMENTS_PER_ITEM = 3;

export const ALLOWED_CHAT_ATTACHMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

export const ALLOWED_TICKET_SCREENSHOT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

export const TICKET_PRIORITY_LABELS: Record<SupportTicketPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const TICKET_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

export function sanitizeChatSegment(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);
}

export function buildDirectChatId(schoolId: string, uidA: string, uidB: string): string {
  const safeSchool = sanitizeChatSegment(schoolId || 'default_school');
  const sorted = [sanitizeChatSegment(uidA), sanitizeChatSegment(uidB)].sort();
  return `${safeSchool}__${sorted[0]}__${sorted[1]}`;
}

export function canInitiateDirectChat(
  senderRole: UserRole | ChatParticipantRole,
  recipientRole: UserRole | ChatParticipantRole
): boolean {
  const normSender = senderRole === 'principal' ? 'admin' : senderRole;
  const normRecipient = recipientRole === 'principal' ? 'admin' : recipientRole;

  if (normSender === 'admin') {
    return normRecipient === 'teacher' || normRecipient === 'parent' || normRecipient === 'admin';
  }
  if (normSender === 'teacher') {
    return normRecipient === 'admin' || normRecipient === 'parent';
  }
  if (normSender === 'parent') {
    return normRecipient === 'teacher' || normRecipient === 'admin';
  }
  return false;
}

export function resolveAvailableChatContacts(params: {
  role: UserRole;
  isSuperAdmin: boolean;
  isImpersonating: boolean;
  currentUid: string;
  school: School;
  classes: ClassSection[];
  teachers: TeacherInfo[];
  approvedSchoolStaffUsers: UserProfile[];
  students: Student[];
  assignedStudents: Student[];
  timetableEntries: TimetableEntry[];
  demoMode?: boolean;
}): ChatParticipantProfile[] {
  const {
    role,
    isSuperAdmin,
    isImpersonating,
    currentUid,
    school,
    classes,
    teachers,
    approvedSchoolStaffUsers,
    students,
    assignedStudents,
    timetableEntries,
    demoMode = false,
  } = params;

  if (isSuperAdmin || isImpersonating || role === 'super-admin' || role === 'student') {
    return [];
  }

  const byUid = new Map<string, ChatParticipantProfile>();
  const addContact = (profile: ChatParticipantProfile) => {
    if (!profile.uid || profile.uid === currentUid) return;
    if (!canInitiateDirectChat(role, profile.role)) return;
    if (!byUid.has(profile.uid)) {
      byUid.set(profile.uid, profile);
    }
  };

  // School Admin / Principal: Teachers + Linked Parents
  if (role === 'admin' || role === 'principal') {
    approvedSchoolStaffUsers
      .filter((u) => u.status === 'active' && u.role === 'teacher')
      .forEach((u) =>
        addContact({
          uid: u.uid,
          name: u.fullName || 'Teacher',
          role: 'teacher',
          subtitle: u.designation || 'Faculty Member',
          email: u.email,
          phone: u.phone,
        })
      );

    teachers
      .filter((t) => t.status !== 'resigned')
      .forEach((t) =>
        addContact({
          uid: t.id,
          name: t.name,
          role: 'teacher',
          subtitle: t.designation || 'Teacher',
          email: t.email,
          phone: t.phone,
        })
      );

    students
      .filter((s) => s.status === 'active')
      .forEach((s) => {
        const parentUid = s.parentUid || (demoMode ? `demo_parent_${s.id}` : '');
        if (!parentUid) return;
        addContact({
          uid: parentUid,
          name: s.fatherName ? `${s.fatherName} (Parent)` : `Parent of ${s.fullName}`,
          role: 'parent',
          subtitle: `Child: ${s.fullName} · ${s.grade}${s.section ? ` - ${s.section}` : ''} (${s.grNumber})`,
          email: s.parentEmail,
          phone: s.guardianPhone,
          studentId: s.id,
        });
      });

    return Array.from(byUid.values());
  }

  // Teacher: School Admins + Parents of Assigned Class Students ONLY
  if (role === 'teacher') {
    approvedSchoolStaffUsers
      .filter((u) => u.status === 'active' && (u.role === 'admin' || u.role === 'principal'))
      .forEach((u) =>
        addContact({
          uid: u.uid,
          name: u.fullName || 'School Admin',
          role: u.role === 'principal' ? 'principal' : 'admin',
          subtitle: u.designation || 'School Administration',
          email: u.email,
          phone: u.phone,
        })
      );

    (school.adminUids || []).forEach((admUid, idx) => {
      if (!admUid) return;
      addContact({
        uid: admUid,
        name:
          idx === 0 && school.primaryAdminName
            ? school.primaryAdminName
            : 'School Administrator',
        role: 'admin',
        subtitle: `${school.name} · Administration`,
        email: idx === 0 ? school.primaryAdminEmail : undefined,
        phone: idx === 0 ? school.phone : undefined,
      });
    });

    if (demoMode && byUid.size === 0) {
      addContact({
        uid: 'demo_school_admin',
        name: school.primaryAdminName || 'School Administrator',
        role: 'admin',
        subtitle: `${school.name} · Administration`,
        email: school.primaryAdminEmail,
      });
    }

    assignedStudents
      .filter((s) => s.status === 'active')
      .forEach((s) => {
        const parentUid = s.parentUid || (demoMode ? `demo_parent_${s.id}` : '');
        if (!parentUid) return;
        addContact({
          uid: parentUid,
          name: s.fatherName ? `${s.fatherName} (Parent)` : `Parent of ${s.fullName}`,
          role: 'parent',
          subtitle: `Student: ${s.fullName} · ${s.grade}${s.section ? ` - ${s.section}` : ''}`,
          email: s.parentEmail,
          phone: s.guardianPhone,
          studentId: s.id,
        });
      });

    return Array.from(byUid.values());
  }

  // Parent: Teachers of Child's Class + Optional School Admin
  if (role === 'parent') {
    const child = students[0];
    if (child?.classId) {
      const childClass = classes.find((c) => c.id === child.classId);
      if (childClass?.classTeacherId) {
        addContact({
          uid: childClass.classTeacherId,
          name: childClass.classTeacherName || 'Class Teacher',
          role: 'teacher',
          subtitle: `Class Teacher · ${childClass.grade}${childClass.section ? ` - ${childClass.section}` : ''}`,
          studentId: child.id,
        });
      }

      timetableEntries
        .filter((entry) => entry.classId === child.classId && entry.teacherId)
        .forEach((entry) => {
          addContact({
            uid: entry.teacherId,
            name: entry.teacherName || 'Subject Teacher',
            role: 'teacher',
            subtitle: `${entry.subject} · ${entry.grade}`,
            studentId: child.id,
          });
        });
    }

    (school.adminUids || []).forEach((admUid, idx) => {
      if (!admUid) return;
      addContact({
        uid: admUid,
        name:
          idx === 0 && school.primaryAdminName
            ? school.primaryAdminName
            : 'School Principal / Admin',
        role: 'admin',
        subtitle: `${school.name} · Front Office`,
        email: idx === 0 ? school.primaryAdminEmail : undefined,
        phone: idx === 0 ? school.phone : undefined,
      });
    });

    return Array.from(byUid.values());
  }

  return [];
}

export function validateAttachmentFile(
  file: { name: string; type: string; size: number },
  allowedMimes: Set<string> = ALLOWED_CHAT_ATTACHMENT_MIMES
): { valid: boolean; reason?: string } {
  const mime = (file.type || '').toLowerCase();
  if (!allowedMimes.has(mime)) {
    return {
      valid: false,
      reason: `Unsupported file type (${file.type || 'unknown'}). Allowed: PNG, JPG, WEBP, GIF, PDF.`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, reason: 'Selected file is empty.' };
  }
  if (file.size > MAX_CHAT_ATTACHMENT_BYTES) {
    return {
      valid: false,
      reason: `File "${file.name}" exceeds the 500 KB attachment limit.`,
    };
  }
  return { valid: true };
}

export async function readFileAsChatAttachment(
  file: File,
  allowedMimes: Set<string> = ALLOWED_CHAT_ATTACHMENT_MIMES
): Promise<ChatAttachment> {
  const check = validateAttachmentFile(file, allowedMimes);
  if (!check.valid) {
    throw new Error(check.reason || 'Invalid attachment.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read attachment file.'));
    reader.readAsDataURL(file);
  });
  return {
    id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: file.name.slice(0, 120),
    mimeType: file.type,
    sizeBytes: file.size,
    dataUrl,
  };
}

export function computeUnreadChatCount(threads: ChatThread[], uid?: string | null): number {
  if (!uid) return 0;
  return threads.reduce((sum, t) => sum + (Number(t.unreadCountByUid?.[uid]) || 0), 0);
}

export function buildSupportTicketNumber(now = new Date()): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `TKT-${now.getFullYear()}-${rand}`;
}

export function canUserAccessSupportTickets(params: {
  isSuperAdmin: boolean;
  isImpersonating: boolean;
  effectiveRole: UserRole;
  ticketSchoolId?: string;
  activeSchoolId?: string;
}): boolean {
  const { isSuperAdmin, isImpersonating, effectiveRole, ticketSchoolId, activeSchoolId } = params;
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
  if (ticketSchoolId && activeSchoolId && ticketSchoolId !== activeSchoolId) {
    return false;
  }
  return true;
}

export function canUserUpdateSupportTicketStatus(params: {
  isSuperAdmin: boolean;
  isImpersonating: boolean;
}): boolean {
  return Boolean(params.isSuperAdmin && !params.isImpersonating);
}

export function computeUnreadSupportTicketCount(params: {
  tickets: SupportTicket[];
  isSuperAdmin: boolean;
  isImpersonating: boolean;
  effectiveRole: UserRole;
  activeSchoolId?: string;
}): number {
  const { tickets, isSuperAdmin, isImpersonating, effectiveRole, activeSchoolId } = params;
  if (isSuperAdmin && !isImpersonating) {
    return tickets.filter((t) => Boolean(t.unreadBySuperAdmin)).length;
  }
  if (!isImpersonating && (effectiveRole === 'admin' || effectiveRole === 'principal')) {
    return tickets.filter(
      (t) =>
        (!activeSchoolId || t.schoolId === activeSchoolId) &&
        Boolean(t.unreadBySchoolAdmin)
    ).length;
  }
  return 0;
}

export function filterSupportTickets(
  tickets: SupportTicket[],
  filters: {
    status: SupportTicketStatus | 'ALL';
    priority: SupportTicketPriority | 'ALL';
    schoolId: string;
    searchQuery: string;
  }
): SupportTicket[] {
  const q = filters.searchQuery.trim().toLowerCase();
  return [...tickets]
    .filter((t) => {
      if (filters.status !== 'ALL' && t.status !== filters.status) return false;
      if (filters.priority !== 'ALL' && t.priority !== filters.priority) return false;
      if (filters.schoolId !== 'ALL' && t.schoolId !== filters.schoolId) return false;
      if (q) {
        const hay = [
          t.ticketNumber,
          t.subject,
          t.description,
          t.schoolName,
          t.createdByName,
          t.category,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
}

export function buildChatMessageNotificationItem(params: {
  schoolId: string;
  schoolName: string;
  recipient: ChatParticipantProfile;
  senderUid: string;
  senderName: string;
  messagePreview: string;
  chatId: string;
  channel?: 'sms' | 'whatsapp' | 'email';
}): NotificationQueueItem {
  const nowIso = new Date().toISOString();
  const channel =
    params.channel ||
    (params.recipient.email ? 'email' : params.recipient.phone ? 'whatsapp' : 'email');

  return {
    id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    schoolId: params.schoolId,
    templateId: 'custom',
    templateType: 'custom',
    triggerSource: 'chat_message',
    channel,
    recipientName: params.recipient.name || 'Recipient',
    recipientPhone: params.recipient.phone,
    recipientEmail: params.recipient.email,
    studentId: params.recipient.studentId,
    className: params.schoolName,
    messageBody: `New message from ${params.senderName} (${params.schoolName}): "${params.messagePreview.slice(0, 180)}"`,
    status: 'Pending',
    attempts: 0,
    dedupeKey: `chat:${params.chatId}:${Date.now()}`,
    createdByUid: params.senderUid,
    createdByName: params.senderName,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildSupportTicketNotificationItem(params: {
  ticket: SupportTicket;
  eventTitle: string;
  actorUid: string;
  actorName: string;
  recipientName: string;
  recipientEmail?: string;
  recipientPhone?: string;
}): NotificationQueueItem {
  const nowIso = new Date().toISOString();
  return {
    id: `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    schoolId: params.ticket.schoolId,
    templateId: 'custom',
    templateType: 'custom',
    triggerSource: 'support_ticket',
    channel: params.recipientEmail ? 'email' : 'whatsapp',
    recipientName: params.recipientName || 'Administrator',
    recipientEmail: params.recipientEmail,
    recipientPhone: params.recipientPhone,
    className: params.ticket.schoolName,
    messageBody: `[${params.ticket.ticketNumber}] ${params.eventTitle} — "${params.ticket.subject}" (Status: ${TICKET_STATUS_LABELS[params.ticket.status]})`,
    status: 'Pending',
    attempts: 0,
    dedupeKey: `ticket:${params.ticket.id}:${Date.now()}`,
    createdByUid: params.actorUid,
    createdByName: params.actorName,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}
