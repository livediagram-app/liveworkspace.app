'use client';

// One row field's value in a Rows board's row (docs/specs/026-plan/board-layouts.md "What a row shows"), drawn as on a
// card at row size: Priority's signal bars, the number in quiet semibold figures, a date in the board's short form
// (red once late, amber when due soon), a person's disc, a value as a quiet tag; nothing when the card's type has no
// such field or the card no value for it, so the fields stay lined up. A text value cut with an ellipsis shows its whole
// words in the shared tooltip on hover (quiet while it shows whole); the Type value's also while its row holds focus.
import {
  REPEAT_FIELD,
  customFieldText,
  dayLabel,
  isItemPerson,
  isPriority,
  itemAssignee,
  itemLabels,
  readRepeatRule,
  repeatRuleWords,
  typeIn,
  type Item,
  type ItemPerson,
  type ItemTypeDef,
} from '@liveplanner/items';
import { Tooltip } from '@liveplanner/ui';
import { LATE_COLOUR, PrioritySignal, SOON_COLOUR, dueState } from '../plan-card-parts';
import { PersonDisc } from '../PersonDisc';
import type { PlanPalette } from '../plan-palette';

// The row's small text: 12.5 px at the tab's text size.
export const ROW_SMALL = 'text-[length:calc(12.5px*var(--plan-text-scale,1))]';

export interface RowFieldContext {
  types: readonly ItemTypeDef[];
  palette: PlanPalette;
  // The card's number as people see it ("WI-12").
  refOf: (card: { key: number; type: string }) => string;
  // A status's column name.
  statusName: (status: string) => string;
  items: ReadonlyMap<string, Item>;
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
  const state = due ? dueState(day, done) : 'later';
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

// The value's own words, for the meta line and a spoken name; null when there is nothing.
export function rowFieldText(field: string, item: Item, ctx: RowFieldContext): string | null {
  const type = typeIn(ctx.types, item.type);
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
  const def = type.fields.includes(field) ? type.custom?.find((c) => c.id === field) : undefined;
  if (!def) return null;
  if (def.kind === 'person') return isItemPerson(v) ? v.name : null;
  return customFieldText(def, v, ctx.items);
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
  const type = typeIn(ctx.types, item.type);
  const kind = type.custom?.find((c) => c.id === field)?.kind;
  if (kind === 'person' && isItemPerson(v)) return <Disc person={v} />;
  if (kind === 'date' && typeof v === 'string')
    return <DayText day={v} done={done} due={false} palette={palette} />;
  if (kind === 'choice' || kind === 'multichoice' || kind === 'labels' || kind === 'text')
    return <Tag text={text} palette={palette} />;
  return <Quiet text={text} palette={palette} />;
}
