import { MAX_PIN_ATTEMPTS, PIN_LOCKOUT_MS } from '@/constants/business';
import { db } from '@/lib/dexie';

const PIN_ATTEMPTS_KEY = 'aa_pin_attempts';
const PIN_LOCK_UNTIL_KEY = 'aa_pin_locked_until';
const PIN_LOCAL_CACHE_KEY = 'aa_pin_config_cache';

export interface PinConfig {
  pinEnabled: boolean;
  pinHash: string | null;
  pinSalt: string | null;
}

export interface PinLockStatus {
  failedAttempts: number;
  lockedUntilMs: number | null;
  isLockedOut: boolean;
  remainingLockSeconds: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Constant-time string comparison to prevent timing side-channels.
 */
function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Hashes a 6-digit PIN using Web Crypto PBKDF2 (SHA-256, 100,000 iterations) with random 16-byte salt.
 * Never stores plaintext PIN.
 */
export async function hashPin(pin: string): Promise<{ pinHash: string; pinSalt: string }> {
  if (!/^\d{6}$/.test(pin)) {
    throw new Error('PIN must be exactly 6 digits.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return {
    pinHash: bytesToHex(new Uint8Array(derived)),
    pinSalt: bytesToHex(salt),
  };
}

export async function verifyPinHash(
  pin: string,
  expectedHash: string,
  saltHex: string,
): Promise<boolean> {
  if (!/^\d{6}$/.test(pin) || !expectedHash || !saltHex) return false;
  const saltBytes = hexToBytes(saltHex);
  const saltBuffer = saltBytes.buffer.slice(
    saltBytes.byteOffset,
    saltBytes.byteOffset + saltBytes.byteLength,
  ) as ArrayBuffer;
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  const candidateHex = bytesToHex(new Uint8Array(derived));
  return safeEqualHex(candidateHex, expectedHash);
}

export async function getPinLockStatus(): Promise<PinLockStatus> {
  const attemptsMeta = await db.localMeta.get(PIN_ATTEMPTS_KEY);
  const lockMeta = await db.localMeta.get(PIN_LOCK_UNTIL_KEY);
  const failedAttempts = typeof attemptsMeta?.value === 'number' ? attemptsMeta.value : 0;
  let lockedUntilMs = typeof lockMeta?.value === 'number' ? lockMeta.value : null;

  const now = Date.now();
  if (lockedUntilMs && lockedUntilMs <= now) {
    // Lockout expired — reset counters
    lockedUntilMs = null;
    await db.localMeta.bulkPut([
      { key: PIN_ATTEMPTS_KEY, value: 0 },
      { key: PIN_LOCK_UNTIL_KEY, value: null },
    ]);
    return {
      failedAttempts: 0,
      lockedUntilMs: null,
      isLockedOut: false,
      remainingLockSeconds: 0,
    };
  }

  return {
    failedAttempts,
    lockedUntilMs,
    isLockedOut: Boolean(lockedUntilMs && lockedUntilMs > now),
    remainingLockSeconds: lockedUntilMs ? Math.ceil((lockedUntilMs - now) / 1000) : 0,
  };
}

export async function recordFailedPinAttempt(): Promise<PinLockStatus> {
  const current = await getPinLockStatus();
  const nextAttempts = current.failedAttempts + 1;
  const shouldLock = nextAttempts >= MAX_PIN_ATTEMPTS;
  const lockedUntilMs = shouldLock ? Date.now() + PIN_LOCKOUT_MS : null;

  await db.localMeta.bulkPut([
    { key: PIN_ATTEMPTS_KEY, value: nextAttempts },
    { key: PIN_LOCK_UNTIL_KEY, value: lockedUntilMs },
  ]);

  return getPinLockStatus();
}

export async function resetPinAttempts(): Promise<void> {
  await db.localMeta.bulkPut([
    { key: PIN_ATTEMPTS_KEY, value: 0 },
    { key: PIN_LOCK_UNTIL_KEY, value: null },
  ]);
}

export async function cachePinConfigLocally(config: PinConfig): Promise<void> {
  await db.localMeta.put({ key: PIN_LOCAL_CACHE_KEY, value: config });
}

export async function getCachedPinConfig(): Promise<PinConfig | null> {
  const record = await db.localMeta.get(PIN_LOCAL_CACHE_KEY);
  return (record?.value as PinConfig | undefined) ?? null;
}

