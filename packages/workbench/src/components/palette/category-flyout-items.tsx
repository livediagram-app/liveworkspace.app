'use client';

import type {
  ButtonHTMLAttributes,
  CSSProperties,
  FocusEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
} from 'react';
import { useLayoutEffect, useRef } from 'react';
import { ChevronRightIcon } from '@liveworkspace/ui';
import { useTabFinish } from '../canvas/CanvasFinishContext';
import { useCoarsePointer } from '../../hooks/ui/useCoarsePointer';
import { tileEnterAnimation } from './palette-tile-finish';
import { PointerWords } from './PointerWords';
import type { FlyoutKit, FlyoutTile } from './category-flyout-kit';

// The category flyout's tiles (CategoryFlyout, CategoryFlyoutSide): a picture tile for the grid categories, a card
// with its blurb for the rest, and the footer that describes the pointed-at one. Each places, drags and tints as the
// strip's own tile does (the editor's kit); a tile that opens a side panel opens it instead of placing.

// A touch screen taps, so its hint says so (docs/specs/008-canvas/canvas-and-palette.md); each shows on its own pointer.
// A press arms the tile rather than adding it, so the hint says what comes next in the armed banner's own words
// ("Click to drop or drag to draw Square", each editor's drawBannerMessage; Work Tracker 1798).
export const DEFAULT_HINT =
  'Click one, then click to drop or drag to draw it. Or drag it straight onto the canvas.';
export const TOUCH_HINT =
  'Tap one, then tap to drop or drag to draw it. Or drag it straight onto the canvas.';

// A placing tile's screen reader description, the same words as the hint: a press arms it (Work Tracker 1798).
export const TILE_HINT = {
  click: 'Click, then click to drop or drag to draw.',
  touch: 'Tap, then tap to drop or drag to draw.',
};

export type FlyoutItemProps<T extends FlyoutTile<T>, A, P> = {
  kit: FlyoutKit<T, A, P>;
  actions: A;
  pendingDraw: P;
  onPress: (def: T, el: HTMLElement) => void;
  onHover: (def: T | null, el: HTMLElement | null) => void;
  // The tile whose side panel is open, drawn as pressed.
  sideOpenId?: string | null | undefined;
};

type ItemProps<T extends FlyoutTile<T>, A, P> = FlyoutItemProps<T, A, P> & { def: T };

/** A flyout tile's shared wiring: its press, its drag onto the canvas (with the canvas ghost), its armed and
 *  refused states, and its glyph's theme tint, all as the strip's own tile has them. */
function useFlyoutItem<T extends FlyoutTile<T>, A, P>({
  def,
  kit,
  pendingDraw,
  onPress,
  onHover,
  sideOpenId,
}: ItemProps<T, A, P>) {
  const disabledReason = def.disabled?.reason;
  const side = kit.opensSide(def);
  const active = kit.active(def, pendingDraw) || (side && sideOpenId === def.id);
  const drag = disabledReason || side ? undefined : kit.dragStart(def);
  const glyph = kit.useGlyph(def, active || !!disabledReason);
  const coarse = useCoarsePointer();
  const tileHint = kit.tileHint ?? TILE_HINT;
  const props = {
    type: 'button' as const,
    'data-flyout-item': '',
    // A row with a side panel, which ArrowRight enters (CategoryFlyout).
    'data-side-row': side ? def.id : undefined,
    // Named as it reads on the tile ("Square", not "Add Square": a press arms it rather than adding one), and described
    // by what a press does when it places (Work Tracker 1798).
    'aria-label': def.badge ? `${kit.displayName(def)}, ${def.badge}` : kit.displayName(def),
    'aria-description': drag ? (coarse ? tileHint.touch : tileHint.click) : undefined,
    'aria-pressed': side ? undefined : active || undefined,
    'aria-expanded': side ? sideOpenId === def.id : undefined,
    'aria-disabled': disabledReason ? true : undefined,
    title: disabledReason,
    onClick: disabledReason
      ? undefined
      : (e: MouseEvent<HTMLButtonElement>) => onPress(def, e.currentTarget),
    draggable: drag !== undefined || undefined,
    onDragStart: drag,
    // A piece the editor carries by the pointer (livehuddle's, which Space turns on its way).
    onPointerDown: drag ? kit.carryStart?.(def) : undefined,
    // The drag's canvas preview goes with the drag, dropped or not.
    onDragEnd: kit.dragEnd,
    onPointerEnter: (e: PointerEvent<HTMLButtonElement>) => onHover(def, e.currentTarget),
    onFocus: (e: FocusEvent<HTMLButtonElement>) => onHover(def, e.currentTarget),
  };
  return { props, glyph, active, disabled: !!disabledReason, side };
}

export function Kbd({ children, small }: { children: ReactNode; small?: boolean }) {
  return (
    <kbd
      className={`inline-flex items-center justify-center rounded border border-slate-200 bg-white font-sans font-semibold uppercase leading-none text-slate-600 shadow-[0_1px_0_0] shadow-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:shadow-slate-700 ${
        small ? 'h-4 min-w-4 px-1 text-[9px]' : 'h-5 min-w-5 px-1.5 text-[10.5px]'
      }`}
    >
      {children}
    </kbd>
  );
}

// The footer's one height (docs/specs/007-editor/toolbar-layout.md "The category bar"): the name's line and two of
// description (16 px each), 10 px above and below, and the 1 px top border. Fixed, so pointing along the tiles never
// grows or shrinks the flyout under the pointer; a longer description clamps to its two lines.
export const FLYOUT_FOOTER_HEIGHT = 16 * 3 + 10 * 2 + 1;
// A card gallery's footer (PreviewGalleryTab's `footerLines: 1`), whose cards already show their own line: the name
// and one line, so the hint at rest has no empty room over it (livesites, Thomas 2026-12-30).
export const FLYOUT_FOOTER_ONE_LINE_HEIGHT = 16 * 2 + 10 * 2 + 1;

// A flyout's footer bar: a hairline over a quieter band at the card's foot. The tile describer and livehuddle's avatar
// palette Say popover (its Cancel and Send) both stand in it.
export const FLYOUT_FOOTER_CLASS =
  'flex shrink-0 items-center gap-3 rounded-b-xl border-t border-slate-100 bg-slate-50/80 px-3.5 dark:border-slate-800 dark:bg-slate-950/40';

/** What the pointed-at tile does, and its key: the hover card's job, without the wait. */
export function InfoFooter<T extends FlyoutTile<T>, A, P>({
  def,
  kit,
}: {
  def: T | null;
  kit: Pick<FlyoutKit<T, A, P>, 'displayName' | 'footerLine' | 'hint'>;
}) {
  const text = (d: T): ReactNode => {
    if (d.variants?.length)
      return d.parentOf
        ? `Choose one of the ${d.variants.length} ${d.parentOf}.`
        : 'Choose a preset to start from.';
    return kit.footerLine?.(d) ?? <PointerWords text={d.description} />;
  };
  return (
    <FlyoutFooter
      item={def ? { name: kit.displayName(def), text: text(def), shortcut: def.shortcut } : null}
      hint={kit.hint?.click ?? DEFAULT_HINT}
      touchHint={kit.hint?.touch ?? TOUCH_HINT}
    />
  );
}

/** A flyout's footer (the category flyout's, a photo option's popover): the pointed-at item's name, what it does and
 *  its key, or the hint while nothing is pointed at. One fixed height (FLYOUT_FOOTER_HEIGHT), or with `lines` 1 the
 *  name and one line of what it does (FLYOUT_FOOTER_ONE_LINE_HEIGHT). */
export function FlyoutFooter({
  item,
  hint,
  touchHint = hint,
  lines = 2,
}: {
  item: { name: string; text: ReactNode; shortcut?: string | undefined } | null;
  hint: ReactNode;
  touchHint?: ReactNode;
  /** The lines of description it has room for under the name. */
  lines?: 1 | 2;
}) {
  return (
    <footer
      aria-live="polite"
      data-flyout-footer
      style={{ height: lines === 1 ? FLYOUT_FOOTER_ONE_LINE_HEIGHT : FLYOUT_FOOTER_HEIGHT }}
      className={`${FLYOUT_FOOTER_CLASS} overflow-hidden`}
    >
      {item ? (
        <>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[12px] leading-4 font-semibold text-slate-800 dark:text-slate-100">
              {item.name}
            </span>
            <span
              className={`${lines === 1 ? 'line-clamp-1' : 'line-clamp-2'} text-[11.5px] leading-4 text-slate-500 dark:text-slate-400`}
            >
              {item.text}
            </span>
          </div>
          {item.shortcut ? (
            <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Press
              <Kbd>{item.shortcut}</Kbd>
            </span>
          ) : null}
        </>
      ) : (
        <>
          <span className="text-[11.5px] text-slate-500 pointer-coarse:hidden dark:text-slate-400">
            {hint}
          </span>
          <span className="hidden text-[11.5px] text-slate-500 pointer-coarse:inline dark:text-slate-400">
            {touchHint}
          </span>
        </>
      )}
    </footer>
  );
}

export function TileGrid<T extends FlyoutTile<T>, A, P>({
  tiles,
  offset,
  columns,
  ...rest
}: FlyoutItemProps<T, A, P> & { tiles: readonly T[]; offset: number; columns: number }) {
  const enter = tileEnterAnimation(useTabFinish());
  return (
    // At most four across on a phone: five tiles in a flyout the screen's width are too narrow for a name such as
    // Parallelogram, which was cut mid-word. The arrows walk the tiles by position, so they follow either count.
    <ul
      style={{ '--flyout-cols': columns } as CSSProperties}
      className="grid grid-cols-[repeat(var(--flyout-cols),minmax(0,1fr))] gap-1.5 phone:grid-cols-[repeat(min(var(--flyout-cols),4),minmax(0,1fr))]"
    >
      {tiles.map((def, i) => (
        <li
          key={def.id}
          className={`stagger-enter flex ${enter}`}
          style={{ '--stagger-i': offset + i } as CSSProperties}
        >
          <GridTile def={def} {...rest} />
        </li>
      ))}
    </ul>
  );
}

function GridTile<T extends FlyoutTile<T>, A, P>(item: ItemProps<T, A, P>) {
  const { def, kit } = item;
  const { props, glyph, active, disabled, side } = useFlyoutItem(item);
  return (
    <PictureTile
      {...props}
      active={active}
      disabled={disabled}
      name={kit.displayName(def)}
      shortcut={def.shortcut}
      side={side}
      picture={
        <span
          aria-hidden
          style={glyph.glyphStyle}
          className={`${glyph.glyphClass}${PICTURE_GLYPH_CLASS}`}
        >
          {def.icon}
        </span>
      }
    />
  );
}

/** A picture tile's glyph: 24 px, lifting a little on hover. */
export const PICTURE_GLYPH_CLASS =
  'flex h-7 items-center justify-center transition-transform duration-micro group-hover:-translate-y-0.5 [&>svg]:h-6 [&>svg]:w-6';

/** A picture tile's frame: `height` tall, its picture over its name, pressed while `active`. Shared by PictureTile and
 *  each editor's own palette tile drawn as a picture (the Shapes gallery, docs/specs/008-canvas/canvas-and-palette.md
 *  "Shapes category"), so the two read as one tile. */
export function pictureTileClass({
  active,
  disabled = false,
  height = 'h-[72px]',
}: {
  active: boolean;
  disabled?: boolean;
  height?: string;
}): string {
  return `group relative flex ${height} w-full flex-col items-center justify-center gap-1 rounded-xl px-1 ring-1 transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 ${
    disabled
      ? 'cursor-not-allowed opacity-50 ring-transparent'
      : active
        ? 'bg-brand-50 text-brand-700 ring-brand-300 dark:bg-brand-500/20 dark:text-brand-100 dark:ring-brand-500/50'
        : 'text-slate-600 ring-transparent hover:bg-slate-50 hover:text-slate-900 hover:ring-slate-200 hover:shadow-sm dark:text-slate-200 dark:hover:bg-slate-800/70 dark:hover:text-white dark:hover:ring-slate-700'
  }`;
}

/** A picture tile's name, under its picture: up to two centred lines and clamped there, never an ellipsis for a name
 *  that fits in two ("Sub-Process", "Message Flow"). It always keeps two lines' room, so every tile in a row is as tall
 *  and their pictures line up. It breaks only between words, never inside one ("Intermediate" once broke as
 *  "Intermediat / e", Work Tracker 1956); a single word wider than the tile is set smaller to fit (PictureTileName). */
export const PICTURE_NAME_CLASS =
  'line-clamp-2 min-h-[2.5em] w-full break-normal text-center text-[11px] leading-tight hyphens-manual';

// A picture tile's name's own size (PICTURE_NAME_CLASS's text-[11px]).
const PICTURE_NAME_PX = 11;
// The smallest a picture tile's name is set to fit its longest word: 9px, still above the 9px floor for small text.
const PICTURE_NAME_MIN_PX = 9;

/** A picture tile's name (PICTURE_NAME_CLASS) that fits its longest word: a word wider than the tile steps the name's
 *  size down by half pixels until it fits, to 9px at least, so a name never breaks inside a word. */
export function PictureTileName({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    // Mounted with its span: the ref is set before a layout effect runs.
    const el = ref.current as HTMLSpanElement;
    el.style.fontSize = '';
    let px = PICTURE_NAME_PX;
    // A word too wide for the tile overflows it sideways (no breaking inside words).
    while (el.scrollWidth > el.clientWidth + 0.5 && px > PICTURE_NAME_MIN_PX) {
      px -= 0.5;
      el.style.fontSize = `${px}px`;
    }
  }, [children]);
  return (
    <span ref={ref} className={PICTURE_NAME_CLASS}>
      {children}
    </span>
  );
}

/** A picture tile's key cap, in its top-right corner (none on a touch screen, which has no keys to press). */
export function PictureTileKey({ shortcut }: { shortcut: string }) {
  return (
    <span
      aria-hidden
      data-tile-key=""
      className="pointer-events-none absolute right-1.5 top-1.5 pointer-coarse:hidden"
    >
      <Kbd small>{shortcut}</Kbd>
    </span>
  );
}

/** A flyout's picture tile: a picture over its name, pressed while `active`, a key cap in its corner. The category
 *  flyout's grid draws its tiles with it, and livehuddle's avatar palette its outfits and hairstyles. */
export function PictureTile({
  picture,
  name,
  shortcut,
  active,
  disabled = false,
  side = false,
  height = 'h-[72px]',
  ...button
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'name'> & {
  picture: ReactNode;
  name: ReactNode;
  shortcut?: string | undefined;
  active: boolean;
  disabled?: boolean;
  // Opens a side panel: a chevron at its right.
  side?: boolean;
  // Its height class: 72 px for a glyph, taller for a bigger picture.
  height?: string;
}) {
  return (
    <button type="button" {...button} className={pictureTileClass({ active, disabled, height })}>
      {picture}
      <PictureTileName>{name}</PictureTileName>
      {shortcut && !disabled ? <PictureTileKey shortcut={shortcut} /> : null}
      {side ? (
        <ChevronRightIcon className="pointer-events-none absolute right-1 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
      ) : null}
    </button>
  );
}

export function CardList<T extends FlyoutTile<T>, A, P>({
  tiles,
  columns,
  ...rest
}: FlyoutItemProps<T, A, P> & { tiles: readonly T[]; columns: number }) {
  return (
    <ul className={`grid gap-1 ${columns === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
      {tiles.map((def, i) => (
        <li
          key={def.id}
          className="stagger-enter flex animate-fade-in"
          style={{ '--stagger-i': i } as CSSProperties}
        >
          <Card def={def} {...rest} />
        </li>
      ))}
    </ul>
  );
}

/** A flyout card row's look (the category flyout's, a photo tool category's): its state ring, and its glyph plate. */
export const flyoutCardClass = (active: boolean, disabled: boolean): string =>
  `group flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left ring-1 transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 ${
    disabled
      ? 'cursor-not-allowed opacity-50 ring-transparent'
      : active
        ? 'bg-brand-50 ring-brand-300 dark:bg-brand-500/20 dark:ring-brand-500/50'
        : 'ring-transparent hover:bg-slate-50 hover:ring-slate-200 dark:hover:bg-slate-800/70 dark:hover:ring-slate-700'
  }`;
export const FLYOUT_CARD_PLATE =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-700 ring-1 ring-slate-200/80 transition group-hover:bg-white group-hover:shadow-sm dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700 dark:group-hover:bg-slate-900';

function Card<T extends FlyoutTile<T>, A, P>(item: ItemProps<T, A, P>) {
  const { def, kit } = item;
  const { props, glyph, active, disabled, side } = useFlyoutItem(item);
  return (
    <CardTile
      {...props}
      active={active}
      disabled={disabled}
      name={kit.displayName(def)}
      shortcut={def.shortcut}
      badge={def.badge}
      blurb={
        def.variants?.length ? (
          `${def.variants.length} ${def.parentOf ?? 'presets'}`
        ) : (
          <PointerWords text={def.blurb ?? def.description} />
        )
      }
      plate={
        <span
          style={glyph.glyphStyle}
          className={`${glyph.glyphClass}flex items-center justify-center transition-transform duration-micro group-hover:scale-110 [&>svg]:h-5 [&>svg]:w-5`}
        >
          {def.icon}
        </span>
      }
      trailing={
        side ? (
          <ChevronRightIcon
            className={`h-3.5 w-3.5 shrink-0 transition group-hover:translate-x-0.5 ${active ? 'text-brand-700 dark:text-brand-200' : 'text-slate-400 group-hover:text-slate-600'}`}
          />
        ) : null
      }
    />
  );
}

/** A flyout's card: a plate, the name with its key cap, and a line of blurb, pressed while `active`. The category
 *  flyout's cards draw with it, and livehuddle's avatar palette its statuses, Behaviours and Reactions. An `inline`
 *  plate (a status's dot) sits before the name instead of in its own square, so a dense grid gives the words the
 *  width. */
export function CardTile({
  plate,
  name,
  shortcut,
  blurb,
  active,
  disabled = false,
  trailing,
  inline = false,
  badge,
  ...button
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'name'> & {
  // A short state after the name, as a pill ("In Use").
  badge?: string | undefined;
  plate: ReactNode;
  // The plate before the name, unboxed (a status's dot), rather than in a square on the left.
  inline?: boolean;
  name: ReactNode;
  shortcut?: string | undefined;
  blurb?: ReactNode;
  active: boolean;
  disabled?: boolean;
  // After the words: a chevron for a side panel, a tick for the current choice.
  trailing?: ReactNode;
}) {
  return (
    <button type="button" {...button} className={flyoutCardClass(active, disabled)}>
      {inline ? null : (
        <span aria-hidden className={`${FLYOUT_CARD_PLATE} overflow-hidden`}>
          {plate}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold leading-tight text-slate-800 dark:text-slate-100">
          {inline ? (
            <span aria-hidden className="flex shrink-0 items-center">
              {plate}
            </span>
          ) : null}
          <span className="truncate">{name}</span>
          {badge ? (
            <span className="shrink-0 rounded-full bg-brand-50 px-1.5 py-px text-[10.5px] font-medium leading-4 text-brand-700 ring-1 ring-brand-200/70 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30">
              <span className="text-optical-line">{badge}</span>
            </span>
          ) : null}
          {/* No key to press on a touch screen, as a tile's corner key hides there too. */}
          {shortcut && !disabled ? (
            <span className="flex pointer-coarse:hidden">
              <Kbd small>{shortcut}</Kbd>
            </span>
          ) : null}
        </span>
        {blurb ? (
          <span className="line-clamp-2 text-[11.5px] leading-snug text-slate-500 dark:text-slate-400">
            {blurb}
          </span>
        ) : null}
      </span>
      {trailing}
    </button>
  );
}
