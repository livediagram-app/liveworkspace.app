'use client';

import { useRef, useState, type ReactNode } from 'react';
import { ChevronDownIcon, Tooltip, useClickOutside, useMenuButton } from '@liveworkspace/ui';
import { TOOLBAR_TRIGGER_TONE } from '../palette/PaletteDropdown';
import { cssZoomOf } from '../../lib/ui-scale';
import { SWITCH_FOCUS, SwitchMenu, type SwitchOption, type SwitchPlacement } from './SwitchMenu';

// The switch chip (livediagram/docs/specs/007-editor/editor-modes.md "The mode switch", Work Tracker 1980): a dropdown
// chip showing the current option's mark, its name and a chevron, that opens the switch menu (SwitchMenu) downward.
// One control for picking between a few ways of working: the editor's mode (Diagram, Draw, Workshop) on the start
// panel's rail and in the top chrome, and the palette's Icons category side (Icons, Tech, Brands, Stickers). No hover
// card, which would cover the menu.
//
// Menu button pattern (docs/specs/004-interface-design/menus.md): the chip is a menu button, the rows `menuitemradio`,
// and the shared hooks give it the menu keyboard: Down or Up Arrow opens it, opening focuses the checked row, choosing
// or Escape returns focus to the chip, Tab closes it. An outside press closes it.
//
// Two looks: `compact`, a toolbar-height chip in the strip's dropdown tint (the top chrome's mode switch); else the
// field, full width, on its own paper, bordered and lifted like the header's search, so it reads as the main choice of
// the panel it leads (the start panel's rail, the Icons category's top row).

/** The field look: a full-width chip on its own paper. */
export const SWITCH_FIELD =
  'h-10 cursor-pointer justify-start gap-2.5 rounded-xl border border-brand-200 bg-white px-3 text-[13px] font-semibold text-brand-700 shadow-sm hover:border-brand-300 hover:bg-brand-50 dark:border-brand-400/30 dark:bg-white/5 dark:text-brand-200 dark:hover:bg-brand-500/15';

export function SwitchMenuChip<Id extends string>({
  value,
  options,
  onChange,
  name,
  menuLabel,
  compact = false,
  iconOnly = false,
  named = false,
  keyShortcut,
  placement,
  renderPreview,
  menuTourId,
}: {
  value: Id;
  options: readonly SwitchOption<Id>[];
  onChange: (id: Id) => void;
  // The chip's accessible name, which says what it sets and to what ("Tab mode: Diagram", "Browse: Icons").
  name: string;
  // The menu's name ("Editor mode", "Icons side").
  menuLabel: string;
  compact?: boolean;
  // The mark alone on a phone (the top chrome's compact chip); the chip keeps its accessible name.
  iconOnly?: boolean;
  // A tooltip names it, for a chip whose name is dropped (a menu box short of room).
  named?: boolean;
  keyShortcut?: string;
  placement?: SwitchPlacement;
  renderPreview?: (id: Id) => ReactNode;
  menuTourId?: string;
}) {
  const {
    open,
    close,
    toggle,
    initialFocus,
    trigger: chip,
    onTriggerKeyDown,
    setTrigger,
  } = useMenuButton();
  const root = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.id === value) ?? options[0];
  const Icon = current?.Icon;

  // The zoom the chip's host draws at (the toolbar or panel UI scale, docs/specs/007-editor/ui-scale.md), read when
  // the menu opens; an in-place menu undoes it, so it opens at design size like every menu opened from a scaled
  // surface.
  const [hostZoom, setHostZoom] = useState(1);
  const readZoom = () => {
    if (chip) setHostZoom(effectiveZoom(chip));
  };

  // A portalled menu is outside `root`; a press on it is still inside.
  useClickOutside(root, close, open, '[data-switch-menu]');

  const trigger = (
    <button
      ref={setTrigger}
      type="button"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-label={name}
      aria-keyshortcuts={keyShortcut}
      onClick={() => {
        readZoom();
        toggle();
      }}
      onKeyDown={(event) => {
        if (!open) readZoom();
        onTriggerKeyDown(event);
      }}
      className={`flex w-full items-center transition-colors ${
        compact
          ? // Icon alone on a phone (no caret there, experiment: no header bar): a square like the tiles beside it.
            // Start-aligned (text-left): the label grows to fill the chip, so its content leads rather than centring,
            // and the optical audit holds it to that, not to a button's default centred text.
            `h-9 justify-start text-left gap-1.5 rounded-md px-2 text-[13px] font-medium ${iconOnly ? 'phone:w-9 phone:justify-center phone:px-0' : ''} ${SWITCH_FOCUS} ${TOOLBAR_TRIGGER_TONE}`
          : `${SWITCH_FIELD} ${SWITCH_FOCUS}`
      }`}
    >
      {Icon ? <Icon aria-hidden /> : null}
      {iconOnly ? null : (
        // Measured by the menu box (useMenuCardFit): what dropping the name gives back.
        <span data-switch-label="" className="text-optical-line flex-1 text-left">
          {current?.label}
        </span>
      )}
      <ChevronDownIcon
        aria-hidden
        // Experiment (no header bar): no caret on a phone, where the row has no room to spare.
        className={`phone:hidden transition-transform duration-micro motion-reduce:transition-none ${
          open ? 'rotate-180' : ''
        }`}
      />
    </button>
  );
  return (
    <div ref={root} className="relative w-full">
      {named ? <Tooltip label={name}>{trigger}</Tooltip> : trigger}
      {open ? (
        <SwitchMenu
          value={value}
          options={options}
          label={menuLabel}
          chip={chip}
          initialFocus={initialFocus}
          hostZoom={hostZoom}
          onChange={onChange}
          onClose={close}
          // The top chrome's chip is too narrow to span its menu; the field's menu spans its row.
          placement={placement ?? (compact ? 'float' : 'fill')}
          renderPreview={renderPreview}
          tourId={menuTourId}
        />
      ) : null}
    </div>
  );
}

// The effective CSS zoom an element draws at (its own and its ancestors'): `currentCSSZoom` where the browser has it,
// else its screen width over its layout width. 1 when it cannot be read.
function effectiveZoom(el: HTMLElement): number {
  const current = cssZoomOf(el);
  if (current !== null) return current;
  const width = el.offsetWidth;
  const zoom = width > 0 ? el.getBoundingClientRect().width / width : 1;
  return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}
