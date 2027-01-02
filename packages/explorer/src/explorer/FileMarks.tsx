'use client';

// The marks a file wears and the line under its name (one-explorer.md "The file card: a dog-ear sheet"), as the file
// card, a List row and Home's Pinned tiles draw them: each mark a glyph named for a screen reader and on hover, Made by
// AI's in violet; the app's coin; the brand dot of a change since you looked; the live dot of who is here.

import { isApp } from '@liveworkspace/index-client';
import { useSharedSpace } from '@liveworkspace/ui/own-space';
import { useMemo, type ReactNode } from 'react';
import { BrandGlyph } from '@liveworkspace/brand';
import { Tooltip } from '@liveworkspace/ui';
import type { ShownItem } from '../data/overlay';
import { usePersonName } from '../data/usePeople';
import { relativeSince, useNow } from '../time';
import { ArchiveIcon, EyeIcon, GlobeIcon, LinkIcon, SparkleIcon, TeamIcon } from '../ui/icons';
import { siteOf } from '../words';
import { FileSign, glyphOfFile } from '../files/FileSign';
import { useExplorer } from './context';
import { useExtras } from './extras';
import {
  fileLine,
  fileMarks,
  kindWordOf,
  onlyYou,
  type FileLine,
  type FileMark,
  type FileMarkKey,
} from './file-marks';
import { PinIcon } from './home/home-icons';
import { usePins } from './home/pins';

// ---------- The marks ----------

const GLYPHS: Record<FileMarkKey, (props: { size?: number }) => ReactNode> = {
  team: TeamIcon,
  shared: LinkIcon,
  public: GlobeIcon,
  ai: SparkleIcon,
  pinned: PinIcon,
  view: EyeIcon,
  archived: ArchiveIcon,
};

/** A mark's glyph alone. */
export function MarkGlyph({ mark, size = 13 }: { mark: FileMarkKey; size?: number }) {
  const Glyph = GLYPHS[mark];
  return <Glyph size={size} />;
}

// Made by AI keeps its violet: the one mark with a colour, as the filter it answers to. A coin's glyph leaves an even
// gap (12 px in 24, 10 px in 20): an odd one puts the glyph on a half pixel, which the browser snaps half a pixel low.
const COIN =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-full max-sm:size-5 [&_svg]:max-sm:size-[10px]';
const COIN_GLYPH = 12;
const COIN_TONE = 'bg-slate-900/5 text-slate-600 dark:bg-white/[0.07] dark:text-slate-300';
const COIN_AI = 'bg-violet-50 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300';

/** One mark on its coin, named for a screen reader and on hover. */
export function MarkCoin({ mark, className = '' }: { mark: FileMark; className?: string }) {
  return (
    <Tooltip label={mark.label}>
      <span
        role="img"
        aria-label={mark.label}
        data-file-mark={mark.key}
        className={`${COIN} ${mark.key === 'ai' ? COIN_AI : COIN_TONE} ${className}`}
      >
        <MarkGlyph mark={mark.key} size={COIN_GLYPH} />
      </span>
    </Tooltip>
  );
}

/** A mark's bare glyph (a List row, the phone's capsule): the AI's violet, the rest the row's slate. */
export function MarkBare({ mark, size = 14 }: { mark: FileMark; size?: number }) {
  return (
    <Tooltip label={mark.label}>
      <span
        role="img"
        aria-label={mark.label}
        data-file-mark={mark.key}
        className={`inline-flex shrink-0 ${mark.key === 'ai' ? 'text-violet-700 dark:text-violet-300' : 'text-slate-500 dark:text-slate-400'}`}
      >
        <MarkGlyph mark={mark.key} size={size} />
      </span>
    </Tooltip>
  );
}

/** The app's coin, first in the row: its prism in its accent on a white disc; "only you" said here for a private one. */
export function AppCoin({ item }: { item: ShownItem }) {
  const site = siteOf(item.app);
  const shared = useSharedSpace(item.teamId);
  const what = isApp(item.app) ? `${kindWordOf(item)} in ${site.name}` : kindWordOf(item);
  const label = `${what}${onlyYou(item, shared) ? ', only you' : ''}`;
  return (
    <Tooltip label={label}>
      <span
        role="img"
        aria-label={label}
        data-app-mark={item.app}
        className={`${COIN} bg-white ring-1 ring-slate-900/[0.08] dark:bg-slate-800 dark:ring-white/10`}
      >
        {isApp(item.app) ? (
          <span className="flex size-3 max-sm:size-2.5" style={{ color: site.accent }}>
            <BrandGlyph className="size-full" />
          </span>
        ) : (
          <span className="flex text-slate-600 dark:text-slate-300">
            <FileSign glyph={glyphOfFile(item)} size={COIN_GLYPH} />
          </span>
        )}
      </span>
    </Tooltip>
  );
}

/** The line under the name: the live dot before who is here, the words strong when they say who. */
export function FileLineText({
  line,
  className = '',
  wrap = false,
}: {
  line: FileLine;
  className?: string;
  // Two lines rather than a cut one: a narrow card's words for when a deleted item goes.
  wrap?: boolean;
}) {
  return (
    <span data-file-line="" className={`flex min-w-0 items-center gap-1.5 ${className}`}>
      {line.live ? (
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.22)]"
        />
      ) : null}
      <span
        className={`min-w-0 ${wrap ? 'line-clamp-2' : 'truncate'} ${
          line.strong
            ? 'font-semibold text-[#17153a] dark:text-slate-100'
            : 'font-medium text-slate-600 dark:text-slate-300'
        }`}
      >
        {line.text}
      </span>
    </span>
  );
}

/** When a row's folder (or anything without a file's line) last changed, in the file line's sentence case and quiet
 *  type ("12 min ago"), so folder and file rows read alike. */
export function RelativeTimeText({ at, className = '' }: { at: number; className?: string }) {
  const now = useNow();
  return (
    <span
      data-relative-time=""
      className={`min-w-0 truncate text-[13px] font-medium text-slate-600 dark:text-slate-300 ${className}`}
    >
      {now ? relativeSince(at, now) : ''}
    </span>
  );
}

/** The brand dot before a name: someone else changed it since you last opened it. */
export function ChangedDot({ className = '' }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Changed since you opened it"
      data-file-changed=""
      className={`size-2 shrink-0 rounded-full bg-brand-600 dark:bg-brand-300 ${className}`}
    />
  );
}

/** An item's marks and line, as every surface reads them: the pins store, the viewer, the clock and the editor's name. */
export function useFileFacts(item: ShownItem): { marks: FileMark[]; line: FileLine | null } {
  const { viewerId } = useExplorer();
  const { people } = useExtras();
  const pins = usePins();
  const now = useNow();
  const pinned = pins.isPinned(item.id);
  // The editor's name from the people store, only where the app sent none.
  const edit = item.lastEdit;
  const ask = edit && !edit.editor.name && edit.editor.id !== viewerId ? edit.editor.id : null;
  const editorName = usePersonName(people, ask);
  const shared = useSharedSpace(item.teamId);
  const marks = useMemo(() => fileMarks(item, pinned, shared), [item, pinned, shared]);
  const line = now ? fileLine(item, now, viewerId, editorName) : null;
  return { marks, line };
}
