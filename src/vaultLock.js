const LOCK_STORAGE_KEY = 'mhada-vault-lock';
const SESSION_STORAGE_KEY = 'mhada-vault-session';
const PBKDF2_ITERATIONS = 150000;
export const SESSION_TTL_DAYS = 15;
export const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

// --- 15-Day Persistent Vault Session ---
export function saveVaultSession({ email = '', name = '', picture = '', rootDriveId = null } = {}) {
  const now = Date.now();
  const session = {
    email,
    name,
    picture,
    rootDriveId,
    loggedInAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
  return session;
}

export function updateVaultSessionDriveRoot(rootDriveId) {
  const current = readRawVaultSession();
  if (!current || Date.now() >= current.expiresAt) return;
  try {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ ...current, rootDriveId })
    );
  } catch {
    // Ignore storage errors
  }
}

function readRawVaultSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.expiresAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getVaultSessionState() {
  const parsed = readRawVaultSession();
  if (!parsed) return { session: null, expired: false };
  if (Date.now() >= Number(parsed.expiresAt)) {
    clearVaultSession();
    return { session: null, expired: true };
  }
  return { session: parsed, expired: false };
}

export function getSessionDaysRemaining(session) {
  if (!session?.expiresAt) return 0;
  const remainingMs = Number(session.expiresAt) - Date.now();
  if (remainingMs <= 0) return 0;
  return Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

export function clearVaultSession() {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bufferToBase64Url(buffer) {
  return bufferToBase64(buffer).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64Url) {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return base64ToBuffer(padded + '='.repeat(padLen));
}

function getRandomBytes(length = 32) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function getLockConfig() {
  try {
    const raw = localStorage.getItem(LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.passwordHash || !parsed.passwordSalt) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveLockConfig(config) {
  try {
    localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(config));
  } catch {
    throw new Error('Could not save lock settings in browser storage.');
  }
}

export function clearLockConfig() {
  try {
    localStorage.removeItem(LOCK_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isLockEnabled() {
  return Boolean(getLockConfig()?.enabled);
}

export function hasBiometricConfigured(config = getLockConfig()) {
  return Boolean(config?.enabled && config?.credentialId);
}

// --- Password Hashing (Web Crypto PBKDF2-SHA256) ---
export async function hashVaultPassword(password, saltB64 = null) {
  if (!window.crypto?.subtle) {
    throw new Error('Secure cryptography APIs are unavailable in this browser.');
  }
  const saltBytes = saltB64 ? base64ToBuffer(saltB64) : getRandomBytes(16);
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return {
    hashB64: bufferToBase64(derivedBits),
    saltB64: bufferToBase64(saltBytes),
  };
}

export async function verifyVaultPassword(password, config = getLockConfig()) {
  if (!config?.passwordHash || !config?.passwordSalt || !password) return false;
  const { hashB64 } = await hashVaultPassword(password, config.passwordSalt);
  const a = base64ToBuffer(hashB64);
  const b = base64ToBuffer(config.passwordHash);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// --- WebAuthn Platform Biometric (Touch ID / Face ID / Fingerprint) ---
export async function isBiometricSupported() {
  try {
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      !navigator.credentials?.create ||
      !navigator.credentials?.get
    ) {
      return false;
    }
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
      return false;
    }
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getDeviceBiometricLabel() {
  if (typeof navigator === 'undefined') return 'Fingerprint / Biometric';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad/i.test(ua)) return 'Face ID / Touch ID';
  if (/Mac/i.test(ua)) return 'Touch ID';
  if (/Android/i.test(ua)) return 'Fingerprint';
  if (/Windows/i.test(ua)) return 'Windows Hello';
  return 'Fingerprint / Biometric';
}

export async function registerBiometricCredential() {
  const supported = await isBiometricSupported();
  if (!supported) {
    throw new Error('This device or browser does not support Touch ID / fingerprint unlock.');
  }

  const userId = getRandomBytes(16);
  const challenge = getRandomBytes(32);

  const credential = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'MHADA Vault',
        id: window.location.hostname,
      },
      user: {
        id: userId,
        name: 'local-vault@mhada-vault',
        displayName: 'MHADA Vault Owner',
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' }, // ES256
        { alg: -257, type: 'public-key' }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'discouraged',
        requireResidentKey: false,
      },
      hints: ['client-device'],
      timeout: 60000,
      attestation: 'none',
    },
  });

  if (!credential?.rawId) {
    throw new Error('Biometric registration was cancelled.');
  }

  return {
    credentialId: bufferToBase64Url(credential.rawId),
    biometricLabel: getDeviceBiometricLabel(),
  };
}

export async function verifyBiometricCredential(credentialIdB64Url) {
  if (!credentialIdB64Url) {
    throw new Error('No fingerprint or Touch ID credential is registered on this device.');
  }
  const challenge = getRandomBytes(32);
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        {
          id: base64UrlToBuffer(credentialIdB64Url),
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      hints: ['client-device'],
      userVerification: 'required',
      timeout: 60000,
    },
  });
  return Boolean(assertion?.id);
}
