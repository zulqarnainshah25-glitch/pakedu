import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Send,
  Paperclip,
  Search,
  UserPlus,
  FileText,
  X,
  Lock,
  Users,
  ArrowLeft,
} from 'lucide-react';
import { useSms } from '../context/SmsContext';
import type { ChatAttachment, ChatParticipantProfile, ChatThread } from '../types';
import {
  ALLOWED_CHAT_ATTACHMENT_MIMES,
  readFileAsChatAttachment,
} from '../utils/chatTicketHelpers';

const ROLE_BADGE_MAP: Record<string, string> = {
  admin: 'bg-[#7F1D1D]/10 text-[#7F1D1D] border-[#7F1D1D]/30',
  principal: 'bg-[#7F1D1D]/10 text-[#7F1D1D] border-[#7F1D1D]/30',
  teacher: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  parent: 'bg-amber-50 text-amber-800 border-amber-200',
};

export const InternalChatPanel: React.FC = () => {
  const {
    userRole,
    isSuperAdmin,
    isImpersonating,
    currentUserProfile,
    activeSchool,
    chatThreads,
    activeChatId,
    setActiveChatId,
    activeChatMessages,
    availableChatContacts,
    unreadChatCount,
    startOrOpenDirectChat,
    sendDirectChatMessage,
    markChatAsRead,
  } = useSms();

  const isRestricted =
    isSuperAdmin || isImpersonating || userRole === 'student' || userRole === 'super-admin';

  const currentActorUid =
    currentUserProfile?.uid ||
    (userRole === 'admin'
      ? 'demo_school_admin'
      : userRole === 'parent'
      ? 'demo_parent_1'
      : 'demo_teacher_1');

  const [searchTerm, setSearchTerm] = useState('');
  const [showNewChatPicker, setShowNewChatPicker] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeThread = useMemo<ChatThread | null>(
    () => chatThreads.find((t) => t.id === activeChatId) || null,
    [chatThreads, activeChatId]
  );

  useEffect(() => {
    if (!activeChatId && chatThreads.length > 0) {
      setActiveChatId(chatThreads[0].id);
    }
  }, [activeChatId, chatThreads, setActiveChatId]);

  useEffect(() => {
    if (activeThread && (activeThread.unreadCountByUid?.[currentActorUid] || 0) > 0) {
      void markChatAsRead(activeThread.id);
    }
  }, [activeThread, currentActorUid, markChatAsRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChatMessages.length]);

  const getOtherParticipant = (thread: ChatThread): ChatParticipantProfile => {
    const otherUid =
      thread.participants.find((uid) => uid !== currentActorUid) || thread.participants[0];
    return (
      thread.participantProfiles?.[otherUid] || {
        uid: otherUid,
        name: 'School Member',
        role: 'teacher',
      }
    );
  };

  const filteredThreads = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return chatThreads;
    return chatThreads.filter((t) => {
      const other = getOtherParticipant(t);
      return (
        other.name.toLowerCase().includes(q) ||
        (other.subtitle || '').toLowerCase().includes(q) ||
        (t.lastMessage || '').toLowerCase().includes(q)
      );
    });
  }, [chatThreads, searchTerm, currentActorUid]);

  const filteredContacts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return availableChatContacts;
    return availableChatContacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.subtitle || '').toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q)
    );
  }, [availableChatContacts, searchTerm]);

  if (isRestricted) {
    return (
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-[#7F1D1D] mx-auto" />
        <h3 className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
          Direct Messaging Unavailable for Current View
        </h3>
        <p className="text-xs text-[#57534E] dark:text-[#D6CCC2]">
          Internal school chat connects School Admins, Teachers, and Verified Parents within the same institution.
        </p>
      </div>
    );
  }

  const handleAttachFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setAttachError(null);
    const next: ChatAttachment[] = [...attachments];
    for (const file of files) {
      if (next.length >= 3) {
        setAttachError('Maximum 3 attachments per message.');
        break;
      }
      try {
        const parsed = await readFileAsChatAttachment(file, ALLOWED_CHAT_ATTACHMENT_MIMES);
        next.push(parsed);
      } catch (err: any) {
        setAttachError(err?.message || 'Unable to attach file.');
      }
    }
    setAttachments(next);
    e.target.value = '';
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || isSending) return;
    if (!draftText.trim() && attachments.length === 0) return;
    setIsSending(true);
    setAttachError(null);
    try {
      const ok = await sendDirectChatMessage({
        chatId: activeThread.id,
        text: draftText,
        attachments,
      });
      if (ok) {
        setDraftText('');
        setAttachments([]);
      }
    } finally {
      setIsSending(false);
    }
  };

  const handlePickContact = (contact: ChatParticipantProfile) => {
    const opened = startOrOpenDirectChat(contact);
    if (opened) {
      setShowNewChatPicker(false);
    }
  };

  const activeOther = activeThread ? getOtherParticipant(activeThread) : null;

  return (
    <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5]/70 dark:bg-[#2C1215]/60">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#7F1D1D] text-white flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
                School Messages &amp; Direct Chat
              </h2>
              {unreadChatCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C2410C] text-white">
                  {unreadChatCount} Unread
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#57534E] dark:text-[#D6CCC2]">
              {activeSchool.name} ·{' '}
              {userRole === 'parent'
                ? 'Direct line to your child’s Teachers & Administration'
                : userRole === 'teacher'
                ? 'Message School Admins & Parents of your assigned students'
                : 'Message Faculty & Verified Parents directly'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowNewChatPicker((v) => !v)}
          className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#7F1D1D] hover:bg-[#58181D] text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>{showNewChatPicker ? 'Show Inbox' : 'New Conversation'}</span>
        </button>
      </div>

      {/* Two-Column Chat Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[520px]">
        {/* Left Pane: Inbox or Allowed Contacts */}
        <div
          className={`lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] flex flex-col ${
            activeThread && !showNewChatPicker ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.10)]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={
                  showNewChatPicker
                    ? 'Search allowed contacts...'
                    : 'Search conversations...'
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#E7E0D4] dark:divide-[rgba(255,253,249,0.08)]">
            {showNewChatPicker ? (
              filteredContacts.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#78716C] space-y-1">
                  <Users className="w-6 h-6 mx-auto opacity-50" />
                  <p>No eligible contacts found for your role in {activeSchool.name}.</p>
                </div>
              ) : (
                filteredContacts.map((contact) => (
                  <button
                    key={contact.uid}
                    type="button"
                    onClick={() => handlePickContact(contact)}
                    className="w-full text-left px-4 py-3 hover:bg-[#FAF8F5] dark:hover:bg-[#2C1215]/60 transition flex items-start justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                        {contact.name}
                      </div>
                      {contact.subtitle && (
                        <div className="text-[11px] text-[#57534E] dark:text-[#D6CCC2] truncate mt-0.5">
                          {contact.subtitle}
                        </div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                        ROLE_BADGE_MAP[contact.role] || 'bg-[#FAF8F5] text-[#57534E] border-[#E7E0D4]'
                      }`}
                    >
                      {contact.role}
                    </span>
                  </button>
                ))
              )
            ) : filteredThreads.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#78716C] space-y-3">
                <MessageSquare className="w-7 h-7 mx-auto opacity-40" />
                <p>No conversations started yet.</p>
                <button
                  type="button"
                  onClick={() => setShowNewChatPicker(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#7F1D1D] text-white text-xs font-bold cursor-pointer"
                >
                  Browse {availableChatContacts.length} Allowed Contact(s)
                </button>
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const other = getOtherParticipant(thread);
                const unread = Number(thread.unreadCountByUid?.[currentActorUid]) || 0;
                const isSelected = activeThread?.id === thread.id;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => {
                      setActiveChatId(thread.id);
                      void markChatAsRead(thread.id);
                    }}
                    className={`w-full text-left px-4 py-3 transition cursor-pointer flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#C2410C]/10 border-l-[3px] border-[#C2410C]'
                        : 'hover:bg-[#FAF8F5] dark:hover:bg-[#2C1215]/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                          {other.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase border ${
                            ROLE_BADGE_MAP[other.role] || 'bg-[#FAF8F5] text-[#57534E] border-[#E7E0D4]'
                          }`}
                        >
                          {other.role}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#57534E] dark:text-[#D6CCC2] truncate mt-1">
                        {thread.lastMessage}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-[10px] text-[#78716C] font-mono">
                        {thread.lastMessageAt
                          ? new Date(thread.lastMessageAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                      {unread > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#C2410C] text-white text-[10px] font-bold">
                          {unread}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Thread Window */}
        <div
          className={`lg:col-span-8 flex flex-col bg-[#FAF8F5]/40 dark:bg-[#190B0C]/40 ${
            !activeThread ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!activeThread || !activeOther ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-[#78716C] space-y-2">
              <MessageSquare className="w-10 h-10 text-[#7F1D1D]/40" />
              <div className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Select a conversation or click "New Conversation"
              </div>
              <p className="max-w-sm">
                Messages sync in real time with optional image or PDF attachments.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-4 py-3 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#211415] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveChatId(null)}
                    className="lg:hidden p-1.5 rounded-lg border border-[#E7E0D4] text-[#57534E]"
                    aria-label="Back to inbox"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                        {activeOther.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                          ROLE_BADGE_MAP[activeOther.role] || 'bg-[#FAF8F5] text-[#57534E] border-[#E7E0D4]'
                        }`}
                      >
                        {activeOther.role}
                      </span>
                    </div>
                    {activeOther.subtitle && (
                      <div className="text-[11px] text-[#57534E] dark:text-[#D6CCC2] truncate">
                        {activeOther.subtitle}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[420px]">
                {activeChatMessages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-[#78716C]">
                    No messages in this conversation yet. Say hello below!
                  </div>
                ) : (
                  activeChatMessages.map((msg) => {
                    const isMine = msg.senderUid === currentActorUid;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs shadow-2xs space-y-2 ${
                            isMine
                              ? 'bg-[#7F1D1D] text-white rounded-br-xs'
                              : 'bg-[#FFFDF9] dark:bg-[#2C1215] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-[#1C1917] dark:text-[#FAF8F5] rounded-bl-xs'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 text-[10px] opacity-80">
                            <span className="font-bold">{isMine ? 'You' : msg.senderName}</span>
                            <span>
                              {msg.timestamp
                                ? new Date(msg.timestamp).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : ''}
                            </span>
                          </div>
                          <div className="whitespace-pre-wrap break-words leading-relaxed">
                            {msg.text}
                          </div>

                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="space-y-1.5 pt-1">
                              {msg.attachments.map((att) =>
                                att.mimeType.startsWith('image/') ? (
                                  <a
                                    key={att.id}
                                    href={att.dataUrl}
                                    download={att.name}
                                    className="block rounded-lg overflow-hidden border border-black/10"
                                  >
                                    <img
                                      src={att.dataUrl}
                                      alt={att.name}
                                      className="max-h-44 w-auto object-contain bg-white"
                                    />
                                  </a>
                                ) : (
                                  <a
                                    key={att.id}
                                    href={att.dataUrl}
                                    download={att.name}
                                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                                      isMine
                                        ? 'bg-white/10 border-white/25 text-white'
                                        : 'bg-[#FAF8F5] border-[#E7E0D4] text-[#7F1D1D]'
                                    }`}
                                  >
                                    <FileText className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{att.name}</span>
                                  </a>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="p-3 border-t border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] bg-[#FFFDF9] dark:bg-[#211415] space-y-2"
              >
                {attachError && (
                  <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 font-semibold">
                    {attachError}
                  </div>
                )}

                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {attachments.map((att) => (
                      <span
                        key={att.id}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#FAF8F5] border border-[#E7E0D4] text-[11px] font-semibold text-[#1C1917]"
                      >
                        <FileText className="w-3 h-3 text-[#C2410C]" />
                        <span className="max-w-[140px] truncate">{att.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                          }
                          className="text-[#78716C] hover:text-rose-700 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <label
                    className="min-h-[40px] px-3 rounded-xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-[#57534E] dark:text-[#D6CCC2] hover:text-[#7F1D1D] dark:hover:text-[#FED7AA] flex items-center justify-center cursor-pointer shrink-0"
                    title="Attach image or PDF (max 500 KB)"
                  >
                    <Paperclip className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      multiple
                      onChange={handleAttachFiles}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder={`Message ${activeOther.name}...`}
                    className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] bg-[#FAF8F5] dark:bg-[#2C1215] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5]"
                  />
                  <button
                    type="submit"
                    disabled={isSending || (!draftText.trim() && attachments.length === 0)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#7F1D1D] hover:bg-[#58181D] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
