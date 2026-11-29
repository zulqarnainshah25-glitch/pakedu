import React, { useState, useEffect } from 'react';
import { Bell, MessageSquare, Smartphone, Mail, CheckCircle2, Save } from 'lucide-react';
import { useSms } from '../context/SmsContext';
import { ParentNotificationPreferences, Student } from '../types';
import { buildDefaultParentNotificationPreferences } from '../utils/notificationHelpers';

export const ParentNotificationPreferencesCard: React.FC<{ student: Student }> = ({
  student,
}) => {
  const {
    activeSchool,
    currentUserProfile,
    ownParentNotificationPrefs,
    saveParentNotificationPreferences,
  } = useSms();

  const [prefs, setPrefs] = useState<ParentNotificationPreferences>(() =>
    ownParentNotificationPrefs ||
    buildDefaultParentNotificationPreferences({
      schoolId: activeSchool.id,
      student,
      parentProfile: currentUserProfile,
    })
  );
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (ownParentNotificationPrefs) {
      setPrefs(ownParentNotificationPrefs);
    } else {
      setPrefs(
        buildDefaultParentNotificationPreferences({
          schoolId: activeSchool.id,
          student,
          parentProfile: currentUserProfile,
        })
      );
    }
  }, [ownParentNotificationPrefs, activeSchool.id, student, currentUserProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSavedNotice(null);
    try {
      const ok = await saveParentNotificationPreferences({
        ...prefs,
        id: student.id,
        schoolId: activeSchool.id,
        studentId: student.id,
        parentUid: currentUserProfile?.uid || prefs.parentUid,
        parentName: currentUserProfile?.fullName || student.fatherName,
      });
      if (ok) {
        setSavedNotice('Notification preferences updated cleanly.');
        setTimeout(() => setSavedNotice(null), 4000);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5 text-[#C2410C]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              Notification Channels &amp; Preferences
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#D6CCC2]">
              Choose how {activeSchool.name} delivers attendance, fee, and exam alerts for {student.fullName}.
            </p>
          </div>
        </div>
        <button
          type="submit"
          disabled={isSaving}
          className="px-4 py-2 rounded-xl bg-[#3F1014] hover:bg-[#58181D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          {isSaving ? 'Saving...' : 'Save Preferences'}
        </button>
      </div>

      {savedNotice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] p-3.5 space-y-2">
          <label className="flex items-center justify-between font-bold text-[#1C1917] cursor-pointer">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#7F1D1D]" />
              SMS Alerts
            </span>
            <input
              type="checkbox"
              checked={prefs.channels.sms}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  channels: { ...prefs.channels, sms: e.target.checked },
                })
              }
              className="accent-[#7F1D1D]"
            />
          </label>
          <input
            type="tel"
            placeholder="0300-1234567"
            value={prefs.smsPhone || ''}
            onChange={(e) => setPrefs({ ...prefs, smsPhone: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CCC2] bg-white text-xs"
          />
        </div>

        <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] p-3.5 space-y-2">
          <label className="flex items-center justify-between font-bold text-[#1C1917] cursor-pointer">
            <span className="inline-flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-emerald-700" />
              WhatsApp Alerts
            </span>
            <input
              type="checkbox"
              checked={prefs.channels.whatsapp}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  channels: { ...prefs.channels, whatsapp: e.target.checked },
                })
              }
              className="accent-[#7F1D1D]"
            />
          </label>
          <input
            type="tel"
            placeholder="0300-1234567"
            value={prefs.whatsappPhone || ''}
            onChange={(e) => setPrefs({ ...prefs, whatsappPhone: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CCC2] bg-white text-xs"
          />
        </div>

        <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] p-3.5 space-y-2">
          <label className="flex items-center justify-between font-bold text-[#1C1917] cursor-pointer">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-[#C2410C]" />
              Email Alerts
            </span>
            <input
              type="checkbox"
              checked={prefs.channels.email}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  channels: { ...prefs.channels, email: e.target.checked },
                })
              }
              className="accent-[#7F1D1D]"
            />
          </label>
          <input
            type="email"
            placeholder="parent@example.com"
            value={prefs.email || ''}
            onChange={(e) => setPrefs({ ...prefs, email: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CCC2] bg-white text-xs"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#E7E0D4] text-xs">
        <span className="font-bold text-[#57534E]">Alert Types:</span>
        {[
          { key: 'absentAlert' as const, label: 'Absent Alerts' },
          { key: 'feeReminder' as const, label: 'Fee Reminders' },
          { key: 'resultPublished' as const, label: 'Exam Results Published' },
          { key: 'announcements' as const, label: 'School Broadcasts' },
        ].map((item) => (
          <label key={item.key} className="inline-flex items-center gap-1.5 font-semibold text-[#1C1917] cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.alerts[item.key]}
              onChange={(e) =>
                setPrefs({
                  ...prefs,
                  alerts: { ...prefs.alerts, [item.key]: e.target.checked },
                })
              }
              className="accent-[#7F1D1D]"
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
    </form>
  );
};
