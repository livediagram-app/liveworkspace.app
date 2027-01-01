'use client';

// Home's dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "Home's dashboard"): under the hero, the
// widgets (Continue, Pinned, Recent, Inbox, Live Now, Most Used and any added) in the person's main and side columns,
// Continue and Pinned drawn as one row over them while they head the two (hasTopRow). Every part rides on Home's one items read (Recent's page with `used`, `newest` and `dash` beside it),
// and one pure pass (`homeDashboard`) decides what each part shows, each item once. The pane's own width sets the
// look: one column below 60rem, the main column 8 of 12 (9 of 12 from 120rem), the phone's compact Continue and small
// pin tiles below 40rem. Edit Layout arranges the widgets by buttons or by dragging; the moves slide into place. Add
// Widget adds My Cards, a Folder or Ask Knowledge ("Widgets you add"), each shown only once added. The editors' panel
// draws this same component, from the same saved layout ("The editors' panel: Home's dashboard", Work Tracker 2057): `host`
// is the little it may differ in (dash-host.ts).

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { addedWidgetOf, type HomeLayout, type HomeWidgetId } from '@liveworkspace/index-client';
import { useNamedEditors } from '../../data/names';
import type { ShownItem } from '../../data/overlay';
import { useItemList } from '../../data/useItemList';
import { homeOpenedLoader } from '../../data/viewLists';
import { appHasInbox } from '../../inbox-apps';
import { FOCUS_RING } from '../../ui/classes';
import { useExplorer } from '../context';
import { HomeFailed } from '../HomeSection';
import { useHomeNew } from '../HomeNew';
import { useThisBrowserItems } from '../ThisBrowser';
import type { AddStep } from './AddWidgetDialog';
import {
  activityOf,
  addWidget,
  crossWidget,
  hasTopRow,
  HOME_BEFORE_MAX,
  homeDashboard,
  moveWidget,
  placeOf,
  removeWidget,
  stretchedIn,
  stepWidget,
} from './dashboard';
import type { HomeDashHost } from './dash-host';
import { editorWords, type LiveInfo } from './live-info';
import { HomeLayoutBar } from './HomeLayoutBar';
import { LayoutBar } from './LayoutBar';
import { useFlip, usePointerDrag, type DragPoint } from './motion';
import type { WidgetDrag } from './drag-session';
import { widgetName, widgetShown, withHidden } from './widget-layout';
import { usePaneWidth } from './pane-width';
import { usePins } from './pins';
import { HomeNothing, TopSkeleton, WidgetSkeleton } from './placeholders';
import type { Look } from './RecentWidget';
import { rowsOf } from './rows';
import { useHomeDash } from './useHomeDash';
import { useHomeLayout } from './useHomeLayout';
import { FAN_PIECE } from '../../ui/classes';
import { DASHBOARD_FAN, fanIndex, useFirstLoadFanIn } from '../../ui/first-load';

// The panels and Edit Layout's bar stay out of the Explorer's first load (its budget,
// liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits"): the dashboard itself (Home's read,
// the pass, the layout) is in it, and each panel is a chunk of its own, fetched as the dashboard mounts, beside Home's
// read, so it is in hand by the time there is anything for it to show. While one lands, its loading look stands in.
const loadContinue = () => import('./ContinuePanel');
const loadPinned = () => import('./PinnedPanel');
const loadRecent = () => import('./RecentWidget');
const loadInbox = () => import('./InboxWidget');
const loadLiveNow = () => import('./LiveNowWidget');
const loadMostUsed = () => import('./MostUsedWidget');
const loadEditBar = () => import('./WidgetEditBar');
const ContinuePanel = lazy(() => loadContinue().then((m) => ({ default: m.ContinuePanel })));
const PinnedPanel = lazy(() => loadPinned().then((m) => ({ default: m.PinnedPanel })));
const RecentWidget = lazy(() => loadRecent().then((m) => ({ default: m.RecentWidget })));
const InboxWidget = lazy(loadInbox);
const LiveNowWidget = lazy(() => loadLiveNow().then((m) => ({ default: m.LiveNowWidget })));
const MostUsedWidget = lazy(() => loadMostUsed().then((m) => ({ default: m.MostUsedWidget })));
const WidgetEditBar = lazy(() => loadEditBar().then((m) => ({ default: m.WidgetEditBar })));
// The widgets a person adds, and Add Widget, are fetched only when one is on Home or the dialog opens.
const AddedWidget = lazy(() => import('./AddedWidget'));
const AddWidgetDialog = lazy(() =>
  import('./AddWidgetDialog').then((m) => ({ default: m.AddWidgetDialog })),
);

// Pane widths, in px (rem × 16): one column below 60rem, a phone's look below 40rem, Before That from 72rem, the
// wider main column from 120rem.
const SINGLE_BELOW = 960;
const PHONE_BELOW = 640;
const BEFORE_FROM = 1152;
const VERY_WIDE_FROM = 1920;

// Home's read: recent items beyond the usual page, so every part fills after the ones above take theirs.
const HOME_READ_MORE = 16;

// Kept here too, where the space Dashboard and the tests have always found them.
export { WIDGET_NAMES, widgetName, widgetShown, withHidden } from './widget-layout';
export { usePaneWidth } from './pane-width';

type HomeColumn = 'main' | 'side';

const live = (i: ShownItem) => i.trashedAt === null;
const notHidden = (i: ShownItem) => live(i) && !i.hiddenFromRecent;

export function HomeDashboard({ host = null }: { host?: HomeDashHost | null }) {
  const {
    client,
    app,
    overlay,
    epoch,
    returns,
    onHome,
    viewerId,
    folders,
    inboxHost,
    only,
    toast,
    onWorkspace,
  } = useExplorer();
  const openId = host?.openId ?? null;
  const { ref, width } = usePaneWidth<HTMLDivElement>();
  // The Explorer's first load fans the dashboard in as it is first drawn, its panels with their loading looks if the
  // read is still out (ui/first-load.ts, one-explorer.md "The first load fans in").
  useFirstLoadFanIn(ref, host === null);
  useEffect(() => {
    void loadContinue();
    void loadPinned();
    void loadRecent();
    void loadInbox();
    void loadLiveNow();
    void loadMostUsed();
    void loadEditBar();
  }, []);
  const single = width < (host?.singleBelow ?? SINGLE_BELOW);
  const phone = width < PHONE_BELOW;

  // Home's one read: Recent's page carries Most Used, New and the dashboard (`dash`) in the same request.
  const recentLoad = useMemo(
    () => homeOpenedLoader(client, undefined, undefined, HOME_READ_MORE, only),
    [client, only],
  );
  const recent = useItemList({
    key: `home-recent:${only ?? 'all'}`,
    load: recentLoad,
    overlay,
    belongs: notHidden,
    epoch,
    fresh: returns,
  });
  const made = useHomeNew();
  const dash = useHomeDash();
  // Live Now's editors by name: the index keeps only their ids (one-explorer.md "Live Now").
  const liveRows = useNamedEditors(dash.live);
  const layoutState = useHomeLayout(dash.layout, dash.error);
  const { live: local } = useThisBrowserItems();
  const pinsStore = usePins();

  // What Home's read said of the pins seeds the store every menu reads; the store's own changes show at once.
  const { seed } = pinsStore;
  useEffect(() => {
    if (dash.answered) seed(dash.pins);
  }, [dash.answered, dash.pins, seed]);
  const pins = useMemo(() => {
    if (!pinsStore.ids) return dash.pins;
    const byId = new Map(dash.pins.map((p) => [p.id, p]));
    return pinsStore.ids.flatMap((id) => {
      const item = byId.get(id) ?? pinsStore.items.get(id);
      return item ? [overlay.apply(item)].filter(live) : [];
    });
  }, [pinsStore.ids, pinsStore.items, dash.pins, overlay]);

  const inboxShown = appHasInbox(app);
  const knowledgeShown = Boolean(inboxHost?.actions?.api?.('liveknowledge'));
  const can = useMemo(
    () => ({
      inbox: inboxShown,
      cards: inboxShown && viewerId !== null,
      knowledge: knowledgeShown,
      // A space Dashboard's widgets, across every space you are in (one-explorer.md "One set of widgets").
      spaces: true,
    }),
    [inboxShown, viewerId, knowledgeShown],
  );
  // The layout without the widgets this page can't show (the Inbox where the app has none, say).
  const layout = useMemo<HomeLayout>(
    () => ({
      main: layoutState.layout.main.filter((w) => widgetShown(w, can)),
      side: layoutState.layout.side.filter((w) => widgetShown(w, can)),
    }),
    [layoutState.layout, can],
  );
  // A pin made while Pinned is off Home says where to see it, with the way to put it back.
  const { tellHome } = pinsStore;
  const { ready: layoutReady, update: updateLayout } = layoutState;
  const pinnedShown = layout.side.includes('pinned') || layout.main.includes('pinned');
  useEffect(() => {
    if (!layoutReady) return;
    tellHome({
      shown: pinnedShown,
      add: () => updateLayout((l) => addWidget(l, 'pinned', false)),
    });
    return () => tellHome({ shown: pinnedShown, add: null });
  }, [layoutReady, pinnedShown, tellHome, updateLayout]);
  const folderName = useCallback(
    (id: string) => folders.byId.get(id)?.name ?? null,
    [folders.byId],
  );
  const nameOf = (id: HomeWidgetId) => widgetName(id, folderName);

  // Recent takes only what it shows, so Most Used below it still fills: the widget says how many fit. Live Now claims
  // before both (dashboard.ts claimOrder).
  const [recentFit, setRecentFit] = useState<number | null>(null);
  const fitChanges = useRef(0);
  const onRecentFit = useCallback((n: number) => {
    // A fit that keeps changing (its column's height depending on what it leaves) settles on the larger.
    fitChanges.current += 1;
    setRecentFit((had) => (had === n ? had : fitChanges.current > 6 ? Math.max(had ?? 0, n) : n));
  }, []);

  const veryWide = width >= VERY_WIDE_FROM;
  const mainSpan = veryWide ? 'col-span-9' : 'col-span-8';
  const sideSpan = veryWide ? 'col-span-3' : 'col-span-4';
  const editing = layoutState.editing;
  // Continue and Pinned heading the two columns are drawn as one row over them, and the columns hold what is below.
  const top = hasTopRow(layout);
  const below: HomeLayout = top
    ? { main: layout.main.slice(1), side: layout.side.slice(1) }
    : layout;
  const showMain = below.main.length > 0 || editing;
  const showSide = below.side.length > 0 || editing;
  const two = !single && showMain && showSide;
  const lookOf = (column: HomeColumn): Look => {
    if (phone) return 'narrow';
    if (single || !two) return 'wide';
    return column === 'main' ? 'wide' : 'narrow';
  };
  // Each list widget takes only the rows its look shows, so the ones after it fill.
  const columnOf = (id: HomeWidgetId): HomeColumn => (layout.main.includes(id) ? 'main' : 'side');
  const liveMax = rowsOf('live', lookOf(columnOf('live')));
  const usedMax = rowsOf('used', lookOf(columnOf('used')));
  // Before That sits under Continue only where it has a wide place.
  const continueWide = top || lookOf(columnOf('continue')) === 'wide';
  const beforeMax = width >= BEFORE_FROM && continueWide ? HOME_BEFORE_MAX : 0;

  const parts = useMemo(() => {
    // In an editor's panel the open item is This <Kind>'s: Continue would otherwise always offer it.
    const other = (i: { id: string }) => i.id !== openId;
    // Most Used's come with Recent's page, and one edited but never opened has no open to go by.
    const opened = [...recent.items, ...local].filter((i) => i.lastOpenedAt !== null && other(i));
    const madeShown = made.error ? [] : made.shown.filter(other);
    const used = recent.items.filter((i) => other(i) && (i.useOpens ?? i.useDays ?? 0) > 0);
    return homeDashboard({
      activity: activityOf<ShownItem | (typeof local)[number]>(opened, madeShown),
      pins,
      live: liveRows.filter((l) => other(l.item)),
      used: used.sort((a, b) => (b.useOpens ?? b.useDays ?? 0) - (a.useOpens ?? a.useDays ?? 0)),
      layout,
      beforeMax,
      recentMax: recentFit ?? undefined,
      liveMax,
      usedMax,
    });
  }, [
    openId,
    recent.items,
    local,
    made.error,
    made.shown,
    pins,
    liveRows,
    layout,
    beforeMax,
    recentFit,
    liveMax,
    usedMax,
  ]);

  // The red Live mark: a live call, or an edit in the past hour by someone else or by an agent (the person's own too).
  // With nothing pinned, Pinned offers the person's latest: Continue's, or Recent's with no Continue.
  const latest = (parts.continueWith ?? parts.recent[0])?.item;
  const suggest = latest && 'app' in latest ? latest : null;
  const calls = dash.calls;
  const liveOf = useMemo(() => {
    const edited = new Map<string, LiveInfo>();
    for (const l of liveRows) {
      if (!l.editor) continue;
      const { who, face, mine } = editorWords(l.editor, viewerId);
      if (mine && !l.editor.agent) continue;
      edited.set(l.item.id, { kind: 'edited', name: who, face, at: l.editedAt });
    }
    return (id: string): LiveInfo | null => {
      const call = calls[id];
      if (call && call.people > 0) return { kind: 'call', ...call };
      return edited.get(id) ?? null;
    };
  }, [liveRows, calls, viewerId]);

  const loading = recent.loading || made.loading;
  const failed = !recent.loading && Boolean(recent.error);
  const retry = () => {
    onHome?.('Loaded', 'Retry');
    recent.retry();
    dash.retry();
  };
  const pickFrom = (section: 'MostUsed' | 'Recent') => (seeLink: boolean) =>
    onHome?.('Selected', seeLink ? 'SeeMore' : section);

  const inbox = useExplorer().inbox;
  const inboxEmpty =
    !inboxShown || (!inbox.loading && (inbox.data === null || isInboxEmpty(inbox.data)));
  // With an item open in an editor there is something, though its panel leaves it out: the widgets stay, as on Home.
  const nothing =
    openId === null &&
    !loading &&
    !failed &&
    !dash.loading &&
    !parts.continueWith &&
    pins.length === 0 &&
    parts.recent.length === 0 &&
    parts.live.length === 0 &&
    parts.used.length === 0 &&
    inboxEmpty;

  // Edit Layout: moves laid as they happen, announced, sliding into place.
  const grid = useRef<HTMLDivElement>(null);
  const widgetEl = (id: HomeWidgetId) =>
    grid.current?.querySelector<HTMLElement>(`[data-flip="widget-${id}"]`) ?? null;
  const [announce, setAnnounce] = useState('');
  const say = (widget: HomeWidgetId, next: HomeLayout) => {
    const at = placeOf(next, widget);
    if (!at) return;
    setAnnounce(
      `${nameOf(widget)} moved to place ${at.index + 1} of ${at.size} in the ${at.column} column.`,
    );
  };
  const dragging = useRef<HomeWidgetId | null>(null);
  const layoutRef = useRef(layout);
  useInsertionEffect(() => {
    layoutRef.current = layout;
  });
  const canArrange = host ? host.arrange : !single;
  const arranging = editing && canArrange;
  // Where a widget lands comes with the grip pressed (drag-session.ts).
  const landing = useRef<WidgetDrag['place'] | null>(null);
  const over = useCallback(
    (point: DragPoint) => landing.current?.(grid.current, point) ?? null,
    [],
  );
  const places = useRef(() => {});
  const begin = usePointerDrag<{ column: HomeColumn; index: number }>({
    arranging,
    over,
    onOver: (place) => {
      const widget = dragging.current;
      if (!widget || !place) return;
      const next = moveWidget(layoutRef.current, widget, place.column, place.index);
      places.current();
      layoutState.update((had) => withHidden(next, had, can));
    },
    onDrop: () => {
      const widget = dragging.current;
      dragging.current = null;
      if (widget && arranging) say(widget, layoutRef.current);
    },
  });

  // After the drag's, so a piece drawn anew under the pointer is held before the others slide.
  const markPlaces = useFlip(grid, [layout.main.join(), layout.side.join(), single, editing]);
  useInsertionEffect(() => {
    places.current = markPlaces;
  });
  const move = (widget: HomeWidgetId, next: HomeLayout) => {
    markPlaces();
    layoutState.update((had) => withHidden(next, had, can));
    say(widget, next);
  };
  // A move by the grip's arrow keys: another column draws the widget anew, so its new grip takes the focus the old one
  // had, and the next arrow goes on from there.
  const [keyed, setKeyed] = useState<{ id: HomeWidgetId } | null>(null);
  const moveByKey = (id: HomeWidgetId, next: HomeLayout) => {
    move(id, next);
    setKeyed({ id });
  };
  useLayoutEffect(() => {
    if (!keyed) return;
    const grip = grid.current
      ?.querySelector(`[data-flip="widget-${keyed.id}"]`)
      ?.querySelector<HTMLElement>('[data-widget-edit-bar] button');
    if (grip && document.activeElement !== grip) grip.focus({ preventScroll: true });
  }, [keyed]);
  // Outside arranging a Remove or a Reset is saved at once, so it says so with an Undo that puts back the layout before
  // it. While arranging it lands on the draft, which Cancel puts back, so it is only said.
  const undoable = (said: string, change: () => void) => {
    const before = layoutState.layout;
    markPlaces();
    change();
    if (editing) setAnnounce(said);
    else
      toast.show(said, {
        action: { label: 'Undo', run: () => layoutState.update(() => before) },
      });
  };
  const resetIt = () => undoable('Layout reset to the default.', layoutState.reset);
  const addIt = () => setAdding({ start: 'choose', replace: null, current: null });
  // One column (a phone, a narrow pane) has no Edit Layout: a pane that narrows while editing leaves it, unsaved, and
  // the saved layout shows in its stacked order. The editors' panel arranges in one column too.
  useEffect(() => {
    if (!canArrange && layoutState.editing) layoutState.cancel();
  }, [canArrange, layoutState]);
  const onEditing = host?.onEditing;
  useEffect(() => onEditing?.(editing), [onEditing, editing]);

  // The widget just added rises in, once.
  const [arrived, setArrived] = useState<HomeWidgetId | null>(null);
  // Add Widget, and a widget's Change Folder or Change Knowledgebase: the dialog, at its step.
  const [adding, setAdding] = useState<{
    start: AddStep;
    replace: HomeWidgetId | null;
    current: string | null;
  } | null>(null);
  const removeAdded = (id: HomeWidgetId) => {
    onWorkspace?.('Widget.Removed');
    undoable(`Removed ${nameOf(id)}.`, () => layoutState.update((l) => removeWidget(l, id)));
  };
  const startEdit = () => {
    markPlaces();
    layoutState.start();
  };
  const cancelEdit = () => {
    markPlaces();
    layoutState.cancel();
  };
  const doneEdit = () => {
    markPlaces();
    if (layoutState.done()) onWorkspace?.('Dashboard.Edited');
  };
  const inHost = host !== null;
  const menuOpen = host?.menuOpen ?? false;
  useEffect(() => {
    if (!layoutState.editing || adding || menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      // A press a dialog over the page already took (Add Widget's own Escape) leaves the edit as it is.
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (inHost) {
        // Taken before the panel's own Escape, which would close it; a drag's own goes first.
        if (grid.current?.querySelector('[data-dragging]')) return;
        e.preventDefault();
        e.stopPropagation();
      }
      layoutState.cancel();
      setAnnounce('Left without saving.');
    };
    window.addEventListener('keydown', onKey, inHost);
    return () => window.removeEventListener('keydown', onKey, inHost);
  }, [layoutState.editing, layoutState.cancel, layoutState, adding, menuOpen, inHost]);

  if (nothing) return <HomeNothing />;

  const widget = (
    id: HomeWidgetId,
    column: HomeColumn,
    row: number,
    stretch: boolean,
    inTop = false,
  ): ReactNode => {
    const place = placeOf(layout, id)!;
    const look = lookOf(column);
    const editBar = editing ? (
      <Suspense fallback={null}>
        <WidgetEditBar
          name={nameOf(id)}
          place={place}
          onGrab={(e, drag) => {
            const el = widgetEl(id);
            if (!el) return;
            dragging.current = id;
            // Another column draws it anew: the drag goes on with that one.
            landing.current = drag.place;
            begin(drag.start, e, el, () => widgetEl(id));
          }}
          onStep={(by) => moveByKey(id, stepWidget(layout, id, by))}
          column={place.column === 'main' ? 'Main column' : 'Side column'}
          onCross={() => moveByKey(id, crossWidget(layout, id))}
          onRemove={addedWidgetOf(id) ? () => removeAdded(id) : undefined}
        />
      </Suspense>
    ) : undefined;
    const grow = stretch ? 'flex-1' : '';
    // Its place in the first load's fan: after the layout bar and the top row, row by row across the two columns
    // (main, then side), or down the one.
    const fanAt = two
      ? 2 + row * 2 + (column === 'main' ? 0 : 1)
      : 2 + (column === 'main' ? 0 : below.main.length) + row;
    // Beside an elastic Recent, a list keeps its full height, so Recent's fit never chases what the list was left.
    const steady = two && columnOf('recent') !== column;
    const ring = editing
      ? 'ring-2 ring-brand-200 ring-offset-2 ring-offset-transparent dark:ring-brand-400/30'
      : '';
    const added = addedWidgetOf(id);
    let body: ReactNode;
    if (id === 'continue')
      body = loading ? (
        <TopSkeleton />
      ) : (
        <Suspense fallback={<TopSkeleton />}>
          <ContinuePanel
            continueWith={parts.continueWith}
            before={parts.before}
            liveOf={liveOf}
            look={
              phone
                ? 'compact'
                : (inTop ? host !== null && !single : look === 'narrow')
                  ? 'over'
                  : 'beside'
            }
            fill={inTop}
            pinsKept={pinnedShown}
            editBar={editBar}
            onPick={onHome ? pickFrom('Recent') : undefined}
            className={`h-full ${ring}`}
          />
        </Suspense>
      );
    else if (id === 'pinned')
      body = loading ? (
        <TopSkeleton />
      ) : (
        <Suspense fallback={<TopSkeleton />}>
          <PinnedPanel
            look={inTop ? 'row' : look}
            pins={pins}
            loading={dash.loading && !pinsStore.ids}
            failed={dash.error && pins.length === 0}
            onRetry={dash.retry}
            liveOf={liveOf}
            small={phone}
            draggable={!single}
            suggest={suggest}
            editBar={editBar}
            className={`h-full ${ring}`}
          />
        </Suspense>
      );
    else if (added) {
      const fallback = <WidgetSkeleton id={id.replace(':', '-')} title={nameOf(id)} />;
      body = (
        <Suspense fallback={fallback}>
          <AddedWidget
            id={id}
            look={look}
            editBar={editBar}
            steady={steady}
            className={`h-full ${ring}`}
            onChange={(start, current) => setAdding({ start, replace: id, current })}
            onRemove={() => removeAdded(id)}
          />
        </Suspense>
      );
    } else if (id === 'recent')
      body = (
        <Suspense fallback={<WidgetSkeleton id="recent" title="Recent" />}>
          <RecentWidget
            recent={parts.recent}
            look={look}
            elastic={two && stretch}
            editBar={editBar}
            loading={loading}
            liveOf={liveOf}
            onFit={onRecentFit}
            onPick={onHome ? pickFrom('Recent') : undefined}
            className={`h-full ${ring}`}
          />
        </Suspense>
      );
    else if (id === 'inbox')
      body = (
        <Suspense fallback={<WidgetSkeleton id="inbox" title="Inbox" />}>
          <InboxWidget look={look} steady={steady} editBar={editBar} className={`h-full ${ring}`} />
        </Suspense>
      );
    else if (id === 'live')
      body = (
        <Suspense fallback={<WidgetSkeleton id="live-now" title="Live Now" />}>
          <LiveNowWidget
            live={parts.live}
            loading={dash.loading}
            look={look}
            viewerId={viewerId}
            steady={steady}
            twoLine={look === 'narrow' && !phone}
            editBar={editBar}
            className={`h-full ${ring}`}
          />
        </Suspense>
      );
    else
      body = (
        <Suspense fallback={<WidgetSkeleton id="most-used" title="Most Used" />}>
          <MostUsedWidget
            used={parts.used}
            loading={loading}
            look={look}
            steady={steady}
            editBar={editBar}
            onPick={onHome ? pickFrom('MostUsed') : undefined}
            className={`h-full ${ring}`}
          />
        </Suspense>
      );
    return (
      <div
        key={id}
        data-flip={`widget-${id}`}
        data-widget={id}
        data-arrived={arrived === id ? '' : undefined}
        onAnimationEnd={arrived === id ? () => setArrived(null) : undefined}
        className={`flex min-w-0 flex-col ${grow} ${inTop ? '' : FAN_PIECE} ${arrived === id ? ARRIVE : ''} ${host ? HOST_WIDGET : ''}`}
        style={inTop ? undefined : fanIndex(fanAt)}
        {...host?.widgetProps(id, nameOf(id))}
      >
        {body}
      </div>
    );
  };

  const column = (name: HomeColumn, span: string) => {
    const ids = below[name];
    const stretches = stretchedIn(ids);
    return (
      <div
        key={name}
        data-home-column={name}
        className={`flex min-w-0 flex-col gap-5 ${two ? span : 'col-span-12'}`}
      >
        {ids.map((id, i) => widget(id, name, i, id === stretches))}
        {editing && ids.length === 0 ? (
          <div
            data-empty-column=""
            className="flex min-h-40 flex-1 items-center justify-center rounded-[20px] border-2 border-dashed border-brand-200 bg-brand-50/40 px-4 text-center text-[13px] font-medium text-brand-700 dark:border-brand-400/30 dark:bg-brand-500/5 dark:text-brand-200"
          >
            Drag a widget here. Left empty, the other column takes the full width.
          </div>
        ) : null}
      </div>
    );
  };

  // With nothing to continue the row is Pinned's alone; while arranging, Continue's empty panel holds its place.
  const alone = !loading && !parts.continueWith && !editing;
  // In the panel the two halves are equal, so a pin's tile keeps Home's shape in the narrower row (one-explorer.md "The
  // editors' panel: Home's dashboard").
  const topSpan = (name: HomeColumn) => {
    if (single || alone) return 'col-span-12';
    if (host) return 'col-span-6';
    return name === 'main' ? 'col-span-7' : 'col-span-5';
  };
  const topRow = top ? (
    <div
      data-home-top=""
      className={`grid grid-cols-12 gap-5 ${FAN_PIECE}`}
      style={fanIndex(canArrange ? 1 : 0)}
    >
      {(['main', 'side'] as const).map((name) =>
        name === 'main' && alone ? null : (
          <div
            key={name}
            data-home-column={name}
            className={`flex min-w-0 flex-col ${topSpan(name)}`}
          >
            {widget(layout[name][0]!, name, 0, true, true)}
          </div>
        ),
      )}
    </div>
  ) : null;
  const Bar = host ? LayoutBar : HomeLayoutBar;
  const bar = canArrange ? (
    <Bar
      editing={editing}
      ready={layoutState.ready}
      isDefault={layoutState.isDefault}
      hint={host?.hint ?? 'Drag a widget by its grip. Escape leaves without saving.'}
      slot={host?.slot}
      start={host?.start}
      hintShown={inHost}
      onStart={startEdit}
      onReset={resetIt}
      onAdd={addIt}
      onCancel={cancelEdit}
      onDone={doneEdit}
      className={`flex ${FAN_PIECE}`}
      style={fanIndex(0)}
      marker="data-home-layout-bar"
    />
  ) : null;
  return (
    <div
      ref={ref}
      data-home-dashboard=""
      data-home-width={single ? 'single' : veryWide ? 'very-wide' : 'two'}
      style={DASHBOARD_FAN}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
      {failed ? (
        <HomeFailed message="Couldn’t load Home." onRetry={retry} />
      ) : (
        <div ref={grid} className="flex flex-col gap-5">
          {/* Edit Layout covers every widget, Continue and Pinned included, so it stands over them all. */}
          {bar}
          {topRow}
          {adding ? (
            <Suspense fallback={null}>
              <AddWidgetDialog
                start={adding.start}
                current={adding.current}
                layout={layoutState.layout}
                can={can}
                replace={adding.replace}
                toMain={below.side.length === 0 && below.main.length > 0 && !editing}
                update={layoutState.update}
                name={(id) => widgetName(id, folderName)}
                onAdded={(id, said) => {
                  setAdding(null);
                  if (id) {
                    setArrived(id);
                    onWorkspace?.('Widget.Added');
                  }
                  setAnnounce(said);
                }}
                onClose={() => setAdding(null)}
              />
            </Suspense>
          ) : null}
          <div
            data-home-widgets=""
            data-editing={editing ? '' : undefined}
            className={`grid grid-cols-12 items-stretch gap-5`}
          >
            {single ? (
              <div className="col-span-12 flex flex-col gap-5">
                {column('main', 'col-span-12')}
                {column('side', 'col-span-12')}
              </div>
            ) : (
              <>
                {showMain ? column('main', mainSpan) : null}
                {showSide ? column('side', sideSpan) : null}
              </>
            )}
          </div>
        </div>
      )}
      {host?.menu({
        layout,
        editing,
        isDefault: layoutState.isDefault,
        nameOf,
        move,
        remove: removeAdded,
        reset: resetIt,
        add: addIt,
        customise: (id) => {
          const added = addedWidgetOf(id);
          const kind = added?.kind;
          if (!added?.target || (kind !== 'folder' && kind !== 'knowledge')) return null;
          return () => setAdding({ start: kind, replace: id, current: added.target });
        },
      })}
    </div>
  );
}

// A widget in the editors' panel is a stop in the Tab order, so its menu is reachable from the keyboard.
const HOST_WIDGET = `rounded-[20px] ${FOCUS_RING}`;

// A widget just added rises in (explorer.css); under reduced motion it is simply there.
const ARRIVE = 'lw-widget-in';

function isInboxEmpty(
  data: { actions: unknown[]; threads: unknown[] } & Record<string, unknown>,
): boolean {
  return Object.values(data).every((v) => !Array.isArray(v) || v.length === 0);
}
