'use client';

// Recently Changed on a space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard"):
// the space's items, the last changed first, each with its app's mark, its name and who changed it when. A row opens
// the item as any card does; its ⋯ menu and right-click are the item's.

import type { Placement } from '../../types';
import { memo } from 'react';
import type { App } from '@liveworkspace/index-client';
import { buttonClassName, CompactEmptyState } from '@liveworkspace/ui';

import { FOCUS_ROW } from '../../ui/classes';
import { ItemIcon, PlusIcon } from '../../ui/icons';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';
import { HomeItemMenu, HomeItemName, useHomeItem } from '../home/HomeItem';
import { NewItemButton } from '../NewChoices';
import { useNow } from '../../time';
import { CardLink } from './DashLink';
import { DashCard, DashUnread } from './DashCard';
import { RowsSkeleton } from './DashSkeleton';
import { agoWords } from './dash-model';
import type { ShownDash } from './useSpaceDash';
import { ItemMark } from '../../files/FileSign';

type Change = ShownDash['recent'][number] & { who: string | null };

export function ChangedCard({
  rows,
  loading,
  failed = false,
  files,
  onCreate,
  uploadTo,
  className,
}: {
  rows: readonly Change[];
  loading: boolean;
  /** The index read failed: say so, never "Nothing here yet". */
  failed?: boolean;
  /** The space's Files tab, where the heading leads. */
  files: ExplorerView;
  /** New, from the empty card (absent where nothing can be made here): the header's Create's rows, the chosen app's
   *  kind made (Work Tracker 1784). */
  onCreate?: (app?: App, variant?: string) => void;
  /** Where its New's Upload Files sends them. */
  uploadTo?: Placement | null;
  className?: string;
}) {
  const { words } = useExplorer();
  return (
    <DashCard
      id="recent"
      title="Recently Changed"
      busy={loading}
      className={className}
      link={<CardLink view={files} label="Files" />}
    >
      {/* Every state stands in the six rows' box, the skeleton's own, so the cards under it never move when the read
          lands, whatever it brings (Work Tracker 1719); a message sits in its middle. */}
      <div data-space-dash-room="" className="grid grid-cols-[minmax(0,1fr)] [&>*]:[grid-area:1/1]">
        <RowsSkeleton ghost={!loading} />
        {loading ? null : failed ? (
          <div className="self-center">
            <DashUnread>Couldn’t load what changed.</DashUnread>
          </div>
        ) : rows.length === 0 ? (
          <div className="self-center">
            <CompactEmptyState
              icon={<ItemIcon />}
              title="Nothing here yet"
              description={`${words.many} made or moved here show up as they change.`}
              action={
                onCreate ? (
                  <NewItemButton
                    label="New"
                    alwaysMenu
                    onCreate={onCreate}
                    uploadTo={uploadTo}
                    icon={<PlusIcon size={14} />}
                    className={buttonClassName({ size: 'sm', className: 'mt-1' })}
                  />
                ) : undefined
              }
            />
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col self-start p-0">
            {rows.map((row) => (
              <li key={row.item.id} className="min-w-0">
                <ChangedRow row={row} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashCard>
  );
}

const ChangedRow = memo(function ChangedRow({ row }: { row: Change }) {
  const { onHome } = useExplorer();
  const handle = useHomeItem(row.item);
  const { Link, bits, title } = handle;
  const now = useNow();
  const when = now ? agoWords(row.editedAt, now) : '';
  const line = row.who ? `${row.who} edited · ${when}` : `Changed · ${when}`;
  return (
    <div
      data-item-card={row.item.id}
      data-space-dash-row=""
      className="group relative min-w-0"
      onContextMenu={handle.menu.onContextMenu}
      {...handle.drag}
    >
      <Link
        href={bits.href}
        aria-label={title}
        onClick={() => onHome?.('Selected', 'Dashboard.Recent')}
        className={`flex h-12 min-w-0 items-center gap-3 rounded-[10px] px-1.5 pr-11 transition duration-micro hover:bg-slate-50 motion-safe:active:scale-[0.99] dark:hover:bg-slate-700/50 ${FOCUS_ROW}`}
      >
        <span
          aria-hidden
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 ring-1 ring-slate-200/80 dark:bg-slate-900/60 dark:ring-slate-700"
        >
          <ItemMark item={row.item} size={18} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          {/* The name, or the rename field while it is renamed from the ⋯ menu, as on every Home card. */}
          <HomeItemName
            handle={handle}
            item={row.item}
            className="text-[13.5px] font-medium leading-5 text-slate-900 dark:text-slate-100"
          />
          <span className="truncate text-xs leading-[18px] text-slate-500 dark:text-slate-400">
            {line}
          </span>
        </span>
      </Link>
      <span className="absolute right-1.5 top-1/2 flex -translate-y-1/2">
        <HomeItemMenu handle={handle} item={row.item} />
      </span>
    </div>
  );
});
