import {
  BillingFeatureKey,
  BillingPaymentRecord,
  PlanDuration,
  School,
  SchoolSubscription,
  SubscriptionPlan,
  SubscriptionStatus,
  SubscriptionTier,
} from '../types/index.js';

export const DEFAULT_TRIAL_DAYS = 14;
export const DEFAULT_GRACE_PERIOD_DAYS = 7;
export const EXPIRING_SOON_WINDOW_DAYS = 7;
const MS_PER_DAY = 86_400_000;

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free_trial',
    tier: 'free_trial',
    name: 'Free Trial',
    description: '14-day evaluation access for newly onboarded schools (up to 50 students).',
    pricePkr: 0,
    yearlyPricePkr: 0,
    duration: 'trial',
    durationDays: 14,
    maxStudents: 50,
    maxTeachers: 10,
    features: {
      aiLessonPlanner: false,
      aiQuestionPaper: false,
      smsNotifications: false,
      prioritySupport: false,
    },
    highlights: [
      'Up to 50 Students & 10 Teachers',
      'Attendance, Classes & Fee Ledger',
      '14-Day Free Institutional Trial',
    ],
    isActive: true,
    isDefaultTrial: true,
    sortOrder: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'basic',
    tier: 'basic',
    name: 'Basic',
    description: 'Ideal for growing primary & middle schools with AI Lesson Planner access.',
    pricePkr: 3500,
    yearlyPricePkr: 35000,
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
    highlights: [
      'Up to 500 Students & 30 Teachers',
      'AI Lesson Planner Included (STBB / PTB)',
      'Full Exams, Fees, Certificates & Payroll',
    ],
    isActive: true,
    isDefaultTrial: false,
    sortOrder: 2,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'pro',
    tier: 'pro',
    name: 'Pro',
    description: 'Complete AI Education Suite, unlimited students, and SMS/Parent notifications.',
    pricePkr: 7500,
    yearlyPricePkr: 75000,
    duration: 'monthly',
    durationDays: 30,
    maxStudents: null,
    maxTeachers: null,
    features: {
      aiLessonPlanner: true,
      aiQuestionPaper: true,
      smsNotifications: true,
      prioritySupport: false,
    },
    highlights: [
      'Unlimited Students & Teachers',
      'All AI Tools (Lesson Planner + Question Paper Maker)',
      'SMS & Parent/Student Portal Notifications',
    ],
    isActive: true,
    isDefaultTrial: false,
    sortOrder: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'enterprise',
    tier: 'enterprise',
    name: 'Enterprise',
    description: 'Flagship multi-campus plan with unlimited capacity and dedicated priority support.',
    pricePkr: 15000,
    yearlyPricePkr: 150000,
    duration: 'monthly',
    durationDays: 30,
    maxStudents: null,
    maxTeachers: null,
    features: {
      aiLessonPlanner: true,
      aiQuestionPaper: true,
      smsNotifications: true,
      prioritySupport: true,
    },
    highlights: [
      'Everything in Pro (Unlimited + All AI Tools)',
      'Priority SELD / Technical Onboarding Support',
      'Annual Institutional SLA & Multi-Campus Ready',
    ],
    isActive: true,
    isDefaultTrial: false,
    sortOrder: 4,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export function mergeWithDefaultPlans(plans?: SubscriptionPlan[] | null): SubscriptionPlan[] {
  const byId = new Map<string, SubscriptionPlan>();
  DEFAULT_SUBSCRIPTION_PLANS.forEach((p) => {
    byId.set(p.id, { ...p, features: { ...p.features } });
  });
  (plans || []).forEach((p) => {
    if (p && p.id) {
      const existing = byId.get(p.id);
      const isLegacyYearlyEnterprise =
        (p.id === 'enterprise' || p.tier === 'enterprise') &&
        p.duration === 'yearly' &&
        p.pricePkr === 15000 &&
        (p.yearlyPricePkr === 150000 || !p.yearlyPricePkr);

      byId.set(p.id, {
        ...(existing || {}),
        ...p,
        ...(isLegacyYearlyEnterprise
          ? { duration: 'monthly' as PlanDuration, durationDays: 30, yearlyPricePkr: 150000 }
          : {}),
        features: {
          aiLessonPlanner: Boolean(p.features?.aiLessonPlanner),
          aiQuestionPaper: Boolean(p.features?.aiQuestionPaper),
          smsNotifications: Boolean(p.features?.smsNotifications),
          prioritySupport: Boolean(p.features?.prioritySupport),
        },
      });
    }
  });
  return Array.from(byId.values()).sort(
    (a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99) || a.pricePkr - b.pricePkr
  );
}

export function getPlanPriceForCycle(
  plan: SubscriptionPlan,
  billingCycle: 'monthly' | 'yearly' | 'trial'
): number {
  if (billingCycle === 'trial' || plan.tier === 'free_trial') return 0;
  if (billingCycle === 'yearly') {
    if (typeof plan.yearlyPricePkr === 'number' && plan.yearlyPricePkr > 0) {
      return plan.yearlyPricePkr;
    }
    if (plan.duration === 'yearly') return Math.max(0, plan.pricePkr || 0);
    return Math.round((plan.pricePkr || 0) * 10); // 2 months free on annual billing
  }
  return Math.max(0, plan.pricePkr || 0);
}

export function createTrialSubscriptionForSchool(
  schoolId: string,
  plan?: SubscriptionPlan | null,
  nowDate: Date = new Date()
): SchoolSubscription {
  const trialPlan =
    plan ||
    DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.tier === 'free_trial') ||
    DEFAULT_SUBSCRIPTION_PLANS[0];
  const trialDays = Math.max(1, trialPlan.durationDays || DEFAULT_TRIAL_DAYS);
  const startMs = nowDate.getTime();
  const expiresMs = startMs + trialDays * MS_PER_DAY;
  const graceEndsMs = expiresMs + DEFAULT_GRACE_PERIOD_DAYS * MS_PER_DAY;

  return {
    id: 'current',
    schoolId,
    planId: trialPlan.id,
    planName: trialPlan.name,
    tier: 'free_trial',
    status: 'trial',
    billingCycle: 'trial',
    pricePkr: 0,
    startDate: new Date(startMs).toISOString(),
    expiresAt: new Date(expiresMs).toISOString(),
    gracePeriodDays: DEFAULT_GRACE_PERIOD_DAYS,
    graceEndsAt: new Date(graceEndsMs).toISOString(),
    trialExtendedDays: 0,
    createdAt: new Date(startMs).toISOString(),
    updatedAt: new Date(startMs).toISOString(),
  };
}

export function buildUpdatedSubscription(params: {
  schoolId: string;
  plan: SubscriptionPlan;
  billingCycle: PlanDuration;
  paymentId?: string;
  actorUid?: string;
  actorName?: string;
  nowDate?: Date;
}): SchoolSubscription {
  const { schoolId, plan, billingCycle, paymentId, actorUid, actorName } = params;
  const now = params.nowDate || new Date();
  const startMs = now.getTime();
  const durationDays =
    billingCycle === 'trial' || plan.tier === 'free_trial'
      ? Math.max(1, plan.durationDays || DEFAULT_TRIAL_DAYS)
      : billingCycle === 'yearly'
      ? 365
      : 30;
  const expiresMs = startMs + durationDays * MS_PER_DAY;
  const graceDays = DEFAULT_GRACE_PERIOD_DAYS;
  const graceEndsMs = expiresMs + graceDays * MS_PER_DAY;

  return {
    id: 'current',
    schoolId,
    planId: plan.id,
    planName: plan.name,
    tier: plan.tier,
    status: plan.tier === 'free_trial' ? 'trial' : 'active',
    billingCycle,
    pricePkr: getPlanPriceForCycle(plan, billingCycle),
    startDate: new Date(startMs).toISOString(),
    expiresAt: new Date(expiresMs).toISOString(),
    gracePeriodDays: graceDays,
    graceEndsAt: new Date(graceEndsMs).toISOString(),
    lastPaymentId: paymentId,
    updatedByUid: actorUid,
    updatedByName: actorName,
    createdAt: new Date(startMs).toISOString(),
    updatedAt: new Date(startMs).toISOString(),
  };
}

export function extendSubscriptionDays(
  current: SchoolSubscription,
  extraDays: number,
  actorUid?: string,
  actorName?: string,
  nowDate: Date = new Date()
): SchoolSubscription {
  const days = Math.max(1, Math.round(extraDays));
  const nowMs = nowDate.getTime();
  const existingExpiryMs = Date.parse(current.expiresAt || '');
  const baseMs = Number.isFinite(existingExpiryMs) && existingExpiryMs > nowMs ? existingExpiryMs : nowMs;
  const nextExpiresMs = baseMs + days * MS_PER_DAY;
  const graceDays = current.gracePeriodDays || DEFAULT_GRACE_PERIOD_DAYS;
  const nextGraceEndsMs = nextExpiresMs + graceDays * MS_PER_DAY;

  return {
    ...current,
    expiresAt: new Date(nextExpiresMs).toISOString(),
    graceEndsAt: new Date(nextGraceEndsMs).toISOString(),
    status: current.tier === 'free_trial' ? 'trial' : 'active',
    trialExtendedDays: (current.trialExtendedDays || 0) + days,
    updatedByUid: actorUid || current.updatedByUid,
    updatedByName: actorName || current.updatedByName,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

export interface SubscriptionStatusEvaluation {
  effectiveStatus: SubscriptionStatus;
  isTrial: boolean;
  isActive: boolean;
  isInGracePeriod: boolean;
  isExpiredBeyondGrace: boolean;
  isExpiringSoon: boolean;
  isReadOnlyLocked: boolean;
  daysRemaining: number;
  graceDaysRemaining: number;
  bannerMessage: string | null;
}

export function evaluateSubscriptionStatus(
  subscription?: SchoolSubscription | null,
  nowDate: Date = new Date()
): SubscriptionStatusEvaluation {
  if (!subscription) {
    return {
      effectiveStatus: 'trial',
      isTrial: true,
      isActive: true,
      isInGracePeriod: false,
      isExpiredBeyondGrace: false,
      isExpiringSoon: false,
      isReadOnlyLocked: false,
      daysRemaining: DEFAULT_TRIAL_DAYS,
      graceDaysRemaining: DEFAULT_GRACE_PERIOD_DAYS,
      bannerMessage: null,
    };
  }

  const nowMs = nowDate.getTime();
  const parsedExpiry = Date.parse(subscription.expiresAt || '');
  const expiresMs = Number.isFinite(parsedExpiry) ? parsedExpiry : nowMs + DEFAULT_TRIAL_DAYS * MS_PER_DAY;
  const graceDays = Math.max(0, subscription.gracePeriodDays ?? DEFAULT_GRACE_PERIOD_DAYS);
  const parsedGraceEnd = Date.parse(subscription.graceEndsAt || '');
  const graceEndsMs = Number.isFinite(parsedGraceEnd)
    ? parsedGraceEnd
    : expiresMs + graceDays * MS_PER_DAY;

  // Allow explicit Super Admin forced expiration
  if (subscription.status === 'expired' && nowMs <= graceEndsMs) {
    return {
      effectiveStatus: 'expired',
      isTrial: false,
      isActive: false,
      isInGracePeriod: false,
      isExpiredBeyondGrace: true,
      isExpiringSoon: false,
      isReadOnlyLocked: true,
      daysRemaining: 0,
      graceDaysRemaining: 0,
      bannerMessage: 'Your subscription has expired. Please renew to continue.',
    };
  }

  if (nowMs <= expiresMs) {
    const daysRemaining = Math.max(0, Math.ceil((expiresMs - nowMs) / MS_PER_DAY));
    const isTrial = subscription.tier === 'free_trial' || subscription.status === 'trial';
    const isExpiringSoon = daysRemaining <= EXPIRING_SOON_WINDOW_DAYS;
    return {
      effectiveStatus: isTrial ? 'trial' : 'active',
      isTrial,
      isActive: true,
      isInGracePeriod: false,
      isExpiredBeyondGrace: false,
      isExpiringSoon,
      isReadOnlyLocked: false,
      daysRemaining,
      graceDaysRemaining: graceDays,
      bannerMessage: isExpiringSoon
        ? `${subscription.planName} ends in ${daysRemaining} day(s). Upgrade or renew to avoid interruption.`
        : null,
    };
  }

  if (nowMs <= graceEndsMs) {
    const graceDaysRemaining = Math.max(1, Math.ceil((graceEndsMs - nowMs) / MS_PER_DAY));
    return {
      effectiveStatus: 'grace_period',
      isTrial: false,
      isActive: false,
      isInGracePeriod: true,
      isExpiredBeyondGrace: false,
      isExpiringSoon: true,
      isReadOnlyLocked: false,
      daysRemaining: 0,
      graceDaysRemaining,
      bannerMessage: `Your subscription has expired. Please renew to continue. (${graceDaysRemaining} day(s) remaining in grace period — AI & premium features are paused.)`,
    };
  }

  return {
    effectiveStatus: 'expired',
    isTrial: false,
    isActive: false,
    isInGracePeriod: false,
    isExpiredBeyondGrace: true,
    isExpiringSoon: false,
    isReadOnlyLocked: true,
    daysRemaining: 0,
    graceDaysRemaining: 0,
    bannerMessage:
      'Your subscription has expired. Please renew to continue. Your school workspace is currently in Read-Only Mode.',
  };
}

export interface FeatureGateCheckResult {
  allowed: boolean;
  reason?: string;
  requiredPlanName: string;
}

export interface PlanFeatureAccess {
  tier: SubscriptionTier;
  planName: string;
  maxStudents: number | null;
  maxTeachers: number | null;
  currentStudents: number;
  currentTeachers: number;
  canAddStudent: boolean;
  canAddTeacher: boolean;
  canUseAiLessonPlanner: boolean;
  canUseAiQuestionPaper: boolean;
  canUseSmsNotifications: boolean;
  hasPrioritySupport: boolean;
  isReadOnlyLocked: boolean;
  statusEvaluation: SubscriptionStatusEvaluation;
  checkFeature: (key: BillingFeatureKey) => FeatureGateCheckResult;
}

export function resolvePlanForSubscription(
  subscription: SchoolSubscription | null | undefined,
  plans: SubscriptionPlan[]
): SubscriptionPlan {
  const pool = mergeWithDefaultPlans(plans);
  if (subscription) {
    const byId = pool.find((p) => p.id === subscription.planId);
    if (byId) return byId;
    const byTier = pool.find((p) => p.tier === subscription.tier);
    if (byTier) return byTier;
  }
  return pool[0];
}

export function evaluatePlanFeatureAccess(params: {
  subscription?: SchoolSubscription | null;
  plans: SubscriptionPlan[];
  currentStudents: number;
  currentTeachers: number;
  nowDate?: Date;
}): PlanFeatureAccess {
  const { subscription, plans, currentStudents, currentTeachers, nowDate = new Date() } = params;
  const plan = resolvePlanForSubscription(subscription, plans);
  const statusEval = evaluateSubscriptionStatus(subscription, nowDate);

  const isInActiveAccess = statusEval.isActive; // False during grace_period or expired
  const isReadOnlyLocked = statusEval.isReadOnlyLocked;

  const canAddStudent =
    !isReadOnlyLocked &&
    (plan.maxStudents === null || currentStudents < plan.maxStudents);
  const canAddTeacher =
    !isReadOnlyLocked &&
    (plan.maxTeachers === null || currentTeachers < plan.maxTeachers);

  const canUseAiLessonPlanner = isInActiveAccess && Boolean(plan.features.aiLessonPlanner);
  const canUseAiQuestionPaper = isInActiveAccess && Boolean(plan.features.aiQuestionPaper);
  const canUseSmsNotifications = isInActiveAccess && Boolean(plan.features.smsNotifications);
  const hasPrioritySupport = isInActiveAccess && Boolean(plan.features.prioritySupport);

  const checkFeature = (key: BillingFeatureKey): FeatureGateCheckResult => {
    if (isReadOnlyLocked) {
      return {
        allowed: false,
        requiredPlanName: 'Active Subscription Renewal',
        reason:
          'Your subscription has expired past its grace period. Renew your plan to re-enable editing and school operations.',
      };
    }

    switch (key) {
      case 'write_school_data':
        return { allowed: true, requiredPlanName: plan.name };

      case 'add_student':
        if (plan.maxStudents !== null && currentStudents >= plan.maxStudents) {
          return {
            allowed: false,
            requiredPlanName: plan.tier === 'free_trial' ? 'Basic (500) or Pro (Unlimited)' : 'Pro (Unlimited)',
            reason: `Student capacity reached (${currentStudents} / ${plan.maxStudents} on ${plan.name} plan). Upgrade your plan to admit more students.`,
          };
        }
        return { allowed: true, requiredPlanName: plan.name };

      case 'add_teacher':
        if (plan.maxTeachers !== null && currentTeachers >= plan.maxTeachers) {
          return {
            allowed: false,
            requiredPlanName: plan.tier === 'free_trial' ? 'Basic or Pro (Unlimited)' : 'Pro (Unlimited)',
            reason: `Faculty capacity reached (${currentTeachers} / ${plan.maxTeachers} on ${plan.name} plan). Upgrade your plan to approve more teachers.`,
          };
        }
        return { allowed: true, requiredPlanName: plan.name };

      case 'ai_lesson_planner':
        if (!canUseAiLessonPlanner) {
          return {
            allowed: false,
            requiredPlanName: 'Basic or Pro',
            reason: statusEval.isInGracePeriod
              ? 'Your subscription expired and AI tools are paused during the grace period. Renew now to resume AI Lesson Planner.'
              : `AI Lesson Planner is not included in the ${plan.name} plan. Upgrade to Basic or Pro to unlock AI Lesson Plans.`,
          };
        }
        return { allowed: true, requiredPlanName: plan.name };

      case 'ai_question_paper':
        if (!canUseAiQuestionPaper) {
          return {
            allowed: false,
            requiredPlanName: 'Pro or Enterprise',
            reason: statusEval.isInGracePeriod
              ? 'Your subscription expired and AI Question Paper Maker is paused during the grace period. Renew now to restore access.'
              : `AI Question Paper Maker requires a Pro or Enterprise subscription (not available on ${plan.name}).`,
          };
        }
        return { allowed: true, requiredPlanName: plan.name };

      case 'sms_notifications':
        if (!canUseSmsNotifications) {
          return {
            allowed: false,
            requiredPlanName: 'Pro or Enterprise',
            reason: `SMS & Automated Broadcast Notifications require a Pro or Enterprise subscription.`,
          };
        }
        return { allowed: true, requiredPlanName: plan.name };

      case 'priority_support':
        if (!hasPrioritySupport) {
          return {
            allowed: false,
            requiredPlanName: 'Enterprise',
            reason: 'Dedicated Priority Support is exclusively available on the Enterprise plan.',
          };
        }
        return { allowed: true, requiredPlanName: plan.name };

      default:
        return { allowed: true, requiredPlanName: plan.name };
    }
  };

  return {
    tier: plan.tier,
    planName: plan.name,
    maxStudents: plan.maxStudents,
    maxTeachers: plan.maxTeachers,
    currentStudents,
    currentTeachers,
    canAddStudent,
    canAddTeacher,
    canUseAiLessonPlanner,
    canUseAiQuestionPaper,
    canUseSmsNotifications,
    hasPrioritySupport,
    isReadOnlyLocked,
    statusEvaluation: statusEval,
    checkFeature,
  };
}

export interface BillingRevenueDashboardMetrics {
  totalRevenuePkr: number;
  monthlyRevenuePkr: number;
  yearlyRevenuePkr: number;
  activeSubscriptionsCount: number;
  trialSubscriptionsCount: number;
  gracePeriodCount: number;
  expiredCount: number;
  expiringSoonList: Array<{
    school: School;
    subscription: SchoolSubscription;
    evaluation: SubscriptionStatusEvaluation;
  }>;
  failedPaymentsList: BillingPaymentRecord[];
  recentSucceededPayments: BillingPaymentRecord[];
  pendingVerificationPayments: BillingPaymentRecord[];
}

export function computeBillingRevenueMetrics(params: {
  schools: School[];
  subscriptionsBySchool: Record<string, SchoolSubscription>;
  payments: BillingPaymentRecord[];
  nowDate?: Date;
}): BillingRevenueDashboardMetrics {
  const { schools, subscriptionsBySchool, payments, nowDate = new Date() } = params;
  const nowMs = nowDate.getTime();
  const thirtyDaysAgoMs = nowMs - 30 * MS_PER_DAY;
  const threeHundredSixtyFiveDaysAgoMs = nowMs - 365 * MS_PER_DAY;

  let totalRevenuePkr = 0;
  let monthlyRevenuePkr = 0;
  let yearlyRevenuePkr = 0;
  const failedPaymentsList: BillingPaymentRecord[] = [];
  const recentSucceededPayments: BillingPaymentRecord[] = [];
  const pendingVerificationPayments: BillingPaymentRecord[] = [];

  (payments || []).forEach((p) => {
    if (p.status === 'succeeded') {
      const amount = Number(p.amountPkr) || 0;
      totalRevenuePkr += amount;
      const paidMs = Date.parse(p.paidAt || p.createdAt || '');
      if (Number.isFinite(paidMs)) {
        if (paidMs >= thirtyDaysAgoMs) monthlyRevenuePkr += amount;
        if (paidMs >= threeHundredSixtyFiveDaysAgoMs) yearlyRevenuePkr += amount;
      } else {
        monthlyRevenuePkr += amount;
        yearlyRevenuePkr += amount;
      }
      recentSucceededPayments.push(p);
    } else if (p.status === 'pending_verification') {
      pendingVerificationPayments.push(p);
    } else if (p.status === 'failed' || p.status === 'rejected') {
      failedPaymentsList.push(p);
    }
  });

  pendingVerificationPayments.sort((a, b) =>
    (b.submittedAt || b.createdAt || '').localeCompare(a.submittedAt || a.createdAt || '')
  );
  failedPaymentsList.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  recentSucceededPayments.sort((a, b) => (b.paidAt || b.createdAt || '').localeCompare(a.paidAt || a.createdAt || ''));

  let activeSubscriptionsCount = 0;
  let trialSubscriptionsCount = 0;
  let gracePeriodCount = 0;
  let expiredCount = 0;
  const expiringSoonList: BillingRevenueDashboardMetrics['expiringSoonList'] = [];

  (schools || []).forEach((school) => {
    const sub = subscriptionsBySchool[school.id];
    if (!sub) return;
    const evaluation = evaluateSubscriptionStatus(sub, nowDate);
    if (evaluation.effectiveStatus === 'active') activeSubscriptionsCount += 1;
    else if (evaluation.effectiveStatus === 'trial') trialSubscriptionsCount += 1;
    else if (evaluation.effectiveStatus === 'grace_period') gracePeriodCount += 1;
    else if (evaluation.effectiveStatus === 'expired') expiredCount += 1;

    if (
      evaluation.isExpiringSoon ||
      evaluation.isInGracePeriod ||
      evaluation.isExpiredBeyondGrace
    ) {
      expiringSoonList.push({ school, subscription: sub, evaluation });
    }
  });

  expiringSoonList.sort((a, b) => {
    const aMs = Date.parse(a.subscription.expiresAt || '');
    const bMs = Date.parse(b.subscription.expiresAt || '');
    return (Number.isFinite(aMs) ? aMs : 0) - (Number.isFinite(bMs) ? bMs : 0);
  });

  return {
    totalRevenuePkr,
    monthlyRevenuePkr,
    yearlyRevenuePkr,
    activeSubscriptionsCount,
    trialSubscriptionsCount,
    gracePeriodCount,
    expiredCount,
    expiringSoonList,
    failedPaymentsList,
    recentSucceededPayments,
    pendingVerificationPayments,
  };
}
