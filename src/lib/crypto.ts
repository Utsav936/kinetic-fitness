// Real Web Crypto API Security Layer
// - PBKDF2-HMAC-SHA256 (150,000 iterations) for password & MPIN hashing
// - Dedicated per-user CSPRNG salts (16 bytes)
// - Constant-time hash comparison
// - AES-256-GCM authenticated encryption at rest for user fitness vault
// - Weak-MPIN & weak-password validation

export const PBKDF2_ITERATIONS = 150_000;
export const MAX_MPIN_ATTEMPTS = 5;

const COMMON_WEAK_MPINS = new Set([
  '0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999',
  '1234', '4321', '1212', '2121', '1122', '2211', '1004', '2000', '2580', '0852',
  '6969', '1357', '2468', '9876', '0123', '3210',
  '000000', '111111', '222222', '333333', '444444', '555555', '666666', '777777', '888888', '999999',
  '123456', '654321', '123123', '112233', '121212', '012345', '543210', '001122', '102030', '159753',
  '789456', '147258', '258369', '369258', '456789', '987654',
]);

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSalt(byteLength = 16): string {
  const buffer = new ArrayBuffer(byteLength);
  const bytes = new Uint8Array(buffer);
  crypto.getRandomValues(bytes);
  return toBase64(bytes);
}

export function generateId(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function importSecretKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'PBKDF2' }, false, [
    'deriveBits',
    'deriveKey',
  ]);
}

export async function hashSecret(secret: string, saltBase64: string): Promise<string> {
  const baseKey = await importSecretKey(secret);
  const saltBytes = fromBase64(saltBase64);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );
  return toBase64(new Uint8Array(derivedBits));
}

// Constant-time comparison to avoid timing side-channels
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifySecret(
  secret: string,
  saltBase64: string,
  expectedHashBase64: string
): Promise<boolean> {
  const computed = await hashSecret(secret, saltBase64);
  return timingSafeEqual(computed, expectedHashBase64);
}

// Derive non-extractable AES-256-GCM key from MPIN + dedicated vault salt
export async function deriveVaultKey(mpin: string, vaultSaltBase64: string): Promise<CryptoKey> {
  const baseKey = await importSecretKey(mpin);
  const saltBytes = fromBase64(vaultSaltBase64);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface EncryptedBlob {
  v: 1;
  alg: 'AES-256-GCM';
  iv: string; // base64 12-byte IV
  ct: string; // base64 ciphertext + auth tag
}

export async function encryptVaultData<T>(data: T, key: CryptoKey): Promise<EncryptedBlob> {
  const ivBuffer = new ArrayBuffer(12);
  const iv = new Uint8Array(ivBuffer);
  crypto.getRandomValues(iv);
  const encoder = new TextEncoder();
  const plaintext = encoder.encode(JSON.stringify(data));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    v: 1,
    alg: 'AES-256-GCM',
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(ciphertext)),
  };
}

export async function decryptVaultData<T>(blob: EncryptedBlob, key: CryptoKey): Promise<T> {
  const iv = fromBase64(blob.iv);
  const ct = fromBase64(blob.ct);
  const plaintextBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  const decoder = new TextDecoder();
  return JSON.parse(decoder.decode(plaintextBuffer)) as T;
}

// MPIN Strength & Policy Validator
export interface MpinValidationResult {
  valid: boolean;
  strength: 'weak' | 'good' | 'strong';
  reason?: string;
}

export function validateMpin(mpin: string, expectedLength: 4 | 6, birthYear?: string): MpinValidationResult {
  if (!new RegExp(`^\\d{${expectedLength}}$`).test(mpin)) {
    return { valid: false, strength: 'weak', reason: `MPIN must be exactly ${expectedLength} digits.` };
  }
  if (COMMON_WEAK_MPINS.has(mpin)) {
    return { valid: false, strength: 'weak', reason: 'This MPIN is too common and easily guessed.' };
  }
  if (/^(\d)\1+$/.test(mpin)) {
    return { valid: false, strength: 'weak', reason: 'Avoid repeating the same digit.' };
  }

  // Detect ascending or descending straight sequences
  let isAsc = true;
  let isDesc = true;
  for (let i = 1; i < mpin.length; i++) {
    const prev = Number(mpin[i - 1]);
    const curr = Number(mpin[i]);
    if (curr !== prev + 1) isAsc = false;
    if (curr !== prev - 1) isDesc = false;
  }
  if (isAsc || isDesc) {
    return { valid: false, strength: 'weak', reason: 'Avoid sequential patterns like 2345 or 8765.' };
  }

  if (birthYear && mpin.includes(birthYear)) {
    return { valid: false, strength: 'weak', reason: 'Avoid using your birth year in your MPIN.' };
  }

  const uniqueDigits = new Set(mpin.split('')).size;
  if (uniqueDigits <= 2) {
    return {
      valid: false,
      strength: 'weak',
      reason: `Use at least 3 different digits for stronger security.`,
    };
  }

  if (expectedLength === 6 && uniqueDigits >= 5) {
    return { valid: true, strength: 'strong' };
  }
  if (expectedLength === 4 && uniqueDigits === 4) {
    return { valid: true, strength: 'good' };
  }
  return { valid: true, strength: 'good' };
}

export interface PasswordValidationResult {
  valid: boolean;
  score: number; // 0-4
  label: string;
  issues: string[];
}

export function validatePassword(password: string): PasswordValidationResult {
  const issues: string[] = [];
  let score = 0;
  if (password.length >= 8) score++;
  else issues.push('At least 8 characters');
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  else issues.push('Upper & lowercase letters');
  if (/\d/.test(password)) score++;
  else issues.push('At least one number');
  if (/[^A-Za-z0-9]/.test(password)) score++;
  else issues.push('A symbol (!@#$…)');

  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];
  return {
    valid: password.length >= 8 && score >= 3,
    score,
    label: labels[score],
    issues,
  };
}

// Progressive brute-force cooldown (seconds) after reaching MAX_MPIN_ATTEMPTS
export function getLockoutDurationMs(failedAttempts: number): number {
  if (failedAttempts < MAX_MPIN_ATTEMPTS) return 0;
  const overflow = failedAttempts - MAX_MPIN_ATTEMPTS;
  if (overflow === 0) return 30_000; // 30s
  if (overflow === 1) return 2 * 60_000; // 2m
  if (overflow === 2) return 10 * 60_000; // 10m
  return 30 * 60_000; // 30m
}
