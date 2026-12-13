'use client';

// A space's tabs (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): one tablist over every space's
// page, Files, Assets and Trash, and a team's People, Usage and Audit Log after them. The arrow keys move between them
// (the WAI-ARIA tabs pattern, activating as they move).
//
// Assets is a folder of tabs, as the editors' footer tab folders are (Work Tracker 1717, the shared parts in
// @liveworkspace/ui/tab-folder): folded, its chip alone on its tinted shelf; unfolded, its kinds (Images, Shapes,
// Walkthroughs, and a team's Brand, Work Tracker 1720) slide out beside the chip in the same row, each a tab, the open
// one selected. The chip only folds and unfolds: nothing opens until a kind is chosen (owner, 2026-12-12). An Assets
// page opens unfolded.
//
// The row never moves when a tab is chosen (Work Tracker 1719): a tab whose count is still unknown keeps a badge's
// room, so the count landing never pushes the tabs after it.
//
// The Trash tab shows only while the space's Trash holds something (Work Tracker 1716, useTrashTabCount), and is the
// space's Trash target hidden or not: while something of the space drags it appears and wakes (dashed, "Drop to
// Trash"), fills while the drag is over it and takes the drop. A Trash page whose Trash turns out empty lands on the
// space's first tab. Its own chunk (lazy-panes.ts SpaceTabs): a placeholder of its height stands in while it lands, so
// the open tab's content never moves.
//
// The Dashboard tab shows only while the space holds files (Work Tracker 1756, useDashboardTab): a new team or an empty
// My Work opens on Files. Until a read has said, the row keeps its place but draws no tabs, then draws them once (a
// short fade), so it never shows a Dashboard tab and takes it away, nor shifts the tabs to make room for one.

import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  COLLAPSE_WIDTH_MS,
  CollapseWidth,
  FOLDER_CHIP_CLASS,
  FOLDER_SHELF_CLASS,
  FolderStackGlyph,
  folderInks,
} from '@liveworkspace/ui/tab-folder';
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
import { dashboardViewOf, useAssetKinds, useDashboardTab, useTrashTabCount } from './hooks';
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
/** The tabs that run the space rather than hold its work: drawn after a rule. */
const MANAGE_TABS: ReadonlySet<SpaceTab> = new Set(['people', 'usage', 'audit']);
const TAB_ON = 'border-brand-600 text-slate-900 dark:border-brand-400 dark:text-white';
const BADGE = 'min-w-[1.625rem] rounded-full px-1.5 py-px text-center text-[11px] tabular-nums';
const TAB_OFF =
  'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100';

// The Assets folder's ink: the app's own brand, light and dark, so its shelf and chip read as the app's.
const ASSETS_INKS = folderInks('var(--color-brand-600)', 'var(--color-brand-300)');

// One key of the row: a tab, or one of the Assets folder's kinds.
type Key = SpaceTab | `kind:${AssetKind}`;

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
  /** Every tab the space offers, Trash included: it is drawn only while its Trash holds something. */
  tabs: readonly SpaceTab[];
  current: SpaceTab;
  /** The tabs that count: a number, or null while it is unknown (its badge's room kept). */
  counts?: Partial<Record<SpaceTab, number | null>>;
  /** The Assets folder's kinds, where the page adds its own (a team's Brand); else the host's for the space. */
  kinds?: readonly AssetKind[];
  onTab: (tab: SpaceTab) => void;
}) {
  const { view, navigate } = useExplorer();
  const refs = useRef<Partial<Record<Key, HTMLButtonElement | null>>>({});
  const list = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const trash = useTrashTarget(space);
  const trashCount = useTrashTabCount(space, current);
  // Hidden until the count is known and while it is none; shown while it is the open tab or a drop target. Kept in
  // the row, `hidden`, so a drag that wakes it changes nothing else in the row.
  const showTrash =
    current === 'trash' || trash.state !== 'rest' || (trashCount !== null && trashCount > 0);
  // Null while no read has said whether the space holds files: the row is laid out as it would be with the Dashboard
  // tab, but drawn with none of its tabs (`pending`), and drawn once it is known.
  const dashboardTab = useDashboardTab(space, current);
  const pending = dashboardTab === null && tabs.includes('dashboard');
  const [waited, setWaited] = useState(false);
  if (pending && !waited) setWaited(true);
  const shown = (t: SpaceTab) =>
    t === 'trash' ? showTrash : t === 'dashboard' ? dashboardTab !== false : true;
  const hostKinds = useAssetKinds(space);
  const kinds = given ?? hostKinds;
  const kind = current === 'assets' ? assetKindOfView(view) : null;
  // Unfolded by the chip, or folded by it; null follows the page (unfolded on an Assets page). Any page move hands it
  // back to the page: choosing a kind keeps it unfolded, leaving for another tab folds it.
  const [unfolded, setUnfolded] = useState<boolean | null>(null);
  const [unfoldedFor, setUnfoldedFor] = useState<string | null>(kind);
  if (unfoldedFor !== kind) {
    setUnfoldedFor(kind);
    setUnfolded(null);
  }
  const open = unfolded ?? kind !== null;

  // An emptied Trash, or a Trash page opened on one that holds nothing, lands on the space's first tab: never a blank
  // page.
  const emptyTrash = current === 'trash' && trashCount === 0;
  const team = teamOfSpace(space);
  const offline = 'offline' in space;
  const noDashboard = dashboardTab === false;
  useEffect(() => {
    if (!emptyTrash) return;
    navigate(
      offline || noDashboard
        ? filesViewOf(offline ? { offline: true } : { team })
        : dashboardViewOf({ team })!,
      { replace: true },
    );
  }, [emptyTrash, navigate, offline, noDashboard, team]);

  // The keys the arrows walk: the tabs, with the open folder's kinds after its chip.
  const keys: Key[] = tabs
    .filter(shown)
    .flatMap((t): Key[] =>
      t === 'assets' && open ? ['assets', ...kinds.map((k) => `kind:${k}` as const)] : [t],
    );
  const currentKey: Key = kind && open ? `kind:${kind}` : current;
  const go = (key: Key, arrowed = false) => {
    if (key.startsWith('kind:')) {
      const next = key.slice(5) as AssetKind;
      if (next !== kind) navigate(assetViewOf(next, team));
    } else if (key === 'assets') {
      // The chip folds and unfolds the folder and opens nothing; arrowed onto, it only unfolds.
      setUnfolded(arrowed ? true : !open);
    } else onTab(key as SpaceTab);
  };

  // A narrow screen scrolls the bar: the open tab is kept in view, and the far edge fades while tabs lie past it.
  const [more, setMore] = useState(false);
  const measure = () => {
    const el = list.current;
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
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
  // Again when a count lands: its badge widens the tabs, and a phone's open People tab was left cut at the edge. The
  // open Assets folder shows its chip and its open kind both, once its kinds have slid out.
  const countsKey = tabs.map((t) => counts[t] ?? '').join(',');
  useEffect(() => {
    const keep = () => {
      const el = list.current;
      const on = refs.current[currentKey];
      if (!el || !on || el.scrollWidth <= el.clientWidth) return;
      const box = el.getBoundingClientRect();
      const at = (node: Element) => node.getBoundingClientRect().left - box.left + el.scrollLeft;
      const end = at(on) + on.offsetWidth;
      const left = open && shelf.current ? at(shelf.current) : at(on);
      // Room after the open one for the row's fade, as much as fits beside the chip: on a phone the chip and Brand
      // only just fit, and a full margin scrolled the chip to "ssets".
      const right = end + Math.max(0, Math.min(24, el.clientWidth - (end - left)));
      // The chip and the open kind both, where they fit; else the open one.
      if (right - left > el.clientWidth) el.scrollLeft = Math.max(0, right - el.clientWidth);
      else if (el.scrollLeft > left) el.scrollLeft = left;
      else if (el.scrollLeft + el.clientWidth < right) el.scrollLeft = right - el.clientWidth;
    };
    keep();
    if (!open) return;
    const timer = window.setTimeout(keep, COLLAPSE_WIDTH_MS + 20);
    return () => window.clearTimeout(timer);
  }, [currentKey, countsKey, open]);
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

  return (
    // The bar: the tabs, and on a wide screen the list's controls at its right end (controls-slot.ts), the row's line
    // running under both.
    <div className="-mx-1 flex min-w-0" data-space-tabs-bar="">
      <div
        role="tablist"
        aria-label={label}
        data-space-tabs=""
        data-more={more ? '' : undefined}
        data-tabs-pending={pending ? '' : undefined}
        aria-busy={pending || undefined}
        ref={list}
        onScroll={measure}
        // Drawn once it is known whether the Dashboard tab shows; a row that waited fades in rather than popping.
        // The row's line stays; only its tabs wait.
        className={`${pending ? '[&>*]:invisible' : waited ? 'motion-safe:[&>*]:animate-fade-in' : ''} relative isolate flex min-w-0 flex-1 gap-1 overflow-x-auto max-sm:gap-0 data-[more]:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] max-sm:data-[more]:[mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)] border-b border-slate-200 px-1 pt-1 [scrollbar-width:none] dark:border-slate-700`}
      >
        {tabs.map((t) => {
          if (t === 'assets') {
            return (
              <div
                key={t}
                ref={shelf}
                data-assets-folder=""
                data-expanded={open ? '' : undefined}
                style={ASSETS_INKS}
                // The shelf stands on the row's line as the tabs do; its tint rounds on top like a tab.
                className={`${FOLDER_SHELF_CLASS} -mb-px flex h-11 shrink-0 items-end pr-0.5 max-sm:mx-0.5 ${
                  // Shut, the shelf's tint is dimmed, so it never reads as the selected tab.
                  open
                    ? ''
                    : 'before:!bg-[color-mix(in_srgb,var(--tf)_4%,transparent)] dark:before:!bg-[color-mix(in_srgb,var(--tfd)_3%,transparent)]'
                }`}
              >
                <button
                  ref={ref('assets')}
                  type="button"
                  role="tab"
                  id="space-tab-assets"
                  // The open folder's selected tab is its open kind; the chip says the folder is open.
                  aria-selected={kind !== null && !open}
                  aria-expanded={open}
                  aria-controls="space-panel-assets"
                  aria-description={
                    open
                      ? `A folder of ${kinds.length === 1 ? '1 kind' : `${kinds.length} kinds`}, open: its kinds are beside it.`
                      : `A folder of ${kinds.length === 1 ? '1 kind' : `${kinds.length} kinds`}: shows them beside it.`
                  }
                  tabIndex={current === 'assets' && !open ? 0 : -1}
                  data-space-tab="assets"
                  data-team-tab="assets"
                  data-folder-chip=""
                  onClick={() => go('assets')}
                  onKeyDown={keyDown('assets')}
                  className={`${FOLDER_CHIP_CLASS} !h-11 max-sm:!pl-2.5 ${open ? 'after:hidden' : ''}`}
                >
                  <span aria-hidden className="flex shrink-0 opacity-85">
                    <FolderStackGlyph count={kinds.length} />
                  </span>
                  <span className="text-optical-line">{SPACE_TAB_LABELS.assets}</span>
                </button>
                {kinds.map((k) => {
                  const on = k === kind;
                  return (
                    <CollapseWidth key={k} open={open}>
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
                        // The shelf already stands on the row's line: a kind's own -mb-px would drop its underline under the
                        // row's edge, where the scroller clips it. On a phone the kinds take the chip's 13 px and a tighter pad,
                        // so the chip and the open kind both fit.
                        className={`${TAB} !mb-0 max-sm:!px-1.5 max-sm:text-[13px] ${on ? TAB_ON : TAB_OFF}`}
                      >
                        {ASSET_LABELS[k]}
                      </button>
                    </CollapseWidth>
                  );
                })}
              </div>
            );
          }
          const on = t === current;
          const count = counts[t];
          const target = t === 'trash' && trash.state !== 'rest';
          // The space's running (People, Usage, Audit Log) stands apart from its work, after a quiet rule.
          const firstManage =
            MANAGE_TABS.has(t) && !tabs.slice(0, tabs.indexOf(t)).some((x) => MANAGE_TABS.has(x));
          return (
            <Fragment key={t}>
              {firstManage && tabs.some((x) => !MANAGE_TABS.has(x)) ? (
                <span
                  aria-hidden
                  data-space-tabs-rule=""
                  className="mx-2 mb-2.5 mt-auto h-5 w-px shrink-0 self-end bg-slate-200 max-sm:mx-1 dark:bg-slate-700"
                />
              ) : null}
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
                className={`${TAB} ${
                  target
                    ? `rounded-t-lg border border-b-2 ${
                        trash.state === 'over'
                          ? `${TRASH_OVER} text-white`
                          : `${TRASH_WAITING} text-brand-800 dark:text-brand-200`
                      }`
                    : on
                      ? TAB_ON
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
            </Fragment>
          );
        })}
      </div>
      <div
        ref={registerControlsSlot}
        data-space-tabs-controls=""
        className="hidden shrink-0 items-center gap-2 border-b border-slate-200 pb-1 pl-3 pr-1 pt-1 empty:pl-0 lg:flex dark:border-slate-700"
      />
    </div>
  );
}
