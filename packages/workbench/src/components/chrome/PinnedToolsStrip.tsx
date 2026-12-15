'use client';

// The pinned bar (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The pinned bar"; blueprint FM13): the tools a
// person pinned in Tools, one joined strip in the bottom-right cluster right of Undo / Redo, in the order pinned. Each
// opens its tool as choosing it in Tools does (a tool drawn inside Tools opens Tools at it, hung from this button); a
// right-click or a long press offers Open, Unpin and Choose Pinned Tools…; past three (two on a phone) the last fold
// into +N, unless only one would (it shows itself instead). Built once here, so every editor's cluster draws it the same.
import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { CountBadge } from '@liveworkspace/ui';
import { ClusterPopoverSegment, ClusterStrip } from '../canvas/ClusterPopoverButton';
import { useIsMobileViewport } from '../../hooks/ui/useIsMobileViewport';
import { useLongPress } from '../../hooks/ui/useLongPress';
import { PortalMenu, MenuActionRow, MenuGroupSeparator } from '../primitives/PortalMenu';
import type { MenuPoint } from '../primitives/usePortalMenuPlacement';
import {
  ToolsGlyph,
  toolCountLabel,
  toolCountText,
  toolShortLabel,
  type ChromeToolsItem,
} from './ChromeToolsMenu';
import { useToolPins } from './pinned-tools-host';
import { PinGlyph } from './ToolPin';
import { useOfferedTools, useToolsOpenState } from './tools-bar-store';
import { requestToolsView, TOOLS_HOME } from './tools-door';
import { toolName } from './tool-pins';

/** The most buttons the strip shows before folding the rest into +N: three on a desktop, two on a phone. */
export const PINNED_SHOWN_MAX = 3;
export const PINNED_SHOWN_MAX_PHONE = 2;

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

/** Opens a pinned tool as Tools would: inside Tools, hung from the button; else its own way, from the button. */
export function openPinnedTool(item: ChromeToolsItem, button: HTMLElement): void {
  if (item.view || item.inPlace) requestToolsView(item.id, Date.now(), button);
  else item.onSelect(button);
}

type Menu = { anchor: HTMLElement; point: MenuPoint | null } & (
  { kind: 'tool'; item: ChromeToolsItem } | { kind: 'more'; items: readonly ChromeToolsItem[] }
);

const ICON_BOX = 'flex [&_svg]:size-[18px]';

export function PinnedToolsStrip({
  zen = false,
  dataTourId,
}: {
  /** Zen: only the tools that ask to stay (`keepInZen`). */
  zen?: boolean;
  /** A guided tour's anchor (livediagram's Workshop tour points at its session tools here). */
  dataTourId?: string;
}) {
  const offered = useOfferedTools();
  const pins = useToolPins(offered);
  const tools = useToolsOpenState();
  const phone = useIsMobileViewport();
  const [menu, setMenu] = useState<Menu | null>(null);
  const shown = pins ? pinnedToolsShown(pins.ids, offered, zen) : [];
  const openMenuFor = (id: string, anchor: HTMLElement, point: MenuPoint | null) => {
    const item = shown.find((i) => i.id === id);
    if (item) setMenu({ kind: 'tool', item, anchor, point });
  };
  // The segment a finger is holding, for its long press.
  const held = useRef<{ id: string; anchor: HTMLElement } | null>(null);
  const longPress = useLongPress((x, y) => {
    if (held.current) openMenuFor(held.current.id, held.current.anchor, { x, y });
  });
  if (!pins || shown.length === 0) return null;
  const max = phone ? PINNED_SHOWN_MAX_PHONE : PINNED_SHOWN_MAX;
  // One pin past the cap shows itself: a +1 would take the same room and hide it behind a menu (livediagram's
  // Workshop keeps Timer, Vote and Poll in view on a phone, as the Session strip did).
  const visible = shown.length > max + 1 ? shown.slice(0, max) : shown;
  const folded = shown.slice(visible.length);

  // Tools open at this tool, hung from this button: a second press closes it.
  const openHere = (item: ChromeToolsItem) =>
    tools.id === item.id &&
    tools.from?.closest('[data-pinned-tool]')?.getAttribute('data-pinned-tool') === item.id;
  const press = (item: ChromeToolsItem, button: HTMLElement) => {
    if (openHere(item)) tools.close();
    else openPinnedTool(item, button);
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
      <ClusterStrip dataTourId={dataTourId}>
        {visible.map((item, i) => {
          const divided = i > 0;
          const onPress = (button: HTMLElement) => press(item, button);
          return (
            <div
              key={item.id}
              data-pinned-tool={item.id}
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
        })}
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
                  label={`Unpin ${toolName(menu.item.label)}`}
                  onClick={() => {
                    pins.setPinned(menu.item, false);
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
