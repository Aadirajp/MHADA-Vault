import React, { useState, useEffect } from 'react';
import {
  X,
  Fingerprint,
  Lock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  isBiometricSupported,
  getDeviceBiometricLabel,
  hashVaultPassword,
  verifyVaultPassword,
  registerBiometricCredential,
  saveLockConfig,
  clearLockConfig,
} from '../vaultLock.js';

export default function VaultLockModal({
  lockConfig,
  onConfigChange,
  onLockNow,
  onClose,
}) {
  const [bioSupported, setBioSupported] = useState(false);
  const [checkedBio, setCheckedBio] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [enableBioOnSetup, setEnableBioOnSetup] = useState(true);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [showDisable, setShowDisable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const bioLabel = lockConfig?.biometricLabel || getDeviceBiometricLabel();
  const enabled = Boolean(lockConfig?.enabled);

  useEffect(() => {
    let active = true;
    isBiometricSupported().then((ok) => {
      if (active) {
        setBioSupported(ok);
        setCheckedBio(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, busy]);

  const handleEnableLock = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');

    if (password.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { hashB64, saltB64 } = await hashVaultPassword(password);
      let credentialId = null;
      let biometricLabel = null;
      let bioNotice = '';

      if (enableBioOnSetup && bioSupported) {
        try {
          const bio = await registerBiometricCredential();
          credentialId = bio.credentialId;
          biometricLabel = bio.biometricLabel;
        } catch (bioErr) {
          bioNotice = ` Password lock enabled (${bioErr?.message || 'fingerprint skipped'}).`;
        }
      }

      const nextConfig = {
        enabled: true,
        passwordHash: hashB64,
        passwordSalt: saltB64,
        credentialId,
        biometricLabel,
        updatedAt: Date.now(),
      };
      saveLockConfig(nextConfig);
      onConfigChange(nextConfig);
      setPassword('');
      setConfirmPassword('');
      setStatusMsg(
        credentialId
          ? `Vault Lock enabled with ${biometricLabel} + password fallback.`
          : `Vault Lock enabled with password.${bioNotice}`
      );
    } catch (err) {
      setError(err?.message || 'Could not enable Vault Lock.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterBiometric = async () => {
    setError('');
    setStatusMsg('');
    setBusy(true);
    try {
      const bio = await registerBiometricCredential();
      const nextConfig = {
        ...lockConfig,
        credentialId: bio.credentialId,
        biometricLabel: bio.biometricLabel,
        updatedAt: Date.now(),
      };
      saveLockConfig(nextConfig);
      onConfigChange(nextConfig);
      setStatusMsg(`${bio.biometricLabel} enabled for instant unlock.`);
    } catch (err) {
      setError(err?.message || 'Could not register fingerprint / Touch ID.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveBiometric = () => {
    const nextConfig = {
      ...lockConfig,
      credentialId: null,
      biometricLabel: null,
      updatedAt: Date.now(),
    };
    saveLockConfig(nextConfig);
    onConfigChange(nextConfig);
    setStatusMsg('Biometric unlock removed. Password remains active.');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    if (newPassword.length < 4) {
      setError('New password must be at least 4 characters.');
      return;
    }
    setBusy(true);
    try {
      const valid = await verifyVaultPassword(currentPassword, lockConfig);
      if (!valid) {
        setError('Current password is incorrect.');
        return;
      }
      const { hashB64, saltB64 } = await hashVaultPassword(newPassword);
      const nextConfig = {
        ...lockConfig,
        passwordHash: hashB64,
        passwordSalt: saltB64,
        updatedAt: Date.now(),
      };
      saveLockConfig(nextConfig);
      onConfigChange(nextConfig);
      setCurrentPassword('');
      setNewPassword('');
      setShowChangePwd(false);
      setStatusMsg('Vault password updated.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisableLock = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setBusy(true);
    try {
      const valid = await verifyVaultPassword(currentPassword, lockConfig);
      if (!valid) {
        setError('Enter your current password to disable Vault Lock.');
        return;
      }
      clearLockConfig();
      onConfigChange(null);
      setCurrentPassword('');
      setShowDisable(false);
      setStatusMsg('Vault Lock disabled.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={() => {
        if (!busy) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Vault Lock Settings"
    >
      <div
        className="w-full max-w-[460px] rounded-2xl border border-[#E6E5E0] bg-white p-6 dark:border-[#2A2927] dark:bg-[#181715]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
              Vault Lock
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#7A776F] dark:text-[#8E8C85]">
              Unlock your local archive with {getDeviceBiometricLabel()} and a password fallback.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#7A776F] hover:bg-[#F2F1EC] hover:text-[#1C1B18] dark:text-[#8E8C85] dark:hover:bg-[#252422] dark:hover:text-[#F4F3EF]"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Feedback banners */}
        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {statusMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/10 px-3 py-2 text-[12px] text-[#0F766E] dark:border-[#2DD4BF]/25 dark:bg-[#0F766E]/20 dark:text-[#2DD4BF]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Setup Form (when disabled) */}
        {!enabled && (
          <form onSubmit={handleEnableLock} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="new-vault-pwd"
                className="mb-1.5 block text-[12.5px] font-medium text-[#3C3A35] dark:text-[#D5D2CA]"
              >
                Vault PIN / Password (Fallback)
              </label>
              <input
                id="new-vault-pwd"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="e.g. 4–6 digit PIN or password"
                autoComplete="new-password"
                required
                className="h-10 w-full rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-3 text-[13.5px] text-[#1C1B18] placeholder-[#9A978F] outline-none focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#66645E] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-vault-pwd"
                className="mb-1.5 block text-[12.5px] font-medium text-[#3C3A35] dark:text-[#D5D2CA]"
              >
                Confirm PIN / Password
              </label>
              <input
                id="confirm-vault-pwd"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                autoComplete="new-password"
                required
                className="h-10 w-full rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-3 text-[13.5px] text-[#1C1B18] placeholder-[#9A978F] outline-none focus:border-[#D9621F] focus:bg-white dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#F4F3EF] dark:placeholder-[#66645E] dark:focus:border-[#D9621F] dark:focus:bg-[#181715]"
              />
            </div>

            {/* Biometric toggle */}
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E6E5E0] bg-[#F7F7F5] p-3 dark:border-[#2A2927] dark:bg-[#121110]">
              <input
                type="checkbox"
                checked={enableBioOnSetup && bioSupported}
                disabled={!bioSupported}
                onChange={(e) => setEnableBioOnSetup(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#D9621F]"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#1C1B18] dark:text-[#F4F3EF]">
                  <Fingerprint className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
                  <span>Enable {getDeviceBiometricLabel()}</span>
                </div>
                <p className="mt-0.5 text-[11.5px] text-[#7A776F] dark:text-[#8E8C85]">
                  {!checkedBio
                    ? 'Checking device support…'
                    : bioSupported
                      ? 'Skips typing your password when reopening MHADA Vault on this device.'
                      : 'Not supported in this browser/device — password lock will still work.'}
                </p>
              </div>
            </label>

            <p className="text-[11px] leading-relaxed text-[#8A877F] dark:text-[#787670]">
              Stored on this device using salted PBKDF2-SHA256 &amp; device-bound WebAuthn. Tip: if Bitwarden intercepts Touch ID on Mac, pause Bitwarden&apos;s passkey prompt for this site.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="h-9 rounded-lg border border-[#E6E5E0] bg-white px-3.5 text-[13px] font-medium text-[#4B4944] hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#C5C3BC] dark:hover:bg-[#201F1D]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D9621F] px-4 text-[13px] font-medium text-white hover:bg-[#C25418] disabled:opacity-60"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Enable Vault Lock
              </button>
            </div>
          </form>
        )}

        {/* Active Settings (when enabled) */}
        {enabled && (
          <div className="mt-5 space-y-3">
            {/* Status card */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E5E0] bg-[#F7F7F5] p-3.5 dark:border-[#2A2927] dark:bg-[#121110]">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#0F766E]/20 bg-[#0F766E]/10 text-[#0F766E] dark:border-[#2DD4BF]/25 dark:bg-[#0F766E]/20 dark:text-[#2DD4BF]">
                  {lockConfig.credentialId ? (
                    <Fingerprint className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#1C1B18] dark:text-[#F4F3EF]">
                    {lockConfig.credentialId ? `${bioLabel} + Password` : 'Password Lock Active'}
                  </div>
                  <div className="text-[11.5px] text-[#7A776F] dark:text-[#8E8C85]">
                    Protected locally on this device
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow();
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#D9621F] px-3 text-[12px] font-medium text-white hover:bg-[#C25418]"
              >
                <Lock className="h-3.5 w-3.5" />
                Lock Now
              </button>
            </div>

            {/* Biometric controls */}
            {bioSupported && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E5E0] px-3.5 py-2.5 dark:border-[#2A2927]">
                <span className="text-[12.5px] font-medium text-[#3C3A35] dark:text-[#D5D2CA]">
                  {getDeviceBiometricLabel()}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRegisterBiometric}
                    className="h-7 rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-2.5 text-[11.5px] font-medium text-[#1C1B18] hover:bg-[#EEEDE8] disabled:opacity-60 dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#EAE8E1] dark:hover:bg-[#201F1D]"
                  >
                    {lockConfig.credentialId ? 'Re-register' : 'Enable'}
                  </button>
                  {lockConfig.credentialId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRemoveBiometric}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9A978F] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                      title="Remove biometric unlock"
                      aria-label="Remove biometric unlock"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Toggle secondary actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setShowDisable(false);
                  setShowChangePwd((p) => !p);
                }}
                className="h-8 rounded-lg border border-[#E6E5E0] bg-white px-3 text-[12px] font-medium text-[#3C3A35] hover:bg-[#F7F7F5] dark:border-[#2A2927] dark:bg-[#121110] dark:text-[#D5D2CA] dark:hover:bg-[#201F1D]"
              >
                Change Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setShowChangePwd(false);
                  setShowDisable((p) => !p);
                }}
                className="h-8 rounded-lg border border-red-200 bg-red-50 px-3 text-[12px] font-medium text-red-700 hover:bg-red-100 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/15"
              >
                Disable Lock
              </button>
            </div>

            {showChangePwd && (
              <form
                onSubmit={handleChangePassword}
                className="space-y-2.5 rounded-xl border border-[#E6E5E0] bg-[#F7F7F5] p-3 dark:border-[#2A2927] dark:bg-[#121110]"
              >
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  required
                  className="h-9 w-full rounded-lg border border-[#E6E5E0] bg-white px-3 text-[12.5px] outline-none focus:border-[#D9621F] dark:border-[#2A2927] dark:bg-[#181715]"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 4 chars)"
                  required
                  className="h-9 w-full rounded-lg border border-[#E6E5E0] bg-white px-3 text-[12.5px] outline-none focus:border-[#D9621F] dark:border-[#2A2927] dark:bg-[#181715]"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-8 rounded-lg bg-[#D9621F] px-3 text-[12px] font-medium text-white hover:bg-[#C25418] disabled:opacity-60"
                  >
                    Save Password
                  </button>
                </div>
              </form>
            )}

            {showDisable && (
              <form
                onSubmit={handleDisableLock}
                className="space-y-2.5 rounded-xl border border-red-200 bg-red-50/70 p-3 dark:border-red-500/25 dark:bg-red-500/10"
              >
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password to disable"
                  required
                  className="h-9 w-full rounded-lg border border-red-200 bg-white px-3 text-[12.5px] outline-none focus:border-red-500 dark:border-red-500/30 dark:bg-[#181715]"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-8 rounded-lg bg-red-600 px-3 text-[12px] font-medium text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    Confirm Disable
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
