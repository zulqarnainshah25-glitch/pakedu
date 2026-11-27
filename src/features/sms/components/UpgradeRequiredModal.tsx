import React from 'react';
import { Crown, Lock, AlertTriangle, ArrowRight, X, ShieldCheck } from 'lucide-react';

export interface UpgradeRequiredModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCheckout: (suggestedPlanId?: string) => void;
  featureName: string;
  reason: string;
  currentPlanName: string;
  requiredPlanName: string;
  isReadOnlyLocked?: boolean;
  canUpgrade?: boolean;
}

export const UpgradeRequiredModal: React.FC<UpgradeRequiredModalProps> = ({
  isOpen,
  onClose,
  onOpenCheckout,
  featureName,
  reason,
  currentPlanName,
  requiredPlanName,
  isReadOnlyLocked = false,
  canUpgrade = true,
}) => {
  if (!isOpen) return null;

  const suggestedId = requiredPlanName.toLowerCase().includes('enterprise')
    ? 'enterprise'
    : requiredPlanName.toLowerCase().includes('pro')
    ? 'pro'
    : 'basic';

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#1C1917]/65 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-[#FFFDF9] border border-[#E7E0D4] shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#2C1215] via-[#3F1014] to-[#58181D] px-6 py-5 text-white flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#C2410C]/30 border border-[#FED7AA]/30 flex items-center justify-center shrink-0">
              {isReadOnlyLocked ? (
                <Lock className="w-5 h-5 text-[#FED7AA]" />
              ) : (
                <Crown className="w-5 h-5 text-[#FED7AA]" />
              )}
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-[#FED7AA] mb-1.5">
                {isReadOnlyLocked ? 'Subscription Expired • Read-Only' : 'Plan Upgrade Required'}
              </span>
              <h3 className="text-lg font-bold leading-snug">{featureName}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div
            className={`rounded-xl border p-4 flex items-start gap-3 ${
              isReadOnlyLocked
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#C2410C]" />
            <p className="text-sm font-medium leading-relaxed">{reason}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F3EFEA] border border-[#E7E0D4] p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                Current Plan
              </div>
              <div className="text-sm font-bold text-[#1C1917] mt-1">{currentPlanName}</div>
            </div>
            <div className="rounded-xl bg-[#FFF7ED] border border-[#FED7AA] p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C2410C]">
                Recommended Tier
              </div>
              <div className="text-sm font-bold text-[#3F1014] mt-1">{requiredPlanName}</div>
            </div>
          </div>

          {!canUpgrade && (
            <div className="rounded-xl bg-[#F3EFEA] border border-[#D6CCC2] p-3.5 text-xs text-[#57534E] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#58181D] shrink-0 mt-0.5" />
              <span>
                Only your School Administrator / Principal can manage subscription billing. Please request
                them to upgrade your school to <strong>{requiredPlanName}</strong>.
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#E7E0D4]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#D6CCC2] text-sm font-semibold text-[#57534E] hover:bg-[#F3EFEA] transition-colors"
            >
              Close
            </button>
            {canUpgrade && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCheckout(suggestedId);
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#58181D] to-[#7F1D1D] text-white text-sm font-bold shadow-md hover:opacity-95 transition-all inline-flex items-center gap-2"
              >
                <Crown className="w-4 h-4 text-[#FED7AA]" />
                Upgrade Plan Now
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
