'use client';

// One row field's value in a Rows board's row (docs/specs/026-plan/board-layouts.md "What a row shows"), drawn as on a
// card at row size: Priority's signal bars, the number in quiet semibold figures, a date in the board's short form
// (red once late, amber when due soon), a person's disc, a value as a quiet tag; nothing when the card's type has no
// such field or the card no value for it, so the fields stay lined up. A text value cut with an ellipsis shows its whole
// words in the shared tooltip on hover (quiet while it shows whole); the Type value's also while its row holds focus.
import {
  FORMULA_ERROR_TEXT,
  REPEAT_FIELD,
  calculatedText,
  customFieldText,
  dayLabel,
  fieldCardIds,
  fieldPeople,
  holdsSeveral,
  itemColourValue,
  isPriority,
  itemAssignee,
  itemLabels,
  readRepeatRule,
  repeatRuleWords,
  typeHasRowField,
  typeIn,
  type CustomFieldDef,
  type Item,
  type ItemPerson,
  type ItemTypeDef,
} from '@liveplanner/items';
import { Tooltip } from '@liveplanner/ui';
import { useDayStamp, useToday } from '@/hooks/ui/useToday';
import { LATE_COLOUR, PrioritySignal, SOON_COLOUR, dueState } from '../plan-card-parts';
import { PersonDisc } from '../PersonDisc';
import { dayKey } from '../day-label';
import type { PlanPalette } from '../plan-palette';
import { PeopleStack } from '../SeveralValuesPills';
import { ColourDot, planColourName } from '../ColourSwatches';
import { calculatedFieldOutcome, type CalculatedPlan } from '../calculated-values';
import { crossPlanFaceText } from '../cross-plan/CrossPlanFacePill';
import { useCrossPlanBriefs } from '../cross-plan/useCrossPlanBriefs';
import { usePlanCard } from '../PlanCardContext';
import { usePlanItemsSelect } from '../plan-items-store';

// The row's small text: 12.5 px at the tab's text size.
export const ROW_SMALL = 'text-[length:calc(12.5px*var(--plan-text-scale,1))]';

export interface RowFieldContext {
  types: readonly ItemTypeDef[];
  palette: PlanPalette;
  // The card's number as people see it ("WI-12").
  refOf: (card: { key: number; type: string }) => string;
  // A status's column name, or null for one no board names (No status: plan-board.md "A state no board names").
  statusName: (status: string) => string | null;
  // The plan's phases, for a Calculated field's done counts.
  statusPhases?: CalculatedPlan['statusPhases'] | undefined;
}

function Tag({ text, palette }: { text: string; palette: PlanPalette }) {
  return (
    <Tooltip label={text}>
      <span
        className={`inline-block max-w-full truncate rounded-md px-2 py-0.5 align-middle ${ROW_SMALL}`}
        style={{ backgroundColor: palette.column, color: palette.text }}
      >
        {text}
      </span>
    </Tooltip>
  );
}

// `focused`: the row holds keyboard focus, so a cut value's tooltip opens as on hover (the Type value's alone).
function Quiet({
  text,
  palette,
  focused,
}: {
  text: string;
  palette: PlanPalette;
  focused?: boolean | undefined;
}) {
  return (
    <Tooltip label={text} focused={focused}>
      <span className={`block truncate ${ROW_SMALL}`} style={{ color: palette.muted }}>
        {text}
      </span>
    </Tooltip>
  );
}

function Disc({ person }: { person: ItemPerson }) {
  return (
    <span className="inline-flex">
      <PersonDisc person={person} label={person.name} />
    </span>
  );
}

// A date: the board's short form, red once past (or due today) and amber when due soon, unless the card is done.
function DayText({
  day,
  done,
  due,
  palette,
}: {
  day: string;
  done: boolean;
  due: boolean;
  palette: PlanPalette;
}) {
  // Its colour moves on at midnight, on a board left open (useToday).
  const now = useToday();
  const state = !due
    ? 'later'
    : !done && day === dayKey(0, now)
      ? 'late'
      : dueState(day, done, now);
  const colour = state === 'late' ? LATE_COLOUR : state === 'soon' ? SOON_COLOUR : palette.muted;
  return (
    <span
      className={`block truncate tabular-nums ${ROW_SMALL} ${state === 'later' ? '' : 'font-semibold'}`}
      style={{ color: colour }}
    >
      {dayLabel(day, 'short')}
    </span>
  );
}

// A field whose value is read from other cards (a linked card's title, a worked-out value): its cell follows them.
export const readsOtherCards = (def: Pick<CustomFieldDef, 'kind'> | undefined): boolean =>
  def?.kind === 'card' || def?.kind === 'calculated';

export const customRowField = (
  field: string,
  item: Item,
  types: readonly ItemTypeDef[],
): CustomFieldDef | undefined => {
  const type = typeIn(types, item.type);
  return type.fields.includes(field) ? type.custom?.find((c) => c.id === field) : undefined;
};

const NO_CARDS: ReadonlyMap<string, Item> = new Map();

// The value's own words, for the meta line and a spoken name; null when there is nothing. `items`, the plan's cards,
// for a field that reads others (readsOtherCards).
export function rowFieldText(
  field: string,
  item: Item,
  ctx: RowFieldContext,
  items: ReadonlyMap<string, Item> = NO_CARDS,
): string | null {
  const type = typeIn(ctx.types, item.type);
  if (!typeHasRowField(type, field)) return null;
  const v = item.fields[field];
  switch (field) {
    case 'key':
      return item.key > 0 ? ctx.refOf({ key: item.key, type: type.id }) : null;
    case 'priority':
    case 'start':
    case 'due':
      return typeof v === 'string' ? (field === 'priority' ? v : dayLabel(v, 'short')) : null;
    case 'type':
      return type.label;
    case 'assignee':
      return itemAssignee(item)?.name ?? null;
    case 'status':
      return typeof v === 'string' ? ctx.statusName(v) : null;
    case 'estimate':
      return typeof v === 'number' ? String(v) : null;
    case 'labels': {
      const labels = itemLabels(item);
      return labels.length ? labels.join(', ') : null;
    }
    case REPEAT_FIELD: {
      const rule = readRepeatRule(v);
      if (!rule) return null;
      const words = repeatRuleWords(rule);
      return words.charAt(0).toUpperCase() + words.slice(1);
    }
  }
  const def = customRowField(field, item, ctx.types);
  if (!def) return null;
  if (def.kind === 'calculated') {
    if (!ctx.statusPhases) return null;
    const plan = { items, types: ctx.types, statusPhases: ctx.statusPhases };
    const outcome = calculatedFieldOutcome(plan, def, item, type);
    return outcome.ok ? calculatedText(def, outcome.value) : FORMULA_ERROR_TEXT;
  }
  if (def.kind === 'colour') {
    const colour = itemColourValue(v);
    return colour ? planColourName(colour) : null;
  }
  return customFieldText(def, v, items);
}

// A value read from other cards, picked from the plan's cards so the row redraws when theirs change
// (blueprints/plan-board.md "Card redraws").
function ReadCell({ field, item, ctx }: { field: string; item: Item; ctx: RowFieldContext }) {
  // A formula reading today() is worked out again each day.
  const day = useDayStamp(customRowField(field, item, ctx.types)?.kind === 'calculated');
  const text = usePlanItemsSelect((all) => rowFieldText(field, item, ctx, all), Object.is, [
    field,
    item,
    ctx,
    day,
  ]);
  return text ? <Quiet text={text} palette={ctx.palette} /> : null;
}

// A Card field across plans: its cards' numbers as that plan's briefs say, as on a card.
function CrossPlanCell({
  def,
  item,
  palette,
}: {
  def: CustomFieldDef;
  item: Item;
  palette: PlanPalette;
}) {
  const ids = fieldCardIds(def, item.fields[def.id]);
  const ownerId = usePlanCard()?.itemsScope?.ownerId ?? '';
  const text = crossPlanFaceText(useCrossPlanBriefs(ownerId, def.linkPlan, ids), ids);
  return text ? <Quiet text={text} palette={palette} /> : null;
}

export function RowFieldCell({
  field,
  item,
  done,
  ctx,
  focused,
}: {
  field: string;
  item: Item;
  done: boolean;
  ctx: RowFieldContext;
  // The row holds keyboard focus and this cell is laid out (PlanBoardRow): the Type value's tooltip opens.
  focused?: boolean | undefined;
}) {
  const { palette } = ctx;
  const v = item.fields[field];
  if (!typeHasRowField(typeIn(ctx.types, item.type), field)) return null;
  const def = customRowField(field, item, ctx.types);
  if (def?.kind === 'card' && def.linkPlan)
    return <CrossPlanCell def={def} item={item} palette={palette} />;
  if (readsOtherCards(def)) return <ReadCell field={field} item={item} ctx={ctx} />;
  switch (field) {
    case 'priority':
      return isPriority(v) ? <PrioritySignal priority={v} palette={palette} /> : null;
    case 'key': {
      const text = rowFieldText('key', item, ctx);
      return text ? (
        <span
          className={`block truncate font-semibold tabular-nums ${ROW_SMALL}`}
          style={{ color: palette.muted }}
        >
          {text}
        </span>
      ) : null;
    }
    case 'assignee': {
      const person = itemAssignee(item);
      return person ? <Disc person={person} /> : null;
    }
    case 'start':
    case 'due':
      return typeof v === 'string' ? (
        <DayText day={v} done={done} due={field === 'due'} palette={palette} />
      ) : null;
  }
  const text = rowFieldText(field, item, ctx);
  if (text === null) return null;
  if (field === 'type') return <Quiet text={text} palette={palette} focused={focused} />;
  if (field === 'estimate' || field === REPEAT_FIELD || field === 'status')
    return <Quiet text={text} palette={palette} />;
  if (field === 'labels') return <Tag text={text} palette={palette} />;
  const kind = def?.kind;
  if (def && kind === 'person') {
    const people = fieldPeople(def, v);
    // Several people stack, as on a card (item-types.md "Holds Several").
    return holdsSeveral(def) && people.length > 1 ? (
      <PeopleStack label={def.label} people={people} palette={palette} />
    ) : (
      <Disc person={people[0]!} />
    );
  }
  if (kind === 'colour')
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <ColourDot colour={itemColourValue(v)!} />
        <Quiet text={text} palette={palette} />
      </span>
    );
  if (kind === 'date' && typeof v === 'string')
    return <DayText day={v} done={done} due={false} palette={palette} />;
  if (kind === 'choice' || kind === 'multichoice' || kind === 'labels' || kind === 'text')
    return <Tag text={text} palette={palette} />;
  return <Quiet text={text} palette={palette} />;
}
