import React, { useState } from 'react';
import { HardDrive, ShieldCheck, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { isGoogleAuthConfigured } from '../googleDrive.js';

export default function LoginScreen({
  onGoogleSignIn,
  onOfflineAccess,
  isSigningIn,
  authError,
  sessionExpired,
}) {
  const [localError, setLocalError] = useState('');
  const googleConfigured = isGoogleAuthConfigured();

  const handleGoogleClick = async () => {
    setLocalError('');
    try {
      await onGoogleSignIn();
    } catch (err) {
      setLocalError(err?.message || 'Unable to sign in with Google.');
    }
  };

  const displayError = authError || localError;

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
            MHADA Vault
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#6E6C66] dark:text-[#9C9A94]">
            Structured archive for MLA works, sanction orders, estimates, and site records.
          </p>
        </div>

        {/* Session Expired Notice */}
        {sessionExpired && !displayError && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px] leading-snug text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Your 15-day session expired. Sign in with Google to renew access.</span>
          </div>
        )}

        {/* Auth Error */}
        {displayError && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] leading-snug text-red-700 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{displayError}</span>
          </div>
        )}

        {/* Actions */}
        <div className="mt-7 space-y-3">
          <button
            type="button"
            onClick={handleGoogleClick}
            disabled={isSigningIn}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-[#D9621F] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#C25418] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSigningIn ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Connecting to Google Drive…
              </>
            ) : (
              <>
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1H12v2.95h5.35c-.24 1.38-1.42 4.05-5.35 4.05a6.06 6.06 0 0 1 0-12.12c1.73 0 2.9.74 3.56 1.37l2.43-2.34C16.43 3.56 14.41 2.7 12 2.7 6.86 2.7 2.7 6.86 2.7 12S6.86 21.3 12 21.3c6.93 0 9.6-4.86 9.6-7.38 0-.5-.05-.88-.12-1.26l-.13-1.56Z"
                  />
                </svg>
                Sign in with Google
              </>
            )}
          </button>

          {!googleConfigured && (
            <p className="text-center text-[11.5px] text-[#85827A] dark:text-[#7E7C76]">
              Set <code className="font-mono text-[11px]">VITE_GOOGLE_CLIENT_ID</code> in{' '}
              <code className="font-mono text-[11px]">.env</code> to enable Drive sync.
            </p>
          )}

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#E6E5E0] dark:border-[#2A2927]" />
            <span className="mx-3 text-[11px] font-medium uppercase tracking-wider text-[#95928A] dark:text-[#6E6C66]">
              or
            </span>
            <div className="flex-grow border-t border-[#E6E5E0] dark:border-[#2A2927]" />
          </div>

          <button
            type="button"
            onClick={onOfflineAccess}
            disabled={isSigningIn}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#E6E5E0] bg-[#F7F7F5] px-4 text-[13px] font-medium text-[#3C3A35] transition-colors hover:bg-[#EEEDE8] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#DDDAD2] dark:hover:bg-[#1F1E1C]"
          >
            <HardDrive className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
            Open Offline (Same Vault)
            <ArrowRight className="h-3.5 w-3.5 opacity-60" />
          </button>
        </div>

        {/* Footer note */}
        <div className="mt-7 flex items-center justify-center gap-1.5 border-t border-[#E6E5E0] pt-4 text-[11.5px] text-[#85827A] dark:border-[#2A2927] dark:text-[#7E7C76]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
          <span>15-day session · Single Drive-synced vault</span>
        </div>
      </div>
    </div>
  );
}
