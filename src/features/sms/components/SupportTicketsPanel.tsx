import React, { useEffect, useMemo, useState } from 'react';
import {
  LifeBuoy,
  Plus,
  Send,
  Paperclip,
  Search,
  Lock,
  CheckCircle2,
  X,
  FileText,
  Filter,
} from 'lucide-react';
import { useSms } from '../context/SmsContext';
import type {
  ChatAttachment,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
} from '../types';
import {
  ALLOWED_TICKET_SCREENSHOT_MIMES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  filterSupportTickets,
  readFileAsChatAttachment,
} from '../utils/chatTicketHelpers';

const PRIORITY_BADGE_MAP: Record<SupportTicketPriority, string> = {
  low: 'bg-[#FAF8F5] text-[#57534E] border-[#E7E0D4]',
  medium: 'bg-amber-50 text-amber-800 border-amber-200',
  high: 'bg-rose-50 text-rose-800 border-rose-200',
};

const STATUS_BADGE_MAP: Record<SupportTicketStatus, string> = {
  open: 'bg-amber-50 text-amber-800 border-amber-200',
  in_progress: 'bg-[#C2410C]/10 text-[#9A3412] border-[#C2410C]/30',
  resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  closed: 'bg-[#F3EFEA] text-[#57534E] border-[#E7E0D4]',
};

export const SupportTicketsPanel: React.FC = () => {
  const {
    isSuperAdmin,
    isImpersonating,
    activeSchool,
    registeredSchools,
    supportTickets,
    unreadSupportTicketsCount,
    canAccessSupportTickets,
    canUpdateSupportTicketStatus,
    createSupportTicket,
    replyToSupportTicket,
    updateSupportTicketStatus,
    markSupportTicketRead,
  } = useSms();

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<SupportTicketStatus | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<SupportTicketPriority | 'ALL'>('ALL');
  const [schoolFilter, setSchoolFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Create Ticket Form State
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportTicketCategory>('billing');
  const [priority, setPriority] = useState<SupportTicketPriority>('medium');
  const [description, setDescription] = useState('');
  const [createAttachments, setCreateAttachments] = useState<ChatAttachment[]>([]);
  const [formFeedback, setFormFeedback] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reply Form State
  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<ChatAttachment[]>([]);
  const [isReplying, setIsReplying] = useState(false);

  const filteredTickets = useMemo(
    () =>
      filterSupportTickets(supportTickets, {
        status: statusFilter,
        priority: priorityFilter,
        schoolId: isSuperAdmin ? schoolFilter : 'ALL',
        searchQuery,
      }),
    [supportTickets, statusFilter, priorityFilter, schoolFilter, searchQuery, isSuperAdmin]
  );

  const selectedTicket = useMemo(
    () =>
      filteredTickets.find((t) => t.id === selectedTicketId) ||
      supportTickets.find((t) => t.id === selectedTicketId) ||
      null,
    [filteredTickets, supportTickets, selectedTicketId]
  );

  useEffect(() => {
    if (!selectedTicketId && filteredTickets.length > 0) {
      setSelectedTicketId(filteredTickets[0].id);
    }
  }, [selectedTicketId, filteredTickets]);

  useEffect(() => {
    if (selectedTicket) {
      void markSupportTicketRead(selectedTicket.id);
    }
  }, [selectedTicket?.id]);

  if (!canAccessSupportTickets) {
    return (
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-[#7F1D1D] mx-auto" />
        <h3 className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
          Support Tickets Restricted to Administrators
        </h3>
        <p className="text-xs text-[#57534E] dark:text-[#D6CCC2]">
          Only verified School Administrators and Portal Super Admin can create or view platform support tickets.
        </p>
      </div>
    );
  }

  const handleAttachScreenshots = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'create' | 'reply'
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setFormFeedback(null);
    const current = target === 'create' ? [...createAttachments] : [...replyAttachments];
    for (const file of files) {
      if (current.length >= 3) break;
      try {
        const parsed = await readFileAsChatAttachment(file, ALLOWED_TICKET_SCREENSHOT_MIMES);
        current.push(parsed);
      } catch (err: any) {
        setFormFeedback(err?.message || 'Unable to attach screenshot.');
      }
    }
    if (target === 'create') setCreateAttachments(current);
    else setReplyAttachments(current);
    e.target.value = '';
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim() || isSubmitting) return;
    setIsSubmitting(true);
    setFormFeedback(null);
    try {
      const created = await createSupportTicket({
        subject,
        description,
        category,
        priority,
        attachments: createAttachments,
      });
      if (created) {
        setSelectedTicketId(created.id);
        setShowCreateForm(false);
        setSubject('');
        setDescription('');
        setCreateAttachments([]);
        setFormFeedback(`Ticket ${created.ticketNumber} submitted to Super Admin Support.`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || isReplying) return;
    if (!replyText.trim() && replyAttachments.length === 0) return;
    setIsReplying(true);
    try {
      const ok = await replyToSupportTicket({
        ticketId: selectedTicket.id,
        message: replyText,
        attachments: replyAttachments,
      });
      if (ok) {
        setReplyText('');
        setReplyAttachments([]);
      }
    } finally {
      setIsReplying(false);
    }
  };

  const handleStatusChange = async (newStatus: SupportTicketStatus) => {
    if (!selectedTicket || !canUpdateSupportTicketStatus) return;
    await updateSupportTicketStatus(selectedTicket.id, newStatus);
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-[#7F1D1D]" />
              <h2 className="text-base sm:text-lg font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                {isSuperAdmin ? 'Platform Support Desk (All Schools)' : 'School Support Tickets'}
              </h2>
              {unreadSupportTicketsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#C2410C] text-white text-[10px] font-bold">
                  {unreadSupportTicketsCount} Unread
                </span>
              )}
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] mt-0.5">
              {isSuperAdmin
                ? 'Review billing, technical, and access requests submitted by School Admins across all campuses.'
                : `Submit billing or technical requests directly to Super Admin Support for ${activeSchool.name}.`}
            </p>
          </div>

          {!isSuperAdmin && !isImpersonating && (
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#58181D] text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{showCreateForm ? 'Cancel' : 'New Support Ticket'}</span>
            </button>
          )}
        </div>

        {formFeedback && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{formFeedback}</span>
          </div>
        )}

        {/* Create New Ticket Form (School Admin Only) */}
        {showCreateForm && !isSuperAdmin && (
          <form
            onSubmit={handleCreateSubmit}
            className="bg-[#FAF8F5] dark:bg-[#2C1215]/60 border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl p-4 space-y-3"
          >
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#7F1D1D] dark:text-[#FCA5A5]">
              Create Support Ticket for Super Admin
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-1">
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold"
                >
                  <option value="billing">Need help with billing</option>
                  <option value="bug_report">Bug report</option>
                  <option value="account_access">Account &amp; staff access</option>
                  <option value="feature_request">Feature request</option>
                  <option value="general">General inquiry</option>
                </select>
              </div>
              <div className="md:col-span-1">
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-semibold"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div className="md:col-span-1">
                <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Safepay invoice reconciliation"
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] bg-[#FFFDF9] dark:bg-[#211415] text-xs font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#57534E] mb-1">
                Description
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the issue or billing question in detail..."
                className="w-full px-3 py-2 rounded-lg border border-[#E7E0D4] bg-[#FFFDF9] dark:bg-[#211415] text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3 py-1.5 rounded-lg border border-[#E7E0D4] bg-[#FFFDF9] text-xs font-semibold text-[#57534E] flex items-center gap-1.5 cursor-pointer">
                  <Paperclip className="w-3.5 h-3.5 text-[#C2410C]" />
                  <span>Attach Screenshots (max 3)</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    multiple
                    onChange={(e) => handleAttachScreenshots(e, 'create')}
                    className="hidden"
                  />
                </label>
                {createAttachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-[#E7E0D4] text-[11px]"
                  >
                    <span className="truncate max-w-[120px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCreateAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#58181D] text-white text-xs font-bold cursor-pointer"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Ticket'}
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.10)]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search ticket #, subject, school..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#E7E0D4] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-medium"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as SupportTicketStatus | 'ALL')}
            className="px-3 py-2 rounded-lg border border-[#E7E0D4] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold"
          >
            <option value="ALL">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as SupportTicketPriority | 'ALL')}
            className="px-3 py-2 rounded-lg border border-[#E7E0D4] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold"
          >
            <option value="ALL">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>

          {isSuperAdmin && (
            <select
              value={schoolFilter}
              onChange={(e) => setSchoolFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E7E0D4] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-semibold"
            >
              <option value="ALL">All Schools ({registeredSchools.length})</option>
              {registeredSchools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Split View: Ticket Queue + Ticket Conversation */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] divide-y divide-[#E7E0D4] dark:divide-[rgba(255,253,249,0.08)] overflow-y-auto max-h-[540px]">
          {filteredTickets.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#78716C] space-y-2">
              <Filter className="w-6 h-6 mx-auto opacity-40" />
              <p>No support tickets match the active filters.</p>
            </div>
          ) : (
            filteredTickets.map((t) => {
              const isSelected = selectedTicket?.id === t.id;
              const isUnread = isSuperAdmin ? t.unreadBySuperAdmin : t.unreadBySchoolAdmin;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTicketId(t.id);
                    void markSupportTicketRead(t.id);
                  }}
                  className={`w-full text-left p-4 transition cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'bg-[#C2410C]/10 border-l-[3px] border-[#C2410C]'
                      : 'hover:bg-[#FAF8F5] dark:hover:bg-[#2C1215]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#7F1D1D]">
                      {t.ticketNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isUnread && (
                        <span className="w-2 h-2 rounded-full bg-[#C2410C]" title="Unread update" />
                      )}
                      <span
                        className={`px-2 py-0.2 rounded-full border text-[10px] font-bold uppercase ${
                          STATUS_BADGE_MAP[t.status]
                        }`}
                      >
                        {TICKET_STATUS_LABELS[t.status]}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs font-extrabold text-[#1C1917] dark:text-[#FAF8F5] line-clamp-1">
                    {t.subject}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#57534E]">
                    <span className="truncate">{t.schoolName}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded border text-[9px] font-bold uppercase ${
                        PRIORITY_BADGE_MAP[t.priority]
                      }`}
                    >
                      {TICKET_PRIORITY_LABELS[t.priority]}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7 flex flex-col bg-[#FAF8F5]/40 dark:bg-[#190B0C]/40">
          {!selectedTicket ? (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-[#78716C]">
              Select a support ticket to inspect progress and replies.
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#211415] flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#7F1D1D]">
                      {selectedTicket.ticketNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                        PRIORITY_BADGE_MAP[selectedTicket.priority]
                      }`}
                    >
                      {TICKET_PRIORITY_LABELS[selectedTicket.priority]}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                    {selectedTicket.subject}
                  </h3>
                  <div className="text-[11px] text-[#57534E]">
                    {selectedTicket.schoolName} · Submitted by {selectedTicket.createdByName} (
                    {selectedTicket.createdAt
                      ? new Date(selectedTicket.createdAt).toLocaleString()
                      : ''}
                    )
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {canUpdateSupportTicketStatus ? (
                    <select
                      aria-label="Update support ticket status"
                      value={selectedTicket.status}
                      onChange={(e) =>
                        handleStatusChange(e.target.value as SupportTicketStatus)
                      }
                      className="px-3 py-1.5 rounded-lg border border-[#E7E0D4] bg-[#FAF8F5] text-xs font-bold text-[#1C1917]"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  ) : (
                    <span
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-bold uppercase ${
                        STATUS_BADGE_MAP[selectedTicket.status]
                      }`}
                    >
                      {TICKET_STATUS_LABELS[selectedTicket.status]}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[380px]">
                {/* Initial Description */}
                <div className="p-3.5 rounded-xl bg-[#FFFDF9] dark:bg-[#2C1215] border border-[#E7E0D4] text-xs space-y-2">
                  <div className="text-[11px] font-bold text-[#7F1D1D]">
                    Initial Issue Description
                  </div>
                  <p className="text-[#1C1917] dark:text-[#FAF8F5] whitespace-pre-wrap leading-relaxed">
                    {selectedTicket.description}
                  </p>
                  {selectedTicket.attachments && selectedTicket.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {selectedTicket.attachments.map((att) =>
                        att.mimeType.startsWith('image/') ? (
                          <a
                            key={att.id}
                            href={att.dataUrl}
                            download={att.name}
                            className="block rounded-lg overflow-hidden border border-[#E7E0D4]"
                          >
                            <img
                              src={att.dataUrl}
                              alt={att.name}
                              className="max-h-36 w-auto bg-white"
                            />
                          </a>
                        ) : (
                          <a
                            key={att.id}
                            href={att.dataUrl}
                            download={att.name}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E7E0D4] text-[11px] font-semibold"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{att.name}</span>
                          </a>
                        )
                      )}
                    </div>
                  )}
                </div>

                {/* Replies Timeline */}
                {(selectedTicket.replies || []).map((rep) => {
                  const isSuperReply = rep.senderRole === 'super-admin';
                  return (
                    <div
                      key={rep.id}
                      className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                        isSuperReply
                          ? 'bg-[#7F1D1D]/5 border-[#7F1D1D]/30'
                          : 'bg-[#FFFDF9] dark:bg-[#2C1215] border-[#E7E0D4]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                          {rep.senderName}{' '}
                          <span className="text-[10px] uppercase text-[#C2410C]">
                            ({rep.senderRole})
                          </span>
                        </span>
                        <span className="text-[10px] text-[#78716C]">
                          {rep.createdAt ? new Date(rep.createdAt).toLocaleString() : ''}
                        </span>
                      </div>
                      <p className="text-[#1C1917] dark:text-[#FAF8F5] whitespace-pre-wrap">
                        {rep.message}
                      </p>
                      {rep.attachments && rep.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {rep.attachments.map((att) => (
                            <a
                              key={att.id}
                              href={att.dataUrl}
                              download={att.name}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E7E0D4] text-[11px]"
                            >
                              <FileText className="w-3 h-3" />
                              <span>{att.name}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleReplySubmit}
                className="p-3 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#211415] flex items-center gap-2"
              >
                <label className="min-h-[38px] px-2.5 rounded-xl border border-[#E7E0D4] bg-[#FAF8F5] text-[#57534E] flex items-center justify-center cursor-pointer shrink-0">
                  <Paperclip className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    multiple
                    onChange={(e) => handleAttachScreenshots(e, 'reply')}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply..."
                  className="flex-1 min-h-[38px] px-3 py-2 rounded-xl border border-[#E7E0D4] bg-[#FAF8F5] text-xs font-medium"
                />
                <button
                  type="submit"
                  disabled={isReplying || (!replyText.trim() && replyAttachments.length === 0)}
                  className="min-h-[38px] px-4 rounded-xl bg-[#7F1D1D] hover:bg-[#58181D] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
