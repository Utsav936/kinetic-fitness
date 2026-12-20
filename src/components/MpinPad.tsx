import { useEffect } from 'react';
import { Delete } from 'lucide-react';

interface MpinPadProps {
  value: string;
  length: 4 | 6;
  onChange: (next: string) => void;
  onComplete?: (pin: string) => void;
  disabled?: boolean;
  error?: boolean;
  masked?: boolean;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

export function MpinPad({
  value,
  length,
  onChange,
  onComplete,
  disabled = false,
  error = false,
  masked = true,
}: MpinPadProps) {
  const pushDigit = (digit: string) => {
    if (disabled || value.length >= length) return;
    const next = value + digit;
    onChange(next);
    if (next.length === length && onComplete) {
      // Slight delay for crisp dot-fill animation
      setTimeout(() => onComplete(next), 90);
    }
  };

  const popDigit = () => {
    if (disabled || value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  // Support physical keyboard input for desktop convenience
  useEffect(() => {
    if (disabled) return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        popDigit();
      } else if (e.key === 'Escape') {
        onChange('');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  return (
    <div className="flex flex-col items-center gap-7 select-none">
      {/* PIN dots */}
      <div
        className={`flex items-center justify-center gap-3.5 ${error ? 'animate-shake' : ''}`}
        aria-label={`Entered ${value.length} of ${length} digits`}
      >
        {Array.from({ length }).map((_, idx) => {
          const filled = idx < value.length;
          return (
            <div
              key={idx}
              className={`flex items-center justify-center transition-all duration-150 ${
                masked ? 'h-4 w-4 rounded-full' : 'h-11 w-9 rounded-xl border text-lg font-semibold tabular-nums'
              } ${
                error
                  ? 'border-[var(--danger)] bg-[var(--danger)]/15'
                  : filled
                  ? masked
                    ? 'scale-110 bg-[var(--ink)] animate-pin-pop'
                    : 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                  : masked
                  ? 'border-2 border-[var(--border-strong)] bg-transparent'
                  : 'border-[var(--border)] bg-[var(--surface-subtle)]'
              }`}
            >
              {!masked && filled ? value[idx] : null}
            </div>
          );
        })}
      </div>

      {/* Numeric keypad */}
      <div className="grid grid-cols-3 gap-3 w-full max-w-[270px]">
        {KEYS.map((key, idx) => {
          if (key === '') {
            return <div key={`empty-${idx}`} />;
          }
          if (key === 'del') {
            return (
              <button
                key="del"
                type="button"
                disabled={disabled || value.length === 0}
                onClick={popDigit}
                aria-label="Delete digit"
                className="flex h-15 items-center justify-center rounded-2xl text-[var(--ink-secondary)] transition hover:bg-[var(--surface-subtle)] active:scale-95 disabled:opacity-30 focus-ring cursor-pointer"
              >
                <Delete className="h-5 w-5" />
              </button>
            );
          }
          return (
            <button
              key={key}
              type="button"
              disabled={disabled || value.length >= length}
              onClick={() => pushDigit(key)}
              className="flex h-15 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-xl font-semibold text-[var(--ink)] tabular-nums shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)] active:scale-95 disabled:opacity-40 focus-ring cursor-pointer"
            >
              {key}
            </button>
          );
        })}
      </div>
    </div>
  );
}
