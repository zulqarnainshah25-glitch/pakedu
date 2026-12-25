import React, { useState } from 'react';
import { X, ShieldAlert, Trash2 } from 'lucide-react';
import { auth } from '../firebase';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';

export interface AdminPasswordConfirmModalProps {
  isOpen: boolean;
  title?: string;
  description?: string;
  itemSummary?: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export const AdminPasswordConfirmModal: React.FC<AdminPasswordConfirmModalProps> = ({
  isOpen,
  title = 'Verify & Delete',
  description = 'This action cannot be undone. Please verify your password to confirm.',
  itemSummary,
  confirmLabel = 'Verify & Delete',
  onConfirm,
  onClose,
}) => {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const credential = EmailAuthProvider.credential(auth.currentUser!.email, password);
      await reauthenticateWithCredential(auth.currentUser!, credential);
      
      setLoading(true);
      await onConfirm();
      setLoading(false);
      setPassword('');
      onClose();
    } catch (err: any) {
      setError('Incorrect admin password. Action cancelled.');
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setPassword('');
      setError(null);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-xs">
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.16)] rounded-2xl shadow-2xl w-full max-w-md">
        <div className="p-5 border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#C2410C]" />
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {title}
              </h3>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="p-1.5 rounded-lg hover:bg-[#FAF8F5]/50 dark:hover:bg-[#2C1215]/50 text-[#57534E] dark:text-[#D6CCC2] cursor-pointer disabled:opacity-50"
              title="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          
          {description && (
            <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] mt-3 leading-relaxed">
              {description}
            </p>
          )}

          {itemSummary && (
            <div className="mt-4 p-3 bg-[#FEF2F2] dark:bg-[#3F1014]/30 border border-[#FECACA] dark:border-[#7F1D1D]/60 rounded-lg">
              <div className="flex items-center gap-2 text-xs text-[#7F1D1D] dark:text-[#FCA5A5] font-medium">
                <Trash2 className="w-3.5 h-3.5" />
                <span>Item to be deleted:</span>
              </div>
              <div className="text-[#1C1917] dark:text-[#FAF8F5] text-xs font-mono bg-[#FAF8F5] dark:bg-[#2C1215] p-2 rounded mt-1.5 break-all">
                {itemSummary}
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5">
          <div className="space-y-4">
            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-[#57534E] dark:text-[#D6CCC2] mb-2">
                Enter your admin password to verify:
              </label>
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                placeholder="Enter your password"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5] focus:outline-hidden focus:ring-2 focus:ring-[#C2410C] disabled:opacity-50"
                autoComplete="current-password"
              />
            </div>

            {error && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="flex-1 px-3 py-2 text-xs font-semibold rounded-lg bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] text-[#57534E] dark:text-[#D6CCC2] hover:bg-[#F3EFEA] dark:hover:bg-[#3F1014]/50 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !password.trim()}
                className="flex-1 px-3 py-2 text-xs font-semibold rounded-lg bg-[#C2410C] text-white hover:bg-[#9A3412] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
              >
                {loading ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{confirmLabel}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};