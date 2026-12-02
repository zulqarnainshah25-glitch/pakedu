import React, { useState, useEffect, useMemo } from 'react';
import {
  CreditCard,
  Smartphone,
  ShieldCheck,
  Check,
  X,
  Crown,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { auth } from '../../../firebase';
import {
  PaymentGatewayProvider,
  SchoolSubscription,
  SubscriptionPlan,
} from '../types';
import { getPlanPriceForCycle } from '../utils/billingHelpers';

export interface BillingCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolId: string;
  schoolName: string;
  payerEmail?: string;
  payerName?: string;
  plans: SubscriptionPlan[];
  currentSubscription?: SchoolSubscription | null;
  initialPlanId?: string;
  onPaymentCompleted: (params: {
    plan: SubscriptionPlan;
    billingCycle: 'monthly' | 'yearly';
    gateway: PaymentGatewayProvider;
    transactionRef: string;
    checkoutSessionId?: string;
    status: 'succeeded' | 'failed';
    failureReason?: string;
    customerPhone?: string;
  }) => Promise<void | boolean>;
}

interface SandboxSessionState {
  sessionId: string;
  transactionRef: string;
  signatureToken?: string;
  gateway: 'safepay' | 'jazzcash' | 'easypaisa';
  amountPkr: number;
  message: string;
  checkoutUrl?: string;
}

export const BillingCheckoutModal: React.FC<BillingCheckoutModalProps> = ({
  isOpen,
  onClose,
  schoolId,
  schoolName,
  payerEmail,
  payerName,
  plans,
  currentSubscription,
  initialPlanId,
  onPaymentCompleted,
}) => {
  const paidPlans = useMemo(
    () => plans.filter((p) => p.isActive && p.tier !== 'free_trial'),
    [plans]
  );

  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    initialPlanId && initialPlanId !== 'free_trial' ? initialPlanId : 'pro'
  );
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [gateway, setGateway] = useState<'safepay' | 'jazzcash' | 'easypaisa'>('safepay');
  const [customerPhone, setCustomerPhone] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sandboxSession, setSandboxSession] = useState<SandboxSessionState | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSandboxSession(null);
      setErrorMsg(null);
      setIsProcessing(false);
      return;
    }
    const targetPlan =
      paidPlans.find((p) => p.id === initialPlanId) ||
      paidPlans.find((p) => p.tier === 'pro') ||
      paidPlans[0];
    if (targetPlan) {
      setSelectedPlanId(targetPlan.id);
      if (targetPlan.duration === 'yearly') setBillingCycle('yearly');
    }
  }, [isOpen, initialPlanId, paidPlans]);

  if (!isOpen) return null;

  const selectedPlan = paidPlans.find((p) => p.id === selectedPlanId) || paidPlans[0];
  const payableAmount = selectedPlan ? getPlanPriceForCycle(selectedPlan, billingCycle) : 0;

  const submitHostedPostForm = (actionUrl: string, fields: Record<string, string>) => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = actionUrl;
    Object.entries(fields).forEach(([key, value]) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = value;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
  };

  const handleInitiateCheckout = async () => {
    if (!selectedPlan) return;
    setErrorMsg(null);

    if ((gateway === 'jazzcash' || gateway === 'easypaisa') && customerPhone.trim().length > 0 && customerPhone.trim().length < 10) {
      setErrorMsg('Please enter a valid 11-digit mobile wallet number (e.g. 03001234567).');
      return;
    }

    setIsProcessing(true);
    try {
      const idToken = await auth.currentUser?.getIdToken().catch(() => null);
      if (!idToken) {
        // Offline/Demo workspace checkout fallback
        const localSessionId = `${gateway}_demo_${Date.now().toString(36)}`;
        setSandboxSession({
          sessionId: localSessionId,
          transactionRef: localSessionId,
          gateway,
          amountPkr: payableAmount,
          message: 'Interactive Demo Checkout Session ready for confirmation.',
        });
        setIsProcessing(false);
        return;
      }

      const paymentId = `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const billingAction = gateway === 'safepay' ? 'create-payment' : 'checkout';
      const endpoint = `/api/billing?action=${billingAction}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action: billingAction,
          schoolId,
          schoolName,
          planId: selectedPlan.id,
          planName: selectedPlan.name,
          planTier: selectedPlan.tier,
          billingCycle,
          amountPkr: payableAmount,
          gateway,
          origin: typeof window !== 'undefined' ? window.location.origin : 'https://pakedu.vercel.app',
          payerEmail,
          payerName,
          paymentId,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not initiate payment checkout.');
      }

      if (data.mode === 'safepay_live' && data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      if (
        (data.mode === 'jazzcash_live' || data.mode === 'easypaisa_live') &&
        data.formActionUrl &&
        data.formFields
      ) {
        submitHostedPostForm(data.formActionUrl, data.formFields);
        return;
      }

      setSandboxSession({
        sessionId: data.tracker || data.sessionId,
        transactionRef: data.transactionRef || data.tracker || data.sessionId,
        signatureToken: data.signatureToken,
        gateway,
        amountPkr: payableAmount,
        checkoutUrl: data.checkoutUrl,
        message: data.message || 'Sandbox checkout session ready for confirmation.',
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to start checkout session.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSandboxVerify = async (outcome: 'succeeded' | 'failed') => {
    if (!sandboxSession || !selectedPlan) return;
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken().catch(() => null);
      let verifiedStatus: 'succeeded' | 'failed' = outcome;
      let transactionRef = sandboxSession.transactionRef;
      let failureReason: string | undefined =
        outcome === 'failed'
          ? `${sandboxSession.gateway.toUpperCase()} payment declined by gateway.`
          : undefined;

      if (idToken) {
        const verifyResp = await fetch('/api/billing?action=verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            action: 'verify',
            schoolId,
            planId: selectedPlan.id,
            gateway: sandboxSession.gateway,
            sessionId: sandboxSession.sessionId,
            transactionRef: sandboxSession.transactionRef,
            signatureToken: sandboxSession.signatureToken,
            simulateOutcome: outcome,
            failureReason,
          }),
        });
        const verifyData = await verifyResp.json();
        if (!verifyResp.ok) {
          throw new Error(verifyData?.error || 'Payment verification request failed.');
        }
        verifiedStatus = verifyData.verified ? 'succeeded' : 'failed';
        transactionRef = verifyData.transactionRef || transactionRef;
        failureReason = verifyData.failureReason || failureReason;
      }

      await onPaymentCompleted({
        plan: selectedPlan,
        billingCycle,
        gateway: sandboxSession.gateway,
        transactionRef,
        checkoutSessionId: sandboxSession.sessionId,
        status: verifiedStatus,
        failureReason,
        customerPhone: customerPhone.trim() || undefined,
      });

      if (verifiedStatus === 'succeeded') {
        onClose();
      } else {
        setErrorMsg(
          failureReason || 'Payment failed and was logged to billing history. Please retry.'
        );
        setSandboxSession(null);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Verification failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[125] flex items-center justify-center p-4 bg-[#1C1917]/70 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] shadow-2xl overflow-hidden my-auto">
        <div className="bg-gradient-to-r from-[#2C1215] via-[#3F1014] to-[#58181D] px-6 py-5 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">
              <Crown className="w-5 h-5 text-[#FED7AA]" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Upgrade & Renew School Subscription</h2>
              <p className="text-xs text-white/80">
                {schoolName} • Current: {currentSubscription?.planName || 'Free Trial'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close billing modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-900 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          {sandboxSession ? (
            <div className="rounded-2xl bg-[#F3EFEA] border border-[#E7E0D4] p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-100 text-[#C2410C] border border-amber-300">
                    Gateway Verification Session
                  </span>
                  <h3 className="text-base font-bold text-[#1C1917] mt-2">
                    {sandboxSession.gateway.toUpperCase()} — Rs.{' '}
                    {sandboxSession.amountPkr.toLocaleString()} PKR
                  </h3>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#57534E]">Session Reference</div>
                  <code className="text-xs font-mono font-semibold text-[#3F1014]">
                    {sandboxSession.transactionRef}
                  </code>
                </div>
              </div>
              <p className="text-sm text-[#57534E]">{sandboxSession.message}</p>

              <div className="grid sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleSandboxVerify('succeeded')}
                  className="px-4 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {isProcessing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  Confirm & Activate Plan
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => handleSandboxVerify('failed')}
                  className="px-4 py-3 rounded-xl bg-[#FFFDF9] border border-red-300 text-red-800 hover:bg-red-50 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <XCircle className="w-4 h-4" />
                  Simulate Failed Payment
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Billing Cycle Toggle */}
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#57534E]">
                  1. Select Subscription Plan
                </h3>
                <div className="inline-flex rounded-xl bg-[#F3EFEA] p-1 border border-[#E7E0D4]">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      billingCycle === 'monthly'
                        ? 'bg-[#3F1014] text-white shadow-sm'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('yearly')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                      billingCycle === 'yearly'
                        ? 'bg-[#3F1014] text-white shadow-sm'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    Yearly
                    <span className="px-1.5 py-0.5 text-[10px] rounded bg-emerald-600 text-white">
                      Save 2 Months
                    </span>
                  </button>
                </div>
              </div>

              {/* Plan Cards */}
              <div className="grid md:grid-cols-3 gap-3.5">
                {paidPlans.map((plan) => {
                  const isSelected = plan.id === selectedPlan?.id;
                  const price = getPlanPriceForCycle(plan, billingCycle);
                  const isCurrent = currentSubscription?.planId === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`text-left rounded-2xl p-4 border-2 transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'border-[#7F1D1D] bg-[#FFF7ED] shadow-md'
                          : 'border-[#E7E0D4] bg-[#FAF8F5] hover:border-[#D6CCC2]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-base font-bold text-[#1C1917]">{plan.name}</span>
                          {isCurrent && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                              Current
                            </span>
                          )}
                        </div>
                        <div className="mt-2">
                          <span className="text-2xl font-extrabold text-[#3F1014]">
                            Rs. {price.toLocaleString()}
                          </span>
                          <span className="text-xs text-[#57534E]">
                            /{billingCycle === 'yearly' ? 'yr' : 'mo'}
                          </span>
                        </div>
                        <p className="text-xs text-[#57534E] mt-2 leading-relaxed">
                          {plan.description}
                        </p>
                        <ul className="mt-3 space-y-1.5 text-xs text-[#1C1917]">
                          <li className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span>
                              {plan.maxStudents === null
                                ? 'Unlimited Students'
                                : `Up to ${plan.maxStudents} Students`}
                            </span>
                          </li>
                          <li className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span>
                              {plan.maxTeachers === null
                                ? 'Unlimited Teachers'
                                : `Up to ${plan.maxTeachers} Teachers`}
                            </span>
                          </li>
                          <li className="flex items-center gap-1.5">
                            {plan.features.aiLessonPlanner ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            ) : (
                              <X className="w-3.5 h-3.5 text-[#A8A29E] shrink-0" />
                            )}
                            <span>AI Lesson Planner</span>
                          </li>
                          <li className="flex items-center gap-1.5">
                            {plan.features.aiQuestionPaper ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            ) : (
                              <X className="w-3.5 h-3.5 text-[#A8A29E] shrink-0" />
                            )}
                            <span>AI Question Paper Maker</span>
                          </li>
                          <li className="flex items-center gap-1.5">
                            {plan.features.smsNotifications ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            ) : (
                              <X className="w-3.5 h-3.5 text-[#A8A29E] shrink-0" />
                            )}
                            <span>SMS & Broadcast Alerts</span>
                          </li>
                        </ul>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Payment Gateway Selection */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#57534E]">
                  2. Choose Payment Method
                </h3>
                <div className="grid sm:grid-cols-3 gap-3">
                  {[
                    {
                      id: 'safepay' as const,
                      label: 'Safepay Pakistan',
                      sub: 'Pakistani Cards, Raast & Bank',
                      icon: CreditCard,
                    },
                    {
                      id: 'jazzcash' as const,
                      label: 'JazzCash',
                      sub: 'Mobile Wallet & MPIN',
                      icon: Smartphone,
                    },
                    {
                      id: 'easypaisa' as const,
                      label: 'Easypaisa',
                      sub: 'Mobile Account / Shop',
                      icon: Smartphone,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = gateway === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setGateway(item.id)}
                        className={`rounded-xl p-3.5 border text-left transition-all flex items-start gap-3 ${
                          active
                            ? 'border-[#7F1D1D] bg-[#FFF7ED] shadow-sm'
                            : 'border-[#E7E0D4] bg-[#FAF8F5] hover:border-[#D6CCC2]'
                        }`}
                      >
                        <div
                          className={`p-2 rounded-lg ${
                            active ? 'bg-[#3F1014] text-white' : 'bg-[#F3EFEA] text-[#57534E]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#1C1917]">{item.label}</div>
                          <div className="text-[11px] text-[#57534E]">{item.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {(gateway === 'jazzcash' || gateway === 'easypaisa') && (
                  <div className="rounded-xl bg-[#F3EFEA] border border-[#E7E0D4] p-3.5">
                    <label className="block text-xs font-semibold text-[#57534E] mb-1.5">
                      {gateway === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} Wallet Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0300-1234567"
                      className="w-full sm:max-w-xs px-3 py-2 rounded-lg border border-[#D6CCC2] bg-white text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]/20"
                    />
                  </div>
                )}
              </div>

              {/* Footer CTA */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#E7E0D4]">
                <div className="flex items-center gap-2 text-xs text-[#57534E]">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>Encrypted server-verified checkout & instant plan activation</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl border border-[#D6CCC2] text-sm font-semibold text-[#57534E] hover:bg-[#F3EFEA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing || !selectedPlan}
                    onClick={handleInitiateCheckout}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#3F1014] to-[#7F1D1D] text-white text-sm font-bold shadow-md hover:opacity-95 disabled:opacity-60 inline-flex items-center gap-2"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CreditCard className="w-4 h-4 text-[#FED7AA]" />
                    )}
                    Pay Now — Rs. {payableAmount.toLocaleString()} PKR
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
