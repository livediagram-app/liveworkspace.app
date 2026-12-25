'use client';

// One card as a Rows board's row (docs/specs/026-plan/board-layouts.md "What a row shows"): its tick circle, its lead
// fields, its title, then its other row fields lined up under the headings; on a narrow board (under 600 px) its title
// over a quiet meta line, its assignee's disc at the right. A focusable list item picked up as a card is
// (data-plan-card, usePlanCardDrag), memoised as PlanBoardCard is: its board hands it stable handlers and one shared
// base, so a render that changes nothing it shows skips it (plan-board.md "A busy board").
import { memo, useEffect, useRef, useState } from 'react';
import { useLongPress } from '@liveworkspace/workbench/hooks/ui/useLongPress';
import {
  cardIsFaceDown,
  itemAccessibleName,
  itemAssignee,
  itemStatus,
  itemTitle,
  typeHasRowField,
  typeIn,
  type Item,
} from '@liveplanner/items';
import { holdCardTouch } from '@/hooks/plan/usePlanCardDrag';
import { planCardCursor } from '../board-cursors';
import { CardPeerMark } from '../CardPeerMark';
import { DropGap } from '../PlanBoardCells';
import { PersonDisc, PresenceTag } from '../PersonDisc';
import type { PlanPalette } from '../plan-palette';
import {
  ROW_SMALL,
  RowFieldCell,
  customRowField,
  readsOtherCards,
  rowFieldText,
  type RowFieldContext,
} from './RowFieldCell';
import type { RowGrid } from './row-grid';
import { TickCircle } from './TickCircle';

type Presence = { name: string; color: string; locked?: boolean };

// What every row of the board draws with, one identity while none of it changes (PlanBoardRows).
export interface RowsBase {
  palette: PlanPalette;
  ctx: RowFieldContext;
  grid: RowGrid;
  // The board shows tick circles; `canTick`, this person may press them (an Editor, a Participant).
  ticks: boolean;
  canTick: boolean;
  // The row's touch-action (phone-board.ts boardLook cardTouch).
  touch: string;
  interactive: boolean;
  canMove: boolean;
  onPress: (id: string, e: React.PointerEvent<HTMLElement>) => void;
  onOpen: (id: string) => void;
  onKey: (item: Item, e: React.KeyboardEvent<HTMLElement>) => void;
  onMenu: (item: Item, at: { x: number; y: number }) => void;
  onLongPress?: ((item: Item, at: { x: number; y: number }) => void) | undefined;
  onTick: (item: Item) => void;
  // The board's done statuses: a row there is struck through and ticked.
  done: ReadonlySet<string>;
  setup: Parameters<typeof cardIsFaceDown>[1];
  selfId: string;
  presence: ReadonlyMap<string, Presence> | undefined;
  selected: ReadonlySet<string>;
  liftedId: string | undefined;
  carried: ReadonlySet<string>;
}

// The grid every row and the headings share: its tracks from the rows root's custom properties, by container width.
export const ROW_GRID =
  'grid grid-cols-[var(--rows-wide)] items-center gap-x-3 @max-[1000px]/rows:grid-cols-[var(--rows-mid)] @max-[600px]/rows:grid-cols-[var(--rows-narrow)] @max-[600px]/rows:gap-x-2.5';
// A place after the title: hidden at the mid width unless it is one of the few kept there, and always at the narrow.
const placeClass = (mid: boolean) =>
  `min-w-0 ${mid ? '' : '@max-[1000px]/rows:hidden'} @max-[600px]/rows:hidden`;

export const PlanBoardRow = memo(function PlanBoardRow({
  item,
  base,
  placeholderBefore,
}: {
  item: Item;
  base: RowsBase;
  // A drop gap opening above it, this tall.
  placeholderBefore: number | undefined;
}) {
  const {
    palette,
    ctx,
    grid,
    ticks,
    canTick,
    touch,
    interactive,
    canMove,
    onPress,
    onOpen,
    onKey,
    onMenu,
    onLongPress,
    onTick,
  } = base;
  const done = base.done.has(itemStatus(item) ?? '');
  const faceDown = cardIsFaceDown(item, base.setup, base.selfId);
  const selected = base.selected.has(item.id);
  const lifted = base.liftedId === item.id || base.carried.has(item.id);
  const presence = base.presence?.get(item.id);
  const title = faceDown ? 'Hidden card' : itemTitle(item) || 'Untitled';
  const hold = useLongPress((x, y) => onLongPress?.(item, { x, y }));
  // A row that takes a finger as a scroll is carried once held still (usePlanCardDrag holdCardTouch), as a card is.
  const ref = useRef<HTMLDivElement>(null);
  const scrolls = touch !== 'touch-none';
  useEffect(() => {
    const el = ref.current;
    if (!el || !scrolls) return;
    el.addEventListener('touchmove', holdCardTouch, { passive: false });
    return () => el.removeEventListener('touchmove', holdCardTouch);
  }, [scrolls]);
  // The row holds focus with its Type place laid out (hidden at the phone width): the Type value's tooltip may open.
  const [typeFocus, setTypeFocus] = useState(false);
  const cell = (field: string) =>
    faceDown ? null : (
      <RowFieldCell
        field={field}
        item={item}
        done={done}
        ctx={ctx}
        focused={field === 'type' ? typeFocus : undefined}
      />
    );
  const disc =
    !faceDown && grid.disc && typeHasRowField(typeIn(ctx.types, item.type), 'assignee')
      ? itemAssignee(item)
      : undefined;
  const ring = selected ? palette.focus : presence ? presence.color : undefined;
  return (
    <>
      {placeholderBefore !== undefined ? (
        <DropGap height={placeholderBefore} palette={palette} />
      ) : null}
      <div
        ref={ref}
        role="listitem"
        tabIndex={0}
        data-plan-card={item.id}
        data-plan-row=""
        data-selected={selected || undefined}
        aria-label={`${faceDown ? 'Hidden card' : itemAccessibleName(item, ctx.types)}${done ? ', done' : ''}${selected ? ', selected' : ''}`}
        className={`${ROW_GRID} relative min-h-[calc(44px*var(--plan-text-scale,1))] border-b px-2.5 outline-none transition-[opacity,background-color] duration-micro ${touch} hover:bg-[color-mix(in_srgb,var(--row-ink)_4%,transparent)] focus-visible:z-[1] focus-visible:ring-2 focus-visible:ring-inset motion-reduce:transition-none @max-[600px]/rows:min-h-[calc(60px*var(--plan-text-scale,1))] @max-[600px]/rows:py-2`}
        style={
          {
            borderColor: palette.border,
            opacity: lifted ? 0.35 : 1,
            cursor: planCardCursor(interactive, canMove),
            '--row-ink': palette.text,
            '--tw-ring-color': palette.focus,
            ...(ring ? { boxShadow: `inset 0 0 0 2px ${ring}` } : {}),
          } as React.CSSProperties
        }
        onPointerDown={(e) => {
          if (onLongPress && !faceDown) hold.onPointerDown(e);
          onPress(item.id, e);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onOpen(item.id);
        }}
        onKeyDown={(e) => onKey(item, e)}
        onFocus={(e) => {
          if (e.target !== e.currentTarget) return;
          const place = e.currentTarget.querySelector('[data-row-place="type"]');
          setTypeFocus(place !== null && place.getClientRects().length > 0);
        }}
        onBlur={(e) => {
          if (e.target === e.currentTarget) setTypeFocus(false);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (faceDown) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const keyboard = e.clientX === 0 && e.clientY === 0;
          onMenu(
            item,
            keyboard ? { x: rect.left + 8, y: rect.bottom } : { x: e.clientX, y: e.clientY },
          );
        }}
      >
        <CardPeerMark id={item.id} />
        {ticks ? (
          <TickCircle
            checked={done}
            title={title}
            palette={palette}
            disabled={!canTick || faceDown || presence?.locked === true}
            onToggle={() => onTick(item)}
          />
        ) : null}
        {grid.places
          .filter((p) => p.lead)
          .map((p) => (
            <span
              key={p.field}
              data-row-place={p.field}
              className="min-w-0 @max-[600px]/rows:hidden"
            >
              {cell(p.field)}
            </span>
          ))}
        <span className="flex min-w-0 flex-col justify-center">
          <span
            className="truncate text-[length:calc(13.5px*var(--plan-text-scale,1))] font-medium @max-[600px]/rows:line-clamp-2 @max-[600px]/rows:whitespace-normal"
            style={{
              color: done ? palette.muted : palette.text,
              textDecorationLine: done ? 'line-through' : undefined,
            }}
          >
            {title}
          </span>
          {faceDown ? null : <RowMeta item={item} grid={grid} done={done} ctx={ctx} />}
        </span>
        {grid.places
          .filter((p) => !p.lead)
          .map((p) => (
            <span key={p.field} data-row-place={p.field} className={placeClass(p.mid)}>
              {cell(p.field)}
            </span>
          ))}
        {grid.disc ? (
          <span className="hidden justify-end @max-[600px]/rows:flex">
            {disc ? <PersonDisc person={disc} label={disc.name} /> : null}
          </span>
        ) : null}
        {presence ? (
          <span className="pointer-events-none absolute -top-2 right-2">
            <PresenceTag
              name={presence.name}
              color={presence.color}
              locked={presence.locked === true}
            />
          </span>
        ) : null}
      </div>
    </>
  );
});

// The narrow row's line under its title: priority bars, number, the first other row field and the due date.
function RowMeta({
  item,
  grid,
  done,
  ctx,
}: {
  item: Item;
  grid: RowGrid;
  done: boolean;
  ctx: RowFieldContext;
}) {
  // A value read from other cards is known only in its own cell, which hides when it has none.
  const parts = grid.meta.filter(
    (f) =>
      readsOtherCards(customRowField(f, item, ctx.types)) || rowFieldText(f, item, ctx) !== null,
  );
  if (parts.length === 0) return null;
  return (
    <span
      className={`mt-0.5 hidden flex-wrap items-center gap-x-3 gap-y-0.5 @max-[600px]/rows:flex ${ROW_SMALL}`}
      style={{ color: ctx.palette.muted }}
    >
      {parts.map((f) => (
        <span key={f} className="inline-flex min-w-0 max-w-full items-center empty:hidden">
          <RowFieldCell field={f} item={item} done={done} ctx={ctx} />
        </span>
      ))}
    </span>
  );
}
