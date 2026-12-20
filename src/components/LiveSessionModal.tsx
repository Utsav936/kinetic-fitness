import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BookOpen,
  Check,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Trophy,
  Wind,
  X,
} from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import { generateId } from '../lib/crypto';
import { ExerciseGuideModal } from './ExerciseGuideModal';
import type {
  Exercise,
  PersonalRecord,
  RoutineExercise,
  SetLog,
  WorkoutRoutine,
  WorkoutSession,
} from '../types/schema';
import { MODALITY_LABELS } from '../types/schema';

interface LiveSessionModalProps {
  routine: WorkoutRoutine;
  userId: string;
  existingPRs: PersonalRecord[];
  onComplete: (session: WorkoutSession, newPRs: PersonalRecord[]) => void;
  onCancel: () => void;
}

interface EditableSet {
  key: string;
  exercise_id: string;
  set_number: number;
  weight_kg: string;
  reps: string;
  duration_seconds: string;
  completed: boolean;
}

export function LiveSessionModal({
  routine,
  userId,
  existingPRs,
  onComplete,
  onCancel,
}: LiveSessionModalProps) {
  const [startedAt] = useState(() => new Date().toISOString());
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restRemaining, setRestRemaining] = useState<number | null>(null);
  const [holdTimerKey, setHoldTimerKey] = useState<string | null>(null);
  const [holdRemaining, setHoldRemaining] = useState(0);
  const [sessionRpe, setSessionRpe] = useState(7.5);
  const [perceivedEnergy, setPerceivedEnergy] = useState(4);
  const [notes, setNotes] = useState('');
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [guideExercise, setGuideExercise] = useState<Exercise | null>(null);

  // Initialize editable sets across all blocks
  const initialSets = useMemo<EditableSet[]>(() => {
    const list: EditableSet[] = [];
    for (const block of routine.blocks) {
      for (const re of block.exercises) {
        const ex = EXERCISE_MAP.get(re.exercise_id);
        for (let s = 1; s <= re.target_sets; s++) {
          list.push({
            key: `${re.id}-${s}`,
            exercise_id: re.exercise_id,
            set_number: s,
            weight_kg: ex?.tracking_type === 'weight_and_reps' ? '20' : '',
            reps:
              ex?.tracking_type === 'weight_and_reps' || ex?.tracking_type === 'bodyweight_and_reps'
                ? String(re.target_reps_min ?? 10)
                : ex?.tracking_type === 'breath_count'
                ? String(re.target_breath_count ?? 6)
                : '',
            duration_seconds:
              ex?.tracking_type === 'duration_only' || ex?.tracking_type === 'duration_and_distance'
                ? String(re.target_duration_seconds ?? 45)
                : '',
            completed: false,
          });
        }
      }
    }
    return list;
  }, [routine]);

  const [sets, setSets] = useState<EditableSet[]>(initialSets);

  // Session stopwatch
  useEffect(() => {
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Rest timer countdown
  useEffect(() => {
    if (restRemaining === null || restRemaining <= 0) return;
    const id = window.setInterval(() => {
      setRestRemaining((r) => (r !== null && r > 1 ? r - 1 : null));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRemaining]);

  // Isometric hold / yoga pose timer
  useEffect(() => {
    if (!holdTimerKey || holdRemaining <= 0) return;
    const id = window.setInterval(() => {
      setHoldRemaining((r) => {
        if (r <= 1) {
          setSets((prev) =>
            prev.map((s) => (s.key === holdTimerKey ? { ...s, completed: true } : s))
          );
          setHoldTimerKey(null);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [holdTimerKey, holdRemaining]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const completedCount = sets.filter((s) => s.completed).length;
  const progressPct = Math.round((completedCount / Math.max(1, sets.length)) * 100);

  const toggleSetComplete = (setKey: string, restSec: number) => {
    setSets((prev) =>
      prev.map((s) => {
        if (s.key !== setKey) return s;
        const nextDone = !s.completed;
        if (nextDone && restSec > 0) {
          setRestRemaining(restSec);
        }
        return { ...s, completed: nextDone };
      })
    );
  };

  const updateSetField = (setKey: string, field: 'weight_kg' | 'reps' | 'duration_seconds', val: string) => {
    setSets((prev) => prev.map((s) => (s.key === setKey ? { ...s, [field]: val } : s)));
  };

  const handleFinishSession = () => {
    const sessionId = generateId();
    const endedAt = new Date().toISOString();
    const loggedSets: SetLog[] = sets
      .filter((s) => s.completed)
      .map((s) => {
        const ex = EXERCISE_MAP.get(s.exercise_id);
        return {
          id: generateId(),
          session_id: sessionId,
          exercise_id: s.exercise_id,
          set_number: s.set_number,
          set_type: ex?.tracking_type === 'duration_only' ? 'hold' : 'working',
          reps_completed: s.reps ? Number(s.reps) : undefined,
          weight_kg: s.weight_kg ? Number(s.weight_kg) : undefined,
          duration_seconds: s.duration_seconds ? Number(s.duration_seconds) : undefined,
          rpe_actual: sessionRpe,
          is_completed: true,
          created_at: endedAt,
        };
      });

    // Detect new Personal Records automatically
    const prMap = new Map<string, PersonalRecord>();
    for (const pr of existingPRs) {
      prMap.set(`${pr.exercise_id}:${pr.record_type}`, pr);
    }
    const newPRs: PersonalRecord[] = [];

    for (const log of loggedSets) {
      const ex = EXERCISE_MAP.get(log.exercise_id);
      if (!ex) continue;

      if (ex.tracking_type === 'weight_and_reps' && log.weight_kg && log.reps_completed) {
        // Epley estimated 1RM formula
        const est1RM = Math.round(log.weight_kg * (1 + log.reps_completed / 30) * 10) / 10;
        const key = `${log.exercise_id}:estimated_1rm`;
        const current = prMap.get(key);
        if (!current || est1RM > current.record_value) {
          const nextPR: PersonalRecord = {
            id: current?.id ?? generateId(),
            user_id: userId,
            exercise_id: log.exercise_id,
            exercise_name: ex.name,
            record_type: 'estimated_1rm',
            record_value: est1RM,
            achieved_at: endedAt,
            set_log_id: log.id,
          };
          prMap.set(key, nextPR);
          newPRs.push(nextPR);
        }
      } else if (ex.tracking_type === 'bodyweight_and_reps' && log.reps_completed) {
        const key = `${log.exercise_id}:max_reps`;
        const current = prMap.get(key);
        if (!current || log.reps_completed > current.record_value) {
          const nextPR: PersonalRecord = {
            id: current?.id ?? generateId(),
            user_id: userId,
            exercise_id: log.exercise_id,
            exercise_name: ex.name,
            record_type: 'max_reps',
            record_value: log.reps_completed,
            achieved_at: endedAt,
            set_log_id: log.id,
          };
          prMap.set(key, nextPR);
          newPRs.push(nextPR);
        }
      } else if (ex.tracking_type === 'duration_only' && log.duration_seconds) {
        const key = `${log.exercise_id}:longest_hold_seconds`;
        const current = prMap.get(key);
        if (!current || log.duration_seconds > current.record_value) {
          const nextPR: PersonalRecord = {
            id: current?.id ?? generateId(),
            user_id: userId,
            exercise_id: log.exercise_id,
            exercise_name: ex.name,
            record_type: 'longest_hold_seconds',
            record_value: log.duration_seconds,
            achieved_at: endedAt,
            set_log_id: log.id,
          };
          prMap.set(key, nextPR);
          newPRs.push(nextPR);
        }
      }
    }

    if (newPRs.length > 0) {
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
    }

    const session: WorkoutSession = {
      id: sessionId,
      user_id: userId,
      routine_id: routine.id,
      routine_name: routine.name,
      started_at: startedAt,
      ended_at: endedAt,
      duration_minutes: Math.max(1, Math.round(elapsedSec / 60)),
      session_rating_rpe: sessionRpe,
      perceived_energy: perceivedEnergy,
      notes: notes.trim() || undefined,
      sets: loggedSets,
    };

    onComplete(session, newPRs);
  };

  const renderExerciseSets = (re: RoutineExercise) => {
    const ex = EXERCISE_MAP.get(re.exercise_id);
    if (!ex) return null;
    const exSets = sets.filter((s) => s.key.startsWith(`${re.id}-`));

    return (
      <div key={re.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold">{ex.name}</h4>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                {MODALITY_LABELS[ex.modality]}
              </span>
            </div>
            {ex.sanskrit_name && (
              <p className="text-[11px] italic text-[var(--ink-muted)] mt-0.5">{ex.sanskrit_name}</p>
            )}
            <p className="text-[11px] text-[var(--ink-muted)] mt-1">{ex.cues[0]}</p>
          </div>
          <button
            type="button"
            onClick={() => setGuideExercise(ex)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/70 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition shrink-0 cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Guide
          </button>
        </div>

        <div className="space-y-2">
          {exSets.map((s) => {
            const isHolding = holdTimerKey === s.key;
            return (
              <div
                key={s.key}
                className={`flex flex-wrap items-center gap-2.5 rounded-xl px-3 py-2 border transition ${
                  s.completed
                    ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/50'
                    : 'border-[var(--border)] bg-[var(--surface-subtle)]/50'
                }`}
              >
                <span className="w-7 text-xs font-bold text-[var(--ink-muted)] tabular-nums">
                  #{s.set_number}
                </span>

                {ex.tracking_type === 'weight_and_reps' && (
                  <>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={s.weight_kg}
                        onChange={(e) => updateSetField(s.key, 'weight_kg', e.target.value)}
                        className="w-16 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold tabular-nums text-center focus-ring"
                      />
                      <span className="text-[11px] text-[var(--ink-muted)]">kg</span>
                    </div>
                    <span className="text-xs text-[var(--ink-muted)]">×</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={s.reps}
                        onChange={(e) => updateSetField(s.key, 'reps', e.target.value)}
                        className="w-14 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold tabular-nums text-center focus-ring"
                      />
                      <span className="text-[11px] text-[var(--ink-muted)]">reps</span>
                    </div>
                  </>
                )}

                {ex.tracking_type === 'bodyweight_and_reps' && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[var(--ink-muted)]">BW ×</span>
                    <input
                      type="number"
                      value={s.reps}
                      onChange={(e) => updateSetField(s.key, 'reps', e.target.value)}
                      className="w-16 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold tabular-nums text-center focus-ring"
                    />
                    <span className="text-[11px] text-[var(--ink-muted)]">reps</span>
                  </div>
                )}

                {(ex.tracking_type === 'duration_only' || ex.tracking_type === 'duration_and_distance') && (
                  <div className="flex items-center gap-2">
                    <Timer className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                    <input
                      type="number"
                      value={s.duration_seconds}
                      onChange={(e) => updateSetField(s.key, 'duration_seconds', e.target.value)}
                      className="w-16 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold tabular-nums text-center focus-ring"
                    />
                    <span className="text-[11px] text-[var(--ink-muted)]">sec</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (isHolding) {
                          setHoldTimerKey(null);
                        } else {
                          setHoldTimerKey(s.key);
                          setHoldRemaining(Math.max(5, Number(s.duration_seconds) || 40));
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--ink)] text-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                    >
                      {isHolding ? (
                        <>
                          <Pause className="h-3 w-3" /> {holdRemaining}s
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" /> Start
                        </>
                      )}
                    </button>
                  </div>
                )}

                {ex.tracking_type === 'breath_count' && (
                  <div className="flex items-center gap-1.5">
                    <Wind className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <input
                      type="number"
                      value={s.reps}
                      onChange={(e) => updateSetField(s.key, 'reps', e.target.value)}
                      className="w-14 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold tabular-nums text-center focus-ring"
                    />
                    <span className="text-[11px] text-[var(--ink-muted)]">slow breaths</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => toggleSetComplete(s.key, re.rest_seconds)}
                  aria-label="Toggle set completion"
                  className={`ml-auto flex h-8 w-8 items-center justify-center rounded-lg transition cursor-pointer ${
                    s.completed
                      ? 'bg-[var(--accent)] text-white'
                      : 'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--accent)]'
                  }`}
                >
                  <Check className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      style={{ backgroundColor: 'var(--bg)' }}
      className="fixed inset-0 z-50 flex flex-col bg-[#f6f7f9] dark:bg-[#0c0e12]"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close session"
            className="rounded-lg p-1.5 hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold truncate">{routine.name}</h2>
            <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> {formatTime(elapsedSec)}
              </span>
              <span>
                {completedCount}/{sets.length} sets ({progressPct}%)
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowFinishConfirm(true)}
          className="rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0"
        >
          Finish
        </button>
      </header>

      {/* Progress Strip */}
      <div className="h-1 w-full bg-[var(--surface-subtle)]">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Rest Timer Banner */}
      {restRemaining !== null && (
        <div className="flex items-center justify-between bg-[#111318] text-white px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2 tabular-nums">
            <Timer className="h-4 w-4 text-emerald-400" />
            Rest timer: <strong className="text-emerald-300">{formatTime(restRemaining)}</strong>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRestRemaining((r) => (r ?? 0) + 30)}
              className="text-zinc-300 hover:text-white cursor-pointer"
            >
              +30s
            </button>
            <button
              type="button"
              onClick={() => setRestRemaining(null)}
              className="inline-flex items-center gap-1 text-zinc-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" /> Skip
            </button>
          </div>
        </div>
      )}

      {/* Blocks Scroll Body */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="mx-auto max-w-2xl space-y-6 pb-16">
          {routine.blocks.map((block) => (
            <div key={block.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold tracking-tight">{block.title}</h3>
                <span className="rounded-full bg-[var(--surface-subtle)] border border-[var(--border)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                  {block.block_type.replace('_', ' ')}
                </span>
              </div>
              {block.exercises.map(renderExerciseSets)}
            </div>
          ))}
        </div>
      </div>

      {/* Finish Session Sheet */}
      {showFinishConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
          <div className="card w-full max-w-sm p-6 space-y-4 animate-slide-up">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold">Log Completed Session</h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  {completedCount} sets · {formatTime(elapsedSec)} elapsed
                </p>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium">Session Effort (RPE)</span>
                <span className="font-bold tabular-nums">{sessionRpe} / 10</span>
              </div>
              <input
                type="range"
                min={3}
                max={10}
                step={0.5}
                value={sessionRpe}
                onChange={(e) => setSessionRpe(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Post-workout Energy</span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPerceivedEnergy(n)}
                    className={`h-7 w-7 rounded-lg font-semibold tabular-nums cursor-pointer ${
                      perceivedEnergy === n
                        ? 'bg-[var(--ink)] text-[var(--surface)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Quick reflection or form notes (optional)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs focus-ring"
            />

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowFinishConfirm(false)}
                className="flex-1 rounded-xl border border-[var(--border)] py-2.5 text-sm font-medium cursor-pointer"
              >
                Keep Going
              </button>
              <button
                type="button"
                onClick={handleFinishSession}
                className="flex-1 rounded-xl bg-[var(--accent)] text-white py-2.5 text-sm font-semibold hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Save to Vault
              </button>
            </div>
          </div>
        </div>
      )}

      {guideExercise && (
        <ExerciseGuideModal exercise={guideExercise} onClose={() => setGuideExercise(null)} />
      )}
    </div>
  );
}
