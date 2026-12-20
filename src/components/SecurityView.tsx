import { useState } from 'react';
import {
  Download,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { PBKDF2_ITERATIONS, validateMpin } from '../lib/crypto';
import { verifySecret } from '../lib/crypto';
import type { AccountRecord, UserVaultData } from '../types/schema';

interface SecurityViewProps {
  account: AccountRecord;
  vault: UserVaultData;
  onLockNow: () => void;
  onToggleDarkMode: () => void;
  onUpdateAutoLock: (minutes: number) => void;
  onRotateMpin: (newMpin: string, newLength: 4 | 6) => Promise<void>;
  onDeleteAccount: () => void;
}

export function SecurityView({
  account,
  vault,
  onLockNow,
  onToggleDarkMode,
  onUpdateAutoLock,
  onRotateMpin,
  onDeleteAccount,
}: SecurityViewProps) {
  const [oldPin, setOldPin] = useState('');
  const [newLength, setNewLength] = useState<4 | 6>(account.mpin_length);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleChangeMpin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setBusy(true);
    try {
      const ok = await verifySecret(oldPin, account.mpin_salt, account.mpin_hash);
      if (!ok) {
        setStatus({ type: 'err', msg: 'Current MPIN is incorrect.' });
        return;
      }
      const check = validateMpin(newPin, newLength, vault.profile.date_of_birth.split('-')[0]);
      if (!check.valid) {
        setStatus({ type: 'err', msg: check.reason || 'Choose a stronger MPIN.' });
        return;
      }
      if (newPin !== confirmPin) {
        setStatus({ type: 'err', msg: 'New MPINs do not match.' });
        return;
      }
      await onRotateMpin(newPin, newLength);
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
      setStatus({ type: 'ok', msg: 'MPIN rotated and entire vault re-encrypted with AES-256-GCM.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(vault, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kinetic-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = () => {
    if (window.confirm('Delete this account and permanently wipe its encrypted local vault?')) {
      onDeleteAccount();
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Security &amp; Vault</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            MPIN credentials, AES-256-GCM local encryption, and privacy controls
          </p>
        </div>
        <button
          type="button"
          onClick={onLockNow}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#111318] text-white px-4 py-2 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
        >
          <Lock className="h-3.5 w-3.5" />
          Lock Vault Now
        </button>
      </div>

      {/* Live Crypto Specs Banner */}
      <section className="rounded-2xl bg-[#111318] text-white p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold">Vault Encryption</div>
            <div className="text-[11px] text-zinc-400 mt-0.5">
              AES-256-GCM · Random 12-byte IV per write
            </div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <KeyRound className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold">Key Derivation</div>
            <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
              PBKDF2-SHA256 · {PBKDF2_ITERATIONS.toLocaleString()} rounds
            </div>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Lock className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-semibold">Last Encrypted Write</div>
            <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
              {new Date(vault.lastEncryptedAt).toLocaleTimeString()}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Rotate MPIN */}
        <form onSubmit={handleChangeMpin} className="lg:col-span-7 card p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold">Change Login MPIN</h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Generates a fresh CSPRNG salt and re-encrypts every workout, meal, and body metric.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                Current {account.mpin_length}-digit MPIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={account.mpin_length}
                required
                value={oldPin}
                onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm tracking-[0.25em] tabular-nums focus-ring"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                New MPIN Length
              </label>
              <div className="flex gap-2">
                {([4, 6] as const).map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() => {
                      setNewLength(len);
                      setNewPin('');
                      setConfirmPin('');
                    }}
                    className={`flex-1 rounded-xl border py-2.5 text-xs font-semibold cursor-pointer ${
                      newLength === len
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]'
                        : 'border-[var(--border)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {len} digits
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                New {newLength}-digit MPIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={newLength}
                required
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm tracking-[0.25em] tabular-nums focus-ring"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                Confirm New MPIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={newLength}
                required
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm tracking-[0.25em] tabular-nums focus-ring"
              />
            </div>
          </div>

          {status && (
            <p
              className={`text-xs font-medium ${
                status.type === 'ok' ? 'text-[var(--accent)]' : 'text-[var(--danger)]'
              }`}
            >
              {status.msg}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-5 py-2.5 text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Re-encrypting…' : 'Rotate MPIN & Re-Encrypt'}
          </button>
        </form>

        {/* Preferences & Data */}
        <div className="lg:col-span-5 space-y-4">
          <section className="card p-5 space-y-4">
            <h3 className="font-display text-base font-bold">Session &amp; Display</h3>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold">Appearance</div>
                <div className="text-[11px] text-[var(--ink-muted)]">Switch light / dark surface</div>
              </div>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                {vault.preferences.dark_mode ? (
                  <>
                    <Sun className="h-3.5 w-3.5" /> Light
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" /> Dark
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
              <div>
                <div className="text-xs font-semibold">Auto-lock Timer</div>
                <div className="text-[11px] text-[var(--ink-muted)]">Locks on inactivity</div>
              </div>
              <select
                value={vault.preferences.auto_lock_minutes}
                onChange={(e) => onUpdateAutoLock(Number(e.target.value))}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold focus-ring"
              >
                <option value={1}>1 min</option>
                <option value={5}>5 min</option>
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
                <option value={0}>Manual only</option>
              </select>
            </div>
          </section>

          <section className="card p-5 space-y-3">
            <h3 className="font-display text-base font-bold">Data &amp; Backup</h3>
            <button
              type="button"
              onClick={handleExportJson}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] py-2.5 text-xs font-semibold hover:bg-[var(--surface-subtle)] transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Decrypted JSON Backup
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/30 text-[var(--danger)] bg-[var(--danger-soft)]/50 py-2.5 text-xs font-semibold hover:bg-[var(--danger-soft)] transition cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Account &amp; Wipe Vault
            </button>
          </section>
        </div>
      </div>

      {/* Honest Architecture Transparency Note */}
      <section className="card-subtle p-4 text-xs text-[var(--ink-secondary)] leading-relaxed">
        <strong className="text-[var(--ink)]">Production security boundary:</strong> Client-side
        Web Crypto protects your fitness &amp; diet data at rest on this device against casual local
        inspection. When deploying for multi-device cloud sync, connect this frontend to the
        PostgreSQL schema in <code>fitness_architecture_and_schema.md</code> with server-side
        authentication (Supabase Auth / httpOnly cookies), Row-Level Security (RLS), and
        server-enforced MPIN rate limiting.
      </section>
    </div>
  );
}
