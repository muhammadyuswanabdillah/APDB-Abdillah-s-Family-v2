const PRIVACY_MASK_PREFIX = 'kas_keluarga_privacy_masked_';
const PIN_HASH_PREFIX = 'kas_keluarga_app_pin_';
const PIN_SESSION_PREFIX = 'kas_keluarga_pin_unlocked_';
const PIN_ATTEMPTS_PREFIX = 'kas_keluarga_pin_attempts_';
const AUTOLOCK_MIN_PREFIX = 'kas_keluarga_autolock_min_';
const MASK_ON_BLUR_PREFIX = 'kas_keluarga_mask_on_blur_';

const MAX_ATTEMPTS_BEFORE_LOCKOUT = 5;
const PBKDF2_ITERATIONS = 100_000;

interface StoredPinPayload {
  version?: 1 | 2;
  salt: string;
  hash: string;
}

interface StoredAttemptState {
  failedCount: number;
  lockedUntil: number;
}

export interface PinVerificationResult {
  ok: boolean;
  lockedSeconds: number;
  failedCount: number;
  attemptsLeft: number;
}

export type AutoLockMinutes = 0 | 3 | 5 | 15 | 30;

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function computeLegacySha256Hash(pin: string, salt: string): Promise<string> {
  const raw = `${salt}:${pin}:kas-keluarga-v1`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(raw);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let acc = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    acc ^= raw.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  return `fnv-${(acc >>> 0).toString(16)}`;
}

async function computePbkdf2Hash(pin: string, saltHex: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(`${pin}:kas-keluarga-v2`),
      { name: 'PBKDF2' },
      false,
      ['deriveBits'],
    );
    const saltBytes = new Uint8Array(
      (saltHex.match(/.{1,2}/g) || []).map((byte) => parseInt(byte, 16)),
    );
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return Array.from(new Uint8Array(derivedBits), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return computeLegacySha256Hash(pin, saltHex);
}

function readAttemptState(uid: string): StoredAttemptState {
  try {
    const raw = localStorage.getItem(`${PIN_ATTEMPTS_PREFIX}${uid}`);
    if (!raw) return { failedCount: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredAttemptState>;
    return {
      failedCount: typeof parsed.failedCount === 'number' ? Math.max(0, parsed.failedCount) : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? Math.max(0, parsed.lockedUntil) : 0,
    };
  } catch {
    return { failedCount: 0, lockedUntil: 0 };
  }
}

function writeAttemptState(uid: string, state: StoredAttemptState): void {
  try {
    localStorage.setItem(`${PIN_ATTEMPTS_PREFIX}${uid}`, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function clearPinAttempts(uid: string): void {
  try {
    localStorage.removeItem(`${PIN_ATTEMPTS_PREFIX}${uid}`);
  } catch {
    // ignore
  }
}

export function getPinLockoutStatus(uid: string): {
  failedCount: number;
  lockedSeconds: number;
  attemptsLeft: number;
} {
  const st = readAttemptState(uid);
  const now = Date.now();
  const lockedSeconds = st.lockedUntil > now ? Math.ceil((st.lockedUntil - now) / 1000) : 0;
  const attemptsLeft = Math.max(0, MAX_ATTEMPTS_BEFORE_LOCKOUT - st.failedCount);
  return {
    failedCount: st.failedCount,
    lockedSeconds,
    attemptsLeft,
  };
}

export function getSavedPrivacyMasked(uid: string): boolean {
  try {
    return localStorage.getItem(`${PRIVACY_MASK_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function savePrivacyMasked(uid: string, masked: boolean): void {
  try {
    localStorage.setItem(`${PRIVACY_MASK_PREFIX}${uid}`, masked ? '1' : '0');
  } catch {
    // ignore storage quota failures
  }
}

export function getAutoLockMinutes(uid: string): AutoLockMinutes {
  try {
    const raw = Number(localStorage.getItem(`${AUTOLOCK_MIN_PREFIX}${uid}`));
    if (raw === 0 || raw === 3 || raw === 5 || raw === 15 || raw === 30) {
      return raw;
    }
    return 5;
  } catch {
    return 5;
  }
}

export function saveAutoLockMinutes(uid: string, minutes: AutoLockMinutes): void {
  try {
    localStorage.setItem(`${AUTOLOCK_MIN_PREFIX}${uid}`, String(minutes));
  } catch {
    // ignore
  }
}

export function getMaskOnBlur(uid: string): boolean {
  try {
    const raw = localStorage.getItem(`${MASK_ON_BLUR_PREFIX}${uid}`);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function saveMaskOnBlur(uid: string, enabled: boolean): void {
  try {
    localStorage.setItem(`${MASK_ON_BLUR_PREFIX}${uid}`, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function hasSavedPin(uid: string): boolean {
  try {
    const raw = localStorage.getItem(`${PIN_HASH_PREFIX}${uid}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredPinPayload>;
    return Boolean(parsed.salt && parsed.hash);
  } catch {
    return false;
  }
}

export async function savePinCode(uid: string, pin: string): Promise<void> {
  const clean = pin.trim();
  if (!/^\d{4,6}$/.test(clean)) {
    throw new Error('PIN harus terdiri dari 4 hingga 6 digit angka.');
  }
  const salt = generateSalt();
  const hash = await computePbkdf2Hash(clean, salt);
  const payload: StoredPinPayload = { version: 2, salt, hash };
  localStorage.setItem(`${PIN_HASH_PREFIX}${uid}`, JSON.stringify(payload));
  clearPinAttempts(uid);
  markSessionUnlocked(uid);
}

export async function verifyPinCode(uid: string, pin: string): Promise<PinVerificationResult> {
  const lockout = getPinLockoutStatus(uid);
  if (lockout.lockedSeconds > 0) {
    return {
      ok: false,
      lockedSeconds: lockout.lockedSeconds,
      failedCount: lockout.failedCount,
      attemptsLeft: 0,
    };
  }

  try {
    const raw = localStorage.getItem(`${PIN_HASH_PREFIX}${uid}`);
    if (!raw) {
      return { ok: true, lockedSeconds: 0, failedCount: 0, attemptsLeft: MAX_ATTEMPTS_BEFORE_LOCKOUT };
    }
    const parsed = JSON.parse(raw) as Partial<StoredPinPayload>;
    if (!parsed.salt || !parsed.hash) {
      return { ok: false, lockedSeconds: 0, failedCount: 1, attemptsLeft: MAX_ATTEMPTS_BEFORE_LOCKOUT - 1 };
    }

    const clean = pin.trim();
    const isV2 = parsed.version === 2;
    const candidateHash = isV2
      ? await computePbkdf2Hash(clean, parsed.salt)
      : await computeLegacySha256Hash(clean, parsed.salt);

    if (constantTimeEquals(candidateHash, parsed.hash)) {
      clearPinAttempts(uid);
      // Upgrade v1 hashes seamlessly to PBKDF2 v2 on successful match
      if (!isV2) {
        await savePinCode(uid, clean);
      }
      return {
        ok: true,
        lockedSeconds: 0,
        failedCount: 0,
        attemptsLeft: MAX_ATTEMPTS_BEFORE_LOCKOUT,
      };
    }

    const nextFailed = lockout.failedCount + 1;
    let cooldownSec = 0;
    if (nextFailed >= MAX_ATTEMPTS_BEFORE_LOCKOUT) {
      if (nextFailed === MAX_ATTEMPTS_BEFORE_LOCKOUT) cooldownSec = 30;
      else if (nextFailed === MAX_ATTEMPTS_BEFORE_LOCKOUT + 1) cooldownSec = 120;
      else cooldownSec = 300;
    }
    const nextLockedUntil = cooldownSec > 0 ? Date.now() + cooldownSec * 1000 : 0;
    writeAttemptState(uid, {
      failedCount: nextFailed,
      lockedUntil: nextLockedUntil,
    });

    return {
      ok: false,
      lockedSeconds: cooldownSec,
      failedCount: nextFailed,
      attemptsLeft: Math.max(0, MAX_ATTEMPTS_BEFORE_LOCKOUT - nextFailed),
    };
  } catch {
    return { ok: false, lockedSeconds: 0, failedCount: 1, attemptsLeft: 0 };
  }
}

export function clearPinCode(uid: string): void {
  try {
    localStorage.removeItem(`${PIN_HASH_PREFIX}${uid}`);
    sessionStorage.removeItem(`${PIN_SESSION_PREFIX}${uid}`);
    clearPinAttempts(uid);
  } catch {
    // ignore
  }
}

export function isSessionUnlocked(uid: string): boolean {
  try {
    return sessionStorage.getItem(`${PIN_SESSION_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markSessionUnlocked(uid: string): void {
  try {
    sessionStorage.setItem(`${PIN_SESSION_PREFIX}${uid}`, '1');
  } catch {
    // ignore
  }
}

export function clearSessionUnlocked(uid: string): void {
  try {
    sessionStorage.removeItem(`${PIN_SESSION_PREFIX}${uid}`);
  } catch {
    // ignore
  }
}
