'use client';

// Shared by Link on a space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard", Work
// Tracker 1687, design option 2): what in the space is open to people outside it. One bar split by each item's most
// open link, with a legend, as File Storage splits its bytes; then the items to look at first (an Editor or Public
// link, or one expiring within the week), then the last changed, each with its level. A row opens the item, whose
// Share holds its links; "+4 more" unfolds the rest the read holds, in place.

import { memo, useRef, useState } from 'react';
import { CompactEmptyState } from '@liveworkspace/ui';
import type { SpaceDashLinkLevel } from '@liveworkspace/index-client';
import { FOCUS_RING, FOCUS_ROW } from '../../ui/classes';
import { firstControl, useFocusHandOver } from '../../ui/useFocusHandOver';
import { GlobeIcon, LinkIcon, ShieldIcon } from '../../ui/icons';
import { useExplorer } from '../context';
import { useHomeItem } from '../home/HomeItem';
import { DashCard, DashUnread } from './DashCard';
import { BarSkeleton, RowsSkeleton } from './DashSkeleton';
import type { ShownDash } from './useSpaceDash';
import { ItemMark } from '../../files/FileSign';

/** How many rows show before "+N more". */
export const LINKS_SHOWN = 5;

type Links = NonNullable<ShownDash['links']>;
type Row = Links['items'][number];
type Part = 'edit' | 'participate' | 'view' | 'public';

const PARTS: readonly Part[] = ['edit', 'participate', 'view', 'public'];

export const LEVEL_WORDS: Record<Part, string> = {
  edit: 'Editor',
  participate: 'Participant',
  view: 'Viewer',
  public: 'Public',
};

// Each level's swatch, light and dark: the most open warm, the calmest slate, Public the brand's. Its 700 in light: the
// site's root keeps a slate 500 for the platform, which read as a second Viewer, and 700 sits deeper than
// Participant's sky, of a piece with the pill's ink.
const PART_FILL: Record<Part, string> = {
  edit: 'bg-orange-500 dark:bg-orange-400',
  participate: 'bg-sky-500 dark:bg-sky-400',
  view: 'bg-slate-400 dark:bg-slate-500',
  public: 'bg-brand-700 dark:bg-brand-400',
};

// A level's pill: Editor and Public stand out (worth a look), the rest stay quiet.
const PILL: Record<Part, string> = {
  edit: 'bg-orange-50 text-orange-800 dark:bg-orange-500/15 dark:text-orange-200',
  participate: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  view: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  public: 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200',
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Expires today", "Expires tomorrow", "Expires in 3 days": a link lapsing within the week; null otherwise. */
export function expiryWords(expiresAt: number | null, now: number): string | null {
  if (expiresAt === null || expiresAt - now > 7 * DAY_MS) return null;
  // By the reader's calendar, not whole days from now: one lapsing at five today is today's.
  const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(expiresAt) - midnight(now)) / DAY_MS);
  if (days <= 0) return 'Expires today';
  return days === 1 ? 'Expires tomorrow' : `Expires in ${days} days`;
}

export const partOf = (row: { level: SpaceDashLinkLevel; public: boolean }): Part =>
  row.public ? 'public' : row.level;

export function LinksCard({
  links,
  loading,
  failed,
  alone,
  now,
  className,
}: {
  links: ShownDash['links'];
  loading: boolean;
  failed: boolean;
  /** Nobody else is in the space: its empty state speaks of the reader alone. */
  alone: boolean;
  now: number | null;
  className?: string;
}) {
  const { words } = useExplorer();
  const [all, setAll] = useState(false);
  const files = links?.files ?? 0;
  return (
    <DashCard
      id="links"
      title="Shared by Link"
      count={
        !loading && files > 0
          ? `${files.toLocaleString()} ${files === 1 ? words.lowerOne : words.lowerMany}`
          : null
      }
      busy={loading}
      className={className}
    >
      {loading ? (
        <div aria-hidden className="flex flex-col gap-3">
          <BarSkeleton />
          <RowsSkeleton rows={3} />
        </div>
      ) : failed || !links ? (
        <DashUnread>Couldn’t load share links.</DashUnread>
      ) : files === 0 ? (
        <CompactEmptyState
          icon={<ShieldIcon />}
          title="No share links"
          description={
            alone
              ? `Only you can open your ${words.lowerMany}, unless you share them.`
              : `Only people in this space can open its ${words.lowerMany}.`
          }
        />
      ) : (
        <LinksBody links={links} all={all} onAll={() => setAll(true)} now={now} />
      )}
    </DashCard>
  );
}

function LinksBody({
  links,
  all,
  onAll,
  now,
}: {
  links: Links;
  all: boolean;
  onAll: () => void;
  now: number | null;
}) {
  // The keyboard goes on to the first row unfolded, as "+4 more" goes with them.
  const list = useRef<HTMLUListElement>(null);
  const handOver = useFocusHandOver(all, () => firstControl(list.current?.children[LINKS_SHOWN]));
  const parts = PARTS.flatMap((part) => (links[part] > 0 ? [{ part, n: links[part] }] : []));
  const rows = all ? links.items : links.items.slice(0, LINKS_SHOWN);
  const folded = links.items.length - rows.length;
  // Past the rows the read holds: said, not listed.
  const beyond = links.files - links.items.length;
  return (
    <div className="flex flex-col">
      <span
        role="img"
        aria-label={parts.map((p) => `${LEVEL_WORDS[p.part]} ${p.n}`).join(', ')}
        className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
      >
        {parts.map((p) => (
          <span
            key={p.part}
            className={`h-full ${PART_FILL[p.part]} not-first:border-l-2 not-first:border-white dark:not-first:border-slate-800`}
            style={{ width: `${Math.max(2, (p.n / links.files) * 100)}%` }}
          />
        ))}
      </span>
      <ul aria-hidden className="m-0 mb-2 mt-2.5 flex list-none flex-wrap gap-x-3 gap-y-1.5 p-0">
        {parts.map((p) => (
          <li
            key={p.part}
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"
          >
            <span aria-hidden className={`size-2 rounded-[2px] ${PART_FILL[p.part]}`} />
            {LEVEL_WORDS[p.part]}
            <span className="tabular-nums text-slate-500 dark:text-slate-400">
              {p.n.toLocaleString()}
            </span>
          </li>
        ))}
      </ul>
      <ul ref={list} className="m-0 flex list-none flex-col p-0" data-space-dash-links="">
        {rows.map((row) => (
          <li key={row.item.id} className="min-w-0">
            <LinkRow row={row} now={now} />
          </li>
        ))}
      </ul>
      {folded > 0 ? (
        <button
          type="button"
          onClick={() => {
            handOver();
            onAll();
          }}
          className={`mt-1 flex h-9 cursor-pointer items-center rounded-[10px] px-1.5 text-left text-[13px] font-medium text-brand-700 transition duration-micro hover:bg-slate-50 dark:text-brand-300 dark:hover:bg-slate-700/50 ${FOCUS_RING}`}
        >
          {`+${folded.toLocaleString()} more`}
        </button>
      ) : beyond > 0 ? (
        <p className="m-0 mt-1 flex h-9 items-center px-1.5 text-[13px] text-slate-500 dark:text-slate-400">
          {`and ${beyond.toLocaleString()} more`}
        </p>
      ) : null}
    </div>
  );
}

const LinkRow = memo(function LinkRow({ row, now }: { row: Row; now: number | null }) {
  const { onHome } = useExplorer();
  const { Link, bits, title } = useHomeItem(row.item);
  const part = partOf(row);
  const expiry = now === null ? null : expiryWords(row.expiresAt, now);
  return (
    <Link
      href={bits.href}
      aria-label={`${title}, ${LEVEL_WORDS[part]} link${expiry ? `, ${expiry.toLowerCase()}` : ''}`}
      onClick={() => onHome?.('Selected', 'Dashboard.Links')}
      className={`flex min-h-[46px] min-w-0 items-center gap-3 rounded-[10px] px-1.5 py-1 transition duration-micro hover:bg-slate-50 motion-safe:active:scale-[0.99] dark:hover:bg-slate-700/50 ${FOCUS_ROW}`}
    >
      <span
        aria-hidden
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 ring-1 ring-slate-200/80 dark:bg-slate-900/60 dark:ring-slate-700"
      >
        <ItemMark item={row.item} size={18} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13.5px] font-medium leading-[18px] text-slate-900 dark:text-slate-100">
          {title}
        </span>
        {expiry ? (
          <span className="truncate text-xs leading-4 text-amber-800 dark:text-amber-200">
            {expiry}
          </span>
        ) : null}
      </span>
      <span
        aria-hidden
        data-link-level={part}
        className={`inline-flex h-5 shrink-0 items-center gap-1 rounded-md px-[7px] text-[11.5px] font-semibold [&_svg]:size-[11px] ${PILL[part]}`}
      >
        {part === 'public' ? <GlobeIcon /> : <LinkIcon />}
        {LEVEL_WORDS[part]}
      </span>
    </Link>
  );
});
