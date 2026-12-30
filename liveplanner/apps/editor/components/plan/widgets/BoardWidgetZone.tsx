'use client';

import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';

// A board header's widget zone (docs/specs/026-plan/board-widgets.md "Placing and arranging widgets"):
// the board's widgets in order, one row that never scrolls: the widgets that do not fit go into More at its end
// (ZoneMore), the Filter then holding the zone's start (zone-overflow.ts, Work Tracker 880). Someone who may edit drags a
// widget left or right to reorder it (a bar shows where it lands), moves a focused one with Alt+← and
// Alt+→, and takes one off with Delete or from its menu (board-widgets.md "The widget menu": a right-click, a long
// press or Enter / Shift+F10 on it opens Customise… where it has settings, and Remove). The + at the zone's end opens
// the widget gallery (BoardWidgetPicker): a widget pressed there is added at the end, or taken off when the board has
// it, and the gallery stays open. For You is worked out as it opens (`suggest`).
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  isFieldWidgetKey,
  placeWidget,
  removeWidget,
  replaceWidget,
  toggleWidget,
  type BoardField,
  type BoardWidgetId,
} from '@liveplanner/items';
import type { WidgetSuggestion } from '@liveplanner/plan-art';
import { PlusIcon } from '@liveplanner/ui';
import type { PlanPalette } from '../plan-palette';
import { WidgetMenu } from '@liveworkspace/workbench/components/widget-menu/WidgetMenu';
import {
  useWidgetMenuOpener,
  type WidgetMenuPoint,
  type WidgetMenuSource,
} from '@liveworkspace/workbench/components/widget-menu/useWidgetMenuOpener';
import { FieldWidgetCustomise, customisableViews } from './FieldWidgetCustomise';
import { widgetSlotAt } from '@/hooks/plan/widget-slot';
import { BoardWidgetPicker } from './BoardWidgetPicker';
import { HEADER_ARRIVAL_CLASS, headerArrivalIndex, headerArrivalRow } from '../header-arrival';
import {
  PINNED_WIDGET,
  moreLabel,
  nudgeInRow,
  pressedIn,
  slotInList,
  useZoneFit,
  zoneLayout,
} from './zone-overflow';
import { ZoneMore, ZoneMoreGhost, morePanelWidth } from './ZoneMore';

const PLUS_SIZE = 14;

const ZONE_BUTTON_SIZE = {
  sm: 'ml-1 h-6 w-6',
  md: 'h-7 w-7',
  words: 'h-7 gap-1.5 px-2.5 text-[12px] font-medium',
} as const;

// Pixels a press travels before it is a reorder rather than a click.
const REORDER_THRESHOLD_PX = 4;

type Reorder = { kind: BoardWidgetId; startX: number; dx: number; slot: number; moved: boolean };

// The zone's +: a small square button with a dashed border, hover and dark mode. `words`: the empty zone's + with its
// words ("Add Widgets"), the same button the + becomes once a widget is added.
function ZoneButton({
  size,
  palette,
  enter,
  children,
  ...rest
}: {
  size: 'sm' | 'md' | 'words';
  palette: PlanPalette;
  // Its place in the header's fan-in after the widgets (header-arrival.ts); none, it does not fan in.
  enter?: number;
  children: ReactNode;
} & Omit<React.ComponentProps<'button'>, 'type' | 'className' | 'style' | 'onPointerDown'>) {
  return (
    <button
      type="button"
      data-widget-control=""
      {...rest}
      // Its focus ring inset: the + ends the zone, which clips across, so a ring drawn outside it loses its right edge.
      className={`flex shrink-0 cursor-pointer items-center justify-center rounded-md border border-dashed outline-none transition hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-inset dark:hover:bg-white/10 ${
        ZONE_BUTTON_SIZE[size]
      } ${enter === undefined ? '' : HEADER_ARRIVAL_CLASS}`}
      style={{
        borderColor: palette.border,
        color: palette.muted,
        // The widgets' focus colour (their wrappers set the same).
        ['--tw-ring-color' as string]: palette.focus,
        ...(enter === undefined ? {} : headerArrivalIndex(enter)),
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {children}
    </button>
  );
}

export function BoardWidgetZone({
  widgets,
  canEdit: canEditBoard,
  palette,
  onChange,
  render,
  labelOf,
  fields,
  suggest,
  onRemove,
}: {
  widgets: readonly BoardWidgetId[];
  canEdit: boolean;
  palette: PlanPalette;
  onChange: (next: BoardWidgetId[]) => void;
  // Takes a widget off, offering Undo (PlanBoardHeader). Absent: `onChange` without it.
  onRemove?: ((kind: BoardWidgetId) => void) | undefined;
  // `compact`: the Filter as one button, for a zone too narrow for it whole (zone-overflow.ts).
  render: (kind: BoardWidgetId, opts?: { compact?: boolean }) => ReactNode;
  // A widget's name ("Completion", "Budget Sum"): its wrapper's and its ×'s accessible names.
  labelOf: (kind: BoardWidgetId) => string;
  // The gallery's field widgets, and its For You, worked out only as it opens.
  fields?: readonly BoardField[] | undefined;
  suggest?: (() => WidgetSuggestion[]) | undefined;
}) {
  // Experiment (no header bar): on a phone the widgets show and work, without their + and dragging (no room, and
  // arranging them is a wider screen's job); a long press still opens a widget's menu there.
  // Read first and always, so the hooks run in the same order whether or not the board may be edited.
  const phone = useIsMobileViewport();
  const canEdit = canEditBoard && !phone;
  const zone = useRef<HTMLDivElement>(null);
  // The row's list of widgets (a drag's landmarks).
  const list = useRef<HTMLDivElement>(null);
  // Which widgets hold a press, read from the zone after every render (the row's and the measuring layer's copies), so
  // More names the one it holds; kept by its key, so an unchanged read sets nothing.
  // Null until the first read (useZoneFit keeps no fit made before it).
  const [pressed, setPressed] = useState<{
    key: string | null;
    map: Map<BoardWidgetId, string[]>;
  }>({
    key: null,
    map: new Map(),
  });
  // After every render on purpose: a press is drawn by the widget the caller renders, so no prop says it changed. The
  // updater returns the same state for the same read, so React bails out and nothing chains.
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- read after every render, settles on the same key
  useLayoutEffect(() => {
    const map = pressedIn(zone.current);
    const key = JSON.stringify([...map]);
    setPressed((was) => (was.key === key ? was : { key, map }));
  });
  const pressedKinds = useMemo(
    () => (pressed.key === null ? null : new Set(pressed.map.keys())),
    [pressed],
  );
  const fit = useZoneFit(zone, widgets, pressedKinds);
  const layout = zoneLayout(widgets, fit);
  const pinned = layout.pin;
  // The widgets the row holds, after the pinned Filter while it pins. A drag's slot and a nudge are in its order.
  const rowWidgets = layout.row;
  const hidden = layout.hidden;
  // The More Widgets panel, hung from More while it is open; gone with the last widget More held.
  const [moreAt, setMoreAt] = useState<HTMLElement | null>(null);
  const [panelWidth, setPanelWidth] = useState(0);
  if (moreAt && layout.hidden.length === 0) setMoreAt(null);
  const [reorder, setReorder] = useState<Reorder | null>(null);
  // Takes a widget off (its menu's Remove, or Delete). From the keyboard the focus moves on to the widget that takes
  // its place once the new list lands (board-widgets.md "Remove"); from a pointer it is left where it was.
  const remove = (kind: BoardWidgetId, source: WidgetMenuSource) => {
    if (source === 'keyboard') {
      refocus.current = { kind, at: widgets.indexOf(kind) };
      (document.activeElement as HTMLElement | null)?.blur();
    }
    if (onRemove) onRemove(kind);
    else onChange(removeWidget(widgets, kind));
  };
  // The widget menu (board-widgets.md "The widget menu"), an Editor's on any screen (a phone's long press too), and the
  // Customise it opens, hung from the widget.
  const [menu, setMenu] = useState<{
    kind: BoardWidgetId;
    at: WidgetMenuPoint;
    el: HTMLElement;
    source: WidgetMenuSource;
  } | null>(null);
  const [customise, setCustomise] = useState<{ kind: BoardWidgetId; el: HTMLElement } | null>(null);
  // Gone with the widget (a peer took it off, or changed it): closed rather than left naming what is not there.
  if (menu && !widgets.includes(menu.kind)) setMenu(null);
  if (customise && !widgets.includes(customise.kind)) setCustomise(null);
  const opener = useWidgetMenuOpener<BoardWidgetId>(canEditBoard, (kind, at, el, source) => {
    // A press held still on a tablet was armed as a reorder; the menu is what it became.
    setReorder(null);
    setMenu({ kind, at, el, source });
  });
  // Where the focus goes once `widgets` changes. A move (Alt+← or Alt+→): React moves the widget's node (or the board
  // redraws it), which drops the focus, so it is put back on the widget (board-widgets.md "Reorder"). A removal from
  // the keyboard: the widget now at its place, or the one before at the end; with none left, the zone's +.
  const refocus = useRef<
    { kind: BoardWidgetId; moved: true } | { kind: BoardWidgetId; at: number } | null
  >(null);
  useLayoutEffect(() => {
    const pending = refocus.current;
    if (!pending) return;
    const removed = !('moved' in pending);
    // Another change landed first (a peer's): wait for this person's own.
    if (removed && widgets.includes(pending.kind)) return;
    refocus.current = null;
    // The widgets as drawn: the row's and the More Widgets panel's, never the measuring layer's copies.
    const wrappers = [
      ...(zone.current?.querySelectorAll<HTMLElement>('[data-widget]:not([data-widget-ghost])') ??
        []),
      ...document.querySelectorAll<HTMLElement>('[data-widget-more-panel] [data-widget]'),
    ];
    const wrapperOf = (kind: BoardWidgetId) => wrappers.find((w) => w.dataset.widget === kind);
    let el: HTMLElement | null | undefined;
    if (!removed) el = wrapperOf(pending.kind);
    else if (widgets.length === 0)
      el = zone.current?.querySelector<HTMLElement>('button[data-widget-add]');
    else {
      // The widget now at its place in the board's list, wherever it is drawn (the pinned Filter too).
      el = wrapperOf(widgets[Math.min(pending.at, widgets.length - 1)]!);
      if (!el) return;
    }
    if (el && document.activeElement !== el) el.focus();
  }, [widgets]);
  const suppressClick = useRef(false);
  // The + the widget picker hangs from, while it is open.
  const [pickerAt, setPickerAt] = useState<HTMLElement | null>(null);
  // Gone with the + (a window narrowed to a phone's): closed rather than left hanging from nothing.
  if (pickerAt && !canEdit) setPickerAt(null);
  const [suggestions, setSuggestions] = useState<WidgetSuggestion[]>([]);
  const picker = pickerAt ? (
    <BoardWidgetPicker
      anchor={pickerAt}
      widgets={widgets}
      fields={fields}
      suggestions={suggestions}
      onToggle={(kind) => onChange(toggleWidget(widgets, kind))}
      onClose={() => setPickerAt(null)}
      render={render}
      palette={palette}
    />
  ) : null;
  // The +: with its words ("Add Widgets") while the board has no widgets, a square + after them. One button in one slot
  // either way, so the gallery hung from it stays put, focus and all, as the first widget lands or the last goes
  // (board-widgets.md "Add", Work Tracker 1852).
  const empty = widgets.length === 0;
  const addButton = (
    <ZoneButton
      size={empty ? 'words' : 'md'}
      palette={palette}
      enter={empty ? 0 : widgets.length}
      aria-label={empty ? undefined : 'Add a widget'}
      data-widget-add=""
      aria-haspopup="dialog"
      aria-expanded={pickerAt !== null}
      onClick={(e) => {
        if (pickerAt) return setPickerAt(null);
        setSuggestions(suggest?.() ?? []);
        setPickerAt(e.currentTarget);
      }}
    >
      {empty ? (
        <>
          <PlusIcon size={12} />
          <span className="text-optical-centre">Add Widgets</span>
        </>
      ) : (
        <PlusIcon size={PLUS_SIZE} />
      )}
    </ZoneButton>
  );

  const onPointerDown = (kind: BoardWidgetId) => (e: React.PointerEvent<HTMLDivElement>) => {
    opener.onPointerDown(kind, e);
    e.stopPropagation();
    if (!canEdit || e.button !== 0) return;
    // Typing in the Filter box is not a drag.
    if ((e.target as HTMLElement).closest('input, select, textarea')) return;
    setReorder({ kind, startX: e.clientX, dx: 0, slot: rowWidgets.indexOf(kind), moved: false });
    // No pointer capture yet: a press that stays put is a click on the widget's own control, and
    // capturing here would hand that click to this wrapper instead.
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!reorder || !list.current) return;
    const dx = e.clientX - reorder.startX;
    const moved = reorder.moved || Math.abs(dx) > REORDER_THRESHOLD_PX;
    if (!moved) return;
    // Past the threshold it is a drag: follow the pointer even off the widget.
    if (!reorder.moved) e.currentTarget.setPointerCapture(e.pointerId);
    setReorder({
      ...reorder,
      dx,
      moved,
      slot: widgetSlotAt(list.current, e.clientX, reorder.kind),
    });
  };
  const onPointerUp = () => {
    if (!reorder) return;
    if (reorder.moved) {
      suppressClick.current = true;
      const next = placeWidget(widgets, reorder.kind, slotInList(widgets, layout, reorder.slot));
      if (next.join() !== widgets.join()) onChange(next);
    }
    setReorder(null);
  };

  const bar = (key: string) => (
    <span
      key={key}
      aria-hidden
      className="h-6 w-0.5 shrink-0 rounded-full"
      style={{ backgroundColor: palette.focus }}
    />
  );
  const barAt = reorder?.moved ? reorder.slot : null;

  // One widget: in the row, a list item that drags to reorder; pinned at the zone's start (the Filter while some are in
  // More), a group that stays put, its Delete and its × still taking it off; in the More Widgets panel, a list item that
  // moves with Alt+arrows but does not drag.
  const item = (kind: BoardWidgetId, i: number, place: 'row' | 'pin' | 'more' = 'row') => {
    const atStart = place === 'pin';
    const drags = place === 'row';
    const dragged = drags && reorder?.moved && reorder.kind === kind;
    // The pinned Filter as one button while the room cannot hold it whole.
    const compact = atStart && fit.filter === 'compact';
    return (
      <div
        key={kind}
        data-widget={kind}
        data-widget-compact={compact ? '' : undefined}
        data-widget-in-more={place === 'more' ? '' : undefined}
        role={atStart ? 'group' : 'listitem'}
        // In the Tab order for an Editor, whose Enter or Shift+F10 opens its menu (on a phone too, by long press).
        tabIndex={canEditBoard ? 0 : undefined}
        aria-label={canEditBoard || atStart ? `${labelOf(kind)} widget` : undefined}
        aria-keyshortcuts={keyShortcuts(canEditBoard, canEdit, atStart)}
        // An Editor's long press is the menu's: the page's own press-and-hold callout and text selection stand aside
        // (the Filter's words stay selectable).
        className={`relative flex shrink-0 items-center rounded-md outline-none focus-visible:ring-2 ${
          canEdit && drags ? 'cursor-grab active:cursor-grabbing' : ''
        } ${canEditBoard ? `[-webkit-touch-callout:none] ${kind === PINNED_WIDGET ? '' : 'select-none'}` : ''} ${
          place === 'more' ? '' : HEADER_ARRIVAL_CLASS
        }`}
        style={{
          transform: dragged ? `translateX(${reorder.dx}px)` : undefined,
          zIndex: dragged ? 2 : undefined,
          opacity: dragged ? 0.85 : 1,
          ['--tw-ring-color' as string]: palette.focus,
          ...headerArrivalIndex(i),
        }}
        onPointerDown={
          drags
            ? onPointerDown(kind)
            : (e) => {
                opener.onPointerDown(kind, e);
                e.stopPropagation();
              }
        }
        onContextMenu={(e) => opener.onContextMenu(kind, e)}
        onPointerMove={drags ? onPointerMove : undefined}
        onPointerUp={drags ? onPointerUp : undefined}
        onPointerCancel={drags ? () => setReorder(null) : undefined}
        onClickCapture={(e) => {
          if (!suppressClick.current) return;
          suppressClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
        onKeyDown={(e) => {
          if (opener.onKeyDown(kind, e, { enter: true })) return;
          if (!canEdit || e.target !== e.currentTarget) return;
          if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
            if (atStart) return;
            e.preventDefault();
            e.stopPropagation();
            const next = nudgeInRow(widgets, kind, e.key === 'ArrowLeft' ? -1 : 1, pinned);
            if (next.join() === widgets.join()) return;
            refocus.current = { kind, moved: true };
            onChange(next);
          } else if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            e.stopPropagation();
            remove(kind, 'keyboard');
          }
        }}
      >
        {compact ? render(kind, { compact: true }) : render(kind)}
      </div>
    );
  };

  const label = moreLabel(hidden, pressed.map);
  // One render, empty or not: each child keeps its slot (null where it has no place), so the + and the gallery hung
  // from it are the same elements before the first widget and after it.
  return (
    <div
      ref={zone}
      data-widget-zone
      data-widget-zone-pinned={pinned ? '' : undefined}
      // Packed to the end while some widgets are in More, so the + keeps its place at the header's
      // edge however many widgets the row holds (a press can move one into More), the slack going before the Filter.
      // Clipped across: squeezed to no room (a phone's Requests header, the Form strip beside it, Work Tracker 1288)
      // the fit keeps its last row, which would otherwise run on under the top-right corner card. Clipped on x only,
      // so a widget's × and focus ring still show above and below. Bare (not even More fits, zone-overflow.ts), it is
      // out of sight but still laid out, so it is measured again as the room comes back.
      data-widget-zone-bare={!empty && fit.bare ? '' : undefined}
      // Empty: Add Widgets alone, inset from the header's edge.
      className={
        empty
          ? 'relative flex h-9 min-w-0 flex-1 items-center rounded-md px-2 text-[12px]'
          : `relative flex h-9 min-w-0 flex-1 items-center gap-1.5 overflow-x-clip rounded-md ${
              hidden.length > 0 ? 'justify-end' : ''
            } ${fit.bare ? 'invisible' : ''}`
      }
      // The widgets, then the +, fan in as the header mounts (header-arrival.ts). It asks for every
      // widget's width, so in a header band (sized by its content, up to its cap) it is given the room it could have.
      style={{
        ...headerArrivalRow,
        ...(empty ? { color: palette.muted } : { width: fit.need > 0 ? fit.need : undefined }),
      }}
    >
      {pinned && !empty ? (
        <div data-widget-pin className="flex shrink-0 items-center">
          {item(PINNED_WIDGET, widgets.indexOf(PINNED_WIDGET), 'pin')}
        </div>
      ) : null}
      {/* The widgets are the list; More and the + follow it rather than sitting in it, since a list
          holds only its items. Empty, it takes no room. */}
      {empty ? null : (
        <div
          ref={list}
          data-widget-row
          role="list"
          aria-label="Board widgets"
          className="flex shrink-0 items-center gap-1.5 empty:hidden"
        >
          {rowWidgets.map((kind, i) => {
            const dragged = reorder?.moved && reorder.kind === kind;
            return [
              barAt === i && !dragged ? bar(`bar-${i}`) : null,
              item(kind, widgets.indexOf(kind)),
            ];
          })}
          {barAt === rowWidgets.length ? bar('bar-end') : null}
        </div>
      )}
      {hidden.length > 0 ? (
        <ZoneMore
          count={hidden.length}
          label={label}
          named={fit.named}
          palette={palette}
          open={moreAt}
          panelWidth={panelWidth}
          onToggle={(button) => {
            if (moreAt) return setMoreAt(null);
            // As wide as the widest widget it holds, read from the measuring layer as it opens.
            const widths = [
              ...(zone.current?.querySelectorAll<HTMLElement>(
                '[data-widget-ghost]:not([data-widget-measure-only])',
              ) ?? []),
            ].map((el) => el.offsetWidth);
            setPanelWidth(morePanelWidth(Math.max(0, ...widths)));
            setMoreAt(button);
          }}
          onClose={() => setMoreAt(null)}
        >
          {hidden.map((kind) => item(kind, widgets.indexOf(kind), 'more'))}
        </ZoneMore>
      ) : null}
      {canEdit ? addButton : null}
      {/* The measuring layer: the widgets in More, drawn unseen at their own width (and a ghost More), so the fit
          knows every widget's width and which hold a press, wherever they are drawn. Never read or reached. */}
      {empty ? null : (
        <div
          data-widget-measure
          aria-hidden
          inert
          className="pointer-events-none invisible absolute left-0 top-0 h-0 w-0 overflow-hidden"
        >
          <div className="flex w-max items-center gap-1.5">
            {hidden.map((kind) => (
              <div
                key={kind}
                data-widget={kind}
                data-widget-ghost=""
                className="relative flex shrink-0 items-center rounded-md"
              >
                {render(kind)}
              </div>
            ))}
            {/* The Filter whole while it pins compact, so its width (and press) stay known; and compact, for its width. */}
            {fit.filter === 'compact' && widgets.includes(PINNED_WIDGET) ? (
              <div
                data-widget={PINNED_WIDGET}
                data-widget-ghost=""
                data-widget-measure-only=""
                className="relative flex shrink-0 items-center rounded-md"
              >
                {render(PINNED_WIDGET)}
              </div>
            ) : null}
            {/* The compact Filter's width: whether it goes compact, and the zone's narrowest (zoneMinWidth). */}
            {widgets.includes(PINNED_WIDGET) ? (
              <div data-widget-compact-ghost="" className="flex shrink-0 items-center">
                {render(PINNED_WIDGET, { compact: true })}
              </div>
            ) : null}
            <ZoneMoreGhost palette={palette} />
          </div>
        </div>
      )}
      {picker}
      {menu ? (
        <WidgetMenu
          at={menu.at}
          title={labelOf(menu.kind)}
          onCustomise={
            customisableViews(menu.kind, fields)
              ? () =>
                  // A widget in More Widgets goes when its panel closes: the popover hangs from More's button then.
                  setCustomise({
                    kind: menu.kind,
                    el: menu.el.closest('[data-widget-more-panel]')
                      ? (zone.current?.querySelector<HTMLElement>('[data-widget-more]') ?? menu.el)
                      : menu.el,
                  })
              : undefined
          }
          onRemove={() => remove(menu.kind, menu.source)}
          onClose={() => setMenu(null)}
        />
      ) : null}
      {customiseDialog()}
    </div>
  );

  function customiseDialog() {
    if (!customise || !isFieldWidgetKey(customise.kind)) return null;
    const views = customisableViews(customise.kind, fields);
    if (!views) return null;
    return (
      <FieldWidgetCustomise
        anchor={customise.el}
        id={customise.kind}
        name={labelOf(customise.kind)}
        field={views.field}
        views={views.views}
        widgets={widgets}
        onPick={(next) => onChange(replaceWidget(widgets, customise.kind, next))}
        onClose={() => setCustomise(null)}
      />
    );
  }
}

// What a widget's wrapper announces: an Editor's menu keys, and where the zone may be arranged (not a phone), its moves
// (none for the pinned Filter, which stays put) and Delete.
function keyShortcuts(menu: boolean, arrange: boolean, pinned: boolean): string | undefined {
  if (!menu) return undefined;
  if (!arrange) return 'Enter Shift+F10';
  return pinned ? 'Enter Shift+F10 Delete' : 'Enter Shift+F10 Alt+ArrowLeft Alt+ArrowRight Delete';
}
