'use client';

// The editors' panel as a mini dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a mini
// dashboard", owner 2026-12-15, Work Tracker 1858, design Option A): This <Kind> across the top, always first, then the
// person's widgets in a left and a right column (stacked below 34rem of panel). Every widget is a dashboard's own card
// (PanelWidget.tsx). The header's slot (header-slot.tsx) holds New <Kind> (PanelNew.tsx, Work Tracker 1915), Open
// Explorer (PanelOpenExplorer.tsx, Work Tracker 2042) and Edit Widgets (Work Tracker 2053), in that order.
//
// Two ways arrange the widgets, sharing every change (move, remove, reset, add):
// - The widget menu (Work Tracker 2039): a right-click, a long press, the Menu key, Shift+F10 or Enter on a widget opens
//   the one widget menu every app's widgets share (the workbench's, handed in as `widgetMenu`), with Customise…, the
//   moves, Add Widget…, Reset Widgets and Remove; This <Kind>'s has Add Widget… and Reset Widgets. Outside Edit Widgets
//   each change is saved at once, and a Remove or a Reset says so with an Undo.
// - Edit Widgets (Work Tracker 2053, owner 2026-12-29: "bring the Edit Widgets button back beside the right-click
//   menu"): the dashboards' own controls, the header's bar (home/LayoutBar.tsx, portalled into the header's slot), each
//   widget's edit bar with its grip (home/WidgetEditBar.tsx), Home's drag (home/motion.ts) and Add Widget
//   (home/AddWidgetDialog.tsx). Changes go to a draft (usePanelLayout) that Done saves and Cancel or Escape drops; the
//   widget menu still opens there and changes the same draft. On a phone's sheet, arranging folds each card to its bar.
// Each widget, the edit bar and Add Widget load as chunks of their own.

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
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import {
  addedWidgetOf,
  type HomeAddedKind,
  type HomeLayout,
  type HomeWidgetId,
  type Item,
} from '@liveworkspace/index-client';
import { Button } from '@liveworkspace/ui';
import { useExplorer } from '../explorer/context';
import { useExtras } from '../explorer/extras';
import { canManage } from '../explorer/menus';
import {
  crossWidget,
  moveWidget,
  placeOf,
  removeWidget,
  stepWidget,
} from '../explorer/home/dashboard';
import { DashHeadingLook } from '../explorer/home/heading-look';
import { LayoutBar } from '../explorer/home/LayoutBar';
import {
  AddWidgetIcon,
  MoveDownIcon,
  MoveLeftIcon,
  MoveRightIcon,
  MoveUpIcon,
  ResetIcon,
} from '../explorer/home/home-icons';
import { useFlip, usePointerDrag, type DragPoint } from '../explorer/home/motion';
import { dropPlace } from '../explorer/home/widget-layout';
import type { AddStep, ExtraOffer } from '../explorer/home/AddWidgetDialog';
import { DashCard } from '../explorer/space-dash/DashCard';
import { CardAction } from '../explorer/space-dash/DashLink';
import { RowsSkeleton } from '../explorer/space-dash/DashSkeleton';
import { FOCUS_RING } from '../ui/classes';
import { PencilIcon } from '../ui/icons';
import { usePanelHeaderSlot } from './header-slot';
import { PanelNew } from './PanelNew';
import { PanelOpenExplorer } from './PanelOpenExplorer';
import {
  PANEL_OFFERS,
  panelWidgetName,
  panelWidgetShown,
  withHiddenPanel,
  type PanelCan,
  type PanelColumns,
  type PanelWidgetId,
} from './panel-layout';
import { usePanelLayout } from './usePanelLayout';
import type {
  PanelWidgetMenuKit,
  PanelWidgetMenuOpener,
  PanelWidgetMenuPoint,
  PanelWidgetMenuRow,
  PanelWidgetMenuSource,
} from './widget-menu-kit';

const loadWidget = () => import('./PanelWidget');
const loadEditBar = () => import('../explorer/home/WidgetEditBar');
const PanelWidget = lazy(loadWidget);
const WidgetEditBar = lazy(() => loadEditBar().then((m) => ({ default: m.WidgetEditBar })));
const WidgetFixedBar = lazy(() => loadEditBar().then((m) => ({ default: m.WidgetFixedBar })));
const AddWidgetDialog = lazy(() =>
  import('../explorer/home/AddWidgetDialog').then((m) => ({ default: m.AddWidgetDialog })),
);

const COLUMN_NAMES = { main: 'Left column', side: 'Right column' } as const;
const DESKTOP_HINT = 'Drag by the grip. Escape leaves without saving.';
const PHONE_HINT = 'Press and hold a grip to drag. Closing leaves without saving.';
const ADD_LINE =
  'Add more to the panel. It lands at the top of the right column. This Item widgets follow whatever you have open.';

/** This <Kind>'s key in the widget menu: it has a menu too, with the panel's own rows. */
const THIS_ITEM = 'this' as const;
type MenuKey = PanelWidgetId | typeof THIS_ITEM;

// A widget is a stop in the Tab order, so its menu is reachable from the keyboard (Enter, Shift+F10 or the Menu key);
// the card inside keeps its own rounding and links.
const WIDGET_FRAME = `flex min-w-0 flex-col rounded-2xl ${FOCUS_RING}`;
// A widget's frame while arranging: one framed panel, the edit bar its top strip, as on a space's Dashboard.
const EDIT_FRAME =
  'overflow-hidden ring-2 ring-brand-200 dark:ring-brand-400/30 [&>*:last-child]:rounded-t-none [&>*:last-child]:border-t-0';
// Folded to its bar (a phone's sheet while arranging): the bar alone, rounded all round.
const FOLDED_FRAME =
  'overflow-hidden bg-white ring-2 ring-brand-200 dark:bg-slate-800 dark:ring-brand-400/30 [&>[data-widget-edit-bar]]:rounded-none [&>[data-widget-edit-bar]]:border-b-0 [&>[data-widget-edit-bar]]:py-1.5';

// Where no host handed the widget menu in (a test, an older host): nothing opens, and the right-click is the page's.
const NO_OPENER: PanelWidgetMenuOpener<MenuKey> = {
  onPointerDown: () => {},
  onContextMenu: () => {},
  onKeyDown: () => false,
};
const useNoOpener = <K,>(): PanelWidgetMenuOpener<K> => NO_OPENER as PanelWidgetMenuOpener<K>;
const onEditBar = (target: EventTarget | null) =>
  target instanceof Element && target.closest('[data-widget-edit-bar]') !== null;

export function PanelDashboard({
  thisItem,
  shareItem,
  currentId,
  notice,
  sheet,
  canCreate = true,
  widgetMenu = null,
}: {
  /** The open item's card (CurrentItem or LocalCurrentItem); null with none. */
  thisItem: ReactNode;
  /** The index's item open in the editor, for This <Kind>'s Share; null for an Offline one. */
  shareItem: Item | null;
  currentId: string | null;
  /** The host's notice under the card (the sign-in bar). */
  notice?: ReactNode;
  /** A phone's sheet: one column, every control at least 44 px, and arranging folds each card to its bar. */
  sheet: boolean;
  /** The editor offers a New: New <Kind> stands first in the header (PanelNew.tsx). */
  canCreate?: boolean;
  /** The workbench's widget menu and its opener (widget-menu-kit.ts); none opens nothing. */
  widgetMenu?: PanelWidgetMenuKit | null;
}) {
  const { app, viewerId, hasInbox, kind, openDialog, folders, inboxHost, toast } = useExplorer();
  const { signedIn } = useExtras();
  const layoutState = usePanelLayout(viewerId);
  const { editing } = layoutState;
  const slot = usePanelHeaderSlot();
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [announce, setAnnounce] = useState('');
  const [adding, setAdding] = useState<{
    start: AddStep;
    replace: PanelWidgetId | null;
    current: string | null;
  } | null>(null);
  const [menu, setMenu] = useState<{
    key: MenuKey;
    at: PanelWidgetMenuPoint;
    source: PanelWidgetMenuSource;
  } | null>(null);

  // Each widget's code as the panel mounts, beside its reads; the edit bar's too.
  useEffect(() => {
    void loadWidget();
    void loadEditBar();
  }, []);

  const knowledge = Boolean(inboxHost?.actions?.api?.('liveknowledge'));
  const can = useMemo<PanelCan>(
    () => ({ inbox: hasInbox, cards: hasInbox && signedIn, knowledge }),
    [hasInbox, signedIn, knowledge],
  );
  // The layout without what this panel can't show (the Inbox-based widgets where the app has no Inbox).
  const columns = useMemo<PanelColumns>(
    () => ({
      main: layoutState.columns.main.filter((w) => panelWidgetShown(w, can)),
      side: layoutState.columns.side.filter((w) => panelWidgetShown(w, can)),
    }),
    [layoutState.columns, can],
  );
  const folderName = useCallback(
    (id: string) => folders.byId.get(id)?.name ?? null,
    [folders.byId],
  );
  const nameOf = (id: PanelWidgetId) => panelWidgetName(id, folderName);
  const folded = sheet && editing;
  // While arranging both columns stand, an empty one saying where to drag.
  const two = !folded && (editing || (columns.main.length > 0 && columns.side.length > 0));
  const none = !editing && columns.main.length === 0 && columns.side.length === 0;

  // Moves slide into place, and are said.
  useFlip(grid, [columns.main.join(), columns.side.join(), folded]);

  // Where the keyboard goes once a change from a menu the keyboard opened has landed: the widget that moved, or after
  // a Remove the next one (This <Kind> when none is left). A pointer's change leaves the focus where it is.
  // A fresh object each time, so the same key twice still moves the focus; set in the same handler as the change, so
  // the effect runs once the widgets stand where the change put them.
  const [focusAfter, setFocusAfter] = useState<{ key: MenuKey } | null>(null);
  useLayoutEffect(() => {
    if (!focusAfter) return;
    root.current
      ?.querySelector<HTMLElement>(`[data-widget-menu-key="${CSS.escape(focusAfter.key)}"]`)
      ?.focus();
  }, [focusAfter]);

  const say = (id: PanelWidgetId, next: PanelColumns) => {
    const at = placeOf(next, id);
    if (at)
      setAnnounce(
        `${nameOf(id)} moved to place ${at.index + 1} of ${at.size} in the ${COLUMN_NAMES[at.column].toLowerCase()}.`,
      );
  };
  // The one move, from the menu's rows and the edit bar's grip keys alike.
  const move = (id: PanelWidgetId, next: PanelColumns) => {
    layoutState.set(withHiddenPanel(next, layoutState.columns, can));
    say(id, next);
  };

  // Outside Edit Widgets a change is saved at once, so it says so with an Undo that puts back the layout before it.
  // While arranging it lands on the draft, which Cancel puts back, so it is only said.
  const undoable = (said: string, change: () => void) => {
    const before = layoutState.columns;
    change();
    if (editing) setAnnounce(said);
    else toast.show(said, { action: { label: 'Undo', run: () => layoutState.set(before) } });
  };
  // The one Remove and Reset, from the menu and the edit bars alike.
  const removeIt = (id: PanelWidgetId) =>
    undoable(`Removed ${nameOf(id)}.`, () => layoutState.update((c) => removeWidget(c, id)));
  const resetIt = () => undoable('Widgets reset to the default.', layoutState.reset);
  const addIt = () => setAdding({ start: 'choose', replace: null, current: null });

  // A drag by the grip while arranging, as on Home: the widget follows the pointer, the columns make room, and a dashed
  // "Drop <widget> here" stands where it will land.
  const [dragging, setDragging] = useState<PanelWidgetId | null>(null);
  const draggingRef = useRef<PanelWidgetId | null>(null);
  const columnsRef = useRef(columns);
  useInsertionEffect(() => {
    columnsRef.current = columns;
  });
  const over = useCallback((point: DragPoint) => dropPlace(grid.current, point), []);
  const begin = usePointerDrag<{ column: 'main' | 'side'; index: number }>({
    arranging: editing,
    over,
    onOver: (place) => {
      const id = draggingRef.current;
      if (!id || !place) return;
      const next = moveWidget(columnsRef.current, id, place.column, place.index);
      layoutState.set(withHiddenPanel(next, layoutState.columns, can));
    },
    onDrop: () => {
      const id = draggingRef.current;
      draggingRef.current = null;
      setDragging(null);
      if (id && editing) say(id, columnsRef.current);
    },
  });
  const [zone, setZone] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = dragging
      ? grid.current?.querySelector<HTMLElement>(`[data-widget="${CSS.escape(dragging)}"]`)
      : null;
    setZone(
      el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null,
    );
  }, [dragging, columns]);

  // Escape leaves arranging without saving, before the popover hears it (its own Escape closes it): taken on the
  // window's capture, ahead of the popover's document listener. A drag's own Escape, Add Widget's and an open widget
  // menu's go first.
  useEffect(() => {
    if (!editing || adding || dragging || menu) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      layoutState.cancel();
      setAnnounce('Left without saving.');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [editing, adding, dragging, menu, layoutState]);

  // On a phone's sheet the arranging controls are in the panel (the header has no room): focus moves to them as
  // arranging starts and back to Edit as it ends.
  const wasEditing = useRef(editing);
  useEffect(() => {
    if (wasEditing.current === editing) return;
    wasEditing.current = editing;
    if (!sheet) return;
    const target = editing
      ? root.current?.querySelector<HTMLElement>('[data-panel-edit-row] button:not([disabled])')
      : slot?.querySelector<HTMLElement>('[data-panel-layout-bar] button');
    target?.focus();
  }, [editing, sheet, slot]);

  const open = useCallback(
    (key: MenuKey, at: PanelWidgetMenuPoint, _el: HTMLElement, source: PanelWidgetMenuSource) =>
      setMenu({ key, at, source }),
    [],
  );
  const useOpener = widgetMenu?.useOpener ?? useNoOpener;
  const opener = useOpener<MenuKey>(true, open);
  // What a widget (or This <Kind>) needs to open its menu, and to be found again once it moved.
  const menuProps = (key: MenuKey, name: string) =>
    widgetMenu
      ? {
          'data-widget-menu-key': key,
          tabIndex: 0,
          role: 'group',
          'aria-label': name,
          'aria-haspopup': 'dialog' as const,
          'aria-keyshortcuts': 'Shift+F10',
          // While arranging, a press on a widget's edit bar is its grip's (a touch press and hold drags it), so the
          // menu opens from the card under the bar.
          onContextMenu: (e: MouseEvent<HTMLElement>) => {
            if (!onEditBar(e.target)) opener.onContextMenu(key, e);
          },
          onPointerDown: (e: PointerEvent<HTMLElement>) => {
            if (!onEditBar(e.target)) opener.onPointerDown(key, e);
          },
          onKeyDown: (e: KeyboardEvent<HTMLElement>) =>
            void opener.onKeyDown(key, e, { enter: true }),
        }
      : { 'data-widget-menu-key': key };

  // The panel's own rows, in every widget's menu and This <Kind>'s.
  const panelRows: PanelWidgetMenuRow[] = [
    { id: 'add', label: 'Add Widget…', icon: <AddWidgetIcon size={16} />, onSelect: addIt },
    {
      id: 'reset',
      label: 'Reset Widgets',
      icon: <ResetIcon size={16} />,
      onSelect: resetIt,
      disabled: layoutState.isDefault,
    },
  ];
  const menuFor = (key: MenuKey, keyboard: boolean) => {
    if (key === THIS_ITEM) return { title: `This ${kind.one}`, groups: [panelRows] };
    const at = placeOf(columns, key);
    if (!at) return null;
    const after = (next: MenuKey | null) => {
      if (keyboard && next) setFocusAfter({ key: next });
    };
    const order = [...columns.main, ...columns.side];
    const added = addedWidgetOf(key);
    const target = added?.target ?? null;
    const changeable = (added?.kind === 'folder' || added?.kind === 'knowledge') && target;
    const toRight = at.column === 'main';
    const moves: PanelWidgetMenuRow[] = [
      {
        id: 'up',
        label: 'Move Up',
        icon: <MoveUpIcon size={16} />,
        disabled: at.index === 0,
        onSelect: () => {
          after(key);
          move(key, stepWidget(columns, key, -1));
        },
      },
      {
        id: 'down',
        label: 'Move Down',
        icon: <MoveDownIcon size={16} />,
        disabled: at.index === at.size - 1,
        onSelect: () => {
          after(key);
          move(key, stepWidget(columns, key, 1));
        },
      },
      {
        id: 'cross',
        label: toRight ? 'Move to Right Column' : 'Move to Left Column',
        icon: toRight ? <MoveRightIcon size={16} /> : <MoveLeftIcon size={16} />,
        onSelect: () => {
          after(key);
          move(key, crossWidget(columns, key));
        },
      },
    ];
    return {
      title: nameOf(key),
      onCustomise: changeable
        ? () =>
            setAdding({
              start: added.kind as 'folder' | 'knowledge',
              replace: key,
              current: target,
            })
        : undefined,
      groups: [moves, panelRows],
      onRemove: () => {
        const i = order.indexOf(key);
        after(order[i + 1] ?? order[i - 1] ?? THIS_ITEM);
        removeIt(key);
      },
    };
  };

  const widget = (id: PanelWidgetId) => {
    const at = placeOf(columns, id);
    if (!at) return null;
    const name = nameOf(id);
    const bar = editing ? (
      <Suspense fallback={null}>
        <WidgetEditBar
          name={name}
          place={at}
          column={folded ? name : COLUMN_NAMES[at.column]}
          onGrab={(e) => {
            const el = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-widget]');
            if (!el) return;
            draggingRef.current = id;
            setDragging(id);
            begin(e, el);
          }}
          onStep={(by) => move(id, stepWidget(columns, id, by))}
          onCross={(by) => {
            // Right from the left column, Left from the right one.
            if ((by === 1) === (at.column === 'main')) move(id, crossWidget(columns, id));
          }}
          onRemove={() => removeIt(id)}
        />
      </Suspense>
    ) : null;
    return (
      <div
        key={id}
        data-flip={`panel-${id}`}
        data-widget={id}
        className={`${WIDGET_FRAME} ${folded ? FOLDED_FRAME : editing ? EDIT_FRAME : ''}`}
        {...menuProps(id, name)}
      >
        {bar}
        {folded ? null : (
          <Suspense fallback={<WidgetLoading id={id} title={name} />}>
            <PanelWidget
              id={id}
              name={name}
              currentId={currentId}
              onChange={(start, current) => setAdding({ start, replace: id, current })}
              onRemove={() => removeIt(id)}
            />
          </Suspense>
        )}
      </div>
    );
  };

  const column = (name: 'main' | 'side') => {
    const ids = columns[name];
    if (!editing && ids.length === 0) return null;
    return (
      <div
        key={name}
        data-home-column={name}
        data-panel-column={name}
        className="flex min-w-0 flex-col gap-4"
      >
        {ids.map(widget)}
        {editing && ids.length === 0 ? (
          <div
            data-empty-column=""
            className="flex min-h-24 items-center justify-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/40 px-4 text-center text-[13px] font-medium text-brand-700 dark:border-brand-400/30 dark:bg-brand-500/5 dark:text-brand-200"
          >
            {`Drag a widget here. Left empty, the ${name === 'main' ? 'right' : 'left'} column takes the full width.`}
          </div>
        ) : null}
      </div>
    );
  };

  // Add Widget offers the panel's own (This Item's first), then Home's kinds this panel can show.
  const placed = new Set<string>([...columns.main, ...columns.side]);
  const extra: ExtraOffer[] = PANEL_OFFERS.filter((o) => panelWidgetShown(o.id, can)).map((o) => ({
    id: o.id,
    name: nameOf(o.id),
    line: o.line,
    added: placed.has(o.id),
  }));
  // Folder and Ask Knowledge stand for their kind here; `can` gates My Cards and Ask Knowledge already.
  const only = useCallback((k: HomeAddedKind) => panelWidgetShown(k as PanelWidgetId, can), [can]);

  // New <Kind>, Open Explorer, then Edit Widgets (owner, 2026-12-29: "New Plan, Open Explorer, Edit Widgets"), in the
  // header's slot where the editor drew one, else on a row of their own. While arranging the bar holds the hint,
  // Reset, Add Widget, Cancel and Done alone (New <Kind>: "Don't show it when Edit Widgets mode is on").
  const bar = (where: 'slot' | 'row') => (
    <LayoutBar
      editing={editing}
      isDefault={layoutState.isDefault}
      hint={sheet ? PHONE_HINT : DESKTOP_HINT}
      slot={where === 'slot' ? slot : null}
      start={{ label: sheet ? 'Edit' : 'Edit Widgets', icon: <PencilIcon size={14} /> }}
      hintShown
      touch={sheet}
      onStart={layoutState.start}
      onReset={resetIt}
      onAdd={addIt}
      onCancel={layoutState.cancel}
      onDone={layoutState.done}
      className={sheet && editing ? 'grid grid-cols-2' : 'flex'}
      marker="data-panel-layout-bar"
      before={
        editing ? null : (
          <>
            {canCreate ? <PanelNew touch={sheet} /> : null}
            <PanelOpenExplorer itemId={currentId} touch={sheet} />
          </>
        )
      }
    />
  );

  const share = shareItem && canManage(shareItem) ? shareItem : null;
  const shown = menu && widgetMenu ? menuFor(menu.key, menu.source === 'keyboard') : null;
  const Menu = widgetMenu?.Menu;
  return (
    <div
      ref={root}
      data-panel-dashboard=""
      data-editing={editing ? '' : undefined}
      // A card here fits its rows, as Option A draws them: the dashboards' unseen six-row room (Work Tracker 1719)
      // left a loaded card half empty beside the canvas. It still stands while the read loads.
      className="@container/dash flex flex-col gap-4 p-4 [&_[data-space-dash-room]>ul.invisible]:hidden"
    >
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
      {/* In the header's slot where the editor drew one; on a phone's sheet only Edit is there, the rest here. */}
      {slot && !(sheet && editing) ? bar('slot') : null}
      {folded ? (
        <h2 className="m-0 text-base font-semibold text-slate-900 dark:text-slate-100">
          Edit Widgets
        </h2>
      ) : null}
      {!slot && !folded ? <div data-panel-edit-row="">{bar('row')}</div> : null}
      {thisItem || notice ? (
        <div
          data-panel-this-item=""
          className={`${thisItem ? WIDGET_FRAME : 'flex flex-col'} ${editing ? EDIT_FRAME : ''}`}
          {...(thisItem ? menuProps(THIS_ITEM, `This ${kind.one}`) : {})}
        >
          {editing ? (
            <Suspense fallback={null}>
              <WidgetFixedBar label={folded ? `This ${kind.one} · Kept` : 'Always first'} />
            </Suspense>
          ) : null}
          {folded ? null : thisItem ? (
            <DashCard
              id={`this-${app}`}
              title={`This ${kind.one}`}
              link={
                share ? (
                  <CardAction
                    label="Share"
                    onClick={() => openDialog({ kind: 'share', item: share })}
                  />
                ) : null
              }
            >
              <div className="flex flex-col gap-3">
                {thisItem}
                {notice}
              </div>
            </DashCard>
          ) : (
            notice
          )}
        </div>
      ) : null}
      {none ? (
        <div
          data-panel-no-widgets=""
          className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 px-4 py-6 text-center dark:border-slate-700"
        >
          <p className="m-0 text-[13px] text-slate-600 dark:text-slate-300">
            No widgets here. Add one to keep what you need beside your work.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className={sheet ? 'min-h-11' : undefined}
            onClick={addIt}
          >
            <AddWidgetIcon size={14} />
            Add Widget
          </Button>
        </div>
      ) : (
        <div
          ref={grid}
          data-panel-widgets=""
          className={`relative grid grid-cols-1 items-start gap-4 ${two ? '@[34rem]/dash:grid-cols-2' : ''}`}
        >
          {/* Home's widgets here head themselves as the dashboard cards beside them do (Work Tracker 1868). */}
          <DashHeadingLook.Provider value="card">
            {column('main')}
            {column('side')}
          </DashHeadingLook.Provider>
          {zone && dragging ? (
            <div
              aria-hidden
              data-drop-zone=""
              className="pointer-events-none absolute z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/50 dark:border-brand-400/40 dark:bg-brand-500/10"
              style={{ left: zone.x, top: zone.y, width: zone.w, height: zone.h }}
            >
              {/* On its own solid pill, so the card's rows under the zone never show through the words. */}
              <span className="rounded-full bg-white px-3 py-1 text-[13px] font-medium text-brand-700 shadow-sm ring-1 ring-brand-200 dark:bg-slate-900 dark:text-brand-200 dark:ring-brand-400/40">
                <span className="text-optical-line">{`Drop ${nameOf(dragging)} here`}</span>
              </span>
            </div>
          ) : null}
        </div>
      )}
      {folded ? <div data-panel-edit-row="">{bar('row')}</div> : null}
      {shown && Menu && menu ? (
        <Menu
          at={menu.at}
          title={shown.title}
          onCustomise={'onCustomise' in shown ? shown.onCustomise : undefined}
          groups={shown.groups}
          onRemove={'onRemove' in shown ? shown.onRemove : undefined}
          onClose={() => setMenu(null)}
        />
      ) : null}
      {adding ? (
        <Suspense fallback={null}>
          <AddWidgetDialog
            where="the panel"
            line={ADD_LINE}
            extra={extra}
            start={adding.start}
            current={adding.current}
            layout={layoutState.columns as HomeLayout}
            can={{ cards: can.cards, knowledge: can.knowledge, spaces: true }}
            only={only}
            replace={(adding.replace as HomeWidgetId | null) ?? null}
            toMain={false}
            update={(fn) => layoutState.update((c) => fn(c as HomeLayout))}
            name={(id) => nameOf(id)}
            onAdded={(_id, said) => {
              setAdding(null);
              setAnnounce(said);
            }}
            onClose={() => setAdding(null)}
          />
        </Suspense>
      ) : null}
    </div>
  );
}

/** A widget's place while its code lands: its card with its rows' shapes. */
function WidgetLoading({ id, title }: { id: string; title: string }) {
  return (
    <DashCard id={id.replace(':', '-')} title={title} busy>
      <RowsSkeleton rows={3} />
    </DashCard>
  );
}
