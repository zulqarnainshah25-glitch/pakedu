import React, { useState } from 'react';
import {
  Crown,
  Plus,
  Edit3,
  Trash2,
  Check,
  X,
  CalendarClock,
  TrendingUp,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  CreditCard,
  ShieldAlert,
  Sparkles,
  RefreshCw,
  Clock,
  Eye,
  FileImage,
} from 'lucide-react';
import { useSms } from '../context/SmsContext';
import { PlanDuration, SubscriptionPlan, SubscriptionTier } from '../types';
import { evaluateSubscriptionStatus } from '../utils/billingHelpers';

export const SuperAdminPlansPanel: React.FC = () => {
  const { subscriptionPlans, saveSubscriptionPlan, deleteSubscriptionPlan } = useSms();
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const openNewPlanModal = () => {
    setEditingPlan({
      id: `custom_${Date.now().toString(36)}`,
      tier: 'pro',
      name: '',
      description: '',
      pricePkr: 5000,
      yearlyPricePkr: 50000,
      duration: 'monthly',
      durationDays: 30,
      maxStudents: 500,
      maxTeachers: 30,
      features: {
        aiLessonPlanner: true,
        aiQuestionPaper: false,
        smsNotifications: false,
        prioritySupport: false,
      },
      isActive: true,
      isDefaultTrial: false,
      sortOrder: subscriptionPlans.length + 1,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan || !editingPlan.name.trim()) return;
    setIsSaving(true);
    try {
      await saveSubscriptionPlan({
        ...editingPlan,
        id: editingPlan.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_'),
        name: editingPlan.name.trim(),
        description: editingPlan.description.trim(),
      });
      setEditingPlan(null);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-[#1C1917] flex items-center gap-2">
            <Crown className="w-5 h-5 text-[#7F1D1D]" />
            Platform Subscription Plans ({subscriptionPlans.length})
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            Configure pricing (PKR), student/teacher caps, and AI/SMS feature entitlements stored at{' '}
            <code>platform/plans/items</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewPlanModal}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#3F1014] to-[#7F1D1D] text-white text-xs font-bold shadow-sm hover:opacity-95 inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Create Custom Plan
        </button>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
        {subscriptionPlans.map((plan) => (
          <div
            key={plan.id}
            className="rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] p-5 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F3EFEA] text-[#58181D] border border-[#E7E0D4]">
                    {plan.tier.replace('_', ' ')}
                  </span>
                  <h4 className="text-base font-bold text-[#1C1917] mt-1.5">{plan.name}</h4>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    plan.isActive
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {plan.isActive ? 'ACTIVE' : 'HIDDEN'}
                </span>
              </div>

              <div className="mt-3">
                <div className="text-2xl font-extrabold text-[#3F1014]">
                  Rs. {(plan.pricePkr || 0).toLocaleString()}
                  <span className="text-xs font-medium text-[#57534E]">
                    /{plan.duration === 'yearly' ? 'yr' : plan.duration === 'trial' ? `${plan.durationDays}d` : 'mo'}
                  </span>
                </div>
                {typeof plan.yearlyPricePkr === 'number' && plan.yearlyPricePkr > 0 && (
                  <div className="text-[11px] text-[#57534E] mt-0.5">
                    Annual option: Rs. {plan.yearlyPricePkr.toLocaleString()}/yr
                  </div>
                )}
              </div>

              <p className="text-xs text-[#57534E] mt-2 leading-relaxed">{plan.description}</p>

              <div className="mt-4 pt-3 border-t border-[#E7E0D4] space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Max Students</span>
                  <span className="font-bold text-[#1C1917]">
                    {plan.maxStudents === null ? 'Unlimited' : plan.maxStudents}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Max Teachers</span>
                  <span className="font-bold text-[#1C1917]">
                    {plan.maxTeachers === null ? 'Unlimited' : plan.maxTeachers}
                  </span>
                </div>
                {[
                  { label: 'AI Lesson Planner', ok: plan.features.aiLessonPlanner },
                  { label: 'AI Question Paper', ok: plan.features.aiQuestionPaper },
                  { label: 'SMS Notifications', ok: plan.features.smsNotifications },
                  { label: 'Priority Support', ok: plan.features.prioritySupport },
                ].map((f) => (
                  <div key={f.label} className="flex items-center justify-between">
                    <span className="text-[#57534E]">{f.label}</span>
                    {f.ok ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <X className="w-3.5 h-3.5 text-[#A8A29E]" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#E7E0D4] flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingPlan({ ...plan, features: { ...plan.features } })}
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#F3EFEA] hover:bg-[#E7E0D4] text-[#3F1014] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit Plan
              </button>
              {!['free_trial', 'basic', 'pro', 'enterprise'].includes(plan.id) && (
                <button
                  type="button"
                  onClick={() => deleteSubscriptionPlan(plan.id)}
                  className="p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 transition-colors"
                  title="Delete custom plan"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {editingPlan && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-[#1C1917]/65 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="w-full max-w-xl rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] shadow-2xl overflow-hidden"
          >
            <div className="bg-gradient-to-r from-[#2C1215] to-[#58181D] px-6 py-4 text-white flex items-center justify-between">
              <h4 className="font-bold text-base">Configure Plan: {editingPlan.name || editingPlan.id}</h4>
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-sm">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">Plan Name</label>
                  <input
                    required
                    type="text"
                    value={editingPlan.name}
                    onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">Tier</label>
                  <select
                    value={editingPlan.tier}
                    onChange={(e) =>
                      setEditingPlan({ ...editingPlan, tier: e.target.value as SubscriptionTier })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                  >
                    <option value="free_trial">Free Trial</option>
                    <option value="basic">Basic</option>
                    <option value="pro">Pro</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">Monthly Price (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingPlan.pricePkr}
                    onChange={(e) =>
                      setEditingPlan({ ...editingPlan, pricePkr: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">Yearly Price (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingPlan.yearlyPricePkr ?? 0}
                    onChange={(e) =>
                      setEditingPlan({
                        ...editingPlan,
                        yearlyPricePkr: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    Max Students (blank = Unlimited)
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Unlimited"
                    value={editingPlan.maxStudents === null ? '' : editingPlan.maxStudents}
                    onChange={(e) =>
                      setEditingPlan({
                        ...editingPlan,
                        maxStudents: e.target.value.trim() === '' ? null : Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    Max Teachers (blank = Unlimited)
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Unlimited"
                    value={editingPlan.maxTeachers === null ? '' : editingPlan.maxTeachers}
                    onChange={(e) =>
                      setEditingPlan({
                        ...editingPlan,
                        maxTeachers: e.target.value.trim() === '' ? null : Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">Description</label>
                <input
                  type="text"
                  value={editingPlan.description}
                  onChange={(e) => setEditingPlan({ ...editingPlan, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                {[
                  { key: 'aiLessonPlanner' as const, label: 'AI Lesson Planner' },
                  { key: 'aiQuestionPaper' as const, label: 'AI Question Paper Maker' },
                  { key: 'smsNotifications' as const, label: 'SMS Notifications' },
                  { key: 'prioritySupport' as const, label: 'Priority Support' },
                ].map((feat) => (
                  <label
                    key={feat.key}
                    className="flex items-center gap-2 rounded-lg bg-[#F3EFEA] px-3 py-2 cursor-pointer text-xs font-semibold text-[#1C1917]"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(editingPlan.features[feat.key])}
                      onChange={(e) =>
                        setEditingPlan({
                          ...editingPlan,
                          features: {
                            ...editingPlan.features,
                            [feat.key]: e.target.checked,
                          },
                        })
                      }
                      className="rounded accent-[#7F1D1D]"
                    />
                    {feat.label}
                  </label>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#57534E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPlan.isActive}
                  onChange={(e) => setEditingPlan({ ...editingPlan, isActive: e.target.checked })}
                  className="accent-[#7F1D1D]"
                />
                Plan is Active and visible for school upgrades
              </label>
            </div>

            <div className="px-5 py-3.5 bg-[#FAF8F5] border-t border-[#E7E0D4] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                className="px-4 py-2 rounded-xl border border-[#D6CCC2] text-xs font-semibold text-[#57534E]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-[#3F1014] text-white text-xs font-bold hover:bg-[#58181D] disabled:opacity-60"
              >
                {isSaving ? 'Saving...' : 'Save Plan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const SuperAdminSubscriptionsPanel: React.FC<{ initialSchoolId?: string | null }> = ({
  initialSchoolId,
}) => {
  const {
    registeredSchools,
    subscriptionPlans,
    schoolSubscriptionsBySchool,
    updateSchoolSubscriptionBySuperAdmin,
    extendSchoolTrialDays,
    loadAllSchoolsBillingData,
  } = useSms();

  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(initialSchoolId || '');
  const [planChoice, setPlanChoice] = useState<string>('pro');
  const [cycleChoice, setCycleChoice] = useState<PlanDuration>('monthly');
  const [customExtendDays, setCustomExtendDays] = useState<number>(14);
  const [busySchoolId, setBusySchoolId] = useState<string | null>(null);

  const openManage = (schoolId: string) => {
    const existing = schoolSubscriptionsBySchool[schoolId];
    setSelectedSchoolId(schoolId);
    setPlanChoice(existing?.planId || 'basic');
    setCycleChoice(existing?.billingCycle || 'monthly');
  };

  const handleApplyPlan = async () => {
    if (!selectedSchoolId) return;
    setBusySchoolId(selectedSchoolId);
    try {
      await updateSchoolSubscriptionBySuperAdmin({
        schoolId: selectedSchoolId,
        planId: planChoice,
        billingCycle: cycleChoice,
      });
      setSelectedSchoolId('');
    } finally {
      setBusySchoolId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#1C1917] flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#7F1D1D]" />
            School Subscriptions Directory ({registeredSchools.length})
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            Inspect active plans, 14-day trials, grace periods, manually upgrade/downgrade tiers, or extend trial durations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAllSchoolsBillingData()}
          className="px-3.5 py-2 rounded-xl border border-[#D6CCC2] bg-[#FFFDF9] hover:bg-[#F3EFEA] text-xs font-semibold text-[#3F1014] inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Cloud Status
        </button>
      </div>

      <div className="rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] overflow-x-auto shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F3EFEA] text-[#57534E] uppercase tracking-wider border-b border-[#E7E0D4]">
            <tr>
              <th className="py-3 px-4">School & SEMIS</th>
              <th className="py-3 px-4">Current Plan</th>
              <th className="py-3 px-4">Billing Status</th>
              <th className="py-3 px-4">Expiry Date</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7E0D4]">
            {registeredSchools.map((school) => {
              const sub = schoolSubscriptionsBySchool[school.id];
              const evalStatus = evaluateSubscriptionStatus(sub);
              const badgeCls =
                evalStatus.effectiveStatus === 'active'
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : evalStatus.effectiveStatus === 'trial'
                  ? 'bg-amber-100 text-[#C2410C] border-amber-200'
                  : evalStatus.effectiveStatus === 'grace_period'
                  ? 'bg-orange-100 text-orange-900 border-orange-300'
                  : 'bg-red-100 text-red-900 border-red-200';
              return (
                <tr key={school.id} className="hover:bg-[#FAF8F5]">
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#1C1917]">{school.name}</div>
                    <div className="text-[11px] text-[#57534E]">
                      SEMIS: {school.semisCode || 'N/A'} • {school.district || 'Sindh'}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-bold text-[#3F1014]">
                      {sub?.planName || 'Free Trial (Auto)'}
                    </span>
                    <div className="text-[11px] text-[#57534E]">
                      Rs. {(sub?.pricePkr ?? 0).toLocaleString()} / {sub?.billingCycle || 'trial'}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${badgeCls}`}>
                      {evalStatus.effectiveStatus.replace('_', ' ')}
                    </span>
                    <div className="text-[11px] text-[#57534E] mt-0.5">
                      {evalStatus.isExpiredBeyondGrace
                        ? 'Read-Only Locked'
                        : evalStatus.isInGracePeriod
                        ? `${evalStatus.graceDaysRemaining}d grace left`
                        : `${evalStatus.daysRemaining}d remaining`}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#1C1917]">
                    {sub?.expiresAt ? new Date(sub.expiresAt).toLocaleDateString() : '14d from onboarding'}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      disabled={busySchoolId === school.id}
                      onClick={async () => {
                        setBusySchoolId(school.id);
                        try {
                          await extendSchoolTrialDays(school.id, 7);
                        } finally {
                          setBusySchoolId(null);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[#C2410C] font-semibold transition-colors"
                    >
                      +7d Extend
                    </button>
                    <button
                      type="button"
                      onClick={() => openManage(school.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#3F1014] hover:bg-[#58181D] text-white font-semibold transition-colors"
                    >
                      Change Plan
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selectedSchoolId && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-[#1C1917]/65 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-[#2C1215] to-[#58181D] px-5 py-4 text-white flex items-center justify-between">
              <h4 className="font-bold text-sm">
                Manage Subscription —{' '}
                {registeredSchools.find((s) => s.id === selectedSchoolId)?.name || selectedSchoolId}
              </h4>
              <button
                type="button"
                onClick={() => setSelectedSchoolId('')}
                className="p-1 rounded hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  Assign / Upgrade / Downgrade Plan
                </label>
                <select
                  value={planChoice}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setPlanChoice(nextId);
                    const p = subscriptionPlans.find((pl) => pl.id === nextId);
                    if (p) setCycleChoice(p.duration);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                >
                  {subscriptionPlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Rs. {p.pricePkr.toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">Billing Cycle</label>
                <select
                  value={cycleChoice}
                  onChange={(e) => setCycleChoice(e.target.value as PlanDuration)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white"
                >
                  <option value="trial">Trial (14 Days)</option>
                  <option value="monthly">Monthly (30 Days)</option>
                  <option value="yearly">Yearly (365 Days)</option>
                </select>
              </div>

              <div className="pt-3 border-t border-[#E7E0D4] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={customExtendDays}
                    onChange={(e) => setCustomExtendDays(Math.max(1, Number(e.target.value) || 7))}
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-[#D6CCC2] bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await extendSchoolTrialDays(selectedSchoolId, customExtendDays);
                      setSelectedSchoolId('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-[#C2410C] text-xs font-bold hover:bg-amber-100"
                  >
                    Extend Trial +{customExtendDays}d
                  </button>
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-[#FAF8F5] border-t border-[#E7E0D4] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedSchoolId('')}
                className="px-4 py-2 rounded-xl border border-[#D6CCC2] text-xs font-semibold text-[#57534E]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busySchoolId === selectedSchoolId}
                onClick={handleApplyPlan}
                className="px-4 py-2 rounded-xl bg-[#3F1014] text-white text-xs font-bold hover:bg-[#58181D]"
              >
                Apply Subscription
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const SuperAdminRevenuePanel: React.FC = () => {
  const {
    billingRevenueMetrics,
    extendSchoolTrialDays,
    approveSchoolPayment,
    rejectSchoolPayment,
    loadAllSchoolsBillingData,
  } = useSms();

  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [rejectReasonById, setRejectReasonById] = useState<Record<string, string>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [previewProof, setPreviewProof] = useState<{
    schoolName: string;
    tid: string;
    imageUrl: string;
    amountPkr: number;
    gateway: string;
  } | null>(null);

  const pendingPayments = billingRevenueMetrics.pendingVerificationPayments || [];

  return (
    <div className="space-y-6">
      {/* Pending JazzCash / Easypaisa Manual Payment Verifications */}
      <div
        className={`rounded-2xl border p-5 shadow-sm space-y-4 ${
          pendingPayments.length > 0
            ? 'bg-amber-50/70 border-amber-300'
            : 'bg-[#FFFDF9] border-[#E7E0D4]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-[#1C1917] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C2410C]" />
              Pending JazzCash / Easypaisa Payment Verifications ({pendingPayments.length})
            </h4>
            <p className="text-xs text-[#57534E] mt-0.5">
              Review uploaded payment screenshots and Transaction IDs (TID) before upgrading any
              school subscription.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAllSchoolsBillingData()}
            className="px-3 py-1.5 rounded-xl border border-[#D6CCC2] bg-white hover:bg-[#FAF8F5] text-xs font-bold text-[#3F1014] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Queue
          </button>
        </div>

        {pendingPayments.length === 0 ? (
          <p className="text-xs text-[#57534E]">
            No pending JazzCash or Easypaisa verification requests right now.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingPayments.map((p) => {
              const displayTid = p.transactionId || p.transactionRef;
              const isBusy = busyPaymentId === p.id;
              return (
                <div
                  key={p.id}
                  className="rounded-2xl bg-white border border-amber-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                        Pending Verification
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-[#3F1014] text-[10px] font-extrabold uppercase">
                        {p.gateway}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#7F1D1D]">
                        TID: {displayTid}
                      </span>
                    </div>
                    <div className="text-sm font-extrabold text-[#1C1917]">
                      {p.schoolName || p.schoolId} — {p.planName} ({p.billingCycle})
                    </div>
                    <div className="text-xs text-[#57534E] flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>
                        Amount: <strong className="text-[#1C1917]">Rs. {p.amountPkr.toLocaleString()} PKR</strong>
                      </span>
                      {p.walletNumber && <span>Wallet: {p.walletNumber}</span>}
                      {p.initiatedByName && <span>Submitted by: {p.initiatedByName}</span>}
                      <span>
                        Date: {new Date(p.submittedAt || p.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {p.proofScreenshotDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewProof({
                            schoolName: p.schoolName || p.schoolId,
                            tid: displayTid,
                            imageUrl: p.proofScreenshotDataUrl!,
                            amountPkr: p.amountPkr,
                            gateway: p.gateway.toUpperCase(),
                          })
                        }
                        className="px-3 py-2 rounded-xl border border-[#D6CCC2] bg-[#FAF8F5] hover:bg-[#F3EFEA] text-xs font-bold text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#7F1D1D]" />
                        View Screenshot
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyPaymentId(p.id);
                        try {
                          await approveSchoolPayment(p.id);
                        } finally {
                          setBusyPaymentId(null);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve &amp; Upgrade
                    </button>

                    {rejectingId === p.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={rejectReasonById[p.id] || ''}
                          onChange={(e) =>
                            setRejectReasonById((prev) => ({
                              ...prev,
                              [p.id]: e.target.value,
                            }))
                          }
                          placeholder="Rejection reason..."
                          className="px-2.5 py-1.5 rounded-lg border border-red-300 bg-white text-xs"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyPaymentId(p.id);
                            try {
                              await rejectSchoolPayment(
                                p.id,
                                rejectReasonById[p.id] || 'Invalid TID / unreadable payment proof.'
                              );
                              setRejectingId(null);
                            } finally {
                              setBusyPaymentId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingId(null)}
                          className="px-2 py-1.5 text-xs text-[#57534E] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setRejectingId(p.id)}
                        className="px-3 py-2 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Screenshot Preview Lightbox */}
      {previewProof && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-[#1C1917]/75 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#2C1215] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileImage className="w-4 h-4 text-[#FED7AA]" />
                <span className="text-sm font-bold">
                  {previewProof.schoolName} · {previewProof.gateway} · Rs.{' '}
                  {previewProof.amountPkr.toLocaleString()} (TID: {previewProof.tid})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProof(null)}
                className="p-1 rounded hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#FAF8F5] flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={previewProof.imageUrl}
                alt={`Payment proof for ${previewProof.schoolName}`}
                className="max-w-full max-h-[68vh] rounded-xl border border-[#E7E0D4] object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Top Revenue KPIs */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-[#57534E]">
            <span>TOTAL REVENUE</span>
            <TrendingUp className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-extrabold text-[#3F1014] mt-2">
            Rs. {billingRevenueMetrics.totalRevenuePkr.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            Yearly (365d): Rs. {billingRevenueMetrics.yearlyRevenuePkr.toLocaleString()}
          </div>
        </div>

        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-[#57534E]">
            <span>MONTHLY REVENUE (30D)</span>
            <CreditCard className="w-4 h-4 text-[#7F1D1D]" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-800 mt-2">
            Rs. {billingRevenueMetrics.monthlyRevenuePkr.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            {billingRevenueMetrics.recentSucceededPayments.length} verified payment(s)
          </div>
        </div>

        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-[#57534E]">
            <span>ACTIVE / TRIAL SCHOOLS</span>
            <Sparkles className="w-4 h-4 text-[#C2410C]" />
          </div>
          <div className="text-2xl font-extrabold text-[#1C1917] mt-2">
            {billingRevenueMetrics.activeSubscriptionsCount} Active •{' '}
            {billingRevenueMetrics.trialSubscriptionsCount} Trial
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            {billingRevenueMetrics.gracePeriodCount} Grace • {billingRevenueMetrics.expiredCount} Expired
          </div>
        </div>

        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-[#57534E]">
            <span>FAILED & EXPIRING</span>
            <ShieldAlert className="w-4 h-4 text-red-700" />
          </div>
          <div className="text-2xl font-extrabold text-red-800 mt-2">
            {billingRevenueMetrics.failedPaymentsList.length} Failed •{' '}
            {billingRevenueMetrics.expiringSoonList.length} Alerts
          </div>
          <div className="text-[11px] text-[#57534E] mt-1">
            Requires renewal follow-up
          </div>
        </div>
      </div>

      {/* Expiring Soon + Failed Payments Side by Side */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] p-5 shadow-sm space-y-3">
          <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#C2410C]" />
            Expiring Soon, Grace Period & Expired ({billingRevenueMetrics.expiringSoonList.length})
          </h4>
          {billingRevenueMetrics.expiringSoonList.length === 0 ? (
            <p className="text-xs text-[#57534E] py-4">No subscriptions expiring in the next 7 days.</p>
          ) : (
            <div className="space-y-2.5">
              {billingRevenueMetrics.expiringSoonList.map(({ school, subscription, evaluation }) => (
                <div
                  key={school.id}
                  className="rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[#1C1917]">{school.name}</div>
                    <div className="text-[11px] text-[#57534E]">
                      {subscription.planName} •{' '}
                      <span className="font-semibold text-[#C2410C]">
                        {evaluation.effectiveStatus.toUpperCase()}
                      </span>{' '}
                      • Expires {new Date(subscription.expiresAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void extendSchoolTrialDays(school.id, 7)}
                    className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-[#C2410C] text-[11px] font-bold hover:bg-amber-100 shrink-0"
                  >
                    +7d Grace
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] p-5 shadow-sm space-y-3">
          <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
            <XCircle className="w-4 h-4 text-red-700" />
            Failed Payment Attempts ({billingRevenueMetrics.failedPaymentsList.length})
          </h4>
          {billingRevenueMetrics.failedPaymentsList.length === 0 ? (
            <p className="text-xs text-[#57534E] py-4">No failed payment transactions recorded.</p>
          ) : (
            <div className="space-y-2.5">
              {billingRevenueMetrics.failedPaymentsList.map((fp) => (
                <div
                  key={fp.id}
                  className="rounded-xl bg-red-50/70 border border-red-200 p-3 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-red-950">
                      {fp.schoolName || fp.schoolId} — {fp.planName}
                    </div>
                    <div className="text-[11px] text-red-800 mt-0.5">
                      {fp.failureReason || 'Gateway verification declined'}
                    </div>
                    <div className="text-[10px] text-red-700/80 mt-0.5 font-mono">
                      {fp.gateway.toUpperCase()} • {fp.transactionRef}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold text-red-900">
                      Rs. {fp.amountPkr.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-red-700">
                      {new Date(fp.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Verified Transactions */}
      <div className="rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] overflow-x-auto shadow-sm">
        <div className="px-5 py-3.5 border-b border-[#E7E0D4] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <h4 className="text-sm font-bold text-[#1C1917]">
            Verified Revenue Ledger ({billingRevenueMetrics.recentSucceededPayments.length})
          </h4>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F3EFEA] text-[#57534E] uppercase tracking-wider border-b border-[#E7E0D4]">
            <tr>
              <th className="py-2.5 px-4">School</th>
              <th className="py-2.5 px-4">Plan</th>
              <th className="py-2.5 px-4">Gateway</th>
              <th className="py-2.5 px-4">Reference</th>
              <th className="py-2.5 px-4 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7E0D4]">
            {billingRevenueMetrics.recentSucceededPayments.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-[#57534E]">
                  No completed subscription payments recorded yet.
                </td>
              </tr>
            ) : (
              billingRevenueMetrics.recentSucceededPayments.slice(0, 15).map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-4 font-semibold text-[#1C1917]">
                    {p.schoolName || p.schoolId}
                  </td>
                  <td className="py-2.5 px-4">
                    {p.planName} ({p.billingCycle})
                  </td>
                  <td className="py-2.5 px-4 uppercase font-bold text-[#3F1014]">{p.gateway}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-[#57534E]">
                    {p.transactionRef}
                  </td>
                  <td className="py-2.5 px-4 text-right font-extrabold text-emerald-800">
                    Rs. {p.amountPkr.toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
