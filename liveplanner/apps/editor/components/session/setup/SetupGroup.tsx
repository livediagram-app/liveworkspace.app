'use client';

// One group of the set-up (docs/specs/026-plan/session-tabs.md "Making one"): Cards, Order (Stand-up's People Order),
// Outcomes or Limits, headed by its own glyph and name with a short hint beside it, and in Session Settings a Changed
// tag once its picks differ from those the dialog opened on.
import type { ReactNode } from 'react';
import { Chip, lucideGlyph } from '@liveworkspace/ui';
import {
  lucideArrowUpDown,
  lucideLayers,
  lucideListOrdered,
  lucideRoute,
  lucideTimer,
} from '@liveworkspace/icons/lucide';

const GLYPHS = {
  cards: lucideGlyph(lucideLayers, 16),
  order: lucideGlyph(lucideArrowUpDown, 16),
  people: lucideGlyph(lucideListOrdered, 16),
  outcomes: lucideGlyph(lucideRoute, 16),
  limits: lucideGlyph(lucideTimer, 16),
} as const;

export const SETUP_HINT = 'text-[12px] leading-[1.45] text-slate-500 dark:text-slate-400';
// A row's label in a group's grid (Sort By, Capacity, Timebox).
export const SETUP_LABEL = 'text-[13px] text-slate-600 dark:text-slate-300';

export function SetupGroup({
  id,
  glyph,
  title,
  hint,
  changed = false,
  children,
}: {
  // The heading's id, the section labelled by it.
  id: string;
  glyph: keyof typeof GLYPHS;
  title: string;
  hint?: string | undefined;
  changed?: boolean;
  children: ReactNode;
}) {
  const Glyph = GLYPHS[glyph];
  return (
    <section className="flex flex-col gap-2.5" aria-labelledby={id} data-setup-group={glyph}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <h3
          id={id}
          className="inline-flex items-center gap-2 text-[14px] font-bold text-slate-900 dark:text-slate-50"
        >
          <Glyph aria-hidden className="shrink-0 text-brand-600 dark:text-brand-300" />
          {title}
        </h3>
        {hint ? <span className={SETUP_HINT}>{hint}</span> : null}
        {changed ? (
          <Chip
            height={20}
            data-setup-changed=""
            className="gap-1.5 bg-brand-50 px-2 text-[11px] font-bold text-brand-800 dark:bg-brand-500/15 dark:text-brand-100"
            icon={
              <span aria-hidden className="size-1.5 rounded-full bg-brand-600 dark:bg-brand-300" />
            }
          >
            Changed
          </Chip>
        ) : null}
      </div>
      {children}
    </section>
  );
}
