import { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { getExerciseGuide } from '../data/exerciseGuides';
import type { Exercise } from '../types/schema';
import { MODALITY_LABELS } from '../types/schema';
import { ExerciseVisualDiagram } from './ExerciseVisualDiagram';

interface ExerciseGuideModalProps {
  exercise: Exercise;
  onClose: () => void;
}

export function ExerciseGuideModal({ exercise, onClose }: ExerciseGuideModalProps) {
  const guide = getExerciseGuide(exercise.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Visual guide for ${exercise.name}`}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="card w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden animate-slide-up shadow-[0_24px_60px_rgba(0,0,0,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-ink)]">
                {MODALITY_LABELS[exercise.modality]}
              </span>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)] capitalize">
                {exercise.primary_muscle_group.replace('_', ' ')}
              </span>
            </div>
            <h3 className="font-display text-lg font-bold tracking-tight mt-1.5">
              {exercise.name}
            </h3>
            {exercise.sanskrit_name && (
              <p className="text-xs italic text-[var(--ink-muted)]">{exercise.sanskrit_name}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close visual guide"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-[var(--surface-subtle)] text-[var(--ink-secondary)] cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scroll Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Interactive Animated Diagram */}
          <ExerciseVisualDiagram
            archetype={guide.archetype}
            startLabel={guide.startLabel}
            peakLabel={guide.peakLabel}
          />

          {/* Quick Breathing & Tempo Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 flex items-start gap-2">
              <Wind className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                  Breathing
                </div>
                <div className="text-xs font-medium text-[var(--ink-secondary)] mt-0.5">
                  {guide.breathing}
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 flex items-start gap-2">
              <Clock className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                  Tempo / Cadence
                </div>
                <div className="text-xs font-medium text-[var(--ink-secondary)] mt-0.5">
                  {guide.tempoHint}
                </div>
              </div>
            </div>
          </div>

          {/* Step-by-Step Setup */}
          <div>
            <h4 className="text-xs font-bold text-[var(--ink)] mb-1">How to perform</h4>
            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              {exercise.instructions}
            </p>
          </div>

          {/* Key Coaching Cues */}
          <div className="rounded-xl bg-[var(--accent-soft)]/50 border border-[var(--accent)]/20 p-3.5 space-y-2">
            <h4 className="text-xs font-bold text-[var(--accent-ink)]">Key form cues</h4>
            <ul className="space-y-1.5">
              {exercise.cues.map((cue) => (
                <li key={cue} className="flex items-start gap-2 text-xs text-[var(--ink-secondary)]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                  <span>{cue}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Common Mistakes */}
          <div className="rounded-xl bg-[var(--amber-soft)]/60 border border-[var(--amber)]/25 p-3.5 space-y-1.5">
            <h4 className="text-xs font-bold text-[var(--amber)] flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              Avoid these mistakes
            </h4>
            <ul className="space-y-1">
              {guide.mistakes.map((m) => (
                <li key={m} className="text-xs text-[var(--ink-secondary)]">
                  • {m}
                </li>
              ))}
            </ul>
          </div>

          {/* Beginner Modification */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/60 p-3.5 flex items-start gap-2.5">
            <Sparkles className="h-4 w-4 text-[var(--ink-secondary)] shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-bold text-[var(--ink)]">
                New to this exercise?
              </div>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{guide.regression}</p>
            </div>
          </div>

          {/* Equipment & Secondary Muscles */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)] pt-1">
            <span>
              Equipment:{' '}
              <strong className="text-[var(--ink-secondary)] capitalize">
                {exercise.equipment_required.length > 0
                  ? exercise.equipment_required.join(', ').replaceAll('_', ' ')
                  : 'None (bodyweight)'}
              </strong>
            </span>
            {exercise.secondary_muscle_groups.length > 0 && (
              <span className="capitalize">
                Also trains: {exercise.secondary_muscle_groups.join(', ').replaceAll('_', ' ')}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
