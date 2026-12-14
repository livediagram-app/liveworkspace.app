'use client';

// Set Up Stand-up's People Order (docs/specs/026-plan/session-tabs.md "Stand-up", "Making one"), in Order's place: a
// bordered list of Board Order (the default), Alphabetical and Shuffled Daily, one per row with a radio, the picked
// one's line beneath it. Unassigned always speaks last.
import { useId } from 'react';
import type { SessionSetup } from '@liveplanner/project';
import { SetupGroup } from '../setup/SetupGroup';

const ORDERS = [
  {
    id: 'board',
    label: 'Board Order',
    line: 'In the order their first card sits on the board.',
  },
  { id: 'alphabetical', label: 'Alphabetical', line: 'By name, the same every day.' },
  {
    id: 'shuffled',
    label: 'Shuffled Daily',
    line: 'A fresh order each day, the same on every screen.',
  },
] as const;

// The set-up with `order` picked: Board Order is the default, kept as no value.
export function withPersonOrder(s: SessionSetup, order: string): SessionSetup {
  const { personOrder: _was, ...rest } = s;
  return order === 'alphabetical' || order === 'shuffled' ? { ...rest, personOrder: order } : rest;
}

export function PeopleOrderPart({
  id,
  setup,
  changed = false,
  onChange,
}: {
  // The group heading's id.
  id: string;
  setup: SessionSetup;
  changed?: boolean;
  onChange: (change: (s: SessionSetup) => SessionSetup) => void;
}) {
  const picked = setup.personOrder ?? 'board';
  const name = useId();
  return (
    <SetupGroup
      id={id}
      glyph="people"
      title="People Order"
      hint="Cards with no assignee come last"
      changed={changed}
    >
      <div
        role="radiogroup"
        aria-label="People order"
        data-session-people-order=""
        className="overflow-hidden rounded-[10px] border border-slate-200 dark:border-slate-700"
      >
        {ORDERS.map((o, i) => {
          const on = o.id === picked;
          return (
            <label
              key={o.id}
              className={`flex min-h-11 cursor-pointer items-start gap-2.5 px-3 py-2.5 text-[13px] transition-colors ${
                i ? 'border-t border-slate-200 dark:border-slate-700' : ''
              } ${
                on
                  ? 'bg-brand-50 dark:bg-brand-500/10'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={o.id}
                checked={on}
                onChange={() => onChange((s) => withPersonOrder(s, o.id))}
                className="mt-0.5 size-4 shrink-0 cursor-pointer accent-brand-700 dark:accent-brand-400"
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold text-slate-800 dark:text-slate-100">{o.label}</span>
                {on ? (
                  <span className="text-[12px] text-slate-500 dark:text-slate-400">{o.line}</span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </SetupGroup>
  );
}
