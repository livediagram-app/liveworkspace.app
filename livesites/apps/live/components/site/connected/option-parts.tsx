'use client';
// The parts Connect Content's choices are made of (ShowOptions, DiagramOptions, CardsOptions): a labelled field, a
// select and an input in the editor's look, a kind's Show as segments, and the skeleton while choices load.
import { cloneElement, useId, type ReactElement } from 'react';
import { SegmentedToggle } from '@liveworkspace/ui';
import type { ShowChoice } from './connect-draft';

export const SELECT =
  'w-full cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
export const INPUT =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

/** A labelled control. Its hint describes it (`aria-describedby`), outside the label so it is no part of its name. */
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactElement<{ 'aria-describedby'?: string | undefined }>;
  hint?: string | null;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5 text-xs text-slate-600 dark:text-slate-300">
      <label className="flex flex-col gap-1.5 font-medium">
        {label}
        {cloneElement(children, { 'aria-describedby': hint ? id : undefined })}
      </label>
      {hint ? (
        <p id={id} className="text-amber-700 dark:text-amber-300">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A kind's Show: its layouts as segments, each with its line in a hover card. */
export function ShowToggle<T extends string>({
  choices,
  value,
  onChange,
}: {
  choices: ShowChoice<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Show</span>
      <SegmentedToggle<T>
        label="Show"
        value={value}
        onChange={onChange}
        options={choices.map((o) => ({ value: o.id, label: o.label, description: o.words }))}
      />
    </div>
  );
}

export function ChoiceSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="flex flex-col gap-2">
      <span className="h-3 w-24 animate-pulse rounded bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
      <span className="h-8 w-full animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
    </div>
  );
}
