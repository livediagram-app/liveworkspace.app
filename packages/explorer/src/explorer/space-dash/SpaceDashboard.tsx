'use client';

// A space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard", Work Tracker 1673,
// design A "Bento overview"): the first tab of My Work and of every team, and the one the space opens on. The stats
// row, a Free space's Upgrade to Pro (ProCard, Work Tracker 1757), then the widgets as cards: Recently Changed over Shared by Link, Most Used Images over File Storage, a team's
// People over the Trash (My Work's Trash over Activity), and a team's Activity under File Storage (Work Tracker 1687).
// Every part leads to the tab that holds its detail. One bounded index read (useSpaceDash), the Gallery's read shared
// with the Assets tab, the team's members from its page's own read (DashTeamContext), and the subscription the page
// already holds: no request of a widget's own. From its own chunk (lazy-panes.ts SpaceDashboard).

import { PaneDropCover, useFileDrop } from '../../files/FileDrop';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePointerDrag, type DragPoint } from '../home/motion';
import type { HomeWidgetId } from '@liveworkspace/index-client';
import { TRASH_DAYS_MAX } from '@liveworkspace/api-schema/trash';
import { useTrashCount } from '../../data/trash-count';
import { Callout } from '@liveworkspace/ui/callout';
import { proOn, useSubscription } from '@liveworkspace/subscription-ui';
import { useNamedEditors } from '../../data/names';
import { useSpaceHosts } from '../../library/context';
import { memberName } from '../../teams/rules';
import { useSpaceFree } from '../../teams/plan-badge';
import { useClock } from '../../time';
import { withLens, type ExplorerView } from '../../views';
import { useExplorer } from '../context';
import { useRootPlace } from '../root-place';
import { filesViewOf, trashViewOf } from '../space-tabs/space';
import { ActivityCard, type ActivityFace } from './ActivityCard';
import { ChangedCard } from './ChangedCard';
import { createAt } from '../NewChoices';
import {
  STACK_FIRST,
  STACK_SECOND,
  STACK_THIRD,
  WIDGET_COLUMN,
  STACK_LAST,
  WIDGETS_GRID,
} from './DashCard';
import { ImagesCard, StorageCard } from './ImagesCard';
import { LinksCard } from './LinksCard';
import { PeopleCard } from './PeopleCard';
import { ProCard } from './ProCard';
import { StatsRow, type Stat, type StatViz } from './StatsRow';
import { avatarFill } from '@liveworkspace/account-menu/initials';
import { TrashCard } from './TrashCard';
import { useSharedSpace } from '@liveworkspace/ui/own-space';
import { CARD_LINES, CARD_NAMES } from './card-words';
import { useDashTeam } from './team-context';
import { countWords, editorName, peopleRows, trashLine, type Doing } from './dash-model';
import { useDashGallery, useSpaceDash } from './useSpaceDash';
import {
  addIn,
  COLUMN_NAMES,
  crossIn,
  defaultSpaceColumns,
  isDefaultButPro,
  isSpaceCard,
  placeIn,
  removeIn,
  SPACE_CARDS,
  stepIn,
  type SpaceCardId,
  type SpaceColumns,
  moveIn,
} from './space-layout';
import { useSpaceLayout } from './useSpaceLayout';
import { focusAfterWidget } from './focus-after';
import { WidgetEditBar } from '../home/WidgetEditBar';
import type { DashSpace } from './more-cards-model';
import { usePaneWidth, widgetName } from '../home/HomeDashboard';
import type { AddStep, ExtraOffer } from '../home/AddWidgetDialog';
import { LayoutBar } from '../home/LayoutBar';
import { useControlsSlot, useControlsSlotWide } from '../space-tabs/controls-slot';
import { FAN_PIECE } from '../../ui/classes';
import { DASHBOARD_FAN, fanIndex, useFirstLoadFanIn } from '../../ui/first-load';

// The widgets added on 2026-12-13, each only when a layout holds it: one chunk, loaded on demand.
const more = () => import('./MoreCards');
const WaitingCard = lazy(() => more().then((m) => ({ default: m.WaitingCard })));
const DueSoonCard = lazy(() => more().then((m) => ({ default: m.DueSoonCard })));
const FormsCard = lazy(() => more().then((m) => ({ default: m.FormsCard })));
const AutomationsCard = lazy(() => more().then((m) => ({ default: m.AutomationsCard })));
const CallsCard = lazy(() => more().then((m) => ({ default: m.CallsCard })));
const PinnedCard = lazy(() => more().then((m) => ({ default: m.PinnedCard })));
const UsedCard = lazy(() => more().then((m) => ({ default: m.UsedCard })));
const AddedWidget = lazy(() => import('../home/AddedWidget'));
// Live Now, only when the space's layout holds it: Home's widget, loaded on demand.
const LiveNowWidget = lazy(() =>
  import('../home/LiveNowWidget').then((m) => ({ default: m.LiveNowWidget })),
);
const AddWidgetDialog = lazy(() =>
  import('../home/AddWidgetDialog').then((m) => ({ default: m.AddWidgetDialog })),
);

export function SpaceDashboard({ team }: { team: string | null }) {
  const { viewerId, onCreate, client, onWorkspace } = useExplorer();
  const dashTeam = useDashTeam();
  // The space whose people it shows: any but the reader's own while they are alone in it, whose Dashboard has a row of
  // stats in their place. Its page read them (DashTeamContext).
  const ownShared = useSharedSpace(null);
  const peopleOf = team ?? (ownShared ? (dashTeam?.details.team.id ?? null) : null);
  const { dash, dueTaken, error, retry } = useSpaceDash(team);
  const { hasInbox } = useExplorer();
  // Where this Dashboard's Inbox-based widgets narrow to: this space (owner, 2026-12-13).
  const rootPlace = useRootPlace(team);
  const dashSpace = useMemo<DashSpace>(() => ({ all: false, team }), [team]);
  // An answer is in: a widget its index sends nothing for is left out.
  const rawShown = dash !== null;
  const gallery = useDashGallery(team);
  const { gallery: galleryHost } = useSpaceHosts(team);
  const now = useClock();
  const loading = dash === null && !error;
  // The Explorer's first load fans the Dashboard in as it is first drawn, its cards with their loading looks if the
  // read is still out (ui/first-load.ts, one-explorer.md "The first load fans in").
  const { ref: root, width } = usePaneWidth<HTMLDivElement>();
  useFirstLoadFanIn(root, true);
  // From `lg`, under the space's tabs, Edit Layout stands in the tab bar's right end (controls-slot.ts). The tab bar is
  // outside this pane's container query, so the pane's own width says when it has one column (below 42rem: no Edit
  // Layout). A width not yet laid out counts as wide.
  // On a wide screen the bar waits for the tab bar's slot rather than standing over the widgets for a moment and then
  // leaving them to jump up.
  const slot = useControlsSlot();
  const inTabs = useControlsSlotWide();
  const narrow = width > 0 && width < TWO_COLUMNS_FROM;
  // The read failed with nothing kept to show: its cards say so, and its stats are left out rather than guessed.
  const failed = dash === null && Boolean(error);

  // Who did what, by name: the team's members first (their page read them), else the people store's (useNamedEditors).
  const members = useMemo(() => {
    const names = new Map<string, string>();
    for (const m of dashTeam?.details.members ?? [])
      if (m.userId) names.set(m.userId, memberName(m, m.userId === viewerId));
    return names;
  }, [dashTeam, viewerId]);
  const recentNamed = useNamedEditors(dash?.recent ?? NONE_RECENT);
  const activityNamed = useNamedEditors(dash?.activity ?? NONE_ACTIVITY);
  const recent = useMemo(
    () => recentNamed.map((r) => ({ ...r, who: editorName(r.editor, viewerId, members) })),
    [recentNamed, viewerId, members],
  );
  // Each event's face as the People card and the team's header draw that person: their own name (never "You") and
  // their colour, so one person wears one disc across the page.
  const faces = useMemo(() => {
    const byUser = new Map<string, ActivityFace>();
    for (const m of dashTeam?.details.members ?? [])
      if (m.userId)
        byUser.set(m.userId, {
          name: memberName(m, false),
          email: m.email,
          color: m.color ?? null,
          picture: m.picture ?? null,
        });
    return byUser;
  }, [dashTeam]);
  const activity = useMemo(
    () =>
      activityNamed.map((a) => {
        const who = editorName(a.editor, viewerId, members);
        const member = a.editor?.id ? faces.get(a.editor.id) : undefined;
        const face: ActivityFace | null =
          a.editor && !a.editor.agent
            ? (member ??
              (a.editor.name
                ? { name: a.editor.name, email: null, color: null, picture: null }
                : null))
            : null;
        return { ...a, who, face };
      }),
    [activityNamed, viewerId, members, faces],
  );

  // A team's people and what each is doing, from the same read's edits and events.
  const people = useMemo(() => {
    if (!dashTeam || !peopleOf) return null;
    const doings: Doing[] = [
      ...(dash?.recent ?? []).map((r) => ({
        at: r.editedAt,
        editorId: r.editor?.agent ? null : (r.editor?.id ?? null),
        title: r.item.title,
      })),
      ...(dash?.activity ?? []).map((a) => ({
        at: a.at,
        editorId: a.editor?.agent ? null : (a.editor?.id ?? null),
        title: a.item.title,
      })),
    ];
    return peopleRows(dashTeam.details.members, doings, now);
  }, [dashTeam, peopleOf, dash, now]);
  const isSelf = (row: { member: { id: string; userId: string | null } }) =>
    row.member.id === dashTeam?.details.team.myMemberId ||
    (row.member.userId !== null && row.member.userId === viewerId);

  // The space's tabs each part leads to.
  const space = { team };
  const files = filesViewOf(space);
  const alone = !useSharedSpace(team);
  const images: ExplorerView = team ? { kind: 'gallery', team } : { kind: 'gallery' };
  const usageSummary = useSpaceUsage(team);
  const usage: ExplorerView | null = usageSummary
    ? team
      ? { kind: 'team', id: team, tab: 'usage' }
      : { kind: 'usage' }
    : null;
  const audit: ExplorerView | null = dashTeam?.admin
    ? { kind: 'team', id: dashTeam.details.team.id, tab: 'audit' }
    : null;
  const limit = usageSummary?.limits.imageStorageBytes ?? null;
  // How long this space's Trash keeps what is deleted now: its owner's tier's with Pro on, else the longest.
  const keepDays = usageSummary?.limits.trashDays ?? TRASH_DAYS_MAX;
  const trashTo = trashViewOf(space);
  // The Trash's count: the read's, moved at once by a Trash or Restore made on this page (data/trash-count.ts).
  const trashCount = useTrashCount(client, team ?? '');
  const trash = dash?.trash ?? null;
  // Cheap, and drawn once per answer: worked out each render.
  const stats: Stat[] = [
    {
      id: 'files',
      label: 'Files',
      value: dash ? countWords(dash.items) : null,
      line:
        dash && dash.added.count > 0
          ? `+${countWords(dash.added)} this week`
          : dash
            ? 'None new this week'
            : null,
      good: Boolean(dash && dash.added.count > 0),
      to: files,
      // New this week, of every file.
      viz: dash ? shareRing(dash.added.count, dash.items.count) : undefined,
    },
    {
      id: 'changed',
      label: 'Changed This Week',
      value: dash ? countWords(dash.changed) : null,
      line: dash ? (dash.today.count > 0 ? `${countWords(dash.today)} today` : 'None today') : null,
      to: withLens(files, 'edited:7d'),
      // Touched this week, of every file.
      viz: dash ? shareRing(dash.changed.count, dash.items.count) : undefined,
    },
  ];
  if (people && peopleOf) {
    const editing = people.filter((p) => p.editing).length;
    const invited = (dashTeam?.details.members ?? []).filter(
      (m) => m.status === 'invited' && !m.expired,
    ).length;
    stats.push({
      id: 'people',
      label: 'People',
      value: people.length.toLocaleString(),
      line: editing > 0 ? `${editing} editing now` : invited > 0 ? `${invited} invited` : null,
      good: editing > 0,
      to: { kind: 'team', id: peopleOf, tab: 'people' },
      // Their faces, those editing now first (peopleRows' order), four at most.
      viz: {
        kind: 'faces',
        faces: people.slice(0, FACES_SHOWN).map((p) => {
          const name = memberName(p.member, false);
          return { name, fill: avatarFill(name, p.member.color), live: p.editing };
        }),
        more: Math.max(0, people.length - FACES_SHOWN),
      },
    });
  }
  // Left out against an index older than the Trash card, as any number that can't be known is.
  if (!dash || trash) {
    const line = trash && now ? trashLine(trash, trashCount, now, keepDays, dueTaken) : null;
    stats.push({
      id: 'trash',
      label: 'Trash',
      value:
        trash && now
          ? trashCount !== null && trashCount !== trash.count.count
            ? trashCount.toLocaleString()
            : countWords(trash.count)
          : null,
      line: line?.words ?? null,
      soon: line?.soon,
      // A plain stat while the Trash holds nothing: its Trash tab is hidden then, so there is nowhere to go.
      to: trash && (trashCount ?? trash.count.count) === 0 ? undefined : trashTo,
    });
  }

  // Files dropped on the Dashboard go to the top of its space, where its New makes things.
  const fileDrop = useFileDrop(rootPlace);
  const create = onCreate ? createAt(onCreate, rootPlace) : undefined;
  const showImages = gallery.status !== 'none';
  // Left out against an index older than them (no field in its answer).
  const showLinks = !dash || Boolean(dash.links);
  const showTrash = !dash || Boolean(trash);
  // What this space can show: People where others can be, the images where it keeps a gallery.
  const spaceFree = useSpaceFree(team);
  const can: Record<SpaceCardId, boolean> = {
    changed: true,
    links: showLinks,
    images: showImages,
    storage: showImages,
    people: Boolean(people && peopleOf),
    trash: showTrash,
    activity: true,
    live: !dash || Boolean(dash.live),
    // From the Inbox read: shown wherever the Explorer has an Inbox.
    waiting: hasInbox,
    due: hasInbox,
    forms: hasInbox,
    automations: hasInbox,
    // From the Dashboard's read: left out against an index older than them.
    calls: !rawShown || Boolean(dash?.calls),
    pinned: !rawShown || Boolean(dash?.pins),
    used: !rawShown || Boolean(dash?.used),
    // Only while the space is on Free, with Pro switched on: nothing to remove or add back otherwise.
    // Its admins only (owner, 2026-12-12), so a member can neither see it nor add it back.
    pro: spaceFree && ((!team && !dashTeam) || Boolean(dashTeam?.admin)),
  };
  const fallback = useMemo(
    () => defaultSpaceColumns(peopleOf !== null, showImages),
    [peopleOf, showImages],
  );
  const layoutState = useSpaceLayout(team, fallback);
  const { editing } = layoutState;
  const columns = layoutState.columns;
  // The design's phone stack (Recently Changed, Trash, Shared by Link first, Activity last) holds while the layout
  // is the default, Upgrade to Pro there or gone; an arranged one stacks in its own reading order.
  const stack = isDefaultButPro(columns, fallback) && !editing;
  const STACK: Partial<Record<string, string>> = stack
    ? {
        pro: '-order-4 @2xl:order-none',
        changed: STACK_FIRST,
        trash: STACK_SECOND,
        links: STACK_THIRD,
        activity: STACK_LAST,
      }
    : {};
  const [adding, setAdding] = useState<{
    start: AddStep;
    replace: string | null;
    current: string | null;
  } | null>(null);
  const [announce, setAnnounce] = useState('');
  const grid = useRef<HTMLDivElement | null>(null);
  const knowledgeShown = Boolean(useExplorer().inboxHost?.actions?.api?.('liveknowledge'));
  // One column has no Edit Layout: a pane that narrows while arranging leaves it unsaved, as Home's does.
  useEffect(() => {
    if (narrow && editing) layoutState.cancel();
  }, [narrow, editing, layoutState]);
  useEffect(() => {
    if (!editing || adding) return;
    const onKey = (e: KeyboardEvent) => {
      // A press a dialog over the page already took (Add Widget's own Escape) leaves the edit as it is.
      if (e.key === 'Escape' && !e.defaultPrevented) layoutState.cancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, adding, layoutState]);

  // Upgrade to Pro's own X: gone and saved at once, outside Edit Layout.
  const removePro = () => {
    focusAfterWidget(grid.current, 'pro', narrow && stack ? 'changed' : null, () =>
      layoutState.update((c) => removeIn(c, 'pro')),
    );
    onWorkspace?.('Widget.Removed');
    setAnnounce(
      `${CARD_NAMES.pro} removed. To bring it back, choose Edit Layout${narrow ? ' on a wider screen' : ''}, then Add Widget.`,
    );
  };
  const card = (id: string): ReactNode => {
    switch (id) {
      case 'pro':
        // Not before the saved layout is read: it may have been removed.
        return spaceFree && layoutState.ready ? (
          <ProCard
            team={team}
            organisationId={dashTeam?.details.team.organisationId ?? null}
            now={now}
            myRole={dashTeam?.details.team.myRole ?? null}
            onRemove={editing ? undefined : removePro}
          />
        ) : null;
      case 'changed':
        return (
          <ChangedCard
            rows={recent}
            loading={loading}
            failed={failed}
            files={files}
            onCreate={create}
            uploadTo={rootPlace}
          />
        );
      case 'links':
        return (
          <LinksCard
            links={dash?.links ?? null}
            loading={loading}
            failed={failed}
            alone={alone}
            now={now || null}
          />
        );
      case 'images':
        return <ImagesCard gallery={gallery} host={galleryHost} team={team} assets={images} />;
      case 'storage':
        return (
          <StorageCard
            gallery={gallery}
            files={dash?.files}
            waiting={loading}
            limit={limit}
            to={usage ?? images}
            toLabel={usage ? 'Usage' : 'Assets'}
          />
        );
      case 'people':
        return people && peopleOf ? (
          <PeopleCard
            teamId={peopleOf}
            rows={people}
            loading={false}
            now={now || null}
            isSelf={isSelf}
          />
        ) : null;
      case 'trash':
        return (
          <TrashCard
            trash={trash}
            count={trashCount}
            loading={loading}
            failed={failed}
            now={now || null}
            days={keepDays}
            to={trashTo}
          />
        );
      case 'live':
        return (
          <Suspense fallback={null}>
            <LiveNowWidget
              live={dash?.live ?? NONE_LIVE}
              loading={loading}
              look="narrow"
              viewerId={viewerId}
              twoLine
            />
          </Suspense>
        );
      case 'waiting':
        return (
          <Suspense fallback={null}>
            <WaitingCard space={dashSpace} />
          </Suspense>
        );
      case 'due':
        return (
          <Suspense fallback={null}>
            <DueSoonCard space={dashSpace} />
          </Suspense>
        );
      case 'forms':
        return (
          <Suspense fallback={null}>
            <FormsCard space={dashSpace} />
          </Suspense>
        );
      case 'automations':
        return (
          <Suspense fallback={null}>
            <AutomationsCard space={dashSpace} />
          </Suspense>
        );
      case 'calls':
        return (
          <Suspense fallback={null}>
            <CallsCard
              space={dashSpace}
              live={dash?.calls ?? NONE_CALLS}
              loading={loading}
              failed={failed}
            />
          </Suspense>
        );
      case 'pinned':
        return (
          <Suspense fallback={null}>
            <PinnedCard pins={dash?.pins ?? NONE_PINS} loading={loading} failed={failed} />
          </Suspense>
        );
      case 'used':
        return (
          <Suspense fallback={null}>
            <UsedCard used={dash?.used ?? NONE_USED} loading={loading} failed={failed} />
          </Suspense>
        );
      case 'activity':
        return (
          <ActivityCard
            rows={activity}
            loading={loading}
            failed={failed}
            now={now || null}
            audit={audit}
          />
        );
      default:
        // A folder's or knowledgebase's widget, as Home draws it.
        return (
          <Suspense fallback={null}>
            <AddedWidget
              id={id as HomeWidgetId}
              look="narrow"
              steady
              onChange={(start, current) => setAdding({ start, replace: id, current })}
              onRemove={() => {
                onWorkspace?.('Widget.Removed');
                layoutState.update((c) => removeIn(c, id));
              }}
            />
          </Suspense>
        );
    }
  };
  const shown = (id: string) => (isSpaceCard(id) ? can[id] : true);
  const nameOf = (id: string) =>
    isSpaceCard(id) ? CARD_NAMES[id] : widgetName(id as HomeWidgetId);
  // A drag by the grip, as on Home (owner, 2026-12-12): the widget follows the pointer and the columns make room.
  const dragging = useRef<string | null>(null);
  const columnsRef = useRef(columns);
  useInsertionEffect(() => {
    columnsRef.current = columns;
  });
  const arranging = editing && !narrow;
  const over = useCallback((point: DragPoint) => spaceDropPlace(grid.current, point), []);
  const begin = usePointerDrag<{ column: number; index: number }>({
    arranging,
    over,
    onOver: (place) => {
      const id = dragging.current;
      if (!id || !place) return;
      const next = moveIn(columnsRef.current, id, place.column, place.index);
      if (next !== columnsRef.current) layoutState.change(next);
    },
    onDrop: () => {
      const id = dragging.current;
      dragging.current = null;
      const at = id ? placeIn(columnsRef.current, id) : null;
      if (id && at && arranging)
        setAnnounce(
          `${nameOf(id)} moved to place ${at.index + 1} of ${at.size} in the ${(COLUMN_NAMES[at.column] ?? 'column').toLowerCase()}.`,
        );
    },
  });
  const widget = (id: string, row: number, columnAt: number, across: number) => {
    const at = placeIn(columns, id);
    const body = card(id);
    if (!body || !at) return null;
    return (
      <div
        key={id}
        data-space-widget={id}
        // Its place in the first load's fan: after the stats and the layout bar, row by row across the columns.
        style={fanIndex(2 + row * across + columnAt)}
        className={`flex min-w-0 flex-col ${FAN_PIECE} ${STACK[id] ?? ''} ${
          editing
            ? // One framed panel, the move bar its top strip, as on Home: no gap between the bar and the card.
              'overflow-hidden rounded-2xl ring-2 ring-brand-200 dark:ring-brand-400/30 [&>*:last-child]:rounded-t-none [&>*:last-child]:border-t-0'
            : ''
        }`}
      >
        {editing ? (
          <WidgetEditBar
            name={nameOf(id)}
            place={at}
            column={COLUMN_NAMES[at.column] ?? 'Column'}
            onGrab={(e, drag) => {
              const el = (e.currentTarget as HTMLElement).closest<HTMLElement>(
                '[data-space-widget]',
              );
              if (!el) return;
              dragging.current = id;
              begin(drag.start, e, el);
            }}
            onStep={(by) => layoutState.change(stepIn(columns, id, by))}
            onCross={(by) => {
              const next = crossIn(columns, id, by);
              layoutState.change(next);
              const now = placeIn(next, id);
              if (now)
                setAnnounce(
                  `${nameOf(id)} moved to the ${(COLUMN_NAMES[now.column] ?? 'column').toLowerCase()}.`,
                );
            }}
            onRemove={() => {
              layoutState.change(removeIn(columns, id));
              onWorkspace?.('Widget.Removed');
              setAnnounce(`${nameOf(id)} removed.`);
            }}
          />
        ) : null}
        {body}
      </div>
    );
  };
  // Add Widget offers every card this space can show here (those on it marked Added), then Home's Folder and Ask
  // Knowledge.
  const placed = new Set(columns.flat());
  const extra: ExtraOffer[] = SPACE_CARDS.filter((id) => can[id]).map((id) => ({
    id,
    name: CARD_NAMES[id],
    line: CARD_LINES[id],
    added: placed.has(id),
  }));
  // Add Widget speaks Home's layout: this one's three columns, seen as one list.
  const asHome = { main: [] as HomeWidgetId[], side: columns.flat() as HomeWidgetId[] };
  const updateAsHome = (fn: (l: typeof asHome) => typeof asHome) =>
    layoutState.update((c) => {
      const before = c.flat();
      const after = fn({ main: [], side: c.flat() as HomeWidgetId[] });
      const ids = [...after.main, ...after.side] as string[];
      const added = ids.filter((w) => !before.includes(w));
      const gone = before.filter((w) => !ids.includes(w));
      for (let i = 0; i < added.length; i++) onWorkspace?.('Widget.Added');
      let next = c;
      if (added.length === 1 && gone.length === 1) return addIn(c, added[0]!, gone[0]);
      for (const w of gone) next = removeIn(next, w);
      for (const w of added) next = addIn(next, w);
      return next;
    });
  const visible = columns.map((col) => col.filter(shown)) as SpaceColumns;
  return (
    <div
      ref={root}
      {...fileDrop.handlers}
      className="@container relative"
      data-space-dash={team ?? 'personal'}
      style={DASHBOARD_FAN}
    >
      <PaneDropCover over={fileDrop.over} place={rootPlace} />
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
      <div className="flex flex-col gap-4">
        {error ? (
          <Callout tone="error" size="md" action={{ label: 'Try Again', onSelect: retry }}>
            Couldn’t load this dashboard.
          </Callout>
        ) : null}
        {/* A Dashboard with people has no stats row (owner, 2026-12-12: its cards say the same, better). */}
        {peopleOf ? null : (
          <div className={FAN_PIECE} style={fanIndex(0)}>
            <StatsRow stats={failed ? stats.filter((s) => s.value !== null) : stats} />
          </div>
        )}
        {/* Edit Layout, as Home's (one-explorer.md "One set of widgets"): from two columns, where moves mean something.
            From `lg` it stands at the right end of the tab bar, so the widgets start straight under the tabs (Work
            Tracker 1854); narrower, a bar of its own over them. */}
        {inTabs && (narrow || !slot) ? null : (
          <LayoutBar
            editing={editing}
            ready={layoutState.ready}
            isDefault={layoutState.isDefault}
            hint={
              inTabs
                ? 'Escape leaves without saving.'
                : 'Move a widget with its buttons. Escape leaves without saving.'
            }
            slot={inTabs ? slot : null}
            onStart={layoutState.start}
            onReset={() => {
              layoutState.reset();
              setAnnounce('Layout reset to the default.');
            }}
            onAdd={() => setAdding({ start: 'choose', replace: null, current: null })}
            onCancel={layoutState.cancel}
            onDone={() => {
              onWorkspace?.('Dashboard.Edited');
              layoutState.done();
            }}
            className={`hidden @2xl:flex ${FAN_PIECE}`}
            style={fanIndex(1)}
            marker="data-space-layout-bar"
          />
        )}
        {adding ? (
          <Suspense fallback={null}>
            <AddWidgetDialog
              where="this Dashboard"
              extra={extra}
              start={adding.start}
              current={adding.current}
              layout={asHome}
              can={{ cards: false, knowledge: knowledgeShown }}
              replace={(adding.replace as HomeWidgetId | null) ?? null}
              toMain={false}
              update={updateAsHome}
              name={(id) => nameOf(id)}
              onAdded={(_id, said) => {
                setAdding(null);
                setAnnounce(said);
              }}
              onClose={() => setAdding(null)}
            />
          </Suspense>
        ) : null}
        <div ref={grid} className={WIDGETS_GRID}>
          {visible.map((col, c) => (
            // Every column stands, empty or not, so each keeps its place in the grid.
            <div key={c} className={WIDGET_COLUMN} data-space-column={c}>
              {col.map((id, k) => widget(id, k, c, visible.length))}
              {editing && col.length === 0 ? (
                <div className="flex min-h-32 items-center justify-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/40 px-4 text-center text-[13px] font-medium text-brand-700 dark:border-brand-400/30 dark:bg-brand-500/5 dark:text-brand-200">
                  Move a widget here with its Left or Right buttons.
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const NONE_RECENT: never[] = [];
const NONE_LIVE: never[] = [];
const NONE_CALLS: never[] = [];
const NONE_PINS: never[] = [];
const NONE_USED: never[] = [];

/** The pane width, in px, from which the widgets stand in columns (Tailwind's `@2xl`, 42rem). */
const TWO_COLUMNS_FROM = 672;

/** Faces the People stat shows before "+N". */
const FACES_SHOWN = 4;

/** A ring of `part` of `whole`, its share as a percentage in the middle; nothing for an empty space. */
function shareRing(part: number, whole: number): StatViz | undefined {
  if (whole <= 0) return undefined;
  const share = Math.min(1, part / whole);
  return { kind: 'ring', share, caption: `${Math.round(share * 100)}%` };
}
const NONE_ACTIVITY: never[] = [];

/** The space's usage summary while the subscription service has it (Pro on, answered): null otherwise. It reads the
 *  subscription the page already holds. */
function useSpaceUsage(team: string | null) {
  const load = useSubscription();
  if (!proOn() || load.status !== 'ready') return null;
  return team ? (load.me.teams.find((t) => t.teamId === team) ?? null) : load.me.personal;
}

/** The column and place a drag's pointer is over: the nearest column, then before the first widget whose middle is
 *  below the pointer (Home's dropPlace, for three columns). */
function spaceDropPlace(
  grid: HTMLElement | null,
  point: DragPoint,
): { column: number; index: number } | null {
  if (!grid) return null;
  let best: HTMLElement | null = null;
  let bestD = Infinity;
  for (const c of grid.querySelectorAll<HTMLElement>('[data-space-column]')) {
    const r = c.getBoundingClientRect();
    const dx = point.x < r.left ? r.left - point.x : point.x > r.right ? point.x - r.right : 0;
    const dy = point.y < r.top ? r.top - point.y : point.y > r.bottom ? point.y - r.bottom : 0;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  if (!best) return null;
  const widgets = [...best.querySelectorAll<HTMLElement>(':scope > [data-space-widget]')].filter(
    (w) => w.dataset.dragging === undefined,
  );
  let index = widgets.length;
  for (let i = 0; i < widgets.length; i += 1) {
    const r = widgets[i]!.getBoundingClientRect();
    if (point.y < r.top + r.height / 2) {
      index = i;
      break;
    }
  }
  return { column: Number(best.dataset.spaceColumn), index };
}
