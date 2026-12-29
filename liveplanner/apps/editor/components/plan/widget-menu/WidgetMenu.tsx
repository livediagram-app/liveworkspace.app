'use client';

// A widget's menu (docs/specs/026-plan/board-widgets.md "The widget menu"): a board widget's and a Dashboard slot's,
// built once. A header naming the widget, **Customise…** where it has something to customise, then **Remove** last
// under a separator, styled like the row above it. On the shared ContextMenu, as the card menu is: it opens at the
// press, re-clamps to the window, is a bottom sheet on a phone, and Escape or a press outside closes it.
import type { KeyboardEvent, SyntheticEvent } from 'react';
import { TrashIcon, lucideGlyph } from '@liveplanner/ui';
import { lucideSlidersHorizontal } from '@liveworkspace/icons/lucide';
import { ContextMenu } from '@liveworkspace/workbench/components/palette/ContextMenu';
import {
  MenuActionRow,
  MenuGroupSeparator,
  MenuHeader,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import type { WidgetMenuPoint } from './useWidgetMenuOpener';

const CustomiseIcon = lucideGlyph(lucideSlidersHorizontal, 16);

// A portal's events still bubble up the React tree to the board, the slot and the canvas.
const stop = (e: SyntheticEvent) => e.stopPropagation();

// Above the More Widgets panel and the other popovers, which a widget in them opens this menu from.
const ABOVE_POPOVERS = 'z-[calc(var(--z-popover)+1)]';

// ArrowDown and ArrowUp move between the rows, wrapping (board-widgets.md "The widget menu", keyboard).
function moveRow(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const menu = (e.target as HTMLElement).closest('[data-context-menu]');
  const rows = [...(menu?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])];
  if (rows.length === 0) return;
  e.preventDefault();
  e.stopPropagation();
  const at = rows.indexOf(document.activeElement as HTMLElement);
  const next = e.key === 'ArrowDown' ? at + 1 : at - 1;
  rows[(next + rows.length) % rows.length]!.focus();
}

export function WidgetMenu({
  at,
  title,
  onCustomise,
  onRemove,
  onClose,
}: {
  at: WidgetMenuPoint;
  // The widget's name ("Budget Sum", "Completion", a slot's heading).
  title: string;
  // Absent where the widget has nothing to customise: no row.
  onCustomise?: (() => void) | undefined;
  onRemove: () => void;
  onClose: () => void;
}) {
  const act = (fn: () => void) => () => {
    onClose();
    fn();
  };
  return (
    // display: contents, so it lays out nothing; it only catches what bubbles out of the portal.
    <div
      className="contents"
      onClick={stop}
      onDoubleClick={stop}
      onPointerDown={stop}
      onKeyDown={moveRow}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <ContextMenu position={at} label="Widget menu" onClose={onClose} zClassName={ABOVE_POPOVERS}>
        <MenuHeader title={title} />
        {onCustomise ? (
          <>
            <MenuActionRow
              plain
              label="Customise…"
              icon={<CustomiseIcon />}
              onClick={act(onCustomise)}
            />
            <MenuGroupSeparator />
          </>
        ) : null}
        <MenuActionRow plain label="Remove" icon={<TrashIcon />} onClick={act(onRemove)} />
      </ContextMenu>
    </div>
  );
}
