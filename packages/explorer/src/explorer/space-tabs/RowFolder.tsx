'use client';

// A folder of tabs in a space's row (liveworkspace/docs/specs/004-index/one-explorer.md "The row's folders: Assets,
// Vault and Admin", Work Tracker 1717 and 2249), as the editors' footer tab folders are (the shared parts in
// @liveworkspace/ui/tab-folder): folded, its chip alone on its tinted shelf; unfolded, its tabs slide out beside the
// chip in the same row. The chip only folds and unfolds: nothing opens until a tab inside is chosen (owner,
// 2026-12-12). SpaceTabs.tsx draws all three with it, and holds which one is open.

import type { CSSProperties, KeyboardEvent, ReactNode, Ref } from 'react';
import {
  CollapseWidth,
  FOLDER_CHIP_CLASS,
  FOLDER_SHELF_CLASS,
  FolderStackGlyph,
  folderInks,
} from '@liveworkspace/ui/tab-folder';
import type { SpaceTab } from './space';

export type FolderId = 'assets' | 'vault' | 'admin';

// Each folder's name, what its tabs are called, and its ink, light and dark: Assets the app's own brand, the other two
// calm ones of the same row.
const FOLDERS: Record<FolderId, { label: string; noun: string; inks: CSSProperties }> = {
  assets: {
    label: 'Assets',
    noun: 'kind',
    inks: folderInks('var(--color-brand-600)', 'var(--color-brand-300)'),
  },
  vault: {
    label: 'Vault',
    noun: 'tab',
    // Softened in dark, where plain teal outshines its neighbours.
    inks: folderInks(
      'var(--color-teal-700)',
      'color-mix(in srgb, var(--color-teal-300) 60%, var(--color-slate-300))',
    ),
  },
  admin: {
    label: 'Admin',
    noun: 'tab',
    inks: folderInks('var(--color-slate-600)', 'var(--color-slate-300)'),
  },
};

const FOLDER_OF: Partial<Record<SpaceTab, FolderId>> = {
  assets: 'assets',
  archive: 'vault',
  trash: 'vault',
  people: 'admin',
  usage: 'admin',
  audit: 'admin',
};

/** The folder a tab stands in, or null for one in the row itself. */
export const folderOf = (tab: SpaceTab): FolderId | null => FOLDER_OF[tab] ?? null;

// Shut, the shelf's tint is dimmed, so it never reads as the selected tab; holding the open page it keeps its tint and
// wears the selected tab's line. Drawn inside the chip, so neither look moves the row.
const SHUT =
  'before:!bg-[color-mix(in_srgb,var(--tf)_4%,transparent)] dark:before:!bg-[color-mix(in_srgb,var(--tfd)_3%,transparent)]';
const SHUT_ON =
  '[&>button]:shadow-[inset_0_-2px_0_var(--color-brand-600)] dark:[&>button]:shadow-[inset_0_-2px_0_var(--color-brand-400)]';

export function RowFolder({
  id,
  open,
  page,
  count,
  hidden,
  shelfRef,
  chipRef,
  onChip,
  onKeyDown,
  tabs,
}: {
  id: FolderId;
  open: boolean;
  /** The open page's tab when it is in this folder, else null. */
  page: SpaceTab | null;
  /** How many of its tabs show. */
  count: number;
  /** Kept in the row unseen while none of its tabs shows, so a drag that wakes one changes nothing else. */
  hidden: boolean;
  shelfRef: Ref<HTMLDivElement>;
  chipRef: Ref<HTMLButtonElement>;
  onChip: () => void;
  onKeyDown: (e: KeyboardEvent) => void;
  tabs: readonly { key: string; tab: ReactNode }[];
}) {
  const { label, noun, inks } = FOLDERS[id];
  const held = page !== null && !open;
  const holds = `A folder of ${count} ${noun}${count === 1 ? '' : 's'}`;
  return (
    <div
      ref={shelfRef}
      data-row-folder={id}
      data-expanded={open ? '' : undefined}
      hidden={hidden || undefined}
      style={inks}
      // The shelf stands on the row's line as the tabs do; its tint rounds on top like a tab.
      className={`${FOLDER_SHELF_CLASS} -mb-px flex h-11 shrink-0 items-end pr-0.5 max-sm:mx-0.5 ${
        open ? '' : held ? SHUT_ON : SHUT
      }`}
    >
      <button
        ref={chipRef}
        type="button"
        role="tab"
        id={`space-tab-${id}`}
        // The open folder's selected tab is its open one; the chip says the folder is open.
        aria-selected={held}
        aria-expanded={open}
        aria-controls={page ? `space-panel-${page}` : undefined}
        aria-description={
          open ? `${holds}, open: its ${noun}s are beside it.` : `${holds}: shows them beside it.`
        }
        tabIndex={held ? 0 : -1}
        data-space-tab={id}
        data-team-tab={id}
        data-folder-chip=""
        onClick={onChip}
        onKeyDown={onKeyDown}
        className={`${FOLDER_CHIP_CLASS} !h-11 max-sm:!pl-2.5 ${open ? 'after:hidden' : ''}`}
      >
        <span aria-hidden className="flex shrink-0 opacity-85">
          <FolderStackGlyph count={count} />
        </span>
        <span className="text-optical-line">{label}</span>
      </button>
      {tabs.map(({ key, tab }) => (
        <CollapseWidth key={key} open={open}>
          {tab}
        </CollapseWidth>
      ))}
    </div>
  );
}
