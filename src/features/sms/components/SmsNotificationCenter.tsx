import React, { useState, useMemo, useEffect } from 'react';
import {
  MessageSquare,
  BellRing,
  CheckCircle2,
  Clock,
  XCircle,
  Send,
  RefreshCw,
  Settings,
  FileText,
  Sparkles,
  Plus,
  Trash2,
  FlaskConical,
  AlertCircle,
} from 'lucide-react';
import { useSms } from '../context/SmsContext';
import {
  NotificationChannel,
  NotificationProviderMode,
  NotificationQueueStatus,
  NotificationTemplate,
  NotificationTemplateType,
} from '../types';

export const SmsNotificationCenter: React.FC<{ compactSettingsOnly?: boolean }> = ({
  compactSettingsOnly = false,
}) => {
  const {
    activeSchool,
    students,
    notificationTemplates,
    notificationSettings,
    notificationQueue,
    saveNotificationTemplate,
    deleteNotificationTemplate,
    saveNotificationSettings,
    sendCustomOrBulkNotifications,
    retryFailedNotification,
    activeSchoolPlanAccess,
    canManageSchoolBilling,
    openBillingCheckout,
  } = useSms();

  const [subTab, setSubTab] = useState<'logs' | 'templates' | 'broadcast'>(
    compactSettingsOnly ? 'templates' : 'logs'
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | NotificationQueueStatus>('ALL');
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null);

  // Settings local draft
  const [settingsEnabled, setSettingsEnabled] = useState(notificationSettings.enabled);
  const [providerMode, setProviderMode] = useState<NotificationProviderMode>(
    notificationSettings.providerMode
  );
  const [testMode, setTestMode] = useState(notificationSettings.testMode);
  const [autoFeeEnabled, setAutoFeeEnabled] = useState(
    notificationSettings.autoFeeReminderEnabled
  );
  const [autoFeeDay, setAutoFeeDay] = useState(
    notificationSettings.autoFeeReminderDayOfMonth || 10
  );
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsEnabled(notificationSettings.enabled);
    setProviderMode(notificationSettings.providerMode);
    setTestMode(notificationSettings.testMode);
    setAutoFeeEnabled(notificationSettings.autoFeeReminderEnabled);
    setAutoFeeDay(notificationSettings.autoFeeReminderDayOfMonth || 10);
  }, [notificationSettings]);

  // Custom / Test Broadcast composer state
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastChannel, setBroadcastChannel] = useState<NotificationChannel>('sms');
  const [broadcastTargetIds, setBroadcastTargetIds] = useState<string[]>([]);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filteredQueue = useMemo(() => {
    if (statusFilter === 'ALL') return notificationQueue;
    return notificationQueue.filter((item) => item.status === statusFilter);
  }, [notificationQueue, statusFilter]);

  const queueCounts = useMemo(() => {
    let sent = 0;
    let pending = 0;
    let failed = 0;
    notificationQueue.forEach((q) => {
      if (q.status === 'Sent') sent += 1;
      else if (q.status === 'Failed') failed += 1;
      else pending += 1;
    });
    return { sent, pending, failed, total: notificationQueue.length };
  }, [notificationQueue]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback(null);
    try {
      const ok = await saveNotificationSettings({
        ...notificationSettings,
        enabled: settingsEnabled,
        providerMode,
        testMode,
        autoFeeReminderEnabled: autoFeeEnabled,
        autoFeeReminderDayOfMonth: Math.min(28, Math.max(1, Number(autoFeeDay) || 10)),
      });
      setFeedback({
        type: ok ? 'ok' : 'err',
        text: ok
          ? 'Notification provider & schedule settings saved.'
          : 'Could not save notification settings.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate || !editingTemplate.name.trim() || !editingTemplate.bodyTemplate.trim()) {
      return;
    }
    const ok = await saveNotificationTemplate({
      ...editingTemplate,
      schoolId: activeSchool.id || 'default_school',
      name: editingTemplate.name.trim(),
      bodyTemplate: editingTemplate.bodyTemplate.trim(),
    });
    if (ok) {
      setFeedback({ type: 'ok', text: `Template "${editingTemplate.name}" saved.` });
      setEditingTemplate(null);
    }
  };

  const handleCreateCustomTemplate = () => {
    setEditingTemplate({
      id: `custom_${Date.now().toString(36)}`,
      schoolId: activeSchool.id || 'default_school',
      type: 'custom',
      name: 'New Custom Alert',
      bodyTemplate: 'Dear Parent, update from {{schoolName}}: {{customMessage}}',
      defaultChannel: 'sms',
      isEnabled: true,
      autoTrigger: false,
    });
  };

  const handleSendCustomBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMessage.trim()) {
      setFeedback({ type: 'err', text: 'Enter a notification message before sending.' });
      return;
    }
    const targetIds =
      broadcastTargetIds.length > 0 ? broadcastTargetIds : students.map((s) => s.id);
    if (targetIds.length === 0) {
      setFeedback({ type: 'err', text: 'No students found to send notifications.' });
      return;
    }

    setIsSendingBroadcast(true);
    setFeedback(null);
    try {
      const result = await sendCustomOrBulkNotifications({
        templateType: 'custom',
        customMessage: broadcastMessage.trim(),
        studentIds: targetIds,
        channelOverride: broadcastChannel,
        triggerSource: 'custom_broadcast',
      });
      setFeedback({
        type: result.sent > 0 ? 'ok' : 'err',
        text: `Processed ${result.queued} notification(s): ${result.sent} Sent, ${result.failed} Failed.`,
      });
      if (result.sent > 0) setBroadcastMessage('');
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5 text-[#C2410C]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                SMS, WhatsApp &amp; Parent Notification Center
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                  notificationSettings.testMode || notificationSettings.providerMode === 'mock'
                    ? 'bg-amber-100 text-[#C2410C] border-amber-300'
                    : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                }`}
              >
                {notificationSettings.testMode || notificationSettings.providerMode === 'mock'
                  ? 'TEST_MODE (Mock Console)'
                  : `LIVE (${notificationSettings.providerMode.toUpperCase()})`}
              </span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] mt-0.5">
              Absent alerts, fee reminders, result announcements, templates, and live delivery queue.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compactSettingsOnly && (
            <button
              type="button"
              onClick={() => setSubTab('logs')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                subTab === 'logs'
                  ? 'bg-[#3F1014] text-white'
                  : 'bg-[#F3EFEA] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Logs ({queueCounts.total})
            </button>
          )}
          <button
            type="button"
            onClick={() => setSubTab('templates')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
              subTab === 'templates'
                ? 'bg-[#3F1014] text-white'
                : 'bg-[#F3EFEA] text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Templates &amp; Settings
          </button>
          {!compactSettingsOnly && (
            <button
              type="button"
              onClick={() => setSubTab('broadcast')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                subTab === 'broadcast'
                  ? 'bg-[#3F1014] text-white'
                  : 'bg-[#F3EFEA] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Send Broadcast
            </button>
          )}
        </div>
      </div>

      {!activeSchoolPlanAccess.canUseSmsNotifications && !notificationSettings.testMode && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-950">
            <AlertCircle className="w-4 h-4 text-[#C2410C] shrink-0 mt-0.5" />
            <span>
              Live Twilio/Zong SMS carrier dispatch requires a <strong>Pro</strong> or{' '}
              <strong>Enterprise</strong> plan (or keep <strong>TEST_MODE</strong> enabled to test free with console logging).
            </span>
          </div>
          {canManageSchoolBilling && (
            <button
              type="button"
              onClick={() => openBillingCheckout('pro')}
              className="px-3 py-1.5 rounded-lg bg-[#3F1014] text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Upgrade to Pro
            </button>
          )}
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* SUBTAB 1: NOTIFICATION QUEUE & LOGS */}
      {subTab === 'logs' && !compactSettingsOnly && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] p-3">
              <div className="text-[10px] font-bold uppercase text-[#57534E]">Total Queued</div>
              <div className="text-xl font-extrabold text-[#1C1917] mt-0.5">{queueCounts.total}</div>
            </div>
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3">
              <div className="text-[10px] font-bold uppercase text-emerald-800">Sent</div>
              <div className="text-xl font-extrabold text-emerald-800 mt-0.5">{queueCounts.sent}</div>
            </div>
            <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3">
              <div className="text-[10px] font-bold uppercase text-[#C2410C]">Pending</div>
              <div className="text-xl font-extrabold text-[#C2410C] mt-0.5">{queueCounts.pending}</div>
            </div>
            <div className="rounded-xl bg-red-50/70 border border-red-200 p-3">
              <div className="text-[10px] font-bold uppercase text-red-800">Failed</div>
              <div className="text-xl font-extrabold text-red-800 mt-0.5">{queueCounts.failed}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['ALL', 'Sent', 'Pending', 'Failed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#7F1D1D] text-white'
                      : 'bg-[#F3EFEA] text-[#57534E]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E7E0D4] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F3EFEA] text-[#57534E] uppercase text-[10px] font-bold border-b border-[#E7E0D4]">
                <tr>
                  <th className="py-2.5 px-3">Recipient &amp; Student</th>
                  <th className="py-2.5 px-3">Type / Channel</th>
                  <th className="py-2.5 px-3">Message</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D4]">
                {filteredQueue.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#57534E]">
                      No notifications logged yet. Mark a student absent or send a fee reminder to populate logs.
                    </td>
                  </tr>
                ) : (
                  filteredQueue.slice(0, 50).map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#1C1917]">{item.recipientName}</div>
                        <div className="text-[11px] text-[#57534E]">
                          {item.studentName || ''} {item.className ? `(${item.className})` : ''}
                        </div>
                        <div className="text-[10px] font-mono text-[#78716C]">
                          {item.recipientPhone || item.recipientEmail || 'No contact'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded bg-[#F3EFEA] text-[#3F1014] font-bold text-[10px] uppercase">
                          {item.templateType.replace('_', ' ')}
                        </span>
                        <div className="text-[10px] uppercase font-semibold text-[#57534E] mt-0.5">
                          {item.channel} • {item.providerUsed || 'queue'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 max-w-md">
                        <p className="text-xs text-[#1C1917] line-clamp-2">{item.messageBody}</p>
                        {item.errorMessage && (
                          <div className="text-[10px] text-red-700 mt-0.5">{item.errorMessage}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.status === 'Sent'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.status === 'Failed'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-[#C2410C]'
                          }`}
                        >
                          {item.status === 'Sent' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : item.status === 'Failed' ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {item.status}
                        </span>
                        <div className="text-[10px] text-[#78716C] mt-0.5">
                          {new Date(item.createdAt).toLocaleString()}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {item.status === 'Failed' && (
                          <button
                            type="button"
                            onClick={() => void retryFailedNotification(item.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#3F1014] text-white text-[11px] font-bold hover:bg-[#58181D] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 2: NOTIFICATION TEMPLATES & PROVIDER SETTINGS */}
      {subTab === 'templates' && (
        <div className="space-y-6">
          {/* Provider & Automation Settings */}
          <form
            onSubmit={handleSaveSettings}
            className="rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] p-4 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#3F1014] flex items-center gap-1.5">
                <Settings className="w-4 h-4" />
                Gateway Provider, Test Mode &amp; Scheduled Triggers
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="px-3.5 py-1.5 rounded-lg bg-[#3F1014] text-white text-xs font-bold hover:bg-[#58181D] cursor-pointer disabled:opacity-60"
              >
                {savingSettings ? 'Saving...' : 'Save Settings'}
              </button>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#57534E] mb-1">Provider</label>
                <select
                  value={providerMode}
                  onChange={(e) => setProviderMode(e.target.value as NotificationProviderMode)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white text-[#1C1917]"
                >
                  <option value="mock">Mock Provider (TEST_MODE Console)</option>
                  <option value="twilio">Twilio (SMS + WhatsApp)</option>
                  <option value="zong">Zong Corporate SMS (Pakistan)</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-4">
                <label className="flex items-center gap-2 font-semibold text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={testMode}
                    onChange={(e) => setTestMode(e.target.checked)}
                    className="accent-[#7F1D1D]"
                  />
                  <FlaskConical className="w-3.5 h-3.5 text-[#C2410C]" />
                  <span>TEST_MODE (Console Log Only)</span>
                </label>
              </div>

              <div className="flex items-center gap-2 pt-4">
                <label className="flex items-center gap-2 font-semibold text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsEnabled}
                    onChange={(e) => setSettingsEnabled(e.target.checked)}
                    className="accent-[#7F1D1D]"
                  />
                  <span>Enable Automatic Triggers</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E7E0D4] text-xs">
              <label className="flex items-center gap-2 font-semibold text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoFeeEnabled}
                  onChange={(e) => setAutoFeeEnabled(e.target.checked)}
                  className="accent-[#7F1D1D]"
                />
                <span>Schedule Automatic Monthly Fee Defaulter Reminders on Day:</span>
              </label>
              <input
                type="number"
                min={1}
                max={28}
                value={autoFeeDay}
                onChange={(e) => setAutoFeeDay(Math.max(1, Math.min(28, Number(e.target.value) || 10)))}
                className="w-16 px-2.5 py-1 rounded-lg border border-[#D6CCC2] bg-white text-center font-bold"
              />
            </div>
          </form>

          {/* Templates List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#7F1D1D]" />
                Notification Templates ({notificationTemplates.length})
              </h3>
              <button
                type="button"
                onClick={handleCreateCustomTemplate}
                className="px-3 py-1.5 rounded-lg bg-[#F3EFEA] hover:bg-[#E7E0D4] text-[#3F1014] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Custom Template
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-3.5">
              {notificationTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] p-4 space-y-2.5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1C1917]">{tpl.name}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-white border border-[#E7E0D4] text-[#3F1014]">
                          {tpl.defaultChannel}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            tpl.isEnabled
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-stone-200 text-stone-700'
                          }`}
                        >
                          {tpl.isEnabled ? 'Enabled' : 'Paused'}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-[#57534E] mt-2 leading-relaxed bg-white p-2.5 rounded-lg border border-[#E7E0D4]">
                      {tpl.bodyTemplate}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E7E0D4]">
                    <span className="text-[10px] font-semibold text-[#78716C]">
                      {tpl.autoTrigger ? 'Auto-Trigger Active' : 'Manual Trigger'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingTemplate({ ...tpl })}
                        className="px-2.5 py-1 rounded-lg bg-[#3F1014] text-white text-[11px] font-semibold hover:bg-[#58181D] cursor-pointer"
                      >
                        Edit Template
                      </button>
                      {!['absent_alert', 'fee_reminder', 'result_published', 'custom'].includes(
                        tpl.id
                      ) && (
                        <button
                          type="button"
                          onClick={() => void deleteNotificationTemplate(tpl.id)}
                          className="p-1 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {editingTemplate && (
            <form
              onSubmit={handleSaveTemplate}
              className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] p-4 space-y-3 text-xs"
            >
              <div className="font-bold text-[#3F1014] flex items-center justify-between">
                <span>Edit Template: {editingTemplate.name}</span>
                <button
                  type="button"
                  onClick={() => setEditingTemplate(null)}
                  className="text-[#57534E] underline"
                >
                  Cancel
                </button>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#57534E] mb-1">Template Name</label>
                  <input
                    required
                    type="text"
                    value={editingTemplate.name}
                    onChange={(e) =>
                      setEditingTemplate({ ...editingTemplate, name: e.target.value })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-[#D6CCC2] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#57534E] mb-1">Type</label>
                  <select
                    value={editingTemplate.type}
                    onChange={(e) =>
                      setEditingTemplate({
                        ...editingTemplate,
                        type: e.target.value as NotificationTemplateType,
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-[#D6CCC2] bg-white"
                  >
                    <option value="absent_alert">Absent Alert</option>
                    <option value="fee_reminder">Fee Reminder</option>
                    <option value="result_published">Result Published</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#57534E] mb-1">Default Channel</label>
                  <select
                    value={editingTemplate.defaultChannel}
                    onChange={(e) =>
                      setEditingTemplate({
                        ...editingTemplate,
                        defaultChannel: e.target.value as NotificationChannel,
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-[#D6CCC2] bg-white"
                  >
                    <option value="sms">SMS</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">Email</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#57534E] mb-1">
                  Message Template (Placeholders:{' '}
                  <code>{'{{studentName}}, {{className}}, {{date}}, {{schoolName}}, {{amountDue}}, {{examTitle}}, {{percentage}}, {{grade}}'}</code>)
                </label>
                <textarea
                  required
                  rows={3}
                  value={editingTemplate.bodyTemplate}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, bodyTemplate: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingTemplate.isEnabled}
                      onChange={(e) =>
                        setEditingTemplate({ ...editingTemplate, isEnabled: e.target.checked })
                      }
                      className="accent-[#7F1D1D]"
                    />
                    Enabled
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingTemplate.autoTrigger}
                      onChange={(e) =>
                        setEditingTemplate({ ...editingTemplate, autoTrigger: e.target.checked })
                      }
                      className="accent-[#7F1D1D]"
                    />
                    Auto-Trigger Enabled
                  </label>
                </div>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#3F1014] text-white font-bold cursor-pointer"
                >
                  Save Template to Firestore
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* SUBTAB 3: CUSTOM BROADCAST */}
      {subTab === 'broadcast' && !compactSettingsOnly && (
        <form onSubmit={handleSendCustomBroadcast} className="space-y-4 text-xs">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#57534E] mb-1">Target Recipients</label>
              <select
                value={broadcastTargetIds[0] || 'ALL'}
                onChange={(e) =>
                  setBroadcastTargetIds(e.target.value === 'ALL' ? [] : [e.target.value])
                }
                className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
              >
                <option value="ALL">All Enrolled Students&apos; Parents ({students.length})</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.grNumber}) — {s.guardianPhone}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#57534E] mb-1">Default Channel Override</label>
              <select
                value={broadcastChannel}
                onChange={(e) => setBroadcastChannel(e.target.value as NotificationChannel)}
                className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
              >
                <option value="sms">SMS</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#57534E] mb-1">Custom Message</label>
            <textarea
              required
              rows={3}
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
              placeholder="e.g., School will remain closed tomorrow due to provincial holiday."
              className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={isSendingBroadcast}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#3F1014] to-[#7F1D1D] text-white font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            {isSendingBroadcast ? 'Queueing & Dispatching...' : 'Send Notification Now'}
          </button>
        </form>
      )}
    </div>
  );
};
