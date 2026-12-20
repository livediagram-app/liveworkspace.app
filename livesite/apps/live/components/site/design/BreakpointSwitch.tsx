'use client';
// The Design panel's Desktop / Tablet / Phone switch (site-editor.md "Design panel"): which breakpoint an edit writes
// to, a dot on one that holds overrides for the selection.
import type { Breakpoint, OverrideBreakpoint } from '@livesite/design/site';

const OPTIONS: { value: Breakpoint; label: string }[] = [
  { value: 'desktop', label: 'Desktop' },
  { value: 'tablet', label: 'Tablet' },
  { value: 'phone', label: 'Phone' },
];

export function BreakpointSwitch({
  value,
  dots,
  onChange,
}: {
  value: Breakpoint;
  dots: Record<OverrideBreakpoint, boolean>;
  onChange: (b: Breakpoint) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Edit At"
      className="flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800"
    >
      {OPTIONS.map((o) => {
        const on = o.value === value;
        const dot = o.value !== 'desktop' && dots[o.value];
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`touch-target-y relative flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded text-xs font-medium transition-colors duration-micro ${
              on
                ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-200'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {o.label}
            {dot ? (
              <span
                role="img"
                className="h-1.5 w-1.5 rounded-full bg-cyan-600"
                aria-label="Has its own settings"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
