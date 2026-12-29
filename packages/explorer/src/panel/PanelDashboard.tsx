'use client';

// The editors' panel as a mini dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a mini
// dashboard", owner 2026-12-15, Work Tracker 1858, design Option A): This <Kind> across the top, always first, then the
// person's widgets in a left and a right column (stacked below 34rem of panel). Every widget is a dashboard's own card
// (PanelWidget.tsx). The header's slot (header-slot.tsx) holds New <Kind> (PanelNew.tsx, Work Tracker 1915) and Open
// Explorer (PanelOpenExplorer.tsx, Work Tracker 2042). There is no Edit Widgets mode (Work Tracker 2039): a right-click,
// a long press, the Menu key, Shift+F10 or Enter on a widget opens the one widget menu every app's widgets share (the
// workbench's, handed in as `widgetMenu`), with Customise…, the moves, Add Widget…, Reset Widgets and Remove; This
// <Kind>'s has Add Widget… and Reset Widgets. Each change is saved at once, and a Remove or a Reset says so with an Undo.
// Each widget and Add Widget load as chunks of their own.

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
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
import { crossWidget, placeOf, removeWidget, stepWidget } from '../explorer/home/dashboard';
import { DashHeadingLook } from '../explorer/home/heading-look';
import {
  AddWidgetIcon,
  MoveDownIcon,
  MoveLeftIcon,
  MoveRightIcon,
  MoveUpIcon,
  ResetIcon,
} from '../explorer/home/home-icons';
import { useFlip } from '../explorer/home/motion';
import type { AddStep, ExtraOffer } from '../explorer/home/AddWidgetDialog';
import { DashCard } from '../explorer/space-dash/DashCard';
import { CardAction } from '../explorer/space-dash/DashLink';
import { RowsSkeleton } from '../explorer/space-dash/DashSkeleton';
import { FOCUS_RING } from '../ui/classes';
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
const PanelWidget = lazy(loadWidget);
const AddWidgetDialog = lazy(() =>
  import('../explorer/home/AddWidgetDialog').then((m) => ({ default: m.AddWidgetDialog })),
);

const COLUMN_NAMES = { main: 'Left column', side: 'Right column' } as const;
const ADD_LINE =
  'Add more to the panel. It lands at the top of the right column. This Item widgets follow whatever you have open.';

/** This <Kind>'s key in the widget menu: it has a menu too, with the panel's own rows. */
const THIS_ITEM = 'this' as const;
type MenuKey = PanelWidgetId | typeof THIS_ITEM;

// A widget is a stop in the Tab order, so its menu is reachable from the keyboard (Enter, Shift+F10 or the Menu key);
// the card inside keeps its own rounding and links.
const WIDGET_FRAME = `flex min-w-0 flex-col rounded-2xl ${FOCUS_RING}`;

// Where no host handed the widget menu in (a test, an older host): nothing opens, and the right-click is the page's.
const NO_OPENER: PanelWidgetMenuOpener<MenuKey> = {
  onPointerDown: () => {},
  onContextMenu: () => {},
  onKeyDown: () => false,
};
const useNoOpener = <K,>(): PanelWidgetMenuOpener<K> => NO_OPENER as PanelWidgetMenuOpener<K>;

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
  /** A phone's sheet: one column, every control at least 44 px. */
  sheet: boolean;
  /** The editor offers a New: New <Kind> stands first in the header (PanelNew.tsx). */
  canCreate?: boolean;
  /** The workbench's widget menu and its opener (widget-menu-kit.ts); none opens nothing. */
  widgetMenu?: PanelWidgetMenuKit | null;
}) {
  const { app, viewerId, hasInbox, kind, openDialog, folders, inboxHost, toast } = useExplorer();
  const { signedIn } = useExtras();
  const layoutState = usePanelLayout(viewerId);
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

  // Each widget's code as the panel mounts, beside its reads.
  useEffect(() => {
    void loadWidget();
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
  const two = columns.main.length > 0 && columns.side.length > 0;
  const none = columns.main.length === 0 && columns.side.length === 0;

  // Moves slide into place, and are said.
  useFlip(grid, [columns.main.join(), columns.side.join()]);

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

  const move = (id: PanelWidgetId, next: PanelColumns) => {
    layoutState.set(withHiddenPanel(next, layoutState.columns, can));
    const at = placeOf(next, id);
    if (at)
      setAnnounce(
        `${nameOf(id)} moved to place ${at.index + 1} of ${at.size} in the ${COLUMN_NAMES[at.column].toLowerCase()}.`,
      );
  };

  // Saved at once, so each says so with an Undo that puts back the layout before it.
  const undoable = (said: string, change: () => void) => {
    const before = layoutState.columns;
    change();
    toast.show(said, { action: { label: 'Undo', run: () => layoutState.set(before) } });
  };
  const removeIt = (id: PanelWidgetId) =>
    undoable(`Removed ${nameOf(id)}.`, () => layoutState.update((c) => removeWidget(c, id)));
  const resetIt = () => undoable('Widgets reset to the default.', layoutState.reset);
  const addIt = () => setAdding({ start: 'choose', replace: null, current: null });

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
          onContextMenu: (e: MouseEvent<HTMLElement>) => opener.onContextMenu(key, e),
          onPointerDown: (e: PointerEvent<HTMLElement>) => opener.onPointerDown(key, e),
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
    const name = nameOf(id);
    return (
      <div
        key={id}
        data-flip={`panel-${id}`}
        data-widget={id}
        className={WIDGET_FRAME}
        {...menuProps(id, name)}
      >
        <Suspense fallback={<WidgetLoading id={id} title={name} />}>
          <PanelWidget
            id={id}
            name={name}
            currentId={currentId}
            onChange={(start, current) => setAdding({ start, replace: id, current })}
            onRemove={() => removeIt(id)}
          />
        </Suspense>
      </div>
    );
  };

  const column = (name: 'main' | 'side') => {
    const ids = columns[name];
    if (ids.length === 0) return null;
    return (
      <div
        key={name}
        data-home-column={name}
        data-panel-column={name}
        className="flex min-w-0 flex-col gap-4"
      >
        {ids.map(widget)}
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

  // New <Kind>, then Open Explorer: in the header's slot where the editor drew one, else on a row of their own.
  const controls = (
    <div data-panel-header-controls="" className="flex min-w-0 items-center gap-1">
      {canCreate ? <PanelNew touch={sheet} /> : null}
      <PanelOpenExplorer itemId={currentId} touch={sheet} />
    </div>
  );

  const share = shareItem && canManage(shareItem) ? shareItem : null;
  const shown = menu && widgetMenu ? menuFor(menu.key, menu.source === 'keyboard') : null;
  const Menu = widgetMenu?.Menu;
  return (
    <div
      ref={root}
      data-panel-dashboard=""
      // A card here fits its rows, as Option A draws them: the dashboards' unseen six-row room (Work Tracker 1719)
      // left a loaded card half empty beside the canvas. It still stands while the read loads.
      className="@container/dash flex flex-col gap-4 p-4 [&_[data-space-dash-room]>ul.invisible]:hidden"
    >
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
      {slot ? createPortal(controls, slot) : <div className="flex justify-end">{controls}</div>}
      {thisItem || notice ? (
        <div
          data-panel-this-item=""
          className={thisItem ? WIDGET_FRAME : 'flex flex-col'}
          {...(thisItem ? menuProps(THIS_ITEM, `This ${kind.one}`) : {})}
        >
          {thisItem ? (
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
        </div>
      )}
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
