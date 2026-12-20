import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Dumbbell,
  Home,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Utensils,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { DietPlannerView } from './components/DietPlannerView';
import { LiveSessionModal } from './components/LiveSessionModal';
import { ProgressView } from './components/ProgressView';
import { SecurityView } from './components/SecurityView';
import { WorkoutBuilderView } from './components/WorkoutBuilderView';
import { FOOD_MAP } from './data/foods';
import { generateId } from './lib/crypto';
import {
  computeNutritionTargets,
  generateNutritionPlan,
  generateWorkoutPlan,
  todayIsoDate,
} from './lib/planEngine';
import {
  deleteAccountAndVault,
  getAccountById,
  getLastUserId,
  listAccounts,
  rotateMpinAndReencryptVault,
  saveEncryptedVault,
  updateAccount,
} from './lib/storage';
import type {
  AccountRecord,
  BodyMetricLog,
  DailyReadinessLog,
  DietPreference,
  ExerciseModality,
  FitnessGoal,
  FoodItem,
  MealSlot,
  PersonalRecord,
  UserVaultData,
  WorkoutRoutine,
  WorkoutSession,
} from './types/schema';

type NavTab = 'home' | 'workouts' | 'diet' | 'progress' | 'security';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Today', icon: Home },
  { id: 'workouts', label: 'Workouts', icon: Dumbbell },
  { id: 'diet', label: 'Diet', icon: Utensils },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'security', label: 'Security', icon: ShieldCheck },
];

export function App() {
  const [account, setAccount] = useState<AccountRecord | null>(() => {
    const lastId = getLastUserId();
    if (lastId) {
      const found = getAccountById(lastId);
      if (found) return found;
    }
    return listAccounts()[0] ?? null;
  });

  // Held strictly in RAM while unlocked; purged immediately on lock
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [vault, setVault] = useState<UserVaultData | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [liveRoutine, setLiveRoutine] = useState<WorkoutRoutine | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  // Apply dark mode class cleanly
  useEffect(() => {
    const isDark = vault?.preferences.dark_mode ?? false;
    document.documentElement.classList.toggle('dark', isDark);
  }, [vault?.preferences.dark_mode]);

  // Reset scroll position when switching primary tabs
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  // Lock vault and clear sensitive session state from memory
  const lockVault = useCallback(() => {
    setLiveRoutine(null);
    setVaultKey(null);
    setVault(null);
    setActiveTab('home');
  }, []);

  // Inactivity auto-lock watchdog
  const lastActivityRef = useRef<number>(0);
  useEffect(() => {
    lastActivityRef.current = Date.now();
  }, []);
  useEffect(() => {
    if (!vault || !vaultKey) return;
    const lockMin = vault.preferences.auto_lock_minutes;
    if (!lockMin || lockMin <= 0) return;

    const touch = () => {
      lastActivityRef.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, touch, { passive: true }));

    const timer = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= lockMin * 60_000) {
        lockVault();
      }
    }, 10_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touch));
      window.clearInterval(timer);
    };
  }, [vault, vaultKey, lockVault]);

  // Helper to update vault in memory and immediately persist encrypted blob
  const commitVault = useCallback(
    (updater: (prev: UserVaultData) => UserVaultData) => {
      if (!account || !vaultKey) return;
      setVault((prev) => {
        if (!prev) return prev;
        const next: UserVaultData = {
          ...updater(prev),
          lastEncryptedAt: new Date().toISOString(),
        };
        void saveEncryptedVault(account.user_id, next, vaultKey);
        return next;
      });
    },
    [account, vaultKey]
  );

  // If locked, render Auth + mandatory MPIN gate
  if (!account || !vaultKey || !vault) {
    return (
      <AuthGate
        initialAccount={account}
        onUnlock={(unlockedAccount, key, decryptedVault) => {
          lastActivityRef.current = Date.now();
          setAccount(unlockedAccount);
          setVaultKey(key);
          setVault(decryptedVault);
        }}
      />
    );
  }

  const today = todayIsoDate();

  // ============ DOMAIN MUTATIONS ============

  const handleSaveReadiness = (log: DailyReadinessLog) => {
    commitVault((prev) => ({
      ...prev,
      readinessLogs: {
        ...prev.readinessLogs,
        [log.log_date]: log,
      },
    }));
    showToast('Readiness saved & today’s recommendation updated');
  };

  const handleAddWater = (ml: number) => {
    commitVault((prev) => {
      const existing = prev.nutritionLogs[today] ?? {
        id: generateId(),
        user_id: prev.profile.user_id,
        log_date: today,
        water_consumed_ml: 0,
        meals: [],
      };
      return {
        ...prev,
        nutritionLogs: {
          ...prev.nutritionLogs,
          [today]: {
            ...existing,
            water_consumed_ml: existing.water_consumed_ml + ml,
          },
        },
      };
    });
  };

  const handleRegenerateWorkout = (params: {
    goal: FitnessGoal;
    daysPerWeek: number;
    modalities: ExerciseModality[];
  }) => {
    commitVault((prev) => {
      const updatedProfile = {
        ...prev.profile,
        primary_goal: params.goal,
        days_per_week_available: params.daysPerWeek,
        modalities_selected: params.modalities,
        updated_at: new Date().toISOString(),
      };
      const newPlan = generateWorkoutPlan(updatedProfile);
      const updatedNutritionProfile = computeNutritionTargets(
        updatedProfile,
        prev.nutritionProfile.diet_preference,
        prev.nutritionProfile.allergies_intolerances
      );
      return {
        ...prev,
        profile: updatedProfile,
        nutritionProfile: updatedNutritionProfile,
        workoutPlans: [
          newPlan,
          ...prev.workoutPlans.map((p) => ({ ...p, is_active: false })),
        ],
      };
    });
    showToast('New hybrid workout blueprint generated & encrypted');
  };

  const handleCompleteSession = (session: WorkoutSession, newPRs: PersonalRecord[]) => {
    commitVault((prev) => {
      const prMap = new Map(prev.personalRecords.map((p) => [`${p.exercise_id}:${p.record_type}`, p]));
      for (const pr of newPRs) {
        prMap.set(`${pr.exercise_id}:${pr.record_type}`, pr);
      }
      return {
        ...prev,
        workoutSessions: [...prev.workoutSessions, session],
        personalRecords: Array.from(prMap.values()),
      };
    });
    setLiveRoutine(null);
    showToast(
      newPRs.length > 0
        ? `Session saved · ${newPRs.length} new PR${newPRs.length > 1 ? 's' : ''}!`
        : 'Workout session saved to encrypted vault'
    );
  };

  const handleUpdateDietSettings = (diet: DietPreference, allergies: string[]) => {
    commitVault((prev) => {
      const nextNP = computeNutritionTargets(prev.profile, diet, allergies);
      const nextPlan = generateNutritionPlan(nextNP, prev.customFoods);
      return {
        ...prev,
        nutritionProfile: nextNP,
        nutritionPlan: nextPlan,
      };
    });
    showToast('Diet blueprint rebuilt for your preference');
  };

  const handleSwapMealItem = (slotId: string, itemId: string, newFoodId: string) => {
    commitVault((prev) => ({
      ...prev,
      nutritionPlan: {
        ...prev.nutritionPlan,
        slots: prev.nutritionPlan.slots.map((slot) =>
          slot.id !== slotId
            ? slot
            : {
                ...slot,
                items: slot.items.map((it) =>
                  it.id === itemId ? { ...it, food_item_id: newFoodId } : it
                ),
              }
        ),
      },
    }));
    showToast('Swapped item within macro group');
  };

  const handleLogMealSlot = (slot: MealSlot) => {
    commitVault((prev) => {
      const allMap = new Map(FOOD_MAP);
      for (const f of prev.customFoods) allMap.set(f.id, f);

      const items = slot.items
        .map((si) => {
          const food = allMap.get(si.food_item_id);
          if (!food) return null;
          return {
            id: generateId(),
            food_item_id: food.id,
            food_name: food.name,
            servings: si.servings,
            computed_calories: Math.round(food.calories * si.servings),
            computed_protein_g: Math.round(food.protein_g * si.servings * 10) / 10,
            computed_carbs_g: Math.round(food.carbs_g * si.servings * 10) / 10,
            computed_fat_g: Math.round(food.fat_g * si.servings * 10) / 10,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const existing = prev.nutritionLogs[today] ?? {
        id: generateId(),
        user_id: prev.profile.user_id,
        log_date: today,
        water_consumed_ml: 0,
        meals: [],
      };

      return {
        ...prev,
        nutritionLogs: {
          ...prev.nutritionLogs,
          [today]: {
            ...existing,
            meals: [
              ...existing.meals,
              {
                id: generateId(),
                meal_type: slot.meal_type,
                logged_at: new Date().toISOString(),
                items,
              },
            ],
          },
        },
      };
    });
    showToast(`${slot.label} logged`);
  };

  const handleAddCustomFood = (food: FoodItem) => {
    commitVault((prev) => ({
      ...prev,
      customFoods: [...prev.customFoods, food],
    }));
    showToast(`${food.name} added to food database`);
  };

  const handleLogBodyMetric = (entry: BodyMetricLog) => {
    commitVault((prev) => {
      const filtered = prev.bodyMetricLogs.filter((b) => b.logged_date !== entry.logged_date);
      const nextLogs = [...filtered, entry].sort((a, b) => a.logged_date.localeCompare(b.logged_date));
      return {
        ...prev,
        profile: {
          ...prev.profile,
          current_weight_kg: entry.weight_kg,
          updated_at: new Date().toISOString(),
        },
        bodyMetricLogs: nextLogs,
      };
    });
    showToast('Body measurement encrypted & saved');
  };

  const handleToggleDarkMode = () => {
    commitVault((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        dark_mode: !prev.preferences.dark_mode,
      },
    }));
  };

  const handleUpdateAutoLock = (minutes: number) => {
    const updatedAcc = { ...account, auto_lock_minutes: minutes };
    updateAccount(updatedAcc);
    setAccount(updatedAcc);
    commitVault((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        auto_lock_minutes: minutes,
      },
    }));
    showToast(minutes === 0 ? 'Auto-lock set to manual' : `Auto-lock set to ${minutes} min`);
  };

  const handleRotateMpin = async (newMpin: string, newLength: 4 | 6) => {
    const { account: updatedAcc, vaultKey: newKey } = await rotateMpinAndReencryptVault({
      account,
      currentVaultData: vault,
      newMpin,
      newMpinLength: newLength,
    });
    setAccount(updatedAcc);
    setVaultKey(newKey);
    showToast('MPIN updated & vault re-encrypted');
  };

  const handleDeleteAccount = () => {
    deleteAccountAndVault(account.user_id);
    const remaining = listAccounts();
    setAccount(remaining[0] ?? null);
    setVaultKey(null);
    setVault(null);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg)] text-[var(--ink)]">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:w-60 xl:w-64 flex-col justify-between border-r border-[var(--border)] bg-[var(--surface)] px-4 py-6 sticky top-0 h-screen">
        <div className="space-y-8">
          <div className="flex items-center gap-2.5 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111318] text-emerald-400">
              <Activity className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="font-display text-base font-bold leading-none tracking-tight">
                KINETIC
              </div>
              <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--ink-muted)] mt-1">
                Encrypted Vault
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-[var(--border)] pt-4">
          <div className="flex items-center gap-2.5 px-2 mb-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-subtle)] text-xs font-bold">
              {vault.profile.display_name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{vault.profile.display_name}</div>
              <div className="text-[10px] text-[var(--ink-muted)] truncate">{vault.profile.email}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={lockVault}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] transition cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            Lock Vault
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111318] text-emerald-400">
              <Activity className="h-4 w-4" />
            </div>
            <span className="font-display text-sm font-bold tracking-tight">KINETIC</span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-[var(--ink-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
            AES-256-GCM Session Active · Auto-lock{' '}
            {vault.preferences.auto_lock_minutes === 0
              ? 'manual'
              : `${vault.preferences.auto_lock_minutes}m`}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleDarkMode}
              aria-label="Toggle theme"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] transition cursor-pointer"
            >
              {vault.preferences.dark_mode ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={lockVault}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] transition cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </header>

        {/* Active View Container */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {activeTab === 'home' && (
            <DashboardView
              vault={vault}
              onSaveReadiness={handleSaveReadiness}
              onStartRoutine={(r) => setLiveRoutine(r)}
              onAddWater={handleAddWater}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'workouts' && (
            <WorkoutBuilderView
              vault={vault}
              onRegeneratePlan={handleRegenerateWorkout}
              onStartRoutine={(r) => setLiveRoutine(r)}
            />
          )}
          {activeTab === 'diet' && (
            <DietPlannerView
              vault={vault}
              todayDate={today}
              onUpdateDietSettings={handleUpdateDietSettings}
              onSwapMealItem={handleSwapMealItem}
              onLogMealSlot={handleLogMealSlot}
              onAddWater={handleAddWater}
              onAddCustomFood={handleAddCustomFood}
            />
          )}
          {activeTab === 'progress' && (
            <ProgressView vault={vault} onLogBodyMetric={handleLogBodyMetric} />
          )}
          {activeTab === 'security' && (
            <SecurityView
              account={account}
              vault={vault}
              onLockNow={lockVault}
              onToggleDarkMode={handleToggleDarkMode}
              onUpdateAutoLock={handleUpdateAutoLock}
              onRotateMpin={handleRotateMpin}
              onDeleteAccount={handleDeleteAccount}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md px-2 py-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-semibold transition cursor-pointer ${
                active ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Live Workout Execution Logger */}
      {liveRoutine && (
        <LiveSessionModal
          routine={liveRoutine}
          userId={vault.profile.user_id}
          existingPRs={vault.personalRecords}
          onComplete={handleCompleteSession}
          onCancel={() => setLiveRoutine(null)}
        />
      )}

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#111318] text-white px-4 py-2 text-xs font-medium shadow-lg animate-slide-up">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
