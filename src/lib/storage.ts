import {
  type EncryptedBlob,
  decryptVaultData,
  deriveVaultKey,
  encryptVaultData,
  generateId,
  generateSalt,
  getLockoutDurationMs,
  hashSecret,
  verifySecret,
} from './crypto';
import type { AccountRecord, LockoutState, UserVaultData } from '../types/schema';

const ACCOUNTS_KEY = 'kinetic_accounts_v1';
const LAST_USER_KEY = 'kinetic_last_user_v1';
const VAULT_PREFIX = 'kinetic_vault_v1_';
const LOCKOUT_PREFIX = 'kinetic_lockout_v1_';

export function listAccounts(): AccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: AccountRecord[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function getLastUserId(): string | null {
  return localStorage.getItem(LAST_USER_KEY);
}

export function setLastUserId(userId: string | null): void {
  if (userId) localStorage.setItem(LAST_USER_KEY, userId);
  else localStorage.removeItem(LAST_USER_KEY);
}

export function getAccountByEmail(email: string): AccountRecord | undefined {
  const normalized = email.trim().toLowerCase();
  return listAccounts().find((a) => a.email.toLowerCase() === normalized);
}

export function getAccountById(userId: string): AccountRecord | undefined {
  return listAccounts().find((a) => a.user_id === userId);
}

export async function createAccount(params: {
  display_name: string;
  email: string;
  password: string;
  mpin: string;
  mpin_length: 4 | 6;
}): Promise<{ account: AccountRecord; vaultKey: CryptoKey }> {
  const accounts = listAccounts();
  const normalizedEmail = params.email.trim().toLowerCase();
  if (accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists on this device.');
  }

  const password_salt = generateSalt(16);
  const mpin_salt = generateSalt(16);
  const vault_salt = generateSalt(16);

  const [password_hash, mpin_hash, vaultKey] = await Promise.all([
    hashSecret(params.password, password_salt),
    hashSecret(params.mpin, mpin_salt),
    deriveVaultKey(params.mpin, vault_salt),
  ]);

  const now = new Date().toISOString();
  const account: AccountRecord = {
    user_id: generateId(),
    display_name: params.display_name.trim(),
    email: normalizedEmail,
    password_salt,
    password_hash,
    mpin_length: params.mpin_length,
    mpin_salt,
    mpin_hash,
    vault_salt,
    auto_lock_minutes: 5,
    created_at: now,
    last_login_at: now,
  };

  accounts.push(account);
  saveAccounts(accounts);
  setLastUserId(account.user_id);
  return { account, vaultKey };
}

export function updateAccount(updated: AccountRecord): void {
  const accounts = listAccounts().map((a) => (a.user_id === updated.user_id ? updated : a));
  saveAccounts(accounts);
}

// Lockout management
export function getLockoutState(userId: string): LockoutState {
  try {
    const raw = localStorage.getItem(LOCKOUT_PREFIX + userId);
    if (!raw) return { failed_attempts: 0, locked_until: null, last_failed_at: null };
    return JSON.parse(raw) as LockoutState;
  } catch {
    return { failed_attempts: 0, locked_until: null, last_failed_at: null };
  }
}

export function recordFailedMpin(userId: string): LockoutState {
  const state = getLockoutState(userId);
  const failed_attempts = state.failed_attempts + 1;
  const duration = getLockoutDurationMs(failed_attempts);
  const next: LockoutState = {
    failed_attempts,
    locked_until: duration > 0 ? Date.now() + duration : null,
    last_failed_at: Date.now(),
  };
  localStorage.setItem(LOCKOUT_PREFIX + userId, JSON.stringify(next));
  return next;
}

export function resetLockout(userId: string): void {
  localStorage.removeItem(LOCKOUT_PREFIX + userId);
}

// Vault save/load (AES-256-GCM encrypted)
export async function saveEncryptedVault(
  userId: string,
  data: UserVaultData,
  vaultKey: CryptoKey
): Promise<void> {
  const payload: UserVaultData = {
    ...data,
    lastEncryptedAt: new Date().toISOString(),
  };
  const blob = await encryptVaultData(payload, vaultKey);
  localStorage.setItem(VAULT_PREFIX + userId, JSON.stringify(blob));
}

export async function loadEncryptedVault(
  userId: string,
  vaultKey: CryptoKey
): Promise<UserVaultData | null> {
  const raw = localStorage.getItem(VAULT_PREFIX + userId);
  if (!raw) return null;
  const blob = JSON.parse(raw) as EncryptedBlob;
  return decryptVaultData<UserVaultData>(blob, vaultKey);
}

export async function unlockWithMpin(
  account: AccountRecord,
  mpin: string
): Promise<{ ok: true; vaultKey: CryptoKey; vault: UserVaultData | null } | { ok: false; lockout: LockoutState }> {
  const lockout = getLockoutState(account.user_id);
  if (lockout.locked_until && lockout.locked_until > Date.now()) {
    return { ok: false, lockout };
  }

  const valid = await verifySecret(mpin, account.mpin_salt, account.mpin_hash);
  if (!valid) {
    const nextLockout = recordFailedMpin(account.user_id);
    return { ok: false, lockout: nextLockout };
  }

  resetLockout(account.user_id);
  const vaultKey = await deriveVaultKey(mpin, account.vault_salt);
  const vault = await loadEncryptedVault(account.user_id, vaultKey);
  updateAccount({ ...account, last_login_at: new Date().toISOString() });
  setLastUserId(account.user_id);
  return { ok: true, vaultKey, vault };
}

export async function verifyAccountPassword(account: AccountRecord, password: string): Promise<boolean> {
  return verifySecret(password, account.password_salt, account.password_hash);
}

export async function rotateMpinAndReencryptVault(params: {
  account: AccountRecord;
  currentVaultData: UserVaultData;
  newMpin: string;
  newMpinLength: 4 | 6;
}): Promise<{ account: AccountRecord; vaultKey: CryptoKey }> {
  const new_mpin_salt = generateSalt(16);
  const new_vault_salt = generateSalt(16);
  const [new_mpin_hash, newVaultKey] = await Promise.all([
    hashSecret(params.newMpin, new_mpin_salt),
    deriveVaultKey(params.newMpin, new_vault_salt),
  ]);

  const updatedAccount: AccountRecord = {
    ...params.account,
    mpin_length: params.newMpinLength,
    mpin_salt: new_mpin_salt,
    mpin_hash: new_mpin_hash,
    vault_salt: new_vault_salt,
    last_login_at: new Date().toISOString(),
  };

  await saveEncryptedVault(updatedAccount.user_id, params.currentVaultData, newVaultKey);
  updateAccount(updatedAccount);
  resetLockout(updatedAccount.user_id);
  return { account: updatedAccount, vaultKey: newVaultKey };
}

export function deleteAccountAndVault(userId: string): void {
  const accounts = listAccounts().filter((a) => a.user_id !== userId);
  saveAccounts(accounts);
  localStorage.removeItem(VAULT_PREFIX + userId);
  localStorage.removeItem(LOCKOUT_PREFIX + userId);
  if (getLastUserId() === userId) {
    setLastUserId(accounts[0]?.user_id ?? null);
  }
}
