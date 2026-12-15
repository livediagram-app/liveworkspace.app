'use client';

// Space Settings' Opens As section (docs/specs/011-theme/space-settings.md "The screen"; docs/specs/012-collaboration/
// meetings.md "Opens As"): Space, the default, and Meeting, as tiles with glyphs, the tab's choice ringed. A pick
// applies at once; the one already set does nothing. It decides what opens next, and moves nobody now.
import type { ReactNode } from 'react';
import type { TabOpensAs } from '@livehuddle/document';
import { MeetingGlyph, SpaceGlyph } from '@/components/meeting/meeting-glyphs';

const CHOICES: readonly { id: TabOpensAs; label: string; line: string; glyph: () => ReactNode }[] =
  [
    {
      id: 'space',
      label: 'Space',
      line: 'Everyone walks in and hears who is near.',
      glyph: () => <SpaceGlyph />,
    },
    {
      id: 'meeting',
      label: 'Meeting',
      line: 'Everyone lands in a video call grid, the Space one press away.',
      glyph: () => <MeetingGlyph />,
    },
  ];

export function OpensAsSection({
  current,
  onPick,
}: {
  current: TabOpensAs;
  onPick: (as: TabOpensAs) => void;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3" aria-label="Opens As">
      {CHOICES.map((choice) => {
        const picked = current === choice.id;
        return (
          <li key={choice.id}>
            <button
              type="button"
              aria-pressed={picked}
              data-opens-as-choice={choice.id}
              onClick={() => {
                if (!picked) onPick(choice.id);
              }}
              className={`flex h-full w-full cursor-pointer flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                picked
                  ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/10 dark:ring-brand-400'
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
              }`}
            >
              <span
                aria-hidden
                className={
                  picked
                    ? 'text-brand-700 dark:text-brand-300'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                {choice.glyph()}
              </span>
              <span
                className={`text-sm font-semibold ${
                  picked
                    ? 'text-brand-700 dark:text-brand-200'
                    : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                {choice.label}
              </span>
              <span className="text-xs leading-snug text-slate-500 dark:text-slate-400">
                {choice.line}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
