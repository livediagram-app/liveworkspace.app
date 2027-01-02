'use client';

// A space's tabs (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): one tablist over every space's
// page. The arrow keys move between them (the WAI-ARIA tabs pattern, activating as they move).
//
// Three folders of tabs keep the row short, one component drawing them all (RowFolder.tsx, Work Tracker 1717 and 2249):
// Assets (Images, Shapes, Walkthroughs, Brand), Vault (Archive, Trash) and, after a rule, Admin (People, Usage, Audit
// Log). A page inside one opens with it unfolded, and one is unfolded at a time.
//
// The row never moves when a tab is chosen (Work Tracker 1719): a tab whose count is coming keeps a badge's room, so
// the count landing never pushes the tabs after it; a tab with no count to show keeps none, so it never stands
// apart from the next by an empty gap (Work Tracker 1991).
//
// The Trash tab shows only while the space's Trash holds something (Work Tracker 1716, useTrashTabCount), and is the
// space's Trash target hidden or not (the Archive tab shows by the same rule, and takes no drop): while something of the
// space drags, Vault unfolds and it appears there and wakes (dashed, "Drop to Trash"), fills while the drag is over it and takes the drop. A Trash page whose Trash turns out empty lands on the
// space's first tab. Its own chunk (lazy-panes.ts SpaceTabs): a placeholder of its height stands in while it lands, so
// the open tab's content never moves. My Work and a team always show their Dashboard tab, files or none.

import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { COLLAPSE_WIDTH_MS } from '@liveworkspace/ui/tab-folder';
import {
  TRASH_BIN,
  TRASH_OVER,
  TRASH_WAITING,
  useTrashTarget,
  type TrashSpace,
} from '../../drag/drag';
import { TrashIcon } from '../../ui/icons';
import { registerControlsSlot } from './controls-slot';
import { useExplorer } from '../context';
import { folderOf, RowFolder, type FolderId } from './RowFolder';
import { useAssetKinds, useArchiveTabCount, useTrashTabCount } from './hooks';
import {
  ASSET_LABELS,
  assetKindOfView,
  assetViewOf,
  filesViewOf,
  SPACE_TAB_LABELS,
  teamOfSpace,
  type AssetKind,
  type SpaceTab,
} from './space';

const TAB =
  '-mb-px inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3 text-sm max-sm:gap-1.5 max-sm:px-2 font-semibold transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500';
// In a folder: the shelf already stands on the row's line, so a tab's own -mb-px would drop its underline under the row's
// edge, where the scroller clips it. On a phone they take the chip's 13 px and a tighter pad, so the chip and the open
// tab both fit.
const IN_FOLDER = '!mb-0 max-sm:!px-1.5 max-sm:text-[13px]';
const TAB_ON = 'border-brand-600 text-slate-900 dark:border-brand-400 dark:text-white';
const BADGE = 'min-w-[1.625rem] rounded-full px-1.5 py-px text-center text-[11px] tabular-nums';
const TAB_OFF =
  'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100';

// Darker than a tab in the row: on a folder's tinted shelf the row's slate-500 falls under 4.5:1.
const IN_FOLDER_OFF =
  'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100';

// One key of the row: a tab, a folder's chip, or one of the Assets folder's kinds.
type Key = SpaceTab | FolderId | `kind:${AssetKind}`;

// The tab an arrow key just moved to. A tab that is a view of its own (the Dashboard, Files, an Assets kind, Trash)
// draws a new page, and this tablist with it, so the button that took focus is gone: the new tablist gives focus back
// to that key, and the next arrow key carries on along the row. Only for a moment: a later click never has focus
// pulled to a tab.
let arrowedTo: { key: Key; at: number } | null = null;
const ARROWED_MS = 3000;
const noteArrowed = (key: Key) => {
  arrowedTo = { key, at: Date.now() };
};

export function SpaceTabs({
  space,
  label,
  tabs,
  current,
  counts = {},
  kinds: given,
  onTab,
}: {
  space: TrashSpace;
  /** The tablist's name: the space's ("My Work", the team's name). */
  label: string;
  /** Every tab the space offers, Archive and Trash included: each is drawn only while it holds something. */
  tabs: readonly SpaceTab[];
  current: SpaceTab;
  /** The tabs that count: a number, null while it is coming (its badge's room kept), or undefined when there is none
   *  to show (no badge and no room). */
  counts?: Partial<Record<SpaceTab, number | null>>;
  /** The Assets folder's kinds, where the page adds its own (a team's Brand); else the host's for the space. */
  kinds?: readonly AssetKind[];
  onTab: (tab: SpaceTab) => void;
}) {
  const { view, navigate } = useExplorer();
  const refs = useRef<Partial<Record<Key, HTMLButtonElement | null>>>({});
  const list = useRef<HTMLDivElement>(null);
  const shelves = useRef<Partial<Record<FolderId, HTMLDivElement | null>>>({});
  const trash = useTrashTarget(space);
  const trashCount = useTrashTabCount(space, current);
  // Hidden until the count is known and while it is none; shown while it is the open tab or a drop target. Kept in
  // the row, `hidden`, so a drag that wakes it changes nothing else in the row.
  const showTrash =
    current === 'trash' || trash.state !== 'rest' || (trashCount !== null && trashCount > 0);
  // The Archive tab by the same rule, but for the drag: nothing is dropped on it.
  const archiveCount = useArchiveTabCount(space, current);
  const showArchive = current === 'archive' || (archiveCount !== null && archiveCount > 0);
  const shown = (t: SpaceTab) => (t === 'trash' ? showTrash : t !== 'archive' || showArchive);
  const hostKinds = useAssetKinds(space);
  const kinds = given ?? hostKinds;
  const kind = current === 'assets' ? assetKindOfView(view) : null;
  // The folder the open page is in. The chips unfold one folder ('none': fold it); null follows the page. Any page move
  // hands it back to the page: choosing a tab inside keeps its folder unfolded, leaving for another folds it.
  const home = folderOf(current);
  const at = `${current}/${kind ?? ''}`;
  const [unfolded, setUnfolded] = useState<FolderId | 'none' | null>(null);
  const [unfoldedAt, setUnfoldedAt] = useState(at);
  if (unfoldedAt !== at) {
    setUnfoldedAt(at);
    setUnfolded(null);
  }
  // A drag of something of this space unfolds Vault, its Trash being where it drops, and puts the row back after.
  const waking = trash.state !== 'rest';
  const open = waking ? 'vault' : unfolded === 'none' ? null : (unfolded ?? home);

  // An emptied Archive, or its page opened on one that holds nothing, lands on the space's first tab, Files: never a
  // blank page. An empty Trash stays open and says so itself (one-explorer.md "A space's tabs", Work Tracker 2193).
  const nothingHere = current === 'archive' && archiveCount === 0;
  const team = teamOfSpace(space);
  const offline = 'offline' in space;
  useEffect(() => {
    if (!nothingHere) return;
    navigate(filesViewOf(offline ? { offline: true } : { team }), { replace: true });
  }, [nothingHere, navigate, offline, team]);

  // The row: each tab, or the folder it is in, once; and what each folder holds.
  const row = [...new Set(tabs.map((t): SpaceTab | FolderId => folderOf(t) ?? t))];
  const inside = (id: FolderId): Key[] =>
    id === 'assets'
      ? kinds.map((k) => `kind:${k}` as const)
      : tabs.filter((t) => folderOf(t) === id);
  const showing = (id: FolderId) =>
    inside(id).filter((key) => key.startsWith('kind:') || shown(key as SpaceTab));
  const isFolder = (key: Key): key is FolderId =>
    key === 'assets' || key === 'vault' || key === 'admin';

  // The keys the arrows walk: the tabs and chips, with the open folder's tabs after its chip.
  const keys = row.flatMap((t): Key[] => {
    if (!isFolder(t)) return [t];
    const held = showing(t);
    return held.length === 0 ? [] : t === open ? [t, ...held] : [t];
  });
  const currentKey: Key = home && home !== open ? home : kind ? `kind:${kind}` : current;
  const go = (key: Key, arrowed = false) => {
    if (key.startsWith('kind:')) {
      const next = key.slice(5) as AssetKind;
      if (next !== kind) navigate(assetViewOf(next, team));
    } else if (isFolder(key)) {
      // The chip folds and unfolds its folder and opens nothing; arrowed onto, it only unfolds.
      setUnfolded(arrowed || open !== key ? key : 'none');
    } else onTab(key as SpaceTab);
  };

  // A narrow screen scrolls the bar: the open tab is kept in view, and the far edge fades while tabs lie past it.
  const [more, setMore] = useState(false);
  const measure = () => {
    const el = list.current;
    // A few pixels past the edge are a folder's own padding, not a tab.
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [tabs.length]);
  // Again when a count lands: its badge widens the tabs, and a phone's open People tab was left cut at the edge. An open
  // folder shows its chip and its open tab both, or, with none of its tabs open, itself from its chip; while a drag
  // wakes the Trash, that. Its tabs slide out, so the scroll follows them frame by frame rather than jumping at the end.
  const countsKey = tabs.map((t) => counts[t] ?? '').join(',');
  useEffect(() => {
    const shelf = open ? shelves.current[open] : null;
    const keep = () => {
      const el = list.current;
      const on = waking
        ? refs.current.trash
        : open && open !== home
          ? shelf
          : refs.current[currentKey];
      if (!el || !on || el.scrollWidth <= el.clientWidth) return;
      const box = el.getBoundingClientRect();
      const x = (node: Element) => node.getBoundingClientRect().left - box.left + el.scrollLeft;
      const end = x(on) + on.offsetWidth;
      const left = x(shelf ?? on);
      // Room after the open one for the row's fade, as much as fits beside the chip: on a phone the chip and Brand
      // only just fit, and a full margin scrolled the chip to "ssets".
      const right = end + Math.max(0, Math.min(24, el.clientWidth - (end - left)));
      // The chip and the open tab both, where they fit; else the open one, or a folder's own start.
      if (right - left > el.clientWidth)
        el.scrollLeft = on === shelf ? left : Math.max(0, right - el.clientWidth);
      else if (el.scrollLeft > left) el.scrollLeft = left;
      else if (el.scrollLeft + el.clientWidth < right) el.scrollLeft = right - el.clientWidth;
    };
    keep();
    const follow = shelf && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(keep) : null;
    if (shelf) follow?.observe(shelf);
    const timer = window.setTimeout(() => {
      follow?.disconnect();
      keep();
      measure();
    }, COLLAPSE_WIDTH_MS + 20);
    return () => {
      follow?.disconnect();
      window.clearTimeout(timer);
    };
  }, [currentKey, countsKey, open, home, waking]);
  useEffect(() => {
    const arrowed = arrowedTo;
    if (!arrowed || arrowed.key !== currentKey) return;
    arrowedTo = null;
    if (Date.now() - arrowed.at > ARROWED_MS) return;
    const on = refs.current[currentKey];
    if (on && document.activeElement !== on) on.focus();
  }, [currentKey]);
  const step = (from: Key, by: number) => {
    const next = keys[(keys.indexOf(from) + by + keys.length) % keys.length]!;
    noteArrowed(next);
    go(next, true);
    refs.current[next]?.focus();
  };
  const keyDown = (key: Key) => (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(key, 1);
    else if (e.key === 'ArrowLeft') step(key, -1);
    else if (e.key === 'Home') step(keys[keys.length - 1]!, 1);
    else if (e.key === 'End') step(keys[0]!, -1);
    else return;
    e.preventDefault();
  };
  const ref = (key: Key) => (el: HTMLButtonElement | null) => void (refs.current[key] = el);

  // A count up to two digits always takes the same room, and an unknown one keeps it, unseen: the Files count landing
  // after its list is read never widens its tab (Work Tracker 1719).
  const badge = (count: number | null | undefined, on: boolean): ReactNode =>
    count === null ? (
      <span aria-hidden data-count-room="" className={`invisible ${BADGE}`}>
        <span className="text-optical-line">0</span>
      </span>
    ) : typeof count === 'number' ? (
      <span
        className={`${BADGE} ${
          on
            ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
            : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
        }`}
      >
        <span className="text-optical-line">{count.toLocaleString()}</span>
      </span>
    ) : null;

  const tab = (t: SpaceTab, folded: boolean) => {
    const on = t === current;
    const count = counts[t];
    const target = t === 'trash' && waking;
    return (
      <button
        key={t}
        ref={ref(t)}
        type="button"
        role="tab"
        id={`space-tab-${t}`}
        aria-selected={on}
        aria-controls={`space-panel-${t}`}
        tabIndex={on ? 0 : -1}
        data-space-tab={t}
        // The team page's tests and styles still find its tabs by their old name.
        data-team-tab={t}
        onClick={() => onTab(t)}
        onKeyDown={keyDown(t)}
        {...(t === 'trash' ? trash.handlers : {})}
        data-trash-bin={t === 'trash' ? trash.state : undefined}
        hidden={!shown(t) || undefined}
        // Mid-drag the Trash tab shows what it takes; its name stays Trash.
        aria-label={target ? SPACE_TAB_LABELS[t] : undefined}
        className={`${TAB} ${folded ? IN_FOLDER : ''} ${
          target
            ? `rounded-t-lg border border-b-2 ${
                trash.state === 'over'
                  ? `${TRASH_OVER} text-white`
                  : `${TRASH_WAITING} text-brand-800 dark:text-brand-200`
              }`
            : on
              ? TAB_ON
              : folded
                ? IN_FOLDER_OFF
                : TAB_OFF
        }`}
      >
        {target ? (
          <span
            aria-hidden
            // The bin shows only while the tab is a drop target: at rest Trash is text, as every other tab is.
            className={`flex transition-transform duration-short ease-out [&_svg]:size-4 ${TRASH_BIN[trash.state]}`}
          >
            <TrashIcon />
          </span>
        ) : null}
        {target ? (trash.words ?? SPACE_TAB_LABELS[t]) : SPACE_TAB_LABELS[t]}
        {t === 'trash' ? (
          // The target's words for assistive technology, as they change; the tab keeps its name, Trash.
          <span role="status" aria-live="polite" className="sr-only">
            {trash.words ?? ''}
          </span>
        ) : null}
        {!target ? badge(count, on) : null}
      </button>
    );
  };
  const kindTab = (k: AssetKind) => {
    const on = k === kind;
    return (
      <button
        ref={ref(`kind:${k}`)}
        type="button"
        role="tab"
        id={`space-tab-assets-${k}`}
        aria-selected={on}
        aria-controls="space-panel-assets"
        tabIndex={on ? 0 : -1}
        data-asset-kind={k}
        onClick={() => go(`kind:${k}`)}
        onKeyDown={keyDown(`kind:${k}`)}
        className={`${TAB} ${IN_FOLDER} ${on ? TAB_ON : IN_FOLDER_OFF}`}
      >
        {ASSET_LABELS[k]}
      </button>
    );
  };

  return (
    // The bar: the tabs, and on a wide screen the list's controls at its right end (controls-slot.ts), the row's line
    // running under both.
    <div className="-mx-1 flex min-w-0" data-space-tabs-bar="">
      <div
        role="tablist"
        aria-label={label}
        data-space-tabs=""
        data-more={more ? '' : undefined}
        ref={list}
        onScroll={measure}
        className="relative isolate flex min-w-0 flex-1 gap-1 overflow-x-auto max-sm:gap-0 data-[more]:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] max-sm:data-[more]:[mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)] border-b border-slate-200 px-1 pt-1 [scrollbar-width:none] dark:border-slate-700"
      >
        {row.map((t) =>
          isFolder(t) ? (
            <Fragment key={t}>
              {/* The space's running stands apart from its work, after a quiet rule. */}
              {t === 'admin' ? (
                <span
                  aria-hidden
                  data-space-tabs-rule=""
                  className="mx-2 mb-2.5 mt-auto h-5 w-px shrink-0 self-end bg-slate-200 max-sm:mx-1 dark:bg-slate-700"
                />
              ) : null}
              <RowFolder
                id={t}
                open={open === t}
                page={home === t ? current : null}
                count={showing(t).length}
                hidden={showing(t).length === 0}
                shelfRef={(el) => void (shelves.current[t] = el)}
                chipRef={ref(t)}
                onChip={() => go(t)}
                onKeyDown={keyDown(t)}
                tabs={inside(t).map((key) => ({
                  key,
                  tab: key.startsWith('kind:')
                    ? kindTab(key.slice(5) as AssetKind)
                    : tab(key as SpaceTab, true),
                }))}
              />
            </Fragment>
          ) : (
            <Fragment key={t}>{tab(t, false)}</Fragment>
          ),
        )}
      </div>
      <div
        ref={registerControlsSlot}
        data-space-tabs-controls=""
        className="hidden shrink-0 items-center gap-2 border-b border-slate-200 pb-1 pl-3 pr-1 pt-1 empty:pl-0 lg:flex dark:border-slate-700"
      />
    </div>
  );
}
