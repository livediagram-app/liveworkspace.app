'use client';

// The two survey scales' answers (docs/specs/030-forms/forms.md "Question types"): NPS's eleven buttons, 0 to 10, and
// Agree or Disagree's five answers. Each fits its form's own width, not the screen's: one row while there is room, six
// to a row (NPS) or one under another (Agree or Disagree) on a phone. Shared by the form link's page, Preview and the
// builder, so it carries no editor code.
import { useId, useRef, type KeyboardEvent } from 'react';
import { NPS_MAX, NPS_SCORES, npsScoreOf, type PublicQuestion } from '@liveplanner/forms';
import { optionLook } from './question-answers';

type ScaleProps = {
  q: PublicQuestion;
  value: unknown;
  onChange: (value: unknown) => void;
  onBlur?: (() => void) | undefined;
  disabled: boolean;
  invalid: boolean;
  labelledBy: string;
  describedBy?: string | undefined;
};

// 0 to 10 as one radio group. 0 is an answer: `score` is null for none, never tested for truth.
export function NpsInput({
  q,
  value,
  onChange,
  onBlur,
  disabled,
  invalid,
  labelledBy,
  describedBy,
}: ScaleProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const score = npsScoreOf(value);
  const pick = (n: number) => {
    onChange(n);
    onBlur?.();
    refs.current[n]?.focus();
  };
  const onKey = (e: KeyboardEvent, n: number) => {
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowUp'
        ? Math.min(NPS_MAX, n + 1)
        : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
          ? Math.max(0, n - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? NPS_MAX
              : null;
    if (next === null) return;
    e.preventDefault();
    pick(next);
  };
  const { lowLabel: low, highLabel: high } = q;
  const nameOf = (n: number) => {
    const end = n === 0 ? low : n === NPS_MAX ? high : undefined;
    return `${n} of ${NPS_MAX}${end ? `, ${end}` : ''}`;
  };
  return (
    <div className="@container w-full">
      <div className="flex flex-col gap-2">
        <div
          role="radiogroup"
          aria-labelledby={labelledBy || undefined}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          aria-required={q.required || undefined}
          aria-disabled={disabled || undefined}
          className="grid grid-cols-6 gap-1.5 @md:grid-cols-11"
        >
          {NPS_SCORES.map((n) => {
            const picked = score === n;
            return (
              <button
                key={n}
                ref={(el) => {
                  refs.current[n] = el;
                }}
                type="button"
                role="radio"
                aria-checked={picked}
                aria-label={nameOf(n)}
                tabIndex={n === (score ?? 0) ? 0 : -1}
                disabled={disabled}
                onClick={() => pick(n)}
                onKeyDown={(e) => onKey(e, n)}
                className={`form-box flex h-11 min-w-0 items-center justify-center rounded-lg border text-[15px] font-semibold tabular-nums outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--form-accent)] focus-visible:ring-offset-1 enabled:cursor-pointer enabled:active:scale-95 disabled:opacity-60 motion-reduce:transition-none motion-reduce:enabled:active:scale-100 dark:focus-visible:ring-offset-slate-900 ${
                  picked
                    ? 'border-transparent bg-[var(--form-accent)] text-[var(--form-on-accent,white)]'
                    : `${invalid ? 'border-red-300 dark:border-red-500/50' : 'form-ink border-slate-300 dark:border-slate-600'} bg-white text-slate-700 enabled:hover:border-slate-400 enabled:hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:enabled:hover:border-slate-500 dark:enabled:hover:bg-slate-800`
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
        {/* The first and last buttons' names say these, so a screen reader is not told them twice. Six to a row, the
            ends are not under their buttons, so each label names its score. */}
        {low || high ? (
          <div
            aria-hidden
            className="flex justify-between gap-4 text-[13px] leading-snug text-slate-500 dark:text-slate-400"
          >
            <span className="min-w-0 break-words">
              {low ? (
                <>
                  <span className="@md:hidden">0: </span>
                  {low}
                </>
              ) : null}
            </span>
            <span className="min-w-0 break-words text-right">
              {high ? (
                <>
                  <span className="@md:hidden">{NPS_MAX}: </span>
                  {high}
                </>
              ) : null}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// Strongly Disagree to Strongly Agree, as native radio buttons: the browser's own arrow keys and names.
export function AgreeInput({
  q,
  value,
  onChange,
  onBlur,
  disabled,
  invalid,
  labelledBy,
  describedBy,
}: ScaleProps) {
  const name = useId();
  return (
    <div className="@container w-full">
      <div
        role="radiogroup"
        aria-labelledby={labelledBy || undefined}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-required={q.required || undefined}
        className="grid grid-cols-1 gap-2 @md:grid-cols-5"
      >
        {(q.options ?? []).map((o) => (
          <label
            key={o}
            className={`${optionLook(value === o, invalid, disabled)} @md:flex-col @md:justify-start @md:gap-2 @md:px-1.5 @md:py-3 @md:text-center @md:text-[13px] @md:leading-snug`}
          >
            <input
              type="radio"
              name={name}
              className="h-[18px] w-[18px] shrink-0 cursor-pointer accent-[var(--form-accent)]"
              checked={value === o}
              disabled={disabled}
              onChange={() => {
                onChange(o);
                onBlur?.();
              }}
            />
            <span className="min-w-0">{o}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
