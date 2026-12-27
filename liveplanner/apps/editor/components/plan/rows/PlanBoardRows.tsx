'use client';

// A Plan board drawn as Rows (docs/specs/026-plan/board-layouts.md "Rows"; blueprint board-layouts.md "Editor"): the
// headings over the row fields, then a folding section per column (or per value of the field it is sectioned by),
// each card a row, Add Card at each section's foot; the shared empty state on a board with no cards. Its parts read
// the board's projection, drag and keys as Columns does (PlanBoardView), so a row moves, opens and syncs as a card.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { CompactEmptyState, lucideGlyph } from '@liveworkspace/ui';
import { lucideListChecks } from '@liveworkspace/icons/lucide';
import {
  boardShowsTicks,
  cardIsFaceDown,
  drawnRowFields,
  finishedStatuses,
  isTicked,
  itemTitle,
  rowFieldLabel,
  tickMove,
  untickMove,
  withPlanFinished,
  type Item,
} from '@liveplanner/items';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { track } from '@/lib/telemetry';
import { moveStatusRefusal } from '@/hooks/plan/status-refusal';
import { focusPlanCard } from '@/hooks/plan/useCardRunReveal';
import { DropGap } from '../PlanBoardCells';
import { AddCardButton } from '../AddCardButton';
import { CardEntryBox } from '../CardEntryBox';
import { entryCellType } from '../card-entry';
import { cardHeld, cardHeldText, freeCards, heldStayed } from '../card-held';
import { cardRefIn } from '../card-ref';
import { FilterEmptyHint } from '../FilterEmptyHint';
import { KEEP_STATUS, groupDropMoves, laneMove } from '../plan-board-moves';
import type { PlanBoardViewValues } from '../plan-board-view-values';
import { ROW_GRID, type RowsBase } from './PlanBoardRow';
import type { RowFieldContext } from './RowFieldCell';
import { rowGrid } from './row-grid';
import { rowAfterTrash, rowsKey } from './rows-keys';
import { ROWS_FOLD_PREFIX, rowSections, type RowSection } from './rows-sections';
import { RowsSection } from './RowsSection';
import { RowsColumnSettings } from './RowsColumnSettings';
import { requestColumnSettings } from '../column-settings-request';

const RowsIcon = lucideGlyph(lucideListChecks, 18);

export function PlanBoardRows({ v }: { v: PlanBoardViewValues }) {
  const {
    plan,
    setup,
    projection,
    palette,
    types,
    addTypes,
    cellBase,
    collapse,
    look,
    interactive,
    canEditCards,
    selection,
    boardRef,
    gridRef,
  } = v;
  const sections = useMemo(() => rowSections(setup, projection), [setup, projection]);
  const fields = useMemo(() => drawnRowFields(setup, addTypes), [setup, addTypes]);
  const ticks = boardShowsTicks(setup);
  const grid = useMemo(() => rowGrid(fields, addTypes, ticks), [fields, addTypes, ticks]);
  const done = useMemo(
    () => new Set(finishedStatuses(withPlanFinished(setup, plan?.statusPhases))),
    [setup, plan?.statusPhases],
  );
  const latest = useLatest({
    plan,
    setup,
    projection,
    sections,
    collapse,
    selection,
    cellBase,
    canEditCards,
    boardRef,
    focusNextRef: v.focusNextRef,
  });
  const statusNames = plan?.statusNames;
  const statusPhases = plan?.statusPhases;
  const ctx = useMemo<RowFieldContext>(
    () => ({
      types,
      palette,
      refOf: cardRefIn(plan?.types),
      statusName: (s) =>
        setup.columns.find((c) => c.status === s)?.name ??
        (statusNames ? (statusNames.get(s) ?? null) : s),
      statusPhases,
    }),
    [types, palette, plan?.types, setup.columns, statusNames, statusPhases],
  );

  // A tick pressed while focused (a key, or a press that focused it) keeps focus once its card has moved: on the
  // moved row's tick, a new element in its new section (board-layouts.md "The tick circle").
  const tickFocus = useRef<{ id: string; from: Element; until: number } | null>(null);
  useLayoutEffect(() => {
    const want = tickFocus.current;
    if (!want) return;
    if (Date.now() > want.until) {
      tickFocus.current = null;
      return;
    }
    const tick = gridRef.current?.querySelector<HTMLElement>(
      `[data-plan-card="${CSS.escape(want.id)}"] [data-row-tick]`,
    );
    if (!tick || tick === want.from) return;
    tickFocus.current = null;
    tick.focus();
  });
  // Ticking and unticking (docs/specs/026-plan/board-layouts.md "The tick circle"): a real move, the one a drag makes.
  const handlers = useMemo(
    () => ({
      onTick: (item: Item) => {
        const { plan: p, setup: s } = latest.current;
        if (!p || cardHeld(p, item.id)) return;
        const ticked = isTicked(s, item);
        const move = ticked ? untickMove(s, item) : tickMove(s, item);
        if (!move) return;
        const name = (st: string) =>
          s.columns.find((c) => c.status === st)?.name ?? p.statusNames.get(st) ?? st;
        const refused = moveStatusRefusal(p.types, item, move, name);
        if (refused) {
          p.announce(refused);
          return;
        }
        // Tracked before the change is kept, as every flip is (docs/specs/017-telemetry/telemetry.md).
        track('Plan', 'Toggled', ticked ? 'CardUnticked' : 'CardTicked');
        const focused = document.activeElement?.closest('[data-row-tick]');
        tickFocus.current = focused
          ? { id: item.id, from: focused, until: Date.now() + 2000 }
          : null;
        p.moveItem(item.id, move);
        p.announce(`${ticked ? 'To do' : 'Done'}: ${itemTitle(item) || 'Untitled'}`);
      },
      onKey: (item: Item, e: React.KeyboardEvent<HTMLElement>) => {
        const { sections: secs, collapse: c, cellBase: base } = latest.current;
        const here =
          e.currentTarget.closest<HTMLElement>('[data-plan-section]')?.dataset.planSection;
        const action = rowsKey(secs, c.lanes, item.id, e.key, e.shiftKey, here);
        if (action.kind === 'pass') {
          const { focusNextRef } = latest.current;
          base.onKey(item, e);
          // Trashed: focus goes to the row beside it here, never to a card in a folded section, which is not drawn.
          if ((e.key === 'Delete' || e.key === 'Backspace') && focusNextRef.current)
            focusNextRef.current = rowAfterTrash(secs, c.lanes, item.id, here);
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (action.kind === 'focus')
          focusPlanCard(latest.current.boardRef.current, action.itemId, undefined, action.laneKey);
        else if (action.kind === 'section')
          moveToSection(latest.current, item, action.from, action.to);
      },
    }),
    [latest],
  );
  const base = useMemo<RowsBase>(() => {
    const {
      setup: faceSetup,
      selfId,
      presence,
      selected,
      liftedId,
      carried,
      onPress,
      onOpen,
      onMenu,
      onLongPress,
    } = cellBase;
    return {
      palette,
      ctx,
      grid,
      ticks,
      canTick: interactive && canEditCards,
      touch: look.cardTouch,
      interactive,
      canMove: canEditCards,
      onPress,
      onOpen,
      onKey: handlers.onKey,
      onMenu,
      onLongPress,
      onTick: handlers.onTick,
      done,
      setup: faceSetup ?? setup,
      selfId,
      presence,
      selected,
      liftedId,
      carried,
    };
  }, [
    cellBase,
    palette,
    ctx,
    grid,
    ticks,
    interactive,
    canEditCards,
    look.cardTouch,
    handlers,
    done,
    setup,
  ]);

  const lead = grid.places.filter((p) => p.lead);
  const rest = grid.places.filter((p) => !p.lead);
  const heading = (field: string) => (field === 'key' ? 'Number' : rowFieldLabel(field, addTypes));
  const first = setup.columns[0];
  const style = {
    '--rows-wide': grid.wide,
    '--rows-mid': grid.mid,
    '--rows-narrow': grid.narrow,
  } as React.CSSProperties;

  return (
    <div
      ref={gridRef}
      data-plan-rows=""
      className={`@container/rows relative flex min-h-full flex-col ${
        // A Board tab's last rows scroll clear of the corner cluster (Undo, Board, Style) that floats over them.
        look.endClearance || (look.columns === 'maximised' ? 'pb-20' : 'pb-2')
      }`}
      style={style}
    >
      {v.empty ? (
        // The whole empty state is the first column's place, so a chip or a card from another board can be let go on it.
        <div
          data-plan-status={first?.status}
          data-plan-lane=""
          className="flex flex-1 flex-col items-center justify-center gap-4 py-10"
        >
          <CompactEmptyState
            icon={<RowsIcon />}
            title="No Cards Yet"
            description={`Each column becomes a section of rows. Add the first card and it lands in ${first?.name ?? 'the first column'}.`}
            ink={{ text: palette.text, muted: palette.muted }}
            action={
              v.mayAdd && first ? (
                <AddCardButton
                  palette={palette}
                  onStart={() => v.startAdding({ status: first.status, laneKey: '' })}
                />
              ) : undefined
            }
          />
          {v.held && v.held.slot.status === first?.status && v.held.slot.laneKey === '' ? (
            <div className="w-full px-1">
              <DropGap
                height={Math.min(v.held.height, 60)}
                palette={palette}
                refused={v.held.refused}
              />
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <div
            aria-hidden
            data-rows-headings=""
            className={`${ROW_GRID} sticky top-0 z-[2] min-h-[calc(38px*var(--plan-text-scale,1))] px-2.5 text-[length:calc(12px*var(--plan-text-scale,1))] font-semibold @max-[600px]/rows:hidden`}
            style={{ backgroundColor: palette.surface, color: palette.muted }}
          >
            {ticks ? <span /> : null}
            {lead.map((p) => (
              <span key={p.field} className="truncate">
                {p.field === 'priority' ? '' : heading(p.field)}
              </span>
            ))}
            <span>Title</span>
            {rest.map((p) => (
              <span
                key={p.field}
                className={`truncate ${p.mid ? '' : '@max-[1000px]/rows:hidden'}`}
              >
                {p.field === 'assignee' ? '' : heading(p.field)}
              </span>
            ))}
          </div>
          {sections.map((section) => (
            <RowsSectionHost key={section.key} v={v} section={section} base={base} />
          ))}
        </>
      )}
      {v.filterHidesAll ? (
        <div className="px-2.5 pt-3">
          <FilterEmptyHint
            quick={v.quick}
            total={projection.total}
            palette={palette}
            onShowAll={v.canFilter ? v.showAll : undefined}
          />
        </div>
      ) : null}
      {v.empty && v.adding && v.mayAdd ? (
        <RowsEntry v={v} section={sections.find((s) => isAddingIn(s, v.adding))} />
      ) : null}
      <RowsColumnSettings v={v} rootRef={gridRef} />
    </div>
  );
}

// Shift+Left/Right (board-layouts.md "Moving rows"): the card (or the selected cards with it) to the section before or
// after, exactly as a drop at its end does (groupDropMoves).
function moveToSection(
  at: Pick<
    PlanBoardViewValues,
    | 'plan'
    | 'setup'
    | 'projection'
    | 'selection'
    | 'canEditCards'
    | 'focusNextRef'
    | 'collapse'
    | 'boardRef'
  >,
  item: Item,
  from: RowSection,
  to: RowSection,
) {
  const { plan: p, setup: s, projection, selection: sel } = at;
  if (!p || !at.canEditCards) return;
  const picked = sel.ids.has(item.id) && sel.ids.size > 1 ? sel.ordered : [item.id];
  // A card somebody else holds stays where they have it (the card lock).
  const group = freeCards(p, picked);
  const held = heldStayed(picked.length - group.length);
  const title = cardIsFaceDown(item, s, p.self?.id ?? '') ? 'Hidden card' : itemTitle(item);
  const name = (st: string) =>
    s.columns.find((c) => c.status === st)?.name ?? p.statusNames.get(st) ?? st;
  // A worked-out value's section, a stamp's or No status sets nothing on a card, so nothing moves there.
  const lane = projection.swimlanes
    ? projection.lanes.find((l) => l.key === to.laneKey)
    : undefined;
  const fixed =
    !!lane &&
    (lane.field === 'status' ? lane.value === null : Object.keys(laneMove(lane)).length === 0);
  const moves = fixed
    ? []
    : groupDropMoves(
        s,
        projection,
        p.items,
        group,
        { status: to.status, laneKey: to.laneKey, beforeId: null },
        (it, move) => moveStatusRefusal(p.types, it, move, name) !== null,
        from.laneKey,
      ).moves;
  if (moves.length === 0) {
    const why = picked.length === 1 ? cardHeldText(p, item.id) : null;
    p.announce(
      why
        ? `${title || 'This card'} stays: ${why}`
        : `${title || 'This card'} can’t move to ${to.name}${held}`,
    );
    return;
  }
  // Into a folded section, whose rows are not drawn, focus goes to its head.
  if (at.collapse.lanes.has(ROWS_FOLD_PREFIX + to.key))
    at.boardRef.current
      ?.querySelector<HTMLElement>(`[data-plan-section="${CSS.escape(to.key)}"] [aria-expanded]`)
      ?.focus();
  else at.focusNextRef.current = item.id;
  if (moves.length === 1) p.moveItem(moves[0]!.id, moves[0]!.move);
  else p.moveItems?.(moves);
  p.announce(
    moves.length === 1
      ? `${title || 'Card'} moved to ${to.name}`
      : `${moves.length} cards moved to ${to.name}${held}`,
  );
}

// Whether the open title box is this section's.
const isAddingIn = (section: RowSection, adding: PlanBoardViewValues['adding']): boolean =>
  !!adding &&
  adding.laneKey === section.laneKey &&
  (section.status === KEEP_STATUS || adding.status === section.status);

// One section with its fold, its drop gap and its foot (Add Card, the title box).
function RowsSectionHost({
  v,
  section,
  base,
}: {
  v: PlanBoardViewValues;
  section: RowSection;
  base: RowsBase;
}) {
  const { collapse, held, palette, toneOf, mayAdd, adding } = v;
  const fold = ROWS_FOLD_PREFIX + section.key;
  const open = !collapse.lanes.has(fold);
  const here =
    held && held.slot.status === section.status && held.slot.laneKey === section.laneKey
      ? {
          beforeId: held.slot.beforeId,
          height: Math.min(held.height, 60),
          itemId: held.itemId,
          ...(held.refused ? { refused: held.refused } : {}),
        }
      : null;
  const tone = section.columnId ? toneOf(section.columnId) : null;
  const isAdding = mayAdd && isAddingIn(section, adding);
  return (
    <RowsSection
      section={section}
      open={open}
      onToggle={() => {
        track('Plan', 'Toggled', open ? 'RowSectionFolded' : 'RowSectionOpened');
        collapse.toggleLane(fold);
      }}
      palette={tone?.palette ?? palette}
      colour={tone?.bar}
      base={base}
      busy={v.busy}
      held={here}
      loading={v.loading}
      onSettings={
        section.columnId && v.setUpHere
          ? () => requestColumnSettings(section.columnId!, false)
          : undefined
      }
    >
      {isAdding ? (
        <RowsEntry v={v} section={section} />
      ) : mayAdd && !here ? (
        <div className="px-1 pt-1">
          <AddCardButton
            palette={palette}
            onStart={() => v.startAdding({ status: section.status, laneKey: section.laneKey })}
          />
        </div>
      ) : null}
    </RowsSection>
  );
}

// A section's title box (plan-board.md "Add a card"): the card lands in that section, a field section's in the board's
// first column with the section's value. A chip's goes to its own column there (plan-board.md "Card type chips"); on an
// empty board, with no section, it takes no value.
function RowsEntry({ v, section }: { v: PlanBoardViewValues; section: RowSection | undefined }) {
  const { adding, addTypes, palette, setup, projection } = v;
  if (!adding) return null;
  const mixed = !section || section.status === KEEP_STATUS;
  const status = !mixed
    ? section.status
    : adding.start
      ? adding.status
      : (setup.columns[0]?.status ?? '');
  const lane = section && projection.lanes.find((l) => l.key === section.laneKey);
  const type =
    addTypes.find((t) => t.id === adding.start?.type) ?? entryCellType(addTypes, status, lane);
  if (!type) return null;
  // The card goes after the last row of its own column in the section.
  const cell = (section?.items ?? []).filter((i) => i.fields['status'] === status);
  return (
    <div className="px-1 pt-2">
      <CardEntryBox
        key={adding.start ? `${adding.start.type}:${adding.start.template ?? ''}` : 'section'}
        palette={palette}
        types={addTypes}
        type={type}
        {...(adding.start ? { start: adding.start } : {})}
        columnName={section?.name ?? v.columnName(status)}
        onAdd={v.addInto(status, lane, cell)}
        onClose={v.closeAdding}
      />
    </div>
  );
}
