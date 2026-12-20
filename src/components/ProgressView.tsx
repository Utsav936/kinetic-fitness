import { useState } from 'react';
import { Calendar, Plus, Trophy, TrendingDown, TrendingUp } from 'lucide-react';
import { generateId } from '../lib/crypto';
import { evaluateReadiness, todayIsoDate } from '../lib/planEngine';
import type { BodyMetricLog, UserVaultData } from '../types/schema';

interface ProgressViewProps {
  vault: UserVaultData;
  onLogBodyMetric: (entry: BodyMetricLog) => void;
}

function SimpleLineChart({
  data,
  color,
  unit,
}: {
  data: Array<{ label: string; value: number }>;
  color: string;
  unit: string;
}) {
  if (data.length === 0) {
    return (
      <div className="h-36 flex items-center justify-center text-xs text-[var(--ink-muted)]">
        Log at least 2 entries to see trend line
      </div>
    );
  }
  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const w = 360;
  const h = 120;
  const padX = 20;
  const padY = 16;

  const points = data.map((d, i) => {
    const x =
      data.length === 1
        ? w / 2
        : padX + (i / (data.length - 1)) * (w - padX * 2);
    const y = padY + (1 - (d.value - min) / range) * (h - padY * 2);
    return { x, y, ...d };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible">
        <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="var(--border)" strokeWidth="1" />
        <line x1={padX} y1={padY} x2={w - padX} y2={padY} stroke="var(--border)" strokeDasharray="3 4" strokeWidth="1" />
        {data.length > 1 && (
          <polyline
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        )}
        {points.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="4" fill="var(--surface)" stroke={color} strokeWidth="2.5" />
            <text
              x={p.x}
              y={p.y - 10}
              textAnchor="middle"
              fill="var(--ink-secondary)"
              fontSize="10"
              fontWeight="600"
            >
              {p.value}
              {unit}
            </text>
          </g>
        ))}
      </svg>
      <div className="flex justify-between px-3 text-[10px] text-[var(--ink-muted)] mt-1 tabular-nums">
        <span>{data[0].label}</span>
        {data.length > 1 && <span>{data[data.length - 1].label}</span>}
      </div>
    </div>
  );
}

export function ProgressView({ vault, onLogBodyMetric }: ProgressViewProps) {
  const latest = vault.bodyMetricLogs[vault.bodyMetricLogs.length - 1];
  const [weight, setWeight] = useState(latest?.weight_kg ?? vault.profile.current_weight_kg);
  const [bodyFat, setBodyFat] = useState(latest?.body_fat_percentage ? String(latest.body_fat_percentage) : '');
  const [waist, setWaist] = useState(latest?.waist_circumference_cm ? String(latest.waist_circumference_cm) : '');
  const [savedMsg, setSavedMsg] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onLogBodyMetric({
      id: generateId(),
      user_id: vault.profile.user_id,
      logged_date: todayIsoDate(),
      weight_kg: Number(weight),
      body_fat_percentage: bodyFat ? Number(bodyFat) : undefined,
      waist_circumference_cm: waist ? Number(waist) : undefined,
    });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2000);
  };

  const weightChartData = vault.bodyMetricLogs.slice(-8).map((b) => ({
    label: b.logged_date.slice(5),
    value: b.weight_kg,
  }));

  const readinessChartData = Object.values(vault.readinessLogs)
    .sort((a, b) => a.log_date.localeCompare(b.log_date))
    .slice(-8)
    .map((r) => ({
      label: r.log_date.slice(5),
      value: evaluateReadiness(r).score,
    }));

  const delta =
    vault.bodyMetricLogs.length >= 2
      ? vault.bodyMetricLogs[vault.bodyMetricLogs.length - 1].weight_kg - vault.bodyMetricLogs[0].weight_kg
      : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Progress &amp; Analytics</h1>
        <p className="text-xs text-[var(--ink-muted)] mt-0.5">
          Body composition trends, recovery history, and verified Personal Records
        </p>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-sm font-bold">Body Weight Trend</h3>
              <p className="text-[11px] text-[var(--ink-muted)]">Target {vault.profile.target_weight_kg} kg</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-semibold tabular-nums">
              {delta <= 0 ? (
                <TrendingDown className="h-3.5 w-3.5 text-[var(--accent)]" />
              ) : (
                <TrendingUp className="h-3.5 w-3.5 text-[var(--amber)]" />
              )}
              {delta > 0 ? '+' : ''}
              {delta.toFixed(1)} kg
            </span>
          </div>
          <SimpleLineChart data={weightChartData} color="var(--accent)" unit="kg" />
        </section>

        <section className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-display text-sm font-bold">Readiness Score Trend</h3>
              <p className="text-[11px] text-[var(--ink-muted)]">Based on sleep, soreness, stress &amp; energy</p>
            </div>
            <span className="text-[11px] font-semibold text-[var(--ink-muted)] tabular-nums">
              {readinessChartData.length} check-ins
            </span>
          </div>
          <SimpleLineChart data={readinessChartData} color="#0284c7" unit="%" />
        </section>
      </div>

      {/* Log Body Metrics + Personal Records */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleSave} className="lg:col-span-5 card p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold">Log Today’s Metrics</h3>
            <p className="text-xs text-[var(--ink-muted)]">Encrypted immediately in your vault</p>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-[var(--ink-muted)] mb-1">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                required
                value={weight}
                onChange={(e) => setWeight(Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--ink-muted)] mb-1">Body Fat %</label>
              <input
                type="number"
                step="0.1"
                placeholder="—"
                value={bodyFat}
                onChange={(e) => setBodyFat(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--ink-muted)] mb-1">Waist (cm)</label>
              <input
                type="number"
                step="0.1"
                placeholder="—"
                value={waist}
                onChange={(e) => setWaist(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums focus-ring"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white py-2.5 text-sm font-semibold transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {savedMsg ? 'Saved!' : 'Save Measurement'}
          </button>
        </form>

        <section className="lg:col-span-7 card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Trophy className="h-4.5 w-4.5 text-[var(--amber)]" />
            <h3 className="font-display text-base font-bold">Personal Records</h3>
          </div>

          {vault.personalRecords.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--ink-muted)]">
              Complete your first workout session to automatically unlock estimated 1RM, max rep, and longest hold PRs.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {vault.personalRecords.map((pr) => {
                const valueLabel =
                  pr.record_type === 'estimated_1rm'
                    ? `${pr.record_value} kg (e1RM)`
                    : pr.record_type === 'max_reps'
                    ? `${pr.record_value} reps`
                    : `${pr.record_value}s hold`;
                return (
                  <div
                    key={pr.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{pr.exercise_name}</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">
                        {new Date(pr.achieved_at).toLocaleDateString()}
                      </div>
                    </div>
                    <span className="rounded-lg bg-[var(--amber-soft)] px-2 py-1 text-[11px] font-bold text-[var(--amber)] tabular-nums shrink-0">
                      {valueLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Session History */}
      <section className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="font-display text-base font-bold">Workout History</h3>
        </div>
        {vault.workoutSessions.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">No completed sessions yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {[...vault.workoutSessions].reverse().map((s) => (
              <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{s.routine_name}</div>
                  <div className="text-xs text-[var(--ink-muted)] tabular-nums">
                    {new Date(s.ended_at).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {s.duration_minutes} min · {s.sets.length} sets logged
                  </div>
                </div>
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ink)] tabular-nums">
                  RPE {s.session_rating_rpe}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
