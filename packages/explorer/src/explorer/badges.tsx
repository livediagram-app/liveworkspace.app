'use client';

// The marks an item carries in rows, cards and its menu header (liveplanner's project-badges.tsx): the
// visibility badge (Public, Shared, Team, Private), Made by AI, the folder chip, which app it belongs to; and a Plan card's status chip on its Inbox rows.

import { useSharedSpace } from '@liveworkspace/ui/own-space';
import { memo, type MouseEvent } from 'react';
import { BrandGlyph } from '@liveworkspace/brand';
import type { App, CardColumn, Item } from '@liveworkspace/index-client';
import { Chip, Tooltip } from '@liveworkspace/ui';
import {
  FolderOutlineIcon,
  PrivateBadgeGlyph,
  SharedDotGlyph,
  SparkleIcon,
  ArchiveIcon,
  TeamBadgeGlyph,
} from '../ui/icons';
import { kindWords, siteOf } from '../words';
import { VISIBILITY_TONE } from '../visibility-tones';

// A caps chip (optical-alignment.md): its word centres on its cap band, so "PRIVATE" no longer sits a pixel high,
// and gives back its trailing tracking.
const BADGE = 'px-2 py-0.5 text-[10px] font-semibold ring-1 [--optical-tracking:0.025em]';

export function VisibilityBadge({
  item,
}: {
  item: Pick<Item, 'sharedVia' | 'teamId'> & { hasLinks?: boolean; summary?: Item['summary'] };
}) {
  const shared = useSharedSpace(item.teamId);
  // Public wins: listed where anyone can find it (livediagram's Community) is the widest audience there is.
  if (item.summary?.public === true) {
    return (
      <Chip
        caps
        title="Public: anyone can find it, view it and make their own copy."
        data-visibility="public"
        className={`${BADGE} ${VISIBILITY_TONE.public.chip}`}
        icon={<SharedDotGlyph />}
      >
        Public
      </Chip>
    );
  }
  if (item.sharedVia || item.hasLinks) {
    return (
      <Chip
        caps
        title={
          item.sharedVia
            ? 'Shared: you reach it through a link.'
            : 'Shared: anyone with one of its links can open it.'
        }
        className={`${BADGE} ${VISIBILITY_TONE.shared.chip}`}
        icon={<SharedDotGlyph />}
      >
        Shared
      </Chip>
    );
  }
  if (shared) {
    return (
      <Chip
        caps
        title="Team: everyone in its space can open it."
        className={`${BADGE} ${VISIBILITY_TONE.team.chip}`}
        icon={<TeamBadgeGlyph />}
      >
        Team
      </Chip>
    );
  }
  return (
    <Chip
      caps
      title="Private: only visible to you, but synced to our servers."
      className={`${BADGE} ${VISIBILITY_TONE.private.chip}`}
      icon={<PrivateBadgeGlyph />}
    >
      Private
    </Chip>
  );
}

/** A Plan card's status in the Inbox: the column it sits in now (`card.column`, pushed by the plan whenever the card
 *  moves or its board changes), its name on the column's colour as a dot (a done column without a colour green, any
 *  other grey). Nothing when no column holds the card (an All Cards board, a deleted column, an older push). */
export const CardStatusChip = memo(function CardStatusChip({
  column,
}: {
  column: CardColumn | null | undefined;
}) {
  if (!column?.name) return null;
  const label = `Status: ${column.name}`;
  return (
    <Chip
      height={18}
      title={label}
      aria-label={label}
      data-card-status={column.name}
      data-card-status-done={column.done ? '' : undefined}
      className="max-w-[10rem] bg-slate-100 px-1.5 text-[11px] font-medium leading-4 text-slate-700 ring-1 ring-inset ring-slate-200 dark:bg-slate-700/60 dark:text-slate-200 dark:ring-slate-600"
      icon={
        <span
          aria-hidden
          className={`size-1.5 shrink-0 rounded-full ${
            column.color ? '' : column.done ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'
          }`}
          style={column.color ? { backgroundColor: column.color } : undefined}
        />
      }
    >
      {/* The label's line box is trimmed to its cap band (text-optical-line), so truncating it would clip the
          descenders; the padding gives the clip their room back, and the chip keeps its 18px. */}
      <span className="-my-1 block truncate py-1">{column.name}</span>
    </Chip>
  );
});

/** An item an AI tool made through MCP (its source is `ai`): what the Made by AI filter reads, shown. `iconOnly` where
 *  room is tight (Home's Most Used and Shared With You Recently, Work Tracker 1494). */
export function MadeByAiBadge({
  item,
  iconOnly = false,
}: {
  item: Pick<Item, 'source'>;
  iconOnly?: boolean;
}) {
  return item.source === 'ai' ? <MadeByAiChip iconOnly={iconOnly} /> : null;
}

const MADE_BY_AI = 'Made by AI';
const MADE_BY_AI_TONE =
  'bg-violet-50 text-violet-700 ring-1 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30';

/** The Made by AI chip, wherever something an AI tool made is shown: an item, or a picture in the Image Gallery.
 *  Icon only, it is the sparkle in the same violet disc, named "Made by AI" for a screen reader and in its tooltip. */
export function MadeByAiChip({ iconOnly = false }: { iconOnly?: boolean }) {
  if (iconOnly) {
    return (
      <Tooltip label={MADE_BY_AI}>
        <span
          role="img"
          aria-label={MADE_BY_AI}
          data-made-by-ai=""
          data-made-by-ai-icon=""
          className={`inline-flex size-[18px] shrink-0 items-center justify-center rounded-full ${MADE_BY_AI_TONE}`}
        >
          <SparkleIcon size={10} />
        </span>
      </Tooltip>
    );
  }
  return (
    <Chip
      data-made-by-ai=""
      title="Made by AI: an AI tool made it."
      icon={<SparkleIcon size={10} />}
      className={`px-2 py-0.5 text-[10px] font-semibold ${MADE_BY_AI_TONE}`}
    >
      {MADE_BY_AI}
    </Chip>
  );
}

/** On a file only its maker sees in its space's Archive, though others are in the space (blueprints/archive.md "Which
 *  Archive"): on its row, and on its card. */
export function OnlyYou({ className = '' }: { className?: string }) {
  return (
    <Tooltip label="Archived before this space had an Archive, or given back by a deleted one. Bringing it back shows it to everyone in the space.">
      <span
        data-archived-alone=""
        className={`font-medium text-slate-600 dark:text-slate-300 ${className}`}
      >
        Only you can see it
      </span>
    </Tooltip>
  );
}

/** An archived document, where Search lists it among live ones (one-explorer.md "Archived"): slate, no status
 *  colour, the archive box and its word, so it never reads by colour alone. */
export function ArchivedBadge({ item }: { item: Pick<Item, 'archivedAt'> }) {
  if (!item.archivedAt) return null;
  return (
    <Chip
      data-archived=""
      title="Archived: it can't be opened until it is brought back."
      icon={<ArchiveIcon size={10} />}
      className="bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600"
    >
      Archived
    </Chip>
  );
}

/** Where an item lives, and the way there. Too long, it is cut, but never `tail`, the end of it that says which part of a
 *  space it is ("· Archive"). */
export function FolderChip({
  label,
  tail = '',
  open,
}: {
  label: string;
  tail?: string;
  open: () => void;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        // In two parts, its name is still the one label.
        aria-label={tail ? label : undefined}
        onClick={(e: MouseEvent) => {
          // The row is a link to the item; this goes to the folder instead.
          e.preventDefault();
          e.stopPropagation();
          open();
        }}
        className="inline-flex min-w-0 max-w-[10rem] items-center gap-1 rounded px-1 py-0.5 text-[11px] text-slate-500 transition hover:bg-slate-100 hover:text-slate-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-300"
      >
        <span className="shrink-0 [&_svg]:h-3 [&_svg]:w-3">
          <FolderOutlineIcon />
        </span>
        <span className="min-w-0 truncate">{tail ? label.slice(0, -tail.length) : label}</span>
        {tail ? (
          <span data-place-tail="" className="-ml-1 shrink-0 whitespace-pre">
            {tail}
          </span>
        ) : null}
      </button>
    </Tooltip>
  );
}

/**
 * Which app an item belongs to: the app's logo, its Living Prism, in the app's accent, and its kind word for a
 * screen reader. Shown on every row and every Inbox row, so it is the stateless glyph, not the animated mark. The accent
 * sits on the glyph alone: the screen-reader words keep the text colour, so the contrast audit never reads them in it.
 */
export const AppMark = memo(function AppMark({ app, size = 16 }: { app: App; size?: number }) {
  const site = siteOf(app);
  const word = kindWords(app).one;
  return (
    <Tooltip label={`${word} in ${site.name}`}>
      <span
        data-app-mark={app}
        className="inline-flex shrink-0 items-center justify-center"
        style={{ width: size, height: size }}
      >
        <span className="size-full" style={{ color: site.accent }}>
          <BrandGlyph className="size-full" />
        </span>
        <span className="sr-only">{`${word} in ${site.name}`}</span>
      </span>
    </Tooltip>
  );
});
