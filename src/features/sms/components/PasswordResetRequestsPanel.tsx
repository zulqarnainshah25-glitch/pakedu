import React, { useState, useEffect } from 'react';
import { KeyRound, CheckCircle2, Clock, Copy, Check, ShieldAlert, AlertCircle, RefreshCw, Trash2 } from 'lucide-react';
import { db, auth } from '../../../firebase';
import { collection, getDocs, doc, deleteDoc, updateDoc, query, orderBy, Timestamp } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { logger } from '../../../utils/logger';
import { isStandaloneSmsApp } from '../../../utils/platform';
import { AdminPasswordConfirmModal } from '../../../components/AdminPasswordConfirmModal';

interface ResetRequest {
  id: string;
  identifier: string;
  identifierType: string;
  resolvedUid: string;
  resolvedEmail: string;
  requestedAt: string;
  status: 'pending' | 'resolved' | 'ghost_account';
  resolvedAt?: string;
  resolvedBy?: string;
  newPassword?: string;
  schoolId?: string;
  role?: string;
  restoreMessage?: string;
}

export const PasswordResetRequestsPanel: React.FC = () => {
  const [requests, setRequests] = useState<ResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [passwords, setPasswords] = useState<{ [key: string]: string }>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [ghostAccountModals, setGhostAccountModals] = useState<Record<string, { email: string; uid: string }>>({});
  const [restoreInProgress, setRestoreInProgress] = useState<Record<string, boolean>>({});
  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean; req?: ResetRequest } | null>(null);

  // Wait for Firebase Auth to be ready before fetching
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        fetchRequests();
      } else {
        setMessage({ type: 'error', text: 'Please sign in again to access password reset requests.' });
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const fetchRequests = async () => {
    setLoading(true);
    setMessage(null);
    setGhostAccountModals({});
    setRestoreInProgress({});
    let debugAuthInfo = '';
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        setMessage({ type: 'error', text: 'Authentication required. Please sign in again.' });
        setLoading(false);
        return;
      }
      
      // Force token refresh to ensure custom claims (superAdmin) are up to date
      const tokenResult = await currentUser.getIdTokenResult(true);
      debugAuthInfo = `email=${currentUser.email ?? 'null'} | uid=${currentUser.uid} | claims=${JSON.stringify(tokenResult.claims)}`;
      logger.error('PasswordResetRequestsPanel auth debug:', debugAuthInfo);
      
      const q = query(collection(db, 'passwordResetRequests'), orderBy('requestedAt', 'desc'));
      const snap = await getDocs(q);
      const list: ResetRequest[] = [];
      snap.forEach((d) => {
        list.push({ id: d.id, ...d.data() } as ResetRequest);
      });
      setRequests(list);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      const errorCode = err instanceof Error && 'code' in err ? (err as any).code : 'unknown';
      logger.error('Failed to load password reset requests:', err, debugAuthInfo);
      setMessage({
        type: 'error',
        text: `Failed to load requests from Firestore: [${errorCode}] ${errorMessage}${debugAuthInfo ? ` | ${debugAuthInfo}` : ''}`
      });
    } finally {
      setLoading(false);
    }
  };

  const generateRandomPassword = (reqId: string) => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$!';
    let pwd = 'Pakedu@2026-';
    for (let i = 0; i < 6; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPasswords(prev => ({ ...prev, [reqId]: pwd }));
  };

  const handleApplyReset = async (req: ResetRequest) => {
    const newPwd = passwords[req.id];
    if (!newPwd || newPwd.length < 6) {
      setMessage({ type: 'error', text: 'Please generate or enter a valid password (min 6 chars).' });
      return;
    }

    setProcessingId(req.id);
    setMessage(null);

    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Not authenticated.');
      }
      const token = await currentUser.getIdToken();

      const res = await fetch(isStandaloneSmsApp() ? 'https://pakedu.vercel.app/api/admin/reset-password' : '/api/admin/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          uid: req.resolvedUid,
          newPassword: newPwd,
          requesterIdToken: token,
          action: req.restoreMessage ? 'recreate_and_relink' : undefined,
          identifier: req.identifier || req.resolvedUid || ''
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        // AUTH_USER_NOT_FOUND: ghost account (Firestore users/{uid} exists but the
        // Firebase Auth record is missing). Never show the red error banner for this
        // code — immediately flip the row to 'ghost_account' so the amber diagnostic
        // card with the "Restore & Re-link Auth Account" button renders right away.
        const isGhostAccountResponse = data.code === 'AUTH_USER_NOT_FOUND' || data.error === 'AUTH_USER_NOT_FOUND';
        if (isGhostAccountResponse) {
          // 1. Update local UI state instantly (no red banner, no refetch needed)
          setRequests((prev) =>
            prev.map((r) =>
              r.id === req.id ? { ...r, status: 'ghost_account' as const } : r
            )
          );
          // 2. Persist the ghost_account status to Firestore (best-effort)
          try {
            const { updateDoc: persistUpdateDoc } = await import('firebase/firestore');
            await persistUpdateDoc(doc(db, 'passwordResetRequests', req.id), {
              status: 'ghost_account',
              ghostAccountError: data.message || data.error || data.code || 'AUTH_USER_NOT_FOUND',
            });
          } catch (persistErr) {
            logger.warn('Failed to persist ghost_account status to Firestore:', persistErr);
          }
          return;
        }
        throw new Error(data.error || 'Failed to update password via admin API.');
      }

      // Update request status in Firestore
      const { updateDoc } = await import('firebase/firestore');
      await updateDoc(doc(db, 'passwordResetRequests', req.id), {
        status: 'resolved',
        resolvedAt: new Date().toISOString(),
        resolvedBy: currentUser.uid,
        newPassword: newPwd
      });

      setMessage({ type: 'success', text: `Password successfully updated and resolved for ${req.identifier}` });
      fetchRequests();
    } catch (err: any) {
      logger.error('Error applying password reset:', err);
      // Thrown error message carrying the structured AUTH_USER_NOT_FOUND code:
      // flip this row to 'ghost_account' (amber card) instead of the red error banner.
      if (err?.message && String(err.message).includes('AUTH_USER_NOT_FOUND')) {
        setRequests((prev) =>
          prev.map((r) =>
            r.id === req.id ? { ...r, status: 'ghost_account' as const } : r
          )
        );
        try {
          const { updateDoc: persistUpdateDoc } = await import('firebase/firestore');
          await persistUpdateDoc(doc(db, 'passwordResetRequests', req.id), {
            status: 'ghost_account',
            ghostAccountError: 'AUTH_USER_NOT_FOUND',
          });
        } catch {
          // Best-effort persistence only
        }
        return;
      }
      setMessage({ type: 'error', text: err.message || String(err) });
    } finally {
      setProcessingId(null);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRestoreAccount = async (req: ResetRequest) => {
    setRestoreInProgress(prev => ({ ...prev, [req.id]: true }));
    
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('Not authenticated.');
      }
      const token = await currentUser.getIdToken();
      const cleanEmail = (req.resolvedEmail || '').trim().toLowerCase();

      const res = await fetch(isStandaloneSmsApp() ? 'https://pakedu.vercel.app/api/admin/reset-password' : '/api/admin/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'recreate_and_relink',
          uid: req.resolvedUid,
          email: cleanEmail,
          identifier: req.id,
          newPassword: req.newPassword || '',
          schoolId: req.schoolId || 'unknown',
          requesterIdToken: token
        })
      });

      const data = await res.json();
      setRestoreInProgress(prev => ({ ...prev, [req.id]: false }));

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to restore account via admin API.');
      }

      // Update request status in Firestore - mark as resolved (ghost account recovered)
      const { updateDoc } = await import('firebase/firestore');
      await updateDoc(doc(db, 'passwordResetRequests', req.id), {
        status: 'resolved',
        resolvedAt: new Date().toISOString(),
        resolvedBy: currentUser.uid,
        newPassword: data.tempPassword || 'Pakedu@2026-TEMP',
        restoreMessage: `Restored: ${cleanEmail} (${data.resolvedUid || 'new UID'})`
      });

      setMessage({ type: 'success', text: `Account restored and resolved for ${cleanEmail}` });
      fetchRequests();
    } catch (err: any) {
      logger.error('Error restoring ghost account:', err);
      setMessage({ type: 'error', text: err.message || String(err) });
    } finally {
      setRestoreInProgress(prev => ({ ...prev, [req.id]: false }));
    }
  };

  const handleDeleteRequest = (req: ResetRequest) => {
    setConfirmModal({ isOpen: true, req });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#C2410C]" />
            <span>Password Reset Requests</span>
          </h2>
          <p className="text-xs text-[#78716C] dark:text-[#D6CCC2] mt-0.5">
            Manage manual account access recovery requests from students, parents, and staff.
          </p>
        </div>
        <button
          onClick={fetchRequests}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:bg-[#F3EFEA] transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {message && (
        <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${message.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 text-emerald-800 dark:text-emerald-200' : 'bg-rose-50 dark:bg-rose-950/50 border border-rose-200 text-rose-800 dark:text-rose-200'}`}>
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-xs text-[#78716C]">Loading requests...</div>
      ) : requests.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-xs text-[#78716C]">
          No password reset requests found.
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => {
            const isResolved = req.status === 'resolved';
            const isGhost = req.status === 'ghost_account';
            const currentPwd = passwords[req.id] || req.newPassword || '';

            return (
              <div
                key={req.id}
                className={`p-4 rounded-xl border transition-all ${isGhost ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200/30' : isResolved ? 'bg-[#FAF8F5]/50 dark:bg-[#211415]/40 border-[#E7E0D4] dark:border-[rgba(255,253,249,0.08)] opacity-75' : 'bg-[#FFFDF9] dark:bg-[#211415] border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] shadow-xs'}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        {req.identifier}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${isGhost ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : isResolved ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse'}`}>
                        {req.status}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#7F1D1D]/20 text-[#FED7AA] border border-[#7F1D1D]/30 uppercase">
                        {req.identifierType}
                      </span>
                    </div>

                    <div className="text-[11px] text-[#78716C] dark:text-[#D6CCC2] flex items-center gap-3">
                      <span>UID: <code className="font-mono">{req.resolvedUid}</code></span>
                      <span>Role: <strong className="uppercase">{req.role || 'user'}</strong></span>
                      <span>Requested: {new Date(req.requestedAt).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    {!isResolved ? (
                      <>
                        <div className="relative flex-1 sm:w-48">
                          <input
                            type="text"
                            value={currentPwd}
                            onChange={(e) => setPasswords({ ...passwords, [req.id]: e.target.value })}
                            placeholder="New Password"
                            className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-[#D6CCC2] dark:border-[rgba(255,253,249,0.14)] bg-[#FAF8F5] dark:bg-[#2C1215] text-[#1C1917] dark:text-[#FAF8F5]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => generateRandomPassword(req.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#FAF8F5] dark:bg-[#2C1215] border border-[#D6CCC2] text-[#1C1917] dark:text-[#FAF8F5] hover:bg-[#F3EFEA] cursor-pointer whitespace-nowrap"
                        >
                          Generate
                        </button>
                        <button
                          type="button"
                          disabled={processingId === req.id || !currentPwd}
                          onClick={() => handleApplyReset(req)}
                          className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#C2410C] text-white hover:bg-[#9A3412] shadow-sm disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          {processingId === req.id ? 'Applying...' : 'Apply Reset'}
                        </button>
                        {isGhost && (
                          <button
                            type="button"
                            onClick={() => handleRestoreAccount(req)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/20 text-amber-300 border border-amber-300 hover:bg-amber-600 cursor-pointer whitespace-nowrap mr-2"
                            title="Restore & Re-link Auth Account"
                          >
                            Restore & Relink
                          </button>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs font-mono text-emerald-300 flex items-center gap-2">
                          <span>Password: <strong>{req.newPassword}</strong></span>
                          <button
                            onClick={() => copyToClipboard(req.newPassword || '', req.id)}
                            className="p-1 hover:bg-emerald-500/20 rounded cursor-pointer"
                            title="Copy Password"
                          >
                            {copiedId === req.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Delete button shows on every row (PENDING, GHOST_ACCOUNT, RESOLVED) */}
                    <button
                      type="button"
                      onClick={() => handleDeleteRequest(req)}
                      className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer shrink-0"
                      title="Delete this request (requires password verification)"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {confirmModal?.isOpen && (
        <AdminPasswordConfirmModal
          isOpen={true}
          title="Delete Password Reset Request"
          description="This action cannot be undone. The reset request document will be permanently removed from Firestore."
          itemSummary={`ID: ${confirmModal.req?.id} | Identifier: ${confirmModal.req?.identifier} | Status: ${confirmModal.req?.status} | UID: ${confirmModal.req?.resolvedUid}`}
          confirmLabel="Verify & Delete"
          onConfirm={async () => {
            const target = confirmModal.req;
            if (!target) return;
            try {
              await deleteDoc(doc(db, 'passwordResetRequests', target.id));
              setRequests((prev) => prev.filter((r) => r.id !== target.id));
              setMessage({ type: 'success', text: `Deleted reset request for ${target.identifier}.` });
            } catch (err) {
              logger.error('Failed to delete password reset request:', err);
              setMessage({ type: 'error', text: 'Failed to delete the reset request. Please try again.' });
              throw err;
            }
          }}
          onClose={() => setConfirmModal(null)}
        />
      )}
    </div>
  );
};
