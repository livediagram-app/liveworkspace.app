'use client';

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  CheckIcon,
  MENU_PANEL,
  MenuLandmark,
  POPOVER_VIEWPORT_MARGIN,
  Portal,
  clampIntoRange,
  useMenu,
  type IconProps,
  type MenuInitialFocus,
} from '@liveworkspace/ui';

// The switch menu (livediagram/docs/specs/007-editor/editor-modes.md "The mode switch", Work Tracker 1980): the menu a
// SwitchMenuChip opens to pick one of a few ways of working, each a row of its mark on its tint, its name, its
// description and a check on the current one. The editor's mode switch (Diagram, Draw, Workshop) opens it, on the start
// panel's rail and in the top chrome, and so does the palette's Icons category side picker (Icons, Tech, Brands,
// Stickers), so the two read as one control.
//
// A host may hand it a preview of the row pointed at or focused (the mode switch's picture, description and tools),
// shown beside the list from 640px; the preview is for the pointer, hidden from assistive technology, which hears each
// row's description on the row (aria-describedby). Without a preview each row shows its description under its name.
//
// Rows are `menuitemradio`; useMenu gives the keyboard (the arrow keys move between rows, Home and End, typeahead,
// Escape and Tab close it and focus goes back to the chip). Choosing is the row's alone (a click, or Enter or Space).

/** Focus ring on light chrome: brand-500 (the shared default) is only 2.65:1 on slate-50, so it steps to brand-600
 *  there (3.91:1, WCAG 1.4.11) and brand-400 on the dark surfaces. */
export const SWITCH_FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:focus-visible:outline-brand-400';

export type SwitchOption<Id extends string> = {
  id: Id;
  label: string;
  // One line on what it is: under the name without a preview, and always the row's accessible description.
  description: string;
  Icon: ComponentType<IconProps>;
  // The mark's tile: -700 on -100 (light) and -300 on a 15% wash (dark), at least 3:1 for the glyph.
  tint: string;
};

/** Where the menu hangs: `float` portalled under the chip at its own width (the top chrome), `fill` in place under it,
 *  spanning its row on a phone (the start panel's rail), `span` portalled under the chip at the chip's width, so it
 *  escapes a scrolling panel (the palette's Icons category). */
export type SwitchPlacement = 'float' | 'fill' | 'span';

export function SwitchMenu<Id extends string>({
  value,
  options,
  label,
  chip,
  initialFocus,
  hostZoom,
  onChange,
  onClose,
  placement,
  renderPreview,
  tourId,
}: {
  value: Id;
  options: readonly SwitchOption<Id>[];
  // The menu's name ("Editor mode", "Icons side").
  label: string;
  chip: HTMLElement | null;
  initialFocus: MenuInitialFocus;
  // The zoom the chip's host draws at; an in-place menu undoes it, so it opens at design size.
  hostZoom: number;
  onChange: (id: Id) => void;
  onClose: () => void;
  placement: SwitchPlacement;
  renderPreview?: (id: Id) => ReactNode;
  tourId?: string;
}) {
  const { attach, surfaceProps } = useMenu({ onClose, trigger: chip, initialFocus, label });
  const ids = useId();
  // The option the preview shows: the last row pointed at or focused, the current one until then.
  const [shown, setShown] = useState<Id>(value);
  const choose = (option: Id) => {
    onClose();
    if (option !== value) onChange(option);
  };

  // A portalled menu is placed under the chip once it has a size, and again on a resize or a scroll (a panel's own
  // scroll moves the chip); hidden until then so it never flashes. A Portal is not scaled by a UI scale, so it needs no
  // zoom undoing.
  const floating = placement !== 'fill';
  const panel = useRef<HTMLDivElement | null>(null);
  const [place, setPlace] = useState<{ top: number; left: number; width?: number } | null>(null);
  useLayoutEffect(() => {
    if (!floating || !chip) return;
    const measure = () => {
      const rect = chip.getBoundingClientRect();
      const width = placement === 'span' ? rect.width : (panel.current?.offsetWidth ?? 0);
      const max = window.innerWidth - width - POPOVER_VIEWPORT_MARGIN;
      setPlace({
        top: rect.bottom + 6,
        left: clampIntoRange(rect.left, POPOVER_VIEWPORT_MARGIN, max),
        width: placement === 'span' ? rect.width : undefined,
      });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [floating, placement, chip]);

  const style: CSSProperties | undefined = floating
    ? place
      ? { top: place.top, left: place.left, width: place.width }
      : { top: 0, left: 0, visibility: 'hidden' }
    : hostZoom === 1
      ? undefined
      : { zoom: 1 / hostZoom };
  const position =
    placement === 'float'
      ? 'fixed z-(--z-popover) w-max min-w-56 max-w-[calc(100vw-1rem)]'
      : placement === 'span'
        ? 'fixed z-(--z-popover) min-w-56 max-w-[calc(100vw-1rem)]'
        : 'absolute left-0 top-full z-(--z-popover) mt-1.5 w-max min-w-56 max-w-[calc(100vw-2rem)] max-sm:inset-x-2 max-sm:w-auto';
  const preview = renderPreview ? renderPreview(shown) : null;

  const menu = (
    <div
      ref={(node) => {
        panel.current = node;
        attach(node);
      }}
      {...surfaceProps}
      data-tour-id={tourId}
      data-switch-menu=""
      style={style}
      className={`${position} outline-none ${preview ? 'sm:flex-row sm:p-0' : ''} ${MENU_PANEL}`}
    >
      <div
        className={`flex flex-col gap-px max-sm:gap-0.5 ${
          preview
            ? 'sm:w-48 sm:shrink-0 sm:border-r sm:border-slate-200 sm:p-1.5 dark:sm:border-slate-700'
            : ''
        }`}
      >
        {options.map((option) => {
          const checked = option.id === value;
          const RowIcon = option.Icon;
          const describedBy = `${ids}-${option.id}`;
          return (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={checked}
              aria-describedby={describedBy}
              data-switch-row={option.id}
              data-shown={option.id === shown || undefined}
              tabIndex={-1}
              onPointerEnter={() => setShown(option.id)}
              onFocus={() => setShown(option.id)}
              onClick={() => choose(option.id)}
              className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors max-sm:gap-3 max-sm:px-2.5 max-sm:py-2.5 ${SWITCH_FOCUS} ${
                checked
                  ? 'font-semibold text-slate-900 dark:text-white'
                  : 'font-medium text-slate-600 dark:text-slate-300'
              } ${
                option.id === shown
                  ? 'bg-slate-100 dark:bg-slate-800'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span
                className={`flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-md max-sm:h-8 max-sm:w-8 ${option.tint}`}
              >
                <RowIcon size={15} aria-hidden />
              </span>
              <span className="flex min-w-0 flex-1 flex-col max-sm:gap-0.5">
                {option.label}
                {/* With a preview, shown under the name only where the preview is not (under 640px); without one,
                    always. Read by assistive technology as the row's description everywhere. */}
                <span
                  id={describedBy}
                  className={`${placement === 'float' ? 'max-w-60' : ''} text-xs font-normal leading-snug text-slate-600 dark:text-slate-400 ${preview ? 'sm:sr-only' : ''}`}
                >
                  {option.description}
                </span>
              </span>
              <span className="flex w-5 shrink-0 justify-end">
                {checked ? (
                  <CheckIcon aria-hidden className="text-brand-700 dark:text-brand-400" />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      {preview}
    </div>
  );
  // Portalled, it is a landmark of its own (MenuLandmark). In place it sits in its panel's.
  return floating ? (
    <Portal>
      <MenuLandmark name={label}>{menu}</MenuLandmark>
    </Portal>
  ) : (
    menu
  );
}
