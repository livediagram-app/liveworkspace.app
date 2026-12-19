'use client';

// The pinned bar (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The pinned bar"; blueprint FM13): the tools a
// person pinned in Tools, one joined strip in the bottom-right cluster right of Undo / Redo, in the order pinned. Each
// opens its tool as choosing it in Tools does (a tool drawn inside Tools opens Tools at it, hung from this button); a
// right-click or a long press offers Open, Unpin and Choose Pinned Tools…; past the room it has (four buttons on a
// desktop, three on a phone or fewer where the cluster asks) the last fold into +N. A tool running for the room that is
// not pinned joins it until it ends ("A running tool shows until it ends"; blueprint FM15). Built once here, so every
// editor's cluster draws it the same.
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { CountBadge } from '@liveworkspace/ui';
import { ClusterPopoverSegment, ClusterStrip } from '../canvas/ClusterPopoverButton';
import { useIsMobileViewport } from '../../hooks/ui/useIsMobileViewport';
import { useLongPress } from '../../hooks/ui/useLongPress';
import { PortalMenu, MenuActionRow, MenuGroupSeparator } from '../primitives/PortalMenu';
import type { MenuPoint } from '../primitives/usePortalMenuPlacement';
import {
  ChromeToolsMenu,
  ToolsGlyph,
  toolCountLabel,
  toolCountText,
  toolShortLabel,
  type ChromeToolsItem,
} from './ChromeToolsMenu';
import { useToolPins } from './pinned-tools-host';
import { useRunningToolIds } from './running-tools';
import { PinGlyph } from './ToolPin';
import { useOfferedTools, useToolsOpenState } from './tools-bar-store';
import { requestToolsView, TOOLS_HOME, useToolsDoorItems } from './tools-door';
import { toolName } from './tool-pins';

/** The most room the strip takes, in buttons, +N included: four on a desktop (three and +N, or four pins), three on a
 *  phone unless the cluster asks for fewer (`phoneSlots`: liveplanner's row, with its More card tools, Board and
 *  Style, holds two). Pins past it fold into +N, so the shared row never wraps. */
export const PINNED_SLOTS = 4;
export const PINNED_SLOTS_PHONE = 3;

/** The pins to draw as their own buttons in `slots`: all that fit, else one fewer and a +N for the rest. */
export function pinnedSlots<T>(shown: readonly T[], slots: number): T[] {
  return shown.length > slots ? shown.slice(0, Math.max(1, slots - 1)) : [...shown];
}

/** The room the strip takes: `slots`, grown to keep every default pin still pinned (those leading the bar) in view, and
 *  one more beside them, so a corner nobody changed never folds a button it showed before it was a tool
 *  (footer-tools-menu.md "Many pins fold"). */
export function pinnedRoom(
  shown: readonly Pick<ChromeToolsItem, 'pinnedByDefault'>[],
  slots: number,
): number {
  let lead = 0;
  while (lead < shown.length && shown[lead]?.pinnedByDefault) lead += 1;
  return Math.max(slots, lead + (shown.length > lead ? 1 : 0));
}

/** Every tool offered here: the Tools menu's list, and the tools published through the Tools door, which stay while
 *  Tools itself is not drawn (Zen hides the footer, and with it the menu, but the session tools stay). */
function useAllOfferedTools(): readonly ChromeToolsItem[] {
  const offered = useOfferedTools();
  const door = useToolsDoorItems();
  return useMemo(() => {
    const ids = new Set(offered.map((i) => i.id));
    const extra = door.filter((i) => !ids.has(i.id));
    return extra.length ? [...offered, ...extra] : offered;
  }, [offered, door]);
}

/** The pinned tools to draw: those pinned in this mode that Tools offers here, in the bar's order (Zen keeps only the
 *  tools that ask to stay). */
export function pinnedToolsShown(
  ids: readonly string[],
  offered: readonly ChromeToolsItem[],
  zen: boolean,
): ChromeToolsItem[] {
  const byId = new Map(offered.map((i) => [i.id, i] as const));
  return ids.flatMap((id) => {
    const item = byId.get(id);
    return item && (!zen || item.keepInZen) ? [item] : [];
  });
}

/** The running entries to draw (footer-tools-menu.md "A running tool shows until it ends"): the tools offered here that
 *  run now, or that Tools has open from their entry (`openFromEntry`, so an open tool never hangs from a button that
 *  went), less those pinned in this mode, which keep their place as pins (Zen keeps only the tools that ask to stay). */
export function runningToolsShown(
  running: readonly string[],
  pinned: readonly string[],
  offered: readonly ChromeToolsItem[],
  zen: boolean,
  openFromEntry: string | null = null,
): ChromeToolsItem[] {
  return offered.filter(
    (item) =>
      (running.includes(item.id) || item.id === openFromEntry) &&
      !pinned.includes(item.id) &&
      (!zen || item.keepInZen),
  );
}

/** Opens a pinned tool as Tools would: inside Tools, hung from the button; else its own way, from the button. */
export function openPinnedTool(item: ChromeToolsItem, button: HTMLElement): void {
  if (item.view || item.inPlace) requestToolsView(item.id, Date.now(), button);
  else item.onSelect(button);
}

type Menu = { anchor: HTMLElement; point: MenuPoint | null } & (
  | { kind: 'tool'; item: ChromeToolsItem; running: boolean }
  | { kind: 'more'; items: readonly ChromeToolsItem[] }
);

const ICON_BOX = 'flex [&_svg]:size-[18px]';
const NO_ITEMS: readonly ChromeToolsItem[] = [];

export function PinnedToolsStrip({
  zen = false,
  dataTourId,
  phoneSlots = PINNED_SLOTS_PHONE,
}: {
  /** Zen: only the tools that ask to stay (`keepInZen`). */
  zen?: boolean;
  /** A guided tour's anchor (livediagram's Workshop tour points at its session tools here). */
  dataTourId?: string;
  /** The buttons the strip may take on a phone, +N included, where the cluster's row has less room. */
  phoneSlots?: number;
}) {
  const offered = useAllOfferedTools();
  const pins = useToolPins(offered);
  const runningIds = useRunningToolIds();
  const tools = useToolsOpenState();
  const phone = useIsMobileViewport();
  const [menu, setMenu] = useState<Menu | null>(null);
  const shown = pins ? pinnedToolsShown(pins.ids, offered, zen) : [];
  const openFromEntry = tools.from?.closest('[data-running-tool]') ? tools.id : null;
  const running = pins
    ? runningToolsShown(runningIds, pins.ids, offered, zen, openFromEntry ?? null)
    : [];
  const openMenuFor = (id: string, anchor: HTMLElement, point: MenuPoint | null) => {
    const pin = shown.find((i) => i.id === id);
    const entry = pin ? undefined : running.find((i) => i.id === id);
    const item = pin ?? entry;
    if (item) setMenu({ kind: 'tool', item, running: !!entry, anchor, point });
  };
  // The segment a finger is holding, for its long press.
  const held = useRef<{ id: string; anchor: HTMLElement } | null>(null);
  const longPress = useLongPress((x, y) => {
    if (held.current) openMenuFor(held.current.id, held.current.anchor, { x, y });
  });
  // Zen hides the footer and its Tools: a Tools of the bar's own, with no button, opens a pinned tool drawn inside
  // Tools (footer-tools-menu.md "Zen"), hung from its pinned button. A portal's events still bubble up the React tree
  // to the canvas, so nothing pressed in it reaches there.
  const zenTools = zen ? (
    <div className="contents" onPointerDown={(e) => e.stopPropagation()}>
      <ChromeToolsMenu items={NO_ITEMS} headless />
    </div>
  ) : null;
  if (!pins || shown.length + running.length === 0) return zenTools;
  // One pin past the cap shows itself: a +1 would take the same room and hide it behind a menu (livediagram's
  // Workshop keeps Timer, Vote and Poll in view on a phone, as the Session strip did). Running entries never fold: the
  // pins make room for them, the default pins still never folding.
  const slots = Math.max(1, (phone ? phoneSlots : PINNED_SLOTS) - running.length);
  const visible = pinnedSlots(shown, pinnedRoom(shown, slots));
  const folded = shown.slice(visible.length);

  // Tools open at this tool, hung from this button: a second press closes it.
  const openHere = (item: ChromeToolsItem) =>
    tools.id === item.id &&
    tools.from?.closest('[data-pinned-tool]')?.getAttribute('data-pinned-tool') === item.id;
  const press = (item: ChromeToolsItem, button: HTMLElement) => {
    if (openHere(item)) tools.close();
    else openPinnedTool(item, button);
  };
  const segment = (item: ChromeToolsItem, divided: boolean, entry: boolean) => {
    const onPress = (button: HTMLElement) => press(item, button);
    return (
      <div
        key={item.id}
        data-pinned-tool={item.id}
        {...(entry ? { 'data-running-tool': '' } : {})}
        className="flex"
        onContextMenu={onContextMenu(item)}
        onPointerDownCapture={(e) => {
          held.current = { id: item.id, anchor: segmentButton(e.currentTarget) };
          longPress.onPointerDown(e);
        }}
      >
        {item.pinnedButton ? (
          item.pinnedButton({ divided, onPress })
        ) : (
          <PinnedSegment
            item={item}
            divided={divided}
            pressed={!!item.active || openHere(item)}
            onPress={onPress}
          />
        )}
      </div>
    );
  };
  const segmentButton = (wrapper: HTMLElement) =>
    wrapper.querySelector<HTMLElement>('button') ?? wrapper;
  const onContextMenu = (item: ChromeToolsItem) => (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    openMenuFor(
      item.id,
      segmentButton(e.currentTarget),
      e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : null,
    );
  };

  return (
    <>
      {zenTools}
      <ClusterStrip dataTourId={dataTourId}>
        {visible.map((item, i) =>
          // A hairline before each but the first, unless it continues the tool before it (a shared `seam`).
          segment(item, i > 0 && !(item.seam && visible[i - 1]?.seam === item.seam), false),
        )}
        {folded.length ? (
          <div className="flex" data-pinned-more="">
            <ClusterPopoverSegment
              divided
              label={`${folded.length} more pinned ${folded.length === 1 ? 'tool' : 'tools'}`}
              hoverTitle="More Pinned Tools"
              hoverDescription={folded.map((i) => toolName(i.label)).join(', ')}
              icon={
                <span aria-hidden className="text-sm font-semibold tabular-nums">
                  +{folded.length}
                </span>
              }
              popoverOpen={menu?.kind === 'more'}
              onTogglePopover={(button) =>
                setMenu(
                  menu?.kind === 'more'
                    ? null
                    : { kind: 'more', items: folded, anchor: button, point: null },
                )
              }
            />
          </div>
        ) : null}
        {/* The running entries, after the pins and their +N: the tool's own face (its clock, dots or live dot), never
            a pin. */}
        {running.map((item, i) => segment(item, visible.length > 0 || i > 0, true))}
      </ClusterStrip>
      {menu ? (
        // A portal's events still bubble up the React tree, to the canvas under the cluster, which would take the focus
        // and shut the menu before a row's click: display: contents, it only stops what bubbles out of the menu.
        <div className="contents" onPointerDown={(e) => e.stopPropagation()}>
          <PortalMenu
            anchor={menu.anchor}
            placement="above"
            point={menu.point}
            onClose={() => setMenu(null)}
            landmark={
              menu.kind === 'tool' ? `${toolName(menu.item.label)} pin` : 'More pinned tools'
            }
          >
            {menu.kind === 'tool' ? (
              <>
                <MenuActionRow
                  plain
                  icon={<span className={ICON_BOX}>{menu.item.icon}</span>}
                  label={`Open ${toolName(menu.item.label)}`}
                  onClick={() => {
                    const { item, anchor } = menu;
                    setMenu(null);
                    openPinnedTool(item, anchor);
                  }}
                />
                <MenuActionRow
                  plain
                  icon={<PinGlyph size={16} />}
                  label={`${menu.running ? 'Pin' : 'Unpin'} ${toolName(menu.item.label)}`}
                  onClick={() => {
                    // A running entry pinned stays in the bar for good, where it sits (it is the last pin).
                    pins.setPinned(menu.item, menu.running);
                    setMenu(null);
                  }}
                />
              </>
            ) : (
              menu.items.map((item) => (
                <MenuActionRow
                  key={item.id}
                  plain
                  icon={<span className={ICON_BOX}>{item.icon}</span>}
                  label={toolName(item.label)}
                  onClick={() => {
                    const { anchor } = menu;
                    setMenu(null);
                    openPinnedTool(item, anchor);
                  }}
                />
              ))
            )}
            <MenuGroupSeparator />
            <MenuActionRow
              plain
              icon={<ToolsGlyph size={16} />}
              label="Choose Pinned Tools…"
              onClick={() => {
                setMenu(null);
                requestToolsView(TOOLS_HOME);
              }}
            />
          </PortalMenu>
        </div>
      ) : null}
    </>
  );
}

// A pinned tool's plain button: its icon, named on a wide desktop, its count where Tools shows one.
function PinnedSegment({
  item,
  divided,
  pressed,
  onPress,
}: {
  item: ChromeToolsItem;
  divided: boolean;
  pressed: boolean;
  onPress: (button: HTMLElement) => void;
}) {
  const name = toolName(item.label);
  const count = item.count && toolCountText(item.count) !== null ? item.count : null;
  const badge: ReactNode = count ? (
    <CountBadge tone={count.tone ?? 'brand'} label={toolCountLabel(count)}>
      {toolCountText(count)}
    </CountBadge>
  ) : null;
  return (
    <ClusterPopoverSegment
      label={count ? `Open ${name}, ${toolCountLabel(count)}` : `Open ${name}`}
      name={toolShortLabel(item)}
      hoverTitle={name}
      hoverDescription={item.description}
      icon={<span className={ICON_BOX}>{item.icon}</span>}
      divided={divided}
      popoverOpen={pressed}
      onTogglePopover={onPress}
      badge={badge}
    />
  );
}
