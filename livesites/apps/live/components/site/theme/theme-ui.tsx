'use client';
// Theme Studio's small shared controls: the Keep While Shuffling chips (the panel's and the Remix screen's), a slider
// that commits once on release, and an on/off switch.
import { useState } from 'react';
import { SHUFFLE_KEEP_LABELS } from '@livesites/design/site';
import { HoverCard } from '@livesites/ui';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';

const KEEP_HINTS: Record<string, string> = {
  type: 'Keep the heading and body faces as they are',
  colours: 'Keep the palette as it is',
  shape: 'Keep the corners and motion as they are',
  layout:
    'Keep each section in its layout; unpressed, Shuffle moves sections to other layouts of their kind',
};

/** Type, Colours, Shape and Layout, each pressed to keep that part. Remembered in this browser. */
export function KeepChips() {
  const keep = useSiteEditor((s) => s.keep);
  return (
    <div role="group" aria-label="Keep While Shuffling">
      <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        Keep While Shuffling
      </p>
      <div className="flex flex-wrap gap-1.5">
        {SHUFFLE_KEEP_LABELS.map(({ id, label }) => {
          const on = keep[id] === true;
          return (
            <HoverCard key={id} title={`Keep ${label}`} description={KEEP_HINTS[id] ?? ''}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setSiteEditor({ keep: { ...keep, [id]: !on } })}
                className={`min-h-11 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors md:min-h-8 ${
                  on
                    ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-950 dark:text-brand-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span className="text-optical-line">{label}</span>
              </button>
            </HoverCard>
          );
        })}
      </div>
    </div>
  );
}

/** A labelled slider: follows the pointer locally and commits once, on release, so a drag is one undo step. */
export function CommitSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onCommit: (v: number) => void;
}) {
  // The value while dragging; null at rest, so the slider shows the theme's own value (an undo moves it too).
  const [dragging, setDragging] = useState<number | null>(null);
  const local = dragging ?? value;
  const commit = () => {
    if (dragging === null) return;
    setDragging(null);
    if (dragging !== value) onCommit(dragging);
  };
  return (
    <label className="block">
      <span className="mb-1 flex items-baseline justify-between text-xs text-slate-600 dark:text-slate-300">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-slate-500 dark:text-slate-400">{format(local)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={local}
        aria-valuetext={format(local)}
        onChange={(e) => setDragging(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="h-11 w-full cursor-pointer accent-brand-600 md:h-6"
      />
    </label>
  );
}

/** An on/off switch with its label. */
export function Switch({
  label,
  description,
  on,
  onChange,
}: {
  label: string;
  description: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <HoverCard title={label} description={description} block>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md text-left text-xs font-medium text-slate-600 md:min-h-8 dark:text-slate-300"
      >
        {label}
        <span
          aria-hidden
          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
            on ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-600'
          }`}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
              on ? 'translate-x-4' : 'translate-x-0.5'
            }`}
          />
        </span>
      </button>
    </HoverCard>
  );
}
