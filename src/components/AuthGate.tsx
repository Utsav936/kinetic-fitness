import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  MAX_MPIN_ATTEMPTS,
  validateMpin,
  validatePassword,
} from '../lib/crypto';
import { createInitialVault } from '../lib/planEngine';
import {
  createAccount,
  getLockoutState,
  listAccounts,
  rotateMpinAndReencryptVault,
  saveEncryptedVault,
  unlockWithMpin,
  verifyAccountPassword,
} from '../lib/storage';
import type {
  AccountRecord,
  BiologicalSex,
  DietPreference,
  ExerciseModality,
  FitnessGoal,
  LockoutState,
  UserVaultData,
} from '../types/schema';
import { DIET_LABELS, GOAL_LABELS, MODALITY_LABELS } from '../types/schema';
import { MpinPad } from './MpinPad';

interface AuthGateProps {
  initialAccount: AccountRecord | null;
  onUnlock: (account: AccountRecord, vaultKey: CryptoKey, vault: UserVaultData) => void;
}

type AuthMode = 'unlock' | 'register' | 'reset_mpin' | 'switch_account';
type RegisterStep = 1 | 2 | 3;

const MODALITIES: Array<{ id: ExerciseModality; label: string; tag: string }> = [
  { id: 'gym_free_weight', label: 'Gym Free Weights', tag: 'Strength' },
  { id: 'gym_machine', label: 'Gym Machines', tag: 'Hypertrophy' },
  { id: 'calisthenics_bodyweight', label: 'Calisthenics', tag: 'Bodyweight' },
  { id: 'yoga_vinyasa', label: 'Yoga Vinyasa', tag: 'Flow' },
  { id: 'yoga_restorative', label: 'Restorative Yoga', tag: 'Recovery' },
  { id: 'cardio_hiit', label: 'Cardio & HIIT', tag: 'Engine' },
  { id: 'mobility', label: 'Mobility & Rehab', tag: 'Joints' },
];

const ALLERGY_OPTIONS = ['lactose', 'gluten', 'soy', 'nuts', 'eggs', 'fish'];

export function AuthGate({ initialAccount, onUnlock }: AuthGateProps) {
  const [accounts, setAccounts] = useState<AccountRecord[]>(() => listAccounts());
  const [activeAccount, setActiveAccount] = useState<AccountRecord | null>(initialAccount);
  const [mode, setMode] = useState<AuthMode>(initialAccount ? 'unlock' : 'register');

  // Unlock state
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [shakePin, setShakePin] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [lockout, setLockout] = useState<LockoutState>(() =>
    initialAccount
      ? getLockoutState(initialAccount.user_id)
      : { failed_attempts: 0, locked_until: null, last_failed_at: null }
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Reset MPIN state
  const [resetPassword, setResetPassword] = useState('');
  const [resetStep, setResetStep] = useState<'verify_pw' | 'new_pin' | 'confirm_pin'>('verify_pw');
  const [resetError, setResetError] = useState<string | null>(null);
  const [newResetPin, setNewResetPin] = useState('');
  const [confirmResetPin, setConfirmResetPin] = useState('');
  const [resetOldVaultKey, setResetOldVaultKey] = useState<string | null>(null);

  // Register state
  const [regStep, setRegStep] = useState<RegisterStep>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mpinLength, setMpinLength] = useState<4 | 6>(4);
  const [createPinPhase, setCreatePinPhase] = useState<'enter' | 'confirm'>('enter');
  const [createPin, setCreatePin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [regError, setRegError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Onboarding profile state (Step 3)
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [dob, setDob] = useState('1998-06-15');
  const [heightCm, setHeightCm] = useState(175);
  const [weightKg, setWeightKg] = useState(72);
  const [targetWeightKg, setTargetWeightKg] = useState(69);
  const [goal, setGoal] = useState<FitnessGoal>('general_athleticism');
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [modalities, setModalities] = useState<ExerciseModality[]>([
    'gym_free_weight',
    'calisthenics_bodyweight',
    'yoga_vinyasa',
  ]);
  const [dietPref, setDietPref] = useState<DietPreference>('pure_veg');
  const [allergies, setAllergies] = useState<string[]>([]);

  // Live lockout countdown tick
  useEffect(() => {
    if (!lockout.locked_until || lockout.locked_until <= Date.now()) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [lockout.locked_until]);

  const remainingLockSec =
    lockout.locked_until && lockout.locked_until > nowMs
      ? Math.ceil((lockout.locked_until - nowMs) / 1000)
      : 0;
  const isLockedOut = remainingLockSec > 0;

  const pwCheck = validatePassword(password);
  const birthYear = dob.split('-')[0];
  const mpinCheck =
    createPin.length === mpinLength ? validateMpin(createPin, mpinLength, birthYear) : null;

  const triggerShake = (msg: string) => {
    setPinError(msg);
    setShakePin(true);
    setTimeout(() => setShakePin(false), 400);
  };

  // Unlock handler
  const handleUnlockAttempt = async (enteredPin: string) => {
    if (!activeAccount || isLockedOut || verifying) return;
    setVerifying(true);
    setPinError(null);
    try {
      const result = await unlockWithMpin(activeAccount, enteredPin);
      if (!result.ok) {
        setLockout(result.lockout);
        setPinInput('');
        const remaining = MAX_MPIN_ATTEMPTS - result.lockout.failed_attempts;
        if (result.lockout.locked_until && result.lockout.locked_until > Date.now()) {
          setNowMs(Date.now());
          triggerShake('Too many attempts. Vault temporarily locked.');
        } else {
          triggerShake(
            `Incorrect MPIN. ${Math.max(0, remaining)} attempt${remaining === 1 ? '' : 's'} remaining.`
          );
        }
        return;
      }

      if (result.vault) {
        onUnlock(activeAccount, result.vaultKey, result.vault);
      } else {
        // Defensive recovery if vault was cleared separately
        const fallback = createInitialVault({
          profile: {
            user_id: activeAccount.user_id,
            display_name: activeAccount.display_name,
            email: activeAccount.email,
            biological_sex: 'male',
            date_of_birth: '1998-06-15',
            height_cm: 175,
            current_weight_kg: 72,
            target_weight_kg: 70,
            primary_goal: 'general_athleticism',
            experience_level: 'intermediate',
            modalities_selected: ['gym_free_weight', 'calisthenics_bodyweight', 'yoga_vinyasa'],
            available_equipment: ['dumbbells', 'barbell', 'pullup_bar', 'yoga_mat'],
            days_per_week_available: 4,
            updated_at: new Date().toISOString(),
          },
          dietPreference: 'pure_veg',
          allergies: [],
        });
        await saveEncryptedVault(activeAccount.user_id, fallback, result.vaultKey);
        onUnlock(activeAccount, result.vaultKey, fallback);
      }
    } finally {
      setVerifying(false);
    }
  };

  // Registration Step 1 -> Step 2
  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (name.trim().length < 2) {
      setRegError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setRegError('Please enter a valid email address.');
      return;
    }
    if (accounts.some((a) => a.email.toLowerCase() === email.trim().toLowerCase())) {
      setRegError('An account with this email already exists on this device. Switch to unlock.');
      return;
    }
    if (!pwCheck.valid) {
      setRegError('Choose a stronger account password before setting your MPIN.');
      return;
    }
    setRegStep(2);
  };

  // Registration Step 2 handlers
  const handleCreatePinComplete = (pin: string) => {
    const check = validateMpin(pin, mpinLength, birthYear);
    if (!check.valid) {
      setRegError(check.reason || 'Choose a stronger MPIN.');
      setShakePin(true);
      setTimeout(() => {
        setShakePin(false);
        setCreatePin('');
      }, 380);
      return;
    }
    setRegError(null);
    setCreatePinPhase('confirm');
  };

  const handleConfirmPinComplete = (pin: string) => {
    if (pin !== createPin) {
      setRegError('MPINs do not match. Try again.');
      setShakePin(true);
      setTimeout(() => {
        setShakePin(false);
        setConfirmPin('');
      }, 380);
      return;
    }
    setRegError(null);
    setRegStep(3);
  };

  // Final registration: create hashed account + AES-GCM encrypted vault
  const handleFinishRegister = async () => {
    if (modalities.length === 0) {
      setRegError('Pick at least one workout modality.');
      return;
    }
    setSubmitting(true);
    setRegError(null);
    try {
      const { account, vaultKey } = await createAccount({
        display_name: name,
        email,
        password,
        mpin: createPin,
        mpin_length: mpinLength,
      });

      const vault = createInitialVault({
        profile: {
          user_id: account.user_id,
          display_name: account.display_name,
          email: account.email,
          biological_sex: sex,
          date_of_birth: dob,
          height_cm: heightCm,
          current_weight_kg: weightKg,
          target_weight_kg: targetWeightKg,
          primary_goal: goal,
          experience_level: 'intermediate',
          modalities_selected: modalities,
          available_equipment: ['dumbbells', 'barbell', 'pullup_bar', 'yoga_mat'],
          days_per_week_available: daysPerWeek,
          updated_at: new Date().toISOString(),
        },
        dietPreference: dietPref,
        allergies,
      });

      await saveEncryptedVault(account.user_id, vault, vaultKey);
      setAccounts(listAccounts());
      onUnlock(account, vaultKey, vault);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  // Reset MPIN using account password verification
  const handleVerifyResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAccount) return;
    setResetError(null);
    const ok = await verifyAccountPassword(activeAccount, resetPassword);
    if (!ok) {
      setResetError('Incorrect account password.');
      return;
    }
    setResetOldVaultKey('verified');
    setResetStep('new_pin');
  };

  const handleResetPinComplete = (pin: string) => {
    const check = validateMpin(pin, activeAccount?.mpin_length ?? 4);
    if (!check.valid) {
      setResetError(check.reason || 'Choose a stronger MPIN.');
      setShakePin(true);
      setTimeout(() => {
        setShakePin(false);
        setNewResetPin('');
      }, 380);
      return;
    }
    setResetError(null);
    setResetStep('confirm_pin');
  };

  const handleConfirmResetPin = async (pin: string) => {
    if (!activeAccount || !resetOldVaultKey) return;
    if (pin !== newResetPin) {
      setResetError('MPINs do not match.');
      setShakePin(true);
      setTimeout(() => {
        setShakePin(false);
        setConfirmResetPin('');
      }, 380);
      return;
    }
    // Note honestly: without the old MPIN, an AES-GCM vault cannot be decrypted client-side;
    // reset rebuilds a fresh encrypted vault after password verification.
    setSubmitting(true);
    try {
      const freshVault = createInitialVault({
        profile: {
          user_id: activeAccount.user_id,
          display_name: activeAccount.display_name,
          email: activeAccount.email,
          biological_sex: 'male',
          date_of_birth: '1998-06-15',
          height_cm: 175,
          current_weight_kg: 72,
          target_weight_kg: 70,
          primary_goal: 'general_athleticism',
          experience_level: 'intermediate',
          modalities_selected: ['gym_free_weight', 'calisthenics_bodyweight', 'yoga_vinyasa'],
          available_equipment: ['dumbbells', 'barbell', 'pullup_bar', 'yoga_mat'],
          days_per_week_available: 4,
          updated_at: new Date().toISOString(),
        },
        dietPreference: 'pure_veg',
        allergies: [],
      });
      const { account: updated, vaultKey } = await rotateMpinAndReencryptVault({
        account: activeAccount,
        currentVaultData: freshVault,
        newMpin: pin,
        newMpinLength: activeAccount.mpin_length,
      });
      onUnlock(updated, vaultKey, freshVault);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleModality = (mod: ExerciseModality) => {
    setModalities((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  };

  const toggleAllergy = (allergy: string) => {
    setAllergies((prev) =>
      prev.includes(allergy) ? prev.filter((a) => a !== allergy) : [...prev, allergy]
    );
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[var(--bg)]">
      {/* Left Calm Editorial Security Panel (Desktop) */}
      <aside className="hidden lg:flex lg:w-[44%] xl:w-[40%] flex-col justify-between bg-[#111318] text-white p-10 xl:p-14 relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-400/25">
            <Activity className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <div className="font-display text-lg font-bold tracking-tight">KINETIC</div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-zinc-400">
              Hybrid Performance Vault
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <h1 className="font-display text-4xl font-bold leading-[1.12] tracking-tight">
            Train hybrid.
            <br />
            Eat macro-smart.
            <br />
            <span className="text-emerald-400">Stay private.</span>
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            One calm workspace blending gym lifting, calisthenics, home workouts, yoga flows, and
            swappable vegetarian or non-veg nutrition—locked behind your personal MPIN.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            {[
              {
                icon: Lock,
                title: 'AES-256-GCM encrypted vault',
                desc: 'Your body metrics, sessions, and meals stay encrypted at rest on this device.',
              },
              {
                icon: KeyRound,
                title: 'PBKDF2-SHA256 MPIN protection',
                desc: '150,000 salted iterations, weak-PIN rejection, and progressive brute-force lockout.',
              },
              {
                icon: ShieldCheck,
                title: 'Adaptive readiness engine',
                desc: 'Sleep and soreness automatically tune workout intensity or suggest restorative yoga.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5"
              >
                <item.icon className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-white">{item.title}</div>
                  <div className="text-xs text-zinc-400 mt-0.5">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-zinc-500">
          Zero-knowledge local storage · Ready for Supabase Postgres + RLS sync
        </div>
      </aside>

      {/* Right Workspace Panel */}
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-10 sm:px-8">
        {/* Mobile Brand Header */}
        <div className="flex lg:hidden items-center gap-2.5 mb-8">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111318] text-emerald-400">
            <Activity className="h-4.5 w-4.5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight">KINETIC</span>
        </div>

        <div className="w-full max-w-[460px] animate-slide-up">
          {/* ============ MODE: UNLOCK WITH MPIN ============ */}
          {mode === 'unlock' && activeAccount && (
            <div className="card p-7 sm:p-9 shadow-[0_12px_36px_rgba(17,19,24,0.06)]">
              <div className="flex flex-col items-center text-center mb-7">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] font-display font-bold text-lg">
                  {activeAccount.display_name.slice(0, 1).toUpperCase()}
                </div>
                <h2 className="font-display text-xl font-bold tracking-tight">
                  Welcome back, {activeAccount.display_name.split(' ')[0]}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-1">{activeAccount.email}</p>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-[11px] font-medium text-[var(--ink-secondary)]">
                  <Lock className="h-3 w-3 text-[var(--accent)]" />
                  Enter your {activeAccount.mpin_length}-digit MPIN to decrypt vault
                </div>
              </div>

              {isLockedOut ? (
                <div className="rounded-xl border border-[var(--danger)]/25 bg-[var(--danger-soft)] p-5 text-center mb-6">
                  <ShieldAlert className="h-6 w-6 text-[var(--danger)] mx-auto mb-2" />
                  <div className="text-sm font-semibold text-[var(--danger)]">
                    Temporarily Locked
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] mt-1">
                    Too many failed attempts. Try again in{' '}
                    <span className="font-bold tabular-nums">{remainingLockSec}s</span>.
                  </p>
                </div>
              ) : (
                <MpinPad
                  value={pinInput}
                  length={activeAccount.mpin_length}
                  onChange={(v) => {
                    setPinError(null);
                    setPinInput(v);
                  }}
                  onComplete={handleUnlockAttempt}
                  disabled={verifying || isLockedOut}
                  error={shakePin}
                />
              )}

              {pinError && (
                <p className="mt-5 text-center text-xs font-medium text-[var(--danger)]">
                  {pinError}
                </p>
              )}

              <div className="mt-7 pt-5 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setResetError(null);
                    setResetPassword('');
                    setResetStep('verify_pw');
                    setMode('reset_mpin');
                  }}
                  className="font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] transition cursor-pointer"
                >
                  Forgot MPIN?
                </button>
                <div className="flex items-center gap-4">
                  {accounts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setMode('switch_account')}
                      className="font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] transition cursor-pointer"
                    >
                      Switch
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRegStep(1);
                      setRegError(null);
                      setMode('register');
                    }}
                    className="font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] transition cursor-pointer inline-flex items-center gap-1"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    New account
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============ MODE: SWITCH ACCOUNT ============ */}
          {mode === 'switch_account' && (
            <div className="card p-7 shadow-[0_12px_36px_rgba(17,19,24,0.06)]">
              <div className="flex items-center gap-2 mb-5">
                <button
                  type="button"
                  onClick={() => setMode(activeAccount ? 'unlock' : 'register')}
                  className="rounded-lg p-1.5 hover:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <h2 className="font-display text-lg font-bold">Select Account</h2>
              </div>
              <div className="space-y-2.5">
                {accounts.map((acc) => (
                  <button
                    key={acc.user_id}
                    type="button"
                    onClick={() => {
                      setActiveAccount(acc);
                      setLockout(getLockoutState(acc.user_id));
                      setPinInput('');
                      setPinError(null);
                      setMode('unlock');
                    }}
                    className="w-full flex items-center justify-between rounded-xl border border-[var(--border)] p-3.5 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/40 transition text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-subtle)] font-semibold text-sm">
                        {acc.display_name.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-sm font-semibold">{acc.display_name}</div>
                        <div className="text-xs text-[var(--ink-muted)]">{acc.email}</div>
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-[var(--ink-muted)] tabular-nums">
                      {acc.mpin_length}-digit
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setRegStep(1);
                  setMode('register');
                }}
                className="mt-5 w-full rounded-xl bg-[var(--ink)] text-[var(--surface)] py-2.5 text-sm font-semibold hover:opacity-90 transition cursor-pointer"
              >
                Create another account
              </button>
            </div>
          )}

          {/* ============ MODE: RESET MPIN ============ */}
          {mode === 'reset_mpin' && activeAccount && (
            <div className="card p-7 sm:p-8 shadow-[0_12px_36px_rgba(17,19,24,0.06)]">
              <div className="flex items-center gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => setMode('unlock')}
                  className="rounded-lg p-1.5 hover:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <h2 className="font-display text-lg font-bold">Reset MPIN</h2>
              </div>

              {resetStep === 'verify_pw' && (
                <form onSubmit={handleVerifyResetPassword} className="space-y-4">
                  <div className="rounded-xl bg-[var(--amber-soft)] border border-[var(--amber)]/25 p-3 text-xs text-[var(--ink-secondary)] leading-relaxed">
                    <strong className="text-[var(--amber)]">Security notice:</strong> Because your
                    vault is encrypted with AES-256-GCM derived from your MPIN, resetting without
                    the old MPIN will verify your account password and initialize a fresh encrypted
                    vault.
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                      Account Password for {activeAccount.email}
                    </label>
                    <input
                      type="password"
                      value={resetPassword}
                      onChange={(e) => setResetPassword(e.target.value)}
                      required
                      placeholder="Enter account password"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm focus-ring"
                    />
                  </div>
                  {resetError && <p className="text-xs font-medium text-[var(--danger)]">{resetError}</p>}
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[var(--accent)] text-white py-2.5 text-sm font-semibold hover:bg-[var(--accent-hover)] transition cursor-pointer"
                  >
                    Verify Password
                  </button>
                </form>
              )}

              {resetStep === 'new_pin' && (
                <div className="space-y-5 text-center">
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Create a new {activeAccount.mpin_length}-digit MPIN
                  </p>
                  <MpinPad
                    value={newResetPin}
                    length={activeAccount.mpin_length}
                    onChange={(v) => {
                      setResetError(null);
                      setNewResetPin(v);
                    }}
                    onComplete={handleResetPinComplete}
                    error={shakePin}
                    masked={false}
                  />
                  {resetError && <p className="text-xs font-medium text-[var(--danger)]">{resetError}</p>}
                </div>
              )}

              {resetStep === 'confirm_pin' && (
                <div className="space-y-5 text-center">
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Confirm your new {activeAccount.mpin_length}-digit MPIN
                  </p>
                  <MpinPad
                    value={confirmResetPin}
                    length={activeAccount.mpin_length}
                    onChange={(v) => {
                      setResetError(null);
                      setConfirmResetPin(v);
                    }}
                    onComplete={handleConfirmResetPin}
                    disabled={submitting}
                    error={shakePin}
                  />
                  {resetError && <p className="text-xs font-medium text-[var(--danger)]">{resetError}</p>}
                </div>
              )}
            </div>
          )}

          {/* ============ MODE: REGISTER + MANDATORY MPIN SETUP ============ */}
          {mode === 'register' && (
            <div className="card p-6 sm:p-8 shadow-[0_12px_36px_rgba(17,19,24,0.06)]">
              {/* Step Indicator */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  {[1, 2, 3].map((step) => (
                    <div key={step} className="flex items-center gap-2">
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition ${
                          regStep > step
                            ? 'bg-[var(--accent)] text-white'
                            : regStep === step
                            ? 'bg-[var(--ink)] text-[var(--surface)]'
                            : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {regStep > step ? <Check className="h-3.5 w-3.5" /> : step}
                      </div>
                      {step < 3 && (
                        <div
                          className={`h-0.5 w-6 rounded-full ${
                            regStep > step ? 'bg-[var(--accent)]' : 'bg-[var(--border)]'
                          }`}
                        />
                      )}
                    </div>
                  ))}
                </div>
                <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {regStep === 1 ? 'Account' : regStep === 2 ? 'Create MPIN' : 'Fitness Profile'}
                </span>
              </div>

              {/* STEP 1: Account Credentials */}
              {regStep === 1 && (
                <form onSubmit={handleStep1Next} className="space-y-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight">
                      Create your account
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-1">
                      Next step: set your mandatory login MPIN to encrypt your personal vault.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Aarav Mehta"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm focus-ring"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm focus-ring"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                      Recovery Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 8 chars, mixed case, number"
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-3.5 pr-10 py-2.5 text-sm focus-ring"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {password.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-center gap-1">
                          {[0, 1, 2, 3].map((i) => (
                            <div
                              key={i}
                              className={`h-1 flex-1 rounded-full transition ${
                                i < pwCheck.score
                                  ? pwCheck.score >= 3
                                    ? 'bg-[var(--accent)]'
                                    : 'bg-[var(--amber)]'
                                  : 'bg-[var(--border)]'
                              }`}
                            />
                          ))}
                          <span className="ml-2 text-[11px] font-medium text-[var(--ink-muted)]">
                            {pwCheck.label}
                          </span>
                        </div>
                        {pwCheck.issues.length > 0 && (
                          <div className="text-[11px] text-[var(--ink-muted)]">
                            Need: {pwCheck.issues.join(' · ')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {regError && <p className="text-xs font-medium text-[var(--danger)]">{regError}</p>}

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-white py-3 text-sm font-semibold hover:bg-[var(--accent-hover)] transition cursor-pointer mt-2"
                  >
                    Continue to MPIN Setup
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  {accounts.length > 0 && (
                    <div className="pt-3 text-center text-xs text-[var(--ink-muted)]">
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAccount(accounts[0]);
                          setLockout(getLockoutState(accounts[0].user_id));
                          setMode('unlock');
                        }}
                        className="font-semibold text-[var(--ink)] hover:underline cursor-pointer"
                      >
                        Unlock with MPIN
                      </button>
                    </div>
                  )}
                </form>
              )}

              {/* STEP 2: MANDATORY MPIN CREATION */}
              {regStep === 2 && (
                <div className="space-y-5">
                  <div className="text-center">
                    <h2 className="font-display text-xl font-bold tracking-tight">
                      {createPinPhase === 'enter' ? 'Create your login MPIN' : 'Confirm your MPIN'}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-1">
                      {createPinPhase === 'enter'
                        ? 'Required on every login. Also derives your AES-256 vault key.'
                        : 'Re-enter the same digits to verify.'}
                    </p>
                  </div>

                  {createPinPhase === 'enter' && (
                    <div className="flex justify-center">
                      <div className="inline-flex rounded-xl bg-[var(--surface-subtle)] p-1 border border-[var(--border)]">
                        {([4, 6] as const).map((len) => (
                          <button
                            key={len}
                            type="button"
                            onClick={() => {
                              setMpinLength(len);
                              setCreatePin('');
                              setConfirmPin('');
                              setRegError(null);
                            }}
                            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                              mpinLength === len
                                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {len}-digit
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {createPinPhase === 'enter' ? (
                    <MpinPad
                      value={createPin}
                      length={mpinLength}
                      onChange={(v) => {
                        setRegError(null);
                        setCreatePin(v);
                      }}
                      onComplete={handleCreatePinComplete}
                      error={shakePin}
                      masked={false}
                    />
                  ) : (
                    <MpinPad
                      value={confirmPin}
                      length={mpinLength}
                      onChange={(v) => {
                        setRegError(null);
                        setConfirmPin(v);
                      }}
                      onComplete={handleConfirmPinComplete}
                      error={shakePin}
                    />
                  )}

                  {mpinCheck?.valid && createPinPhase === 'enter' && (
                    <div className="text-center text-xs font-medium text-[var(--accent)]">
                      Strength: {mpinCheck.strength.toUpperCase()}
                    </div>
                  )}
                  {regError && (
                    <p className="text-center text-xs font-medium text-[var(--danger)]">{regError}</p>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRegError(null);
                        if (createPinPhase === 'confirm') {
                          setCreatePinPhase('enter');
                          setConfirmPin('');
                        } else {
                          setRegStep(1);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back
                    </button>
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      No sequences · No repeating digits
                    </span>
                  </div>
                </div>
              )}

              {/* STEP 3: HYBRID FITNESS & DIET INPUT */}
              {regStep === 3 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold tracking-tight">
                      Tailor your blueprint
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-1">
                      We’ll instantly generate your hybrid workout split &amp; swappable diet plan.
                    </p>
                  </div>

                  {/* Primary Goal */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                      Primary Goal
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {(Object.keys(GOAL_LABELS) as FitnessGoal[]).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGoal(g)}
                          className={`rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                            goal === g
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {GOAL_LABELS[g]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Modalities */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                      Training Styles (mix freely)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {MODALITIES.map((m) => {
                        const active = modalities.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleModality(m.id)}
                            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                              active
                                ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]'
                                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {MODALITY_LABELS[m.id]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Body stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                        Height (cm)
                      </label>
                      <input
                        type="number"
                        min={120}
                        max={230}
                        value={heightCm}
                        onChange={(e) => setHeightCm(Number(e.target.value))}
                        className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                        Weight (kg)
                      </label>
                      <input
                        type="number"
                        min={30}
                        max={220}
                        value={weightKg}
                        onChange={(e) => setWeightKg(Number(e.target.value))}
                        className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                        Target (kg)
                      </label>
                      <input
                        type="number"
                        min={30}
                        max={220}
                        value={targetWeightKg}
                        onChange={(e) => setTargetWeightKg(Number(e.target.value))}
                        className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                        Days/wk
                      </label>
                      <select
                        value={daysPerWeek}
                        onChange={(e) => setDaysPerWeek(Number(e.target.value))}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-sm tabular-nums focus-ring"
                      >
                        {[2, 3, 4, 5, 6].map((d) => (
                          <option key={d} value={d}>
                            {d} days
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                        Sex
                      </label>
                      <select
                        value={sex}
                        onChange={(e) => setSex(e.target.value as BiologicalSex)}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm focus-ring"
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                        Birth Date
                      </label>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm focus-ring"
                      />
                    </div>
                  </div>

                  {/* Diet Preference */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                      Diet Preference
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {(Object.keys(DIET_LABELS) as DietPreference[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDietPref(d)}
                          className={`rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                            dietPref === d
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          {DIET_LABELS[d]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Allergies */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                      Avoid / Intolerances (optional)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ALLERGY_OPTIONS.map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleAllergy(a)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize transition cursor-pointer ${
                            allergies.includes(a)
                              ? 'border-[var(--amber)] bg-[var(--amber-soft)] text-[var(--amber)]'
                              : 'border-[var(--border)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>

                  {regError && <p className="text-xs font-medium text-[var(--danger)]">{regError}</p>}

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setRegStep(2)}
                      className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleFinishRegister}
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-white py-2.5 text-sm font-semibold hover:bg-[var(--accent-hover)] transition disabled:opacity-60 cursor-pointer"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {submitting ? 'Encrypting vault…' : 'Encrypt & Launch'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
