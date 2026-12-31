'use client';
// Theme Studio's small shared controls: the Keep While Shuffling chips (the panel's and the Remix screen's), a slider
// that commits once on release, and an on/off switch.
import { useState } from 'react';
import { SHUFFLE_KEEP_LABELS } from '@livesites/design/site';
import { HoverCard, SwitchRow } from '@livesites/ui';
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
  ends,
  note,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  /** What each end of the slider is, under it. */
  ends?: readonly [string, string];
  /** What the value comes to, in a line under the slider that follows the drag. */
  note?: (v: number) => string;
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
      {ends ? (
        <span
          aria-hidden
          className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400"
        >
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </span>
      ) : null}
      {note ? (
        <span className="mt-1.5 block text-xs tabular-nums text-slate-700 dark:text-slate-200">
          {note(local)}
        </span>
      ) : null}
    </label>
  );
}

/** An on/off switch with its label: the house SwitchRow, its words named by a hover card, or in a line under the label
 *  (`showDescription`). */
export function Switch({
  label,
  description,
  showDescription = false,
  on,
  onChange,
}: {
  label: string;
  description: string;
  showDescription?: boolean;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  if (showDescription)
    return (
      <SwitchRow
        checked={on}
        onChange={onChange}
        className="min-h-11 text-xs text-slate-600 md:min-h-8 dark:text-slate-300"
      >
        <span className="flex min-w-0 flex-col">
          <span className="font-medium">{label}</span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{description}</span>
        </span>
      </SwitchRow>
    );
  return (
    <HoverCard title={label} description={description} block>
      <SwitchRow
        checked={on}
        onChange={onChange}
        className="min-h-11 text-xs font-medium text-slate-600 md:min-h-8 dark:text-slate-300"
      >
        {label}
      </SwitchRow>
    </HoverCard>
  );
}
