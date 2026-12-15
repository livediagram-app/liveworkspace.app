'use client';

// The start's two ways in (docs/specs/012-collaboration/meetings.md "Starting a Meeting"; start-diagramming.md
// "Create a Space or Start a Meeting"): leading the rail, side by side, Create a Space first and pressed (the start
// below it is that), and Start a Meeting beside it, which closes the start and opens a Meeting at once: no template, no
// environment, no 3D setup.
import { CREATE_A_SPACE, START_A_MEETING } from '@/lib/meeting/meeting-words';
import { MeetingGlyph, SpaceGlyph } from './meeting-glyphs';

const TILE =
  'flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-[13px] leading-tight font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';

export function StartKindSwitch({ onStartMeeting }: { onStartMeeting: () => void }) {
  return (
    <div
      role="group"
      aria-label="How to start"
      data-start-kind-switch=""
      className="grid w-full grid-cols-2 gap-2 p-3 sm:px-4 sm:pt-4 sm:pb-3"
    >
      <button
        type="button"
        aria-pressed
        data-start-kind="space"
        className={`${TILE} border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/10 dark:text-brand-200`}
      >
        <SpaceGlyph />
        {CREATE_A_SPACE}
      </button>
      <button
        type="button"
        aria-pressed={false}
        data-start-kind="meeting"
        onClick={onStartMeeting}
        className={`${TILE} border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800/60`}
      >
        <MeetingGlyph />
        {START_A_MEETING}
      </button>
    </div>
  );
}
