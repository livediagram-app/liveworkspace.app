'use client';

// The set-up's Limits (docs/specs/026-plan/session-tabs.md "Making one", "Sprint Planning"): Sprint Planning's
// Capacity, then the Timebox per card (per person in a Stand-up): Off, 2, 3, 5 and 10 minutes as chips, and an Other
// field wide enough to show its word.
import type { SessionSetup } from '@liveplanner/project';
import { SESSION_TIMEBOX_MAX_MS, SESSION_TIMEBOX_MIN_MS } from '@liveplanner/project';
import { ChoicePills } from '@/components/primitives/ChoicePills';
import { CapacityRow } from '../planning/CapacityPart';
import { SETUP_LABEL, SetupGroup } from './SetupGroup';
import { MINUTE, withCapacity, withTimebox } from './setup-edits';

const TIMEBOX_CHIPS = [2, 3, 5, 10] as const;

export function LimitsGroup({
  id,
  setup,
  per,
  tallies,
  changed,
  onChange,
}: {
  id: string;
  setup: SessionSetup;
  // What the timebox counts: a card, or a Stand-up's person.
  per: 'card' | 'person';
  // A kind with a tally (Sprint Planning): its Capacity.
  tallies: boolean;
  changed: boolean;
  onChange: (change: (s: SessionSetup) => SessionSetup) => void;
}) {
  const minutes = setup.timeboxMs ? Math.round(setup.timeboxMs / MINUTE) : 0;
  const chipped = (TIMEBOX_CHIPS as readonly number[]).includes(minutes);
  return (
    <SetupGroup
      id={id}
      glyph="limits"
      title="Limits"
      hint={`Timebox is per ${per}`}
      changed={changed}
    >
      {tallies ? (
        <CapacityRow
          capacity={setup.capacity}
          onChange={(capacity) => onChange((s) => withCapacity(s, capacity))}
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <span className={`${SETUP_LABEL} w-[4.5rem] max-sm:hidden`} aria-hidden>
          Timebox
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <ChoicePills
            label={`Timebox per ${per}`}
            data="session-timebox"
            pills={[
              { id: '0', label: 'Off' },
              ...TIMEBOX_CHIPS.map((m) => ({ id: String(m), label: `${m} min` })),
            ]}
            pressed={(p) => Number(p) === minutes}
            onPick={(p) => onChange((s) => withTimebox(s, Number(p)))}
          />
          <input
            type="number"
            inputMode="numeric"
            min={SESSION_TIMEBOX_MIN_MS / MINUTE}
            max={SESSION_TIMEBOX_MAX_MS / MINUTE}
            // A chip's length shows on its chip; the field holds any other.
            value={minutes && !chipped ? minutes : ''}
            placeholder="Other"
            aria-label={`Other minutes per ${per}`}
            onChange={(e) => onChange((s) => withTimebox(s, Number(e.target.value)))}
            className={`h-8 w-[5.5rem] rounded-full border bg-white px-3 text-[13px] tabular-nums placeholder:text-slate-400 dark:bg-slate-900 max-sm:h-10 max-sm:w-[8.5rem] max-sm:text-[16px] ${
              minutes && !chipped
                ? 'border-brand-500 dark:border-brand-400'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          />
        </div>
      </div>
    </SetupGroup>
  );
}
