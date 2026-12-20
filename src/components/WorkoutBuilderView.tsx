import { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Play,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { EXERCISE_LIBRARY, EXERCISE_MAP } from '../data/exercises';
import { ExerciseGuideModal } from './ExerciseGuideModal';
import type {
  Exercise,
  ExerciseModality,
  FitnessGoal,
  UserVaultData,
  WorkoutRoutine,
} from '../types/schema';
import { GOAL_LABELS, MODALITY_LABELS } from '../types/schema';

interface WorkoutBuilderViewProps {
  vault: UserVaultData;
  onRegeneratePlan: (params: {
    goal: FitnessGoal;
    daysPerWeek: number;
    modalities: ExerciseModality[];
  }) => void;
  onStartRoutine: (routine: WorkoutRoutine) => void;
}

const ALL_MODALITIES: ExerciseModality[] = [
  'gym_free_weight',
  'gym_machine',
  'calisthenics_bodyweight',
  'calisthenics_weighted',
  'yoga_vinyasa',
  'yoga_hatha',
  'yoga_restorative',
  'cardio_hiit',
  'mobility',
];

export function WorkoutBuilderView({
  vault,
  onRegeneratePlan,
  onStartRoutine,
}: WorkoutBuilderViewProps) {
  const activePlan = vault.workoutPlans.find((p) => p.is_active) ?? vault.workoutPlans[0];
  const [showBuilder, setShowBuilder] = useState(false);
  const [goal, setGoal] = useState<FitnessGoal>(vault.profile.primary_goal);
  const [days, setDays] = useState(vault.profile.days_per_week_available);
  const [modalities, setModalities] = useState<ExerciseModality[]>(vault.profile.modalities_selected);
  const [expandedRoutineId, setExpandedRoutineId] = useState<string | null>(
    activePlan?.routines[0]?.id ?? null
  );
  const [guideExercise, setGuideExercise] = useState<Exercise | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const [libQuery, setLibQuery] = useState('');
  const [libModality, setLibModality] = useState<'all' | ExerciseModality>('all');

  const filteredLibrary = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((ex) => {
      if (libModality !== 'all' && ex.modality !== libModality) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primary_muscle_group.toLowerCase().includes(q) ||
        MODALITY_LABELS[ex.modality].toLowerCase().includes(q) ||
        ex.secondary_muscle_groups.some((m) => m.toLowerCase().includes(q)) ||
        (ex.sanskrit_name?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [libQuery, libModality]);

  const toggleModality = (mod: ExerciseModality) => {
    setModalities((prev) =>
      prev.includes(mod) ? (prev.length > 1 ? prev.filter((m) => m !== mod) : prev) : [...prev, mod]
    );
  };

  const handleRegenerate = () => {
    onRegeneratePlan({ goal, daysPerWeek: days, modalities });
    setShowBuilder(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{activePlan?.title}</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">{activePlan?.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLibrary((v) => !v)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--accent)] hover:text-[var(--accent)] transition cursor-pointer shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5" />
            {showLibrary ? 'Hide Guides' : 'Visual Guide Library'}
          </button>
          <button
            type="button"
            onClick={() => setShowBuilder((v) => !v)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold hover:border-[var(--border-strong)] transition cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {showBuilder ? 'Hide Customizer' : 'Customize Split'}
          </button>
        </div>
      </div>

      {/* Searchable Visual Exercise Guide Library */}
      {showLibrary && (
        <section className="card p-5 space-y-4 animate-slide-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold">
                Exercise Visual Guide Library ({EXERCISE_LIBRARY.length})
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Tap any movement to open animated Start → Peak form cues, mistakes &amp; regressions
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={libQuery}
                onChange={(e) => setLibQuery(e.target.value)}
                placeholder="Search exercise or muscle…"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-8 pr-3 py-1.5 text-xs focus-ring"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setLibModality('all')}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                libModality === 'all'
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]'
                  : 'border-[var(--border)] text-[var(--ink-secondary)]'
              }`}
            >
              All
            </button>
            {ALL_MODALITIES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setLibModality(m)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  libModality === m
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-[var(--border)] text-[var(--ink-secondary)]'
                }`}
              >
                {MODALITY_LABELS[m]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {filteredLibrary.length === 0 ? (
              <div className="col-span-full rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--ink-muted)]">
                No exercises match “{libQuery}”. Try searching a muscle (e.g. chest, hips) or style (e.g. yoga, calisthenics).
              </div>
            ) : (
              filteredLibrary.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setGuideExercise(ex)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/40 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/30 p-3 text-left transition cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{ex.name}</div>
                    <div className="text-[10px] text-[var(--ink-muted)] truncate mt-0.5 capitalize">
                      {MODALITY_LABELS[ex.modality]} · {ex.primary_muscle_group.replace('_', ' ')}
                    </div>
                  </div>
                  <BookOpen className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                </button>
              ))
            )}
          </div>
        </section>
      )}

      {/* Interactive Hybrid Generator Panel */}
      {showBuilder && (
        <section className="card p-5 sm:p-6 space-y-5 animate-slide-up">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                Primary Goal
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(GOAL_LABELS) as FitnessGoal[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGoal(g)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                      goal === g
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-[var(--border)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {GOAL_LABELS[g]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                Training Days per Week
              </label>
              <div className="flex gap-2">
                {[2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays(d)}
                    className={`h-9 w-11 rounded-xl border text-sm font-semibold tabular-nums transition cursor-pointer ${
                      days === d
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]'
                        : 'border-[var(--border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
              Blend Modalities (Gym + Home + Calisthenics + Yoga)
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_MODALITIES.map((m) => {
                const selected = modalities.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleModality(m)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                      selected
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]'
                        : 'border-[var(--border)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {MODALITY_LABELS[m]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={handleRegenerate}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-5 py-2.5 text-sm font-semibold transition cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Regenerate Hybrid Blueprint
            </button>
          </div>
        </section>
      )}

      {/* Routines Accordion List */}
      <div className="space-y-3.5">
        {activePlan?.routines.map((routine) => {
          const isOpen = expandedRoutineId === routine.id;
          return (
            <div key={routine.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                <button
                  type="button"
                  onClick={() => setExpandedRoutineId(isOpen ? null : routine.id)}
                  className="flex items-center gap-3 text-left flex-1 min-w-[200px] cursor-pointer"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] font-display text-sm font-bold tabular-nums">
                    D{routine.day_order}
                  </div>
                  <div>
                    <div className="font-display text-sm sm:text-base font-bold">{routine.name}</div>
                    <div className="flex items-center gap-2.5 text-xs text-[var(--ink-muted)] mt-0.5">
                      <span>{routine.focus_tag}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3 w-3" /> {routine.target_duration_minutes}m
                      </span>
                      <span>·</span>
                      <span>{routine.blocks.length} blocks</span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartRoutine(routine)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ink)] text-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedRoutineId(isOpen ? null : routine.id)}
                    aria-label="Expand routine"
                    className="rounded-lg p-2 hover:bg-[var(--surface-subtle)] cursor-pointer"
                  >
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-[var(--ink-muted)]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[var(--ink-muted)]" />
                    )}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)]/40 p-4 sm:p-5 space-y-4">
                  {routine.blocks.map((block) => (
                    <div key={block.id} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--ink-secondary)]">
                          {block.title}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                          {block.block_type.replace('_', ' ')}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {block.exercises.map((re) => {
                          const ex = EXERCISE_MAP.get(re.exercise_id);
                          if (!ex) return null;
                          const targetLabel =
                            ex.tracking_type === 'weight_and_reps' || ex.tracking_type === 'bodyweight_and_reps'
                              ? `${re.target_sets} × ${re.target_reps_min}–${re.target_reps_max} reps`
                              : ex.tracking_type === 'duration_only'
                              ? `${re.target_sets} × ${re.target_duration_seconds}s hold`
                              : ex.tracking_type === 'breath_count'
                              ? `${re.target_sets} × ${re.target_breath_count} breaths`
                              : `${Math.round((re.target_duration_seconds ?? 1200) / 60)} min`;

                          return (
                            <div
                              key={re.id}
                              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-xs font-semibold">{ex.name}</div>
                                  {ex.sanskrit_name && (
                                    <div className="text-[10px] italic text-[var(--ink-muted)]">
                                      {ex.sanskrit_name}
                                    </div>
                                  )}
                                </div>
                                <span className="rounded-lg bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-ink)] tabular-nums shrink-0">
                                  {targetLabel}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                                    {MODALITY_LABELS[ex.modality]}
                                  </span>
                                  <span className="text-[10px] text-[var(--ink-muted)] capitalize">
                                    {ex.primary_muscle_group.replace('_', ' ')}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setGuideExercise(ex)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 text-[10px] font-semibold text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition cursor-pointer"
                                >
                                  <BookOpen className="h-3 w-3" />
                                  Visual Guide
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {guideExercise && (
        <ExerciseGuideModal exercise={guideExercise} onClose={() => setGuideExercise(null)} />
      )}
    </div>
  );
}
