'use client';

// A widget's menu, one for every widget in every app (liveworkspace/docs/specs/011-workbench/widget-menu.md): a
// liveplanner board widget's, a Dashboard slot's and the editors' Explorer panel's widgets'. A header naming the
// widget, **Customise…** where it has something to customise, the host's own groups of rows (the panel's moves, Add
// Widget and Reset Widgets), then **Remove** last under a separator, styled like the rows above it. On the shared
// ContextMenu, as the card menu is: it opens at the press, re-clamps to the window, is a bottom sheet on a phone, and
// Escape or a press outside closes it.
import { Fragment, type KeyboardEvent, type ReactNode, type SyntheticEvent } from 'react';
import { TrashIcon, lucideGlyph } from '@liveworkspace/ui';
import { lucideSlidersHorizontal } from '@liveworkspace/icons/lucide';
import { ContextMenu } from '../palette/ContextMenu';
import { MenuActionRow, MenuGroupSeparator, MenuHeader } from '../primitives/PortalMenu';
import type { WidgetMenuPoint } from './useWidgetMenuOpener';

const CustomiseIcon = lucideGlyph(lucideSlidersHorizontal, 16);

// A portal's events still bubble up the React tree to the board, the slot, the panel and the canvas.
const stop = (e: SyntheticEvent) => e.stopPropagation();

// Above the More Widgets panel and the other popovers (the Explorer panel), which a widget in them opens this menu from.
const ABOVE_POPOVERS = 'z-[calc(var(--z-popover)+1)]';

/** One row of a host's own group: its words, its icon (never one another row uses) and what it does. A row that
 *  can't run now stays, greyed (`disabled`), so the menu keeps its shape. */
export type WidgetMenuRow = {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
};

// ArrowDown and ArrowUp move between the rows, wrapping (widget-menu.md, keyboard).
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

export type WidgetMenuProps = {
  at: WidgetMenuPoint;
  // The widget's name ("Budget Sum", "Completion", a slot's heading, "Due Soon").
  title: string;
  // Absent where the widget has nothing to customise: no row.
  onCustomise?: (() => void) | undefined;
  // The host's own rows, each group under a separator of its own, between Customise… and Remove.
  groups?: readonly (readonly WidgetMenuRow[])[] | undefined;
  // Absent where the widget can't go (the panel's This <Kind>): no row.
  onRemove?: (() => void) | undefined;
  onClose: () => void;
};

export function WidgetMenu({
  at,
  title,
  onCustomise,
  groups = [],
  onRemove,
  onClose,
}: WidgetMenuProps) {
  const act = (fn: () => void) => () => {
    onClose();
    fn();
  };
  // Customise…, each group, then Remove: a separator between each part that has rows.
  const parts: ReactNode[] = [];
  if (onCustomise)
    parts.push(
      <MenuActionRow
        key="customise"
        plain
        label="Customise…"
        icon={<CustomiseIcon />}
        onClick={act(onCustomise)}
      />,
    );
  groups
    .filter((group) => group.length > 0)
    .forEach((group, i) =>
      parts.push(
        <div key={`group-${i}`} data-widget-menu-group="">
          {group.map((row) => (
            <MenuActionRow
              key={row.id}
              plain
              label={row.label}
              icon={row.icon}
              disabled={row.disabled}
              onClick={act(row.onSelect)}
            />
          ))}
        </div>,
      ),
    );
  if (onRemove)
    parts.push(
      <MenuActionRow
        key="remove"
        plain
        label="Remove"
        icon={<TrashIcon />}
        onClick={act(onRemove)}
      />,
    );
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
        {parts.map((part, i) => (
          <Fragment key={i}>
            {i > 0 ? <MenuGroupSeparator /> : null}
            {part}
          </Fragment>
        ))}
      </ContextMenu>
    </div>
  );
}
