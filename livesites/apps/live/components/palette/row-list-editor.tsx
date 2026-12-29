'use client';
// The shell every row editor shares (docs/specs/009-elements/concept-graphics.md "Editing";
// web-components-and-no-groups.md): a local draft of the rows, each row's own cells, a grip to drag it to a new
// place, and a More menu (Move Earlier, Move Later, Duplicate, Remove), with Add under the rows, all bounded to `min`
// and `max`. Moves, duplicates, removes and adds commit at once; typing commits on leaving the field. Rows slide in
// and out (motion.md "Rows that come and go").
//
// Two layouts: `row`, the cells on one line (a dialog's Stats, Steps, Links and Tags), and `card`, where each row is a
// card whose cells stack (a concept graphic's stages in a narrow Design panel): its number at its leading edge, the
// grip in its place on hover (always on touch), and More at its top right.
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideCopy,
  lucideEllipsis,
  lucideGripVertical,
  lucidePlus,
  lucideTrash2,
} from '@liveworkspace/icons/lucide';
import { HoverCard, isComposingKey, lucideGlyph } from '@livesites/ui';
import { ContextMenuDivider } from '@liveworkspace/workbench/components/palette/ContextMenu';
import { MENU_ICON_PX } from '@liveworkspace/workbench/components/palette/menu-icon-base';
import { DropCaret } from '@liveworkspace/workbench/components/primitives/DropCaret';
import {
  MenuActionRow,
  MenuHeader,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { useFollowingDraft } from '@liveworkspace/workbench/hooks/ui/useFollowingDraft';
import {
  rowDropIndex,
  useRowReorderDrag,
} from '@liveworkspace/workbench/hooks/ui/useRowReorderDrag';
import { useRowMotion } from '@liveworkspace/workbench/hooks/ui/useRowMotion';
import { moveRow } from '@liveworkspace/workbench/lib/move-row';

const Grip = lucideGlyph(lucideGripVertical, 14);
const More = lucideGlyph(lucideEllipsis, 16);
const Plus = lucideGlyph(lucidePlus, 14);
const UpIcon = lucideGlyph(lucideArrowUp, MENU_ICON_PX);
const DownIcon = lucideGlyph(lucideArrowDown, MENU_ICON_PX);
const CopyIcon = lucideGlyph(lucideCopy, MENU_ICON_PX);
const BinIcon = lucideGlyph(lucideTrash2, MENU_ICON_PX);

// A row's cell at a dialog's size: 36px tall, 14px text (16px on a phone, the app's anti-zoom rule).
export const CELL =
  'h-9 min-w-0 rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400';

// A card's field: no box of its own at rest (the card is the box), a hairline on hover and the panel's focus ring
// while typed into.
const CARD_FIELD =
  'block w-full resize-none overflow-hidden rounded-md border border-transparent bg-transparent px-2 outline-none transition-colors duration-micro placeholder:text-slate-400 hover:border-slate-200 focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/25 motion-reduce:transition-none dark:placeholder:text-slate-400 dark:hover:border-slate-700 dark:focus:border-brand-400 dark:focus:bg-slate-950';
/** A card's first line: the row's label, 32px tall on one line like every panel control. */
export const CARD_LABEL = `${CARD_FIELD} py-1.5 text-[13px] font-medium leading-5 text-slate-900 dark:text-slate-100`;
/** A card's second line: the row's note, quieter and smaller. */
export const CARD_NOTE = `${CARD_FIELD} py-1 text-xs leading-4 text-slate-600 dark:text-slate-300`;

/** One cell's edit: applied to the row as the draft holds it now, and committed (the whole list) on blur. `keys` goes
 *  on each of the row's fields, so Alt+Up and Alt+Down in one move the row. */
export type RowCellProps<T> = {
  update: (edit: (row: T) => T) => void;
  commit: () => void;
  keys: (e: React.KeyboardEvent<HTMLElement>) => void;
};

export function RowListEditor<T>({
  rows: initial,
  min,
  max,
  noun,
  addLabel,
  newRow,
  onChange,
  cells,
  name,
  layout = 'row',
}: {
  rows: T[];
  min: number;
  max: number;
  // The row's name in Title Case ("Stage"), for its controls and its menu's reasons.
  noun: string;
  addLabel: string;
  newRow: (count: number) => T;
  onChange: (rows: T[]) => void;
  cells: (row: T, index: number, edit: RowCellProps<T>) => ReactNode;
  /** What the row is called in its More menu's title (its label), else "Stage 2". */
  name?: (row: T, index: number) => string;
  layout?: 'row' | 'card';
}) {
  // Follows the element's rows when they change elsewhere (an edit on the canvas), keeping what is being typed.
  const [rows, setRows] = useFollowingDraft<T[]>(initial);
  const motion = useRowMotion();
  const [menu, setMenu] = useState<{ index: number; anchor: HTMLElement } | null>(null);
  const count = rows.length;
  const full = count >= max;
  const fewest = count <= min;
  const lower = noun.toLowerCase();
  const plural = `${lower}s`;
  const fullWhy = `${max} ${max === 1 ? lower : plural} at most.`;
  const fewestWhy = `${min} ${min === 1 ? lower : plural} at least.`;
  const title = (i: number) => name?.(rows[i]!, i)?.trim() || `${noun} ${i + 1}`;
  const move = (from: number, to: number) => {
    if (to < 0 || to >= count || to === from) return;
    onChange(moveRow(rows, from, to));
  };
  const reorder = useRowReorderDrag({
    slot: 'row-editor-slot',
    count,
    onDrop: (id, drop) => {
      const from = Number(id);
      const to = rowDropIndex(from, drop, count);
      if (to !== null) move(from, to);
    },
  });
  const add = () => {
    if (full) return;
    motion.enter(count);
    onChange([...rows, newRow(count)]);
  };
  // Alt+Up and Alt+Down in a row's field move the row, and the same field of the moved row keeps the keyboard.
  const keysFor = (i: number) => (e: React.KeyboardEvent<HTMLElement>) => {
    if (isComposingKey(e.nativeEvent) || !e.altKey) return;
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const to = i + (e.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= count) return;
    const slot = e.currentTarget.closest('[data-row-editor-slot]');
    const ol = slot?.parentElement;
    const field = [...(slot?.querySelectorAll('input, textarea') ?? [])].indexOf(e.currentTarget);
    move(i, to);
    requestAnimationFrame(() =>
      ol
        ?.querySelector(`[data-row-editor-slot="${to}"]`)
        ?.querySelectorAll<HTMLElement>('input, textarea')
        [Math.max(0, field)]?.focus(),
    );
  };
  const card = layout === 'card';
  return (
    <div>
      <ol
        className="flex flex-col"
        onPointerMove={reorder.moveDrag}
        onPointerUp={reorder.endDrag}
        onPointerCancel={reorder.endDrag}
      >
        {rows.map((row, i) => {
          const motionProps = motion.rowProps(i);
          const open = menu?.index === i;
          const edit: RowCellProps<T> = {
            update: (fn) => setRows((r) => r.map((x, j) => (j === i ? fn(x) : x))),
            commit: () => onChange(rows),
            keys: keysFor(i),
          };
          const grip = (
            <span
              aria-hidden
              data-row-grip=""
              onPointerDown={(e) => reorder.beginDrag(e, String(i))}
              className={`flex shrink-0 cursor-grab touch-none items-center justify-center text-slate-400 transition-colors duration-micro hover:text-slate-600 active:cursor-grabbing motion-reduce:transition-none dark:text-slate-500 dark:hover:text-slate-300 ${card ? 'absolute inset-0 opacity-0 group-hover/row:opacity-100 pointer-coarse:opacity-100' : 'h-9 w-5'}`}
            >
              <Grip />
            </span>
          );
          const moreButton = (
            <button
              type="button"
              data-row-more=""
              aria-label={`More for ${title(i)}`}
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={(e) => setMenu({ index: i, anchor: e.currentTarget })}
              className={`relative touch-target flex shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 outline-none transition-opacity duration-micro hover:bg-slate-200/70 hover:text-slate-900 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-300/60 pointer-coarse:opacity-100 motion-reduce:transition-none dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 ${card ? 'size-7' : 'size-9'} ${
                open
                  ? 'opacity-100'
                  : 'opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100'
              }`}
            >
              <More />
            </button>
          );
          return (
            <li
              key={i}
              data-row-editor-slot={i}
              className={`${card ? 'pb-1.5' : 'pb-2'} ${motionProps.className} ${reorder.moving && reorder.draggingId === String(i) ? 'opacity-40' : ''}`}
              onAnimationEnd={motionProps.onAnimationEnd}
            >
              {reorder.caretBefore(i) ? <DropCaret /> : null}
              {card ? (
                <div
                  data-row-card=""
                  className="group/row flex items-start gap-0.5 rounded-lg border border-slate-200 bg-white p-1 transition-colors duration-micro focus-within:border-slate-300 motion-reduce:transition-none dark:border-slate-700/80 dark:bg-slate-900/70 dark:focus-within:border-slate-600"
                >
                  {/* Its number, and the grip in its place on hover (always on touch): one slot at the label's line. */}
                  <span className="relative flex h-8 w-5 shrink-0 items-center justify-center">
                    <span
                      aria-hidden
                      className="text-[11px] font-medium tabular-nums text-slate-500 transition-opacity duration-micro group-hover/row:opacity-0 pointer-coarse:opacity-0 motion-reduce:transition-none dark:text-slate-400"
                    >
                      {i + 1}
                    </span>
                    {grip}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">{cells(row, i, edit)}</div>
                  {moreButton}
                </div>
              ) : (
                <div className="group/row flex items-center gap-1.5">
                  {grip}
                  {cells(row, i, edit)}
                  {moreButton}
                </div>
              )}
            </li>
          );
        })}
        {reorder.caretAfterLast ? <DropCaret /> : null}
      </ol>
      <HoverCard block title={addLabel} description={full ? fullWhy : `A new ${lower} at the end.`}>
        <button
          type="button"
          data-row-add=""
          aria-disabled={full || undefined}
          onClick={add}
          className={`flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed font-medium transition-colors duration-micro motion-reduce:transition-none ${card ? 'mt-0.5 h-8 text-[13px] pointer-coarse:h-11' : 'mt-1 h-9 text-sm'} ${
            full
              ? 'cursor-not-allowed border-slate-200 text-slate-400 dark:border-slate-700 dark:text-slate-400'
              : 'cursor-pointer border-slate-300 text-slate-700 hover:border-brand-500 hover:bg-brand-50 hover:text-brand-800 dark:border-slate-600 dark:text-slate-200 dark:hover:border-brand-400 dark:hover:bg-brand-400/10 dark:hover:text-brand-100'
          }`}
        >
          <Plus />
          <span className="text-optical-line">{addLabel}</span>
        </button>
      </HoverCard>
      {menu && menu.index < count ? (
        <PortalMenu anchor={menu.anchor} onClose={() => setMenu(null)} landmark={`${noun} menu`}>
          <MenuHeader title={title(menu.index)} />
          {[
            [
              menu.index > 0
                ? {
                    label: 'Move Earlier',
                    icon: <UpIcon />,
                    run: () => move(menu.index, menu.index - 1),
                  }
                : null,
              menu.index < count - 1
                ? {
                    label: 'Move Later',
                    icon: <DownIcon />,
                    run: () => move(menu.index, menu.index + 1),
                  }
                : null,
              {
                label: 'Duplicate',
                icon: <CopyIcon />,
                disabled: full,
                why: full ? fullWhy : undefined,
                run: () => {
                  const at = menu.index + 1;
                  motion.enter(at);
                  onChange([...rows.slice(0, at), rows[menu.index]!, ...rows.slice(at)]);
                },
              },
            ],
            [
              {
                label: 'Remove',
                icon: <BinIcon />,
                disabled: fewest,
                why: fewest ? fewestWhy : undefined,
                run: () => {
                  const at = menu.index;
                  motion.leave(at, () => onChange(rows.filter((_, j) => j !== at)));
                },
              },
            ],
          ]
            .map((g) => g.filter((it) => it !== null))
            .filter((g) => g.length)
            .map((g, gi) => (
              <Fragment key={gi}>
                {gi > 0 ? <ContextMenuDivider /> : null}
                {g.map((it) => (
                  <MenuActionRow
                    key={it.label}
                    plain
                    label={it.label}
                    icon={it.icon}
                    disabled={'disabled' in it ? it.disabled : false}
                    why={'why' in it ? it.why : undefined}
                    onClick={() => {
                      setMenu(null);
                      it.run();
                    }}
                  />
                ))}
              </Fragment>
            ))}
        </PortalMenu>
      ) : null}
    </div>
  );
}

/** A card's one-line field that grows to fit its words, so none is ever cut off: Enter ends the edit rather than
 *  starting a line (a label has no line breaks), and it re-measures as the panel's width changes. */
export function GrowingLine({
  value,
  onValue,
  onCommit,
  onKeys,
  className,
  label,
  placeholder,
  maxLength,
}: {
  value: string;
  onValue: (v: string) => void;
  onCommit: () => void;
  onKeys?: (e: React.KeyboardEvent<HTMLElement>) => void;
  className: string;
  label: string;
  placeholder?: string;
  maxLength?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight + 2}px`;
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    // Only a change of width re-wraps the words; the height it sets itself must not set it off again.
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      spellCheck
      className={className}
      onChange={(e) => onValue(e.target.value.replace(/\n/g, ' '))}
      onBlur={onCommit}
      onKeyDown={(e) => {
        if (isComposingKey(e.nativeEvent)) return;
        onKeys?.(e);
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}
