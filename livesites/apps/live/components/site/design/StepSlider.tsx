'use client';
// A size picked from named steps, as a slider (Thomas, 2026-12-20: "always use sliders for things like that which
// involve a size"; site-editor.md "Right panel"): it snaps to the steps, which stay the stored values, and its Field
// reads out the step's name and its size at the breakpoint shown in the label row. Arrow keys, Home and End step
// through them; each step is one change (one undo). Tick marks under the track show how many steps there are.
import type { Readout } from './fields';

export type Step<T> = { value: T; label: string; detail?: string };

function stepAt<T>(steps: readonly Step<T>[], value: T): number {
  return Math.max(
    0,
    steps.findIndex((s) => s.value === value),
  );
}

/** The step a value is at, for its Field's label row. */
export function stepReadout<T>(steps: readonly Step<T>[], value: T): Readout {
  const step = steps[stepAt(steps, value)]!;
  return { name: step.label, detail: step.detail };
}

export function StepSlider<T extends string | number>({
  label,
  value,
  steps,
  onChange,
}: {
  label: string;
  value: T;
  steps: readonly Step<T>[];
  onChange: (v: T) => void;
}) {
  const at = stepAt(steps, value);
  const step = steps[at]!;
  const last = steps.length - 1;
  return (
    <div data-step-slider={label} className="relative flex h-8 items-center">
      {/* The steps, as ticks along the track; the one reached and those before it in the fill's colour. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-2 top-1/2 flex justify-between"
      >
        {steps.map((s, i) => (
          <span
            key={String(s.value)}
            className={`mt-[9px] h-1 w-px ${i <= at ? 'bg-brand-500 dark:bg-brand-400' : 'bg-slate-300 dark:bg-slate-600'}`}
          />
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={last}
        step={1}
        value={at}
        aria-label={label}
        aria-valuetext={step.detail ? `${step.label}, ${step.detail}` : step.label}
        onChange={(e) => {
          const next = steps[Number(e.currentTarget.value)];
          if (next) onChange(next.value);
        }}
        style={{
          background: `linear-gradient(to right, var(--ls-fill) ${(at / Math.max(1, last)) * 100}%, var(--ls-track) 0)`,
        }}
        className="touch-target-y relative h-1.5 w-full cursor-pointer appearance-none rounded-full [--ls-fill:var(--color-brand-600)] [--ls-track:var(--color-slate-200)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500 dark:[--ls-fill:var(--color-brand-400)] dark:[--ls-track:var(--color-slate-700)] [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-brand-600 [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-brand-600 [&::-webkit-slider-thumb]:shadow-[0_1px_3px_rgba(15,23,42,0.35)] [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-micro hover:[&::-webkit-slider-thumb]:scale-110 dark:[&::-webkit-slider-thumb]:border-slate-900 dark:[&::-webkit-slider-thumb]:bg-brand-400"
      />
    </div>
  );
}
