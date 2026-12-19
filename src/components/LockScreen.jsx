import React, { useState, useRef, useEffect } from 'react';
import { Fingerprint, Lock, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import {
  verifyBiometricCredential,
  verifyVaultPassword,
  getDeviceBiometricLabel,
  getSessionDaysRemaining,
} from '../vaultLock.js';

export default function LockScreen({ lockConfig, session, onUnlocked, onSignOutSwitchAccount }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isVerifyingBio, setIsVerifyingBio] = useState(false);
  const [isVerifyingPwd, setIsVerifyingPwd] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(!lockConfig?.credentialId);
  const inputRef = useRef(null);

  const hasBiometric = Boolean(lockConfig?.credentialId);
  const bioLabel = lockConfig?.biometricLabel || getDeviceBiometricLabel();
  const daysLeft = getSessionDaysRemaining(session);

  useEffect(() => {
    if (showPasswordForm) {
      inputRef.current?.focus();
    }
  }, [showPasswordForm]);

  const handleBiometricUnlock = async () => {
    setError('');
    setIsVerifyingBio(true);
    try {
      const ok = await verifyBiometricCredential(lockConfig.credentialId);
      if (ok) {
        onUnlocked();
      } else {
        setError('Verification failed. Use your vault password instead.');
        setShowPasswordForm(true);
      }
    } catch (err) {
      const isCancel = err?.name === 'NotAllowedError' || err?.name === 'AbortError';
      setError(
        isCancel
          ? `${bioLabel} was cancelled. You can try again or enter your password.`
          : err?.message || `${bioLabel} unavailable. Enter your vault password.`
      );
      setShowPasswordForm(true);
    } finally {
      setIsVerifyingBio(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError('Enter your vault password.');
      return;
    }
    setError('');
    setIsVerifyingPwd(true);
    try {
      const valid = await verifyVaultPassword(password, lockConfig);
      if (valid) {
        setPassword('');
        onUnlocked();
      } else {
        setError('Incorrect vault password. Try again.');
      }
    } catch (err) {
      setError(err?.message || 'Unable to verify password.');
    } finally {
      setIsVerifyingPwd(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#F7F7F5] px-4 py-10 text-[#1C1B18] dark:bg-[#121110] dark:text-[#F4F3EF]">
      <div className="w-full max-w-[400px] rounded-2xl border border-[#E6E5E0] bg-white p-8 dark:border-[#2A2927] dark:bg-[#181715]">
        {/* Brand Icon & Title */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-5 h-16 w-16 overflow-hidden rounded-2xl border border-[#E6E5E0] bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110]">
            <img
              src="/mhada-vault-icon.png"
              alt="MHADA Vault"
              className="h-full w-full scale-[1.32] object-cover"
            />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[#1C1B18] dark:text-[#F4F3EF]">
            MHADA Vault is locked
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#6E6C66] dark:text-[#9C9A94]">
            {hasBiometric
              ? `Unlock with ${bioLabel} or your PIN / password.`
              : 'Enter your PIN / password to open your vault.'}
          </p>
          {session?.email && (
            <div className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#E6E5E0] bg-[#F7F7F5] px-2.5 py-1 text-[11.5px] text-[#5A5852] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#A5A39C]">
              <span className="truncate font-medium">{session.email}</span>
              <span className="shrink-0 text-[#95928A] dark:text-[#6E6C66]">·</span>
              <span className="shrink-0 tabular-nums text-[#0F766E] dark:text-[#2DD4BF]">
                {daysLeft}d left
              </span>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] leading-snug text-red-700 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Biometric Primary Action */}
        {hasBiometric && (
          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={handleBiometricUnlock}
              disabled={isVerifyingBio || isVerifyingPwd}
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-[#D9621F] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#C25418] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isVerifyingBio ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Waiting for {bioLabel}…
                </>
              ) : (
                <>
                  <Fingerprint className="h-4 w-4" />
                  Unlock with {bioLabel}
                </>
              )}
            </button>

            {!showPasswordForm && (
              <button
                type="button"
                onClick={() => setShowPasswordForm(true)}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-medium text-[#5A5852] transition-colors hover:bg-[#F7F7F5] hover:text-[#1C1B18] dark:text-[#A5A39C] dark:hover:bg-[#201F1D] dark:hover:text-[#F4F3EF]"
              >
                <Lock className="h-3.5 w-3.5" />
                Use PIN / password instead
              </button>
            )}
          </div>
        )}

        {/* Password Fallback Form */}
        {showPasswordForm && (
          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-3">
            {hasBiometric && (
              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-[#E6E5E0] dark:border-[#2A2927]" />
                <span className="mx-3 text-[10.5px] font-medium uppercase tracking-wider text-[#95928A] dark:text-[#6E6C66]">
                  PIN / Password
                </span>
                <div className="flex-grow border-t border-[#E6E5E0] dark:border-[#2A2927]" />
              </div>
            )}

            <div>
              <label htmlFor="vault-unlock-password" className="sr-only">
                Vault PIN or Password
              </label>
              <input
                ref={inputRef}
                id="vault-unlock-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter PIN or password"
                autoComplete="current-password"
                className="h-10 w-full rounded-xl border border-[#E6E5E0] bg-[#F7F7F5] px-3.5 text-[13.5px] text-[#1C1B18] placeholder-[#9A978F] outline-none transition-colors focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#66645E] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
              />
            </div>

            <button
              type="submit"
              disabled={isVerifyingPwd || isVerifyingBio}
              className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-[13px] font-medium transition-colors disabled:opacity-60 ${
                hasBiometric
                  ? 'border border-[#E6E5E0] bg-[#F7F7F5] text-[#1C1B18] hover:bg-[#EEEDE8] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#EAE8E1] dark:hover:bg-[#201F1D]'
                  : 'bg-[#D9621F] text-white hover:bg-[#C25418]'
              }`}
            >
              {isVerifyingPwd ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Unlocking…
                </>
              ) : (
                <>
                  Unlock Vault
                  <ArrowRight className="h-3.5 w-3.5 opacity-75" />
                </>
              )}
            </button>
          </form>
        )}

        {/* Escape hatch to Google Login */}
        <div className="mt-6 border-t border-[#E6E5E0] pt-4 text-center dark:border-[#2A2927]">
          <button
            type="button"
            onClick={onSignOutSwitchAccount}
            className="text-[12px] font-medium text-[#7A776F] transition-colors hover:text-[#1C1B18] dark:text-[#8E8C85] dark:hover:text-[#F4F3EF]"
          >
            Sign out &amp; switch Google account
          </button>
        </div>
      </div>
    </div>
  );
}
