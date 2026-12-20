import { useState } from 'react';
import {
  ArrowRight,
  Droplets,
  Flame,
  HeartPulse,
  Play,
  Plus,
  Sparkles,
  Trophy,
  Utensils,
} from 'lucide-react';
import { evaluateReadiness, todayIsoDate } from '../lib/planEngine';
import type {
  DailyReadinessLog,
  UserVaultData,
  WorkoutRoutine,
} from '../types/schema';
import { DIET_LABELS, GOAL_LABELS } from '../types/schema';

interface DashboardViewProps {
  vault: UserVaultData;
  onSaveReadiness: (log: DailyReadinessLog) => void;
  onStartRoutine: (routine: WorkoutRoutine) => void;
  onAddWater: (ml: number) => void;
  onNavigate: (tab: 'home' | 'workouts' | 'diet' | 'progress' | 'security') => void;
}

export function DashboardView({
  vault,
  onSaveReadiness,
  onStartRoutine,
  onAddWater,
  onNavigate,
}: DashboardViewProps) {
  const today = todayIsoDate();
  const activePlan = vault.workoutPlans.find((p) => p.is_active) ?? vault.workoutPlans[0];
  const todayLog = vault.nutritionLogs[today];
  const todayReadiness = vault.readinessLogs[today];
  const evaluation = evaluateReadiness(todayReadiness);

  const [showReadinessEditor, setShowReadinessEditor] = useState(!todayReadiness);
  const [sleepHours, setSleepHours] = useState(todayReadiness?.sleep_hours ?? 7.5);
  const [sleepQuality, setSleepQuality] = useState(todayReadiness?.sleep_quality_score ?? 4);
  const [energy, setEnergy] = useState(todayReadiness?.energy_level_score ?? 4);
  const [soreness, setSoreness] = useState(todayReadiness?.muscle_soreness_score ?? 2);
  const [stress, setStress] = useState(todayReadiness?.stress_score ?? 2);

  // Pick next scheduled routine based on session count
  const nextRoutine =
    activePlan?.routines[vault.workoutSessions.length % Math.max(1, activePlan.routines.length)];
  const yogaRoutine =
    activePlan?.routines.find((r) => r.name.toLowerCase().includes('yoga') || r.focus_tag.toLowerCase().includes('yoga'));

  // Compute daily nutrition consumed
  const totals = (todayLog?.meals ?? []).reduce(
    (acc, meal) => {
      for (const item of meal.items) {
        acc.calories += item.computed_calories;
        acc.protein += item.computed_protein_g;
        acc.carbs += item.computed_carbs_g;
        acc.fat += item.computed_fat_g;
      }
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const np = vault.nutritionProfile;
  const waterMl = todayLog?.water_consumed_ml ?? 0;
  const waterPct = Math.min(100, Math.round((waterMl / np.daily_water_target_ml) * 100));

  const [dateSnapshot] = useState(() => {
    const now = new Date();
    const h = now.getHours();
    const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    const label = now.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
    return { greet, label };
  });

  const handleSaveReadiness = () => {
    onSaveReadiness({
      id: todayReadiness?.id ?? crypto.randomUUID(),
      user_id: vault.profile.user_id,
      log_date: today,
      sleep_hours: sleepHours,
      sleep_quality_score: sleepQuality,
      energy_level_score: energy,
      muscle_soreness_score: soreness,
      stress_score: stress,
      created_at: new Date().toISOString(),
    });
    setShowReadinessEditor(false);
  };

  const recentWeight =
    vault.bodyMetricLogs[vault.bodyMetricLogs.length - 1]?.weight_kg ?? vault.profile.current_weight_kg;

  const macroRows = [
    {
      label: 'Calories',
      value: Math.round(totals.calories),
      target: np.daily_calorie_target,
      unit: 'kcal',
      color: 'bg-[var(--ink)]',
    },
    {
      label: 'Protein',
      value: Math.round(totals.protein),
      target: np.daily_protein_target_g,
      unit: 'g',
      color: 'bg-[var(--accent)]',
    },
    {
      label: 'Carbs',
      value: Math.round(totals.carbs),
      target: np.daily_carbs_target_g,
      unit: 'g',
      color: 'bg-sky-500',
    },
    {
      label: 'Fat',
      value: Math.round(totals.fat),
      target: np.daily_fat_target_g,
      unit: 'g',
      color: 'bg-[var(--amber)]',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {dateSnapshot.label}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
            {dateSnapshot.greet}, {vault.profile.display_name.split(' ')[0]}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--ink-secondary)]">
            {GOAL_LABELS[vault.profile.primary_goal]}
          </span>
          <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)]">
            {DIET_LABELS[np.diet_preference]}
          </span>
        </div>
      </div>

      {/* Top Row: Adaptive Today Hero + Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Today's Workout Hero Card */}
        <section className="lg:col-span-7 rounded-2xl bg-[#111318] text-white p-6 sm:p-7 flex flex-col justify-between relative overflow-hidden">
          <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                <Sparkles className="h-3 w-3" />
                {evaluation.actionType === 'swap_yoga' && yogaRoutine
                  ? 'Adaptive Recovery Swap'
                  : 'Scheduled Session'}
              </span>
              <span className="text-xs text-zinc-400 tabular-nums">
                {nextRoutine?.target_duration_minutes ?? 45} min
              </span>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight mt-4">
              {evaluation.actionType === 'swap_yoga' && yogaRoutine
                ? yogaRoutine.name
                : nextRoutine?.name ?? 'Create your workout blueprint'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 max-w-lg leading-relaxed">
              {todayReadiness
                ? evaluation.recommendation
                : `${activePlan?.title ?? 'Hybrid Plan'} · ${nextRoutine?.blocks.length ?? 0} structured blocks combining warm-up, main work, and decompression.`}
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-3 mt-6 pt-4 border-t border-white/10">
            {nextRoutine && (
              <button
                type="button"
                onClick={() =>
                  onStartRoutine(
                    evaluation.actionType === 'swap_yoga' && yogaRoutine ? yogaRoutine : nextRoutine
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#071610] px-4 py-2.5 text-sm font-semibold transition cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Workout
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('workouts')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 px-4 py-2.5 text-sm font-medium text-white transition cursor-pointer"
            >
              Inspect Blueprint
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* Compact Metrics Grid */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-4">
          <div className="card p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[var(--ink-muted)]">
              <span className="text-xs font-medium">Readiness</span>
              <HeartPulse className="h-4 w-4 text-[var(--accent)]" />
            </div>
            <div className="mt-3">
              <div className="font-display text-2xl font-bold tabular-nums">
                {todayReadiness ? `${evaluation.score}%` : '—'}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                {todayReadiness ? evaluation.headline : 'Tap to check in'}
              </div>
            </div>
          </div>

          <div className="card p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[var(--ink-muted)]">
              <span className="text-xs font-medium">Sessions</span>
              <Flame className="h-4 w-4 text-[var(--amber)]" />
            </div>
            <div className="mt-3">
              <div className="font-display text-2xl font-bold tabular-nums">
                {vault.workoutSessions.length}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                {vault.profile.days_per_week_available}× / week goal
              </div>
            </div>
          </div>

          <div className="card p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[var(--ink-muted)]">
              <span className="text-xs font-medium">Current Weight</span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                kg
              </span>
            </div>
            <div className="mt-3">
              <div className="font-display text-2xl font-bold tabular-nums">
                {recentWeight.toFixed(1)}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                Target {vault.profile.target_weight_kg} kg
              </div>
            </div>
          </div>

          <div className="card p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[var(--ink-muted)]">
              <span className="text-xs font-medium">Personal Records</span>
              <Trophy className="h-4 w-4 text-[var(--amber)]" />
            </div>
            <div className="mt-3">
              <div className="font-display text-2xl font-bold tabular-nums">
                {vault.personalRecords.length}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                Auto-tracked live
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Second Row: Daily Readiness Check-in & Macro Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Readiness Card */}
        <section className="lg:col-span-6 card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base font-bold">Daily Readiness</h3>
              <p className="text-xs text-[var(--ink-muted)]">
                Adapts Gym vs Yoga recommendation automatically
              </p>
            </div>
            {todayReadiness && (
              <button
                type="button"
                onClick={() => setShowReadinessEditor((v) => !v)}
                className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                {showReadinessEditor ? 'Close' : 'Update'}
              </button>
            )}
          </div>

          {!showReadinessEditor && todayReadiness ? (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl font-display text-xl font-bold tabular-nums ${
                    evaluation.status === 'optimal'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                      : evaluation.status === 'moderate'
                      ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                      : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                  }`}
                >
                  {evaluation.score}
                </div>
                <div>
                  <div className="text-sm font-semibold">{evaluation.headline}</div>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5 leading-relaxed">
                    {evaluation.recommendation}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[var(--border)] text-center">
                <div>
                  <div className="text-[11px] text-[var(--ink-muted)]">Sleep</div>
                  <div className="text-sm font-semibold tabular-nums">{todayReadiness.sleep_hours}h</div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--ink-muted)]">Energy</div>
                  <div className="text-sm font-semibold tabular-nums">{todayReadiness.energy_level_score}/5</div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--ink-muted)]">Soreness</div>
                  <div className="text-sm font-semibold tabular-nums">{todayReadiness.muscle_soreness_score}/5</div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--ink-muted)]">Stress</div>
                  <div className="text-sm font-semibold tabular-nums">{todayReadiness.stress_score}/5</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-[var(--ink-secondary)]">Sleep duration</span>
                  <span className="font-semibold tabular-nums">{sleepHours.toFixed(1)} hrs</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={10}
                  step={0.5}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              {[
                { label: 'Sleep quality', val: sleepQuality, set: setSleepQuality },
                { label: 'Energy level', val: energy, set: setEnergy },
                { label: 'Muscle soreness (5 = high)', val: soreness, set: setSoreness },
                { label: 'Stress level (5 = high)', val: stress, set: setStress },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">{row.label}</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => row.set(n)}
                        className={`h-7 w-7 rounded-lg text-xs font-semibold tabular-nums transition cursor-pointer ${
                          row.val === n
                            ? 'bg-[var(--ink)] text-[var(--surface)]'
                            : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--border)]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={handleSaveReadiness}
                className="mt-2 w-full rounded-xl bg-[var(--accent)] text-white py-2.5 text-sm font-semibold hover:bg-[var(--accent-hover)] transition cursor-pointer"
              >
                Save Check-in &amp; Adapt Plan
              </button>
            </div>
          )}
        </section>

        {/* Nutrition & Hydration Card */}
        <section className="lg:col-span-6 card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-base font-bold">Nutrition &amp; Macros</h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  {vault.nutritionPlan.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('diet')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                <Utensils className="h-3.5 w-3.5" />
                Open Meals
              </button>
            </div>

            <div className="space-y-3">
              {macroRows.map((m) => {
                const pct = Math.min(100, Math.round((m.value / Math.max(1, m.target)) * 100));
                return (
                  <div key={m.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-[var(--ink-secondary)]">{m.label}</span>
                      <span className="tabular-nums text-[var(--ink-muted)]">
                        <strong className="text-[var(--ink)]">{m.value}</strong> / {m.target} {m.unit}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${m.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Water Tracker */}
          <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <Droplets className="h-4.5 w-4.5" />
              </div>
              <div>
                <div className="text-xs font-semibold tabular-nums">
                  {waterMl} / {np.daily_water_target_ml} ml
                </div>
                <div className="text-[11px] text-[var(--ink-muted)]">{waterPct}% hydration</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {[250, 500].map((ml) => (
                <button
                  key={ml}
                  type="button"
                  onClick={() => onAddWater(ml)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--border-strong)] transition cursor-pointer tabular-nums"
                >
                  <Plus className="h-3 w-3" />
                  {ml}ml
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
