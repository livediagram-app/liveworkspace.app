// A board's layout and Rows' own settings (docs/specs/026-plan/board-layouts.md, blueprint board-layouts.md): read
// from storage, the row fields a board lines up, the set-up a Rows board is projected from, and the moves its tick
// circles make. Pure. board.ts re-exports it.
import {
  SWIMLANE_BY,
  type BoardLayout,
  type BoardRowsSetup,
  type PlanBoardSetup,
  type PlanColumn,
  type SwimlaneBy,
} from './board-model';
import { builtInFieldLabel } from './built-in-field-labels';
import { laneFieldsOf } from './board-lane-fields';
import { isStampField } from './card-stamps';
import { doneColumnsOf, isDoneColumn } from './done-columns';
import {
  DONE_FROM_FIELD,
  LANE_FIELD_BUILT_INS,
  itemStatus,
  type Item,
  type ItemMove,
} from './item';
import type { CustomFieldDef, ItemTypeDef } from './item-types';
import { LEGACY_PARENT_GROUPING, PARENT_FIELD_ID } from './item-types';
import { isNewerField } from './newer-fields';
import { statusKey } from './status-names';
import { CUSTOM_FIELD_ID_PATTERN } from './type-catalogue';
import { isObj } from './validate';

// The most row fields a board lines up (blueprint board-layouts.md "Constants"): what a wide row fits beside a title.
export const ROW_FIELDS_MAX = 8;

// The built-in fields a row can line up, beside any custom field (docs/specs/026-plan/board-layouts.md "The set-up").
export const ROW_BUILT_IN_FIELDS = [
  'key',
  'priority',
  'type',
  'assignee',
  'status',
  'start',
  'due',
  'estimate',
  'labels',
  'repeat',
] as const;
export type RowBuiltInField = (typeof ROW_BUILT_IN_FIELDS)[number];

// The row fields drawn before the title, in the order the board gives them.
export const ROW_LEAD_FIELDS: readonly string[] = ['priority', 'key'];

export const ROW_FIELD_LABELS: Readonly<Record<RowBuiltInField, string>> = {
  key: 'Number',
  priority: 'Priority',
  type: 'Type',
  assignee: 'Assignee',
  status: 'Status',
  start: 'Start Date',
  due: 'Due Date',
  estimate: 'Estimate',
  labels: 'Labels',
  repeat: 'Repeats',
};

// The built-ins a card type offers by listing them in its fields; Number, Type, Status and Repeats every card has.
const OFFERED_BY_TYPE: ReadonlySet<string> = new Set([
  'priority',
  'assignee',
  'start',
  'due',
  'estimate',
  'labels',
]);

// Custom field kinds a row has nothing to draw for: a picture, threads.
const UNDRAWN_KINDS: ReadonlySet<string> = new Set(['image', 'comments']);

export const isRowBuiltIn = (id: string): id is RowBuiltInField =>
  (ROW_BUILT_IN_FIELDS as readonly string[]).includes(id);

// A stored layout as this editor reads it: Rows, or undefined for Columns (absent, "columns", or one it does not know).
export function readBoardLayout(v: unknown): 'rows' | undefined {
  return v === 'rows' ? 'rows' : undefined;
}

export function boardLayoutOf(setup: Pick<PlanBoardSetup, 'layout'>): BoardLayout {
  return setup.layout === 'rows' ? 'rows' : 'columns';
}

// A field a section may group by, as a field swimlane may (board-setup.ts reads `swimlaneField` the same way).
function isLaneFieldId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    ((LANE_FIELD_BUILT_INS as readonly string[]).includes(id) ||
      isStampField(id) ||
      CUSTOM_FIELD_ID_PATTERN.test(id))
  );
}

// Rows' settings as stored, normalised; undefined when nothing is set (each part then reads its default).
export function readBoardRows(v: unknown, allCards = false): BoardRowsSetup | undefined {
  if (!isObj(v)) return undefined;
  const out: BoardRowsSetup = {};
  const legacyParent = v['sectionBy'] === LEGACY_PARENT_GROUPING;
  const by = legacyParent ? 'field' : v['sectionBy'];
  if ((SWIMLANE_BY as readonly unknown[]).includes(by) && by !== 'none') {
    const field = legacyParent ? PARENT_FIELD_ID : v['sectionField'];
    if (by === 'field') {
      if (isLaneFieldId(field)) {
        out.sectionBy = 'field';
        out.sectionField = field;
      }
    } else if (by !== 'status' || allCards) out.sectionBy = by as Exclude<SwimlaneBy, 'none'>;
  }
  if (Array.isArray(v['fields'])) {
    const fields: string[] = [];
    for (const f of v['fields'] as unknown[]) {
      if (fields.length >= ROW_FIELDS_MAX) break;
      if (typeof f !== 'string' || fields.includes(f)) continue;
      if (isRowBuiltIn(f) || CUSTOM_FIELD_ID_PATTERN.test(f)) fields.push(f);
    }
    out.fields = fields;
  }
  if (v['ticks'] === false) out.ticks = false;
  const tick = v['tickColumnId'];
  if (typeof tick === 'string' && tick.length > 0 && tick.length <= 40) out.tickColumnId = tick;
  return Object.keys(out).length ? out : undefined;
}

// The custom fields the types offer that a row can draw, each once, named as the first type that has it names it.
function rowCustomFields(types: readonly ItemTypeDef[]): CustomFieldDef[] {
  const out: CustomFieldDef[] = [];
  for (const t of types)
    for (const c of t.custom ?? []) {
      if (!t.fields.includes(c.id) || UNDRAWN_KINDS.has(c.kind) || isNewerField(c)) continue;
      if (!out.some((o) => o.id === c.id)) out.push(c);
    }
  return out;
}

// Whether a card of a type can hold a row field (docs/specs/026-plan/board-layouts.md "What a row shows"): a value left
// from the type it had before draws nothing, as on its card.
export const typeHasRowField = (type: Pick<ItemTypeDef, 'fields'>, field: string): boolean =>
  isRowBuiltIn(field) && !OFFERED_BY_TYPE.has(field) ? true : type.fields.includes(field);

export interface RowFieldOption {
  id: string;
  label: string;
}

// The row fields a board showing `types` can line up: the built-ins they offer, then their custom fields.
export function rowFieldOptions(types: readonly ItemTypeDef[]): RowFieldOption[] {
  const offers = (f: string) => types.some((t) => t.fields.includes(f));
  const built = ROW_BUILT_IN_FIELDS.filter((f) =>
    f === 'type' ? types.length > 1 : OFFERED_BY_TYPE.has(f) ? offers(f) : true,
  ).map((id) => ({ id, label: rowFieldLabel(id, types) }));
  return [...built, ...rowCustomFields(types).map((c) => ({ id: c.id, label: c.label }))];
}

// A row field's name: a built-in as the board's types name it, a custom field by its own name, else "A removed field".
export function rowFieldLabel(id: string, types: readonly ItemTypeDef[]): string {
  if (isRowBuiltIn(id))
    return OFFERED_BY_TYPE.has(id)
      ? builtInFieldLabel(id, types, ROW_FIELD_LABELS[id])
      : ROW_FIELD_LABELS[id];
  for (const t of types) {
    const c = t.custom?.find((f) => f.id === id);
    if (c) return c.label;
  }
  return 'A removed field';
}

// The row fields a board names none of starts with (blueprints/DEFAULTS.md D193).
export function defaultRowFields(types: readonly ItemTypeDef[]): string[] {
  const offers = (f: string) => types.some((t) => t.fields.includes(f));
  const choice = rowCustomFields(types).find((c) => c.kind === 'choice');
  return [
    ...(offers('priority') ? ['priority'] : []),
    'key',
    ...(choice ? [choice.id] : []),
    ...(types.length > 1 ? ['type'] : []),
    ...(offers('due') ? ['due'] : []),
    ...(offers('assignee') ? ['assignee'] : []),
  ];
}

// The board's row fields, in order: its own, else the default for the types it shows.
export function rowFieldsOf(
  setup: Pick<PlanBoardSetup, 'rows'>,
  shownTypes: readonly ItemTypeDef[],
): string[] {
  return setup.rows?.fields ?? defaultRowFields(shownTypes);
}

// The row fields a board lines up: its row fields less a custom one no type it shows offers any more, which is kept in
// the set-up and draws nothing, its heading and place included.
export function drawnRowFields(
  setup: Pick<PlanBoardSetup, 'rows'>,
  shownTypes: readonly ItemTypeDef[],
): string[] {
  const custom = new Set(rowCustomFields(shownTypes).map((c) => c.id));
  return rowFieldsOf(setup, shownTypes).filter((f) => isRowBuiltIn(f) || custom.has(f));
}

// Row fields by name or id ("Number", "Due Date", "App"), whole, for the agents; the first refused name stops it.
export function rowFieldsNamed(
  names: readonly string[],
  types: readonly ItemTypeDef[],
): { ok: true; fields: string[] } | { ok: false; code: 'board_invalid'; message: string } {
  const options = rowFieldOptions(types);
  const fields: string[] = [];
  for (const name of names) {
    const k = statusKey(name);
    const id =
      name.trim() === '#'
        ? 'key'
        : (options.find((o) => o.id === name || statusKey(o.label) === k)?.id ??
          ROW_BUILT_IN_FIELDS.find((f) => f === k || statusKey(ROW_FIELD_LABELS[f]) === k));
    if (!id)
      return {
        ok: false,
        code: 'board_invalid',
        message: `"${name}" is not a row field. Row fields: ${options.map((o) => o.label).join(', ')}.`,
      };
    if (!fields.includes(id)) fields.push(id);
  }
  if (fields.length > ROW_FIELDS_MAX)
    return {
      ok: false,
      code: 'board_invalid',
      message: `A row lines up at most ${ROW_FIELDS_MAX} fields.`,
    };
  return { ok: true, fields };
}

// Rows' settings as the agents read them (docs/specs/026-plan/plan-agents.md "Changing a board"): every part named,
// defaults included, in the words change_board takes.
export interface RowsText {
  sections: string;
  rowFields: string[];
  tickCircles: boolean;
  tickColumn: string | null;
}

export function rowsText(
  setup: Pick<PlanBoardSetup, 'rows' | 'columns' | 'doneColumnId' | 'archive' | 'allCards'>,
  types: readonly ItemTypeDef[],
): RowsText {
  const by = setup.rows?.sectionBy;
  const field = setup.rows?.sectionField;
  const sections = !by
    ? 'column'
    : by === 'field'
      ? (laneFieldsOf(types, true).find((f) => f.id === field)?.label ?? 'A removed field')
      : by;
  return {
    sections,
    rowFields: rowFieldsOf(setup, types).map((f) => rowFieldLabel(f, types)),
    tickCircles: boardShowsTicks(setup),
    tickColumn: tickColumnOf(setup)?.name ?? null,
  };
}

// The set-up a board is projected from (blueprint board-layouts.md): on Rows, its swimlanes are its sections (none by
// column), so the projection makes a field's sections as lanes. A Columns board as it is.
export function rowsDrawnSetup<T extends PlanBoardSetup>(setup: T): T {
  if (setup.layout !== 'rows') return setup;
  const { swimlaneField: _field, ...rest } = setup;
  const by = setup.rows?.sectionBy;
  if (!by) return { ...rest, swimlaneBy: 'none' } as T;
  return {
    ...rest,
    swimlaneBy: by,
    ...(by === 'field' && setup.rows?.sectionField
      ? { swimlaneField: setup.rows.sectionField }
      : {}),
  } as T;
}

type TickSetup = Pick<PlanBoardSetup, 'columns' | 'doneColumnId' | 'rows' | 'archive' | 'allCards'>;

// The done column a tick moves a card to: the one the board picks, else its first done column; none without one.
export function tickColumnOf(setup: TickSetup): PlanColumn | undefined {
  const done = doneColumnsOf(setup);
  return done.find((c) => c.id === setup.rows?.tickColumnId) ?? done[0];
}

// Whether the board's rows show tick circles (docs/specs/026-plan/board-layouts.md "The tick circle"): on, on a board
// with a done column, never an Archive or All Cards board.
export function boardShowsTicks(setup: TickSetup): boolean {
  return setup.rows?.ticks !== false && !setup.archive && !setup.allCards && !!tickColumnOf(setup);
}

// Whether a card is ticked here: in one of the board's done columns.
export function isTicked(setup: TickSetup, item: Pick<Item, 'fields'>): boolean {
  const status = itemStatus(item);
  return setup.columns.some((c) => c.status === status && isDoneColumn(setup, c));
}

// A tick: the card to the end of the tick column, remembering where it came from. Null when it is done already.
export function tickMove(setup: TickSetup, item: Pick<Item, 'fields'>): ItemMove | null {
  if (isTicked(setup, item)) return null;
  const to = tickColumnOf(setup);
  if (!to) return null;
  const from = itemStatus(item);
  return { status: to.status, before: null, ...(from ? { set: { [DONE_FROM_FIELD]: from } } : {}) };
}

// An untick: the card back to the column it came from while that is one of the board's open columns, else to the
// first open column, forgetting where it came from. Null when it is not done, or the board has no open column.
export function untickMove(setup: TickSetup, item: Pick<Item, 'fields'>): ItemMove | null {
  if (!isTicked(setup, item)) return null;
  const open = setup.columns.filter((c) => !isDoneColumn(setup, c));
  const from = item.fields[DONE_FROM_FIELD];
  const back = open.find((c) => c.status === from) ?? open[0];
  if (!back) return null;
  return { status: back.status, before: null, clear: [DONE_FROM_FIELD] };
}

// What a board drag adds to a move landing a card in `landing` (blueprint board-layouts.md): into a done column from
// one that is not, where it came from; out of a done column, forgetting it. Nothing for any other move.
export function doneFromChange(
  setup: Pick<PlanBoardSetup, 'columns' | 'doneColumnId'>,
  item: Pick<Item, 'fields'> | undefined,
  landing: string | undefined,
): Pick<ItemMove, 'set' | 'clear'> {
  const from = item ? itemStatus(item) : undefined;
  if (!item || landing === undefined || landing === from) return {};
  const done = (s: string | undefined) =>
    setup.columns.some((c) => c.status === s && isDoneColumn(setup, c));
  if (done(landing)) return from && !done(from) ? { set: { [DONE_FROM_FIELD]: from } } : {};
  return item.fields[DONE_FROM_FIELD] !== undefined ? { clear: [DONE_FROM_FIELD] } : {};
}
