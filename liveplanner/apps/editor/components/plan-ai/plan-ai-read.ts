// What Plan AI is sent of the open tab (docs/specs/026-plan/plan-ai.md "What it may change"): the tab as plain text, in
// the names its changes take back (column, card type and field names; card numbers; A1 cells; question ids; rows and
// slots by number), cut to PLAN_AI_TAB_MAX with a line saying what was left out. Pure, and linear in what the tab
// holds: read when a turn is sent, never on load.
import {
  boardShowsType,
  cardRefOrKey,
  dayNumber,
  isDoneColumn,
  isArchived,
  isItemPerson,
  isTrashed,
  itemStatus,
  itemTitle,
  PLAN_AI_TAB_MAX,
  typeFieldLabel,
  typeIn,
  type Item,
  type ItemFieldId,
  type ItemTypeDef,
  type PlanBoardSetup,
  type PlanColumn,
} from '@liveplanner/items';
import {
  QUESTION_TYPES,
  questionsOf,
  type FormDefinition,
  type FormQuestion,
} from '@liveplanner/forms';
import type { DashboardContent, DashboardLayout } from '@liveplanner/project';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { columnLetters, readRange, type Workbook } from '@liveplanner/sheets';

/** One value cut short for the read. */
const VALUE_MAX = 160;
const DESCRIPTION_MAX = 200;

const cut = (s: string, max: number) => (s.length > max ? `${cutText(s, max - 1)}…` : s);

// A field's value as words: a person by name, a list joined, a flag as yes; anything else (a structure) left out.
export function valueText(value: unknown, items?: ReadonlyMap<string, Item>): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'string') {
    const linked = items?.get(value);
    return cut(linked ? itemTitle(linked) : value.replace(/\s+/g, ' ').trim(), VALUE_MAX);
  }
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'yes' : null;
  if (isItemPerson(value)) return value.name;
  if (Array.isArray(value)) {
    const parts = value.map((v) => valueText(v, items)).filter((v): v is string => !!v);
    return parts.length ? cut(parts.join(', '), VALUE_MAX) : null;
  }
  return null;
}

/** The most left-out cards a board's cut line names by number. */
export const LEFT_OUT_NAMED = 20;
// Room kept for the cut line: its count, and up to LEFT_OUT_NAMED card numbers (each at most a 6-letter prefix and 5
// digits, with a comma).
const CUT_ROOM = 120;
const NAMED_ROOM = CUT_ROOM + LEFT_OUT_NAMED * 14;

/** Text kept within the bound: lines until the next would pass it, then a line saying how many were left out. With
 *  `names` (each line's card number, null for a line of no card), that line names the cards left out, up to
 *  LEFT_OUT_NAMED of them, so a bulk ask can say which it could not reach (Work Tracker 1891). */
export function withinBound(
  head: readonly string[],
  lines: readonly string[],
  what: string,
  names?: readonly (string | null)[],
): string {
  const out = [...head];
  let size = out.join('\n').length;
  const room = PLAN_AI_TAB_MAX - (names ? NAMED_ROOM : CUT_ROOM);
  for (const [i, line] of lines.entries()) {
    if (size + line.length + 1 > room) {
      const left = names ? names.slice(i).filter((n): n is string => !!n) : [];
      const shown = left.slice(0, LEFT_OUT_NAMED);
      const more = left.length - shown.length;
      const named = shown.length
        ? ` Cards left out: ${shown.join(', ')}${more ? ` and ${more} more` : ''}.`
        : '';
      out.push(`(${lines.length - i} more ${what} left out: too many to send.${named})`);
      break;
    }
    out.push(line);
    size += line.length + 1;
  }
  return out.join('\n');
}

const BUILT_IN_SHOWN: readonly [string, string][] = [
  ['assignee', 'Assignee'],
  ['priority', 'Priority'],
  ['start', 'Start'],
  ['due', 'Due'],
  ['labels', 'Labels'],
  ['estimate', 'Estimate'],
];

// A type and the fields its cards have (Work Tracker 1616): the built-in ones it offers, then its custom fields with
// their kinds, so the AI never gives a card a field its type lacks without adding it first.
function typeLine(type: ItemTypeDef): string {
  const builtIn = [['description', 'Description'] as const, ...BUILT_IN_SHOWN]
    .filter(([key]) => type.fields.includes(key))
    .map(([key, label]) => typeFieldLabel(type, key as ItemFieldId, label));
  const custom = (type.custom ?? []).map((f) =>
    f.options?.length
      ? `${f.label} (${f.kind}: ${f.options.join(', ')})`
      : `${f.label} (${f.kind})`,
  );
  const fields = [...builtIn, ...custom];
  return `- ${type.label}: ${fields.length ? fields.join('; ') : 'only a title'}`;
}

// What a card's line says beyond its fields, so a bulk ask needs no inference (Work Tracker 1891): Unassigned when its
// type has an Assignee and it has none, Overdue when its Due is before today in a column that is not done.
type CardMarks = { done: boolean; today: number | undefined };

function cardLine(
  item: Item,
  types: readonly ItemTypeDef[],
  items: ReadonlyMap<string, Item>,
  marks: CardMarks,
): string {
  const type = typeIn(types, item.type);
  const parts = [`${cardRefOrKey(item, types)} ${itemTitle(item)}`, `type ${type.label}`];
  for (const [key, label] of BUILT_IN_SHOWN) {
    const v = valueText(item.fields[key], items);
    if (v) parts.push(`${label}: ${v}`);
    else if (key === 'assignee' && type.fields.includes('assignee')) parts.push('Unassigned');
  }
  if (marks.today !== undefined && !marks.done) {
    const due = dayNumber(item.fields['due']);
    if (due !== undefined && due < marks.today) parts.push('Overdue');
  }
  for (const field of type.custom ?? []) {
    const v = valueText(item.fields[field.id], items);
    if (v) parts.push(`${field.label}: ${v}`);
  }
  if (item.fields['flagged'] === true) parts.push('Flagged');
  const description = item.fields['description'];
  if (typeof description === 'string' && description.trim())
    parts.push(`Description: ${cut(description.replace(/\s+/g, ' ').trim(), DESCRIPTION_MAX)}`);
  return `- ${parts.join(' | ')}`;
}

/** A board: its columns (done ones marked), the card types it takes with their fields, and its cards by column.
 *  `today` (the person's day number) marks the overdue cards. */
export function readBoard(input: {
  setup: PlanBoardSetup;
  items: ReadonlyMap<string, Item>;
  types: readonly ItemTypeDef[];
  today?: number;
}): string {
  const { setup, items, types, today } = input;
  const taken = types.filter((t) => boardShowsType(setup, t.id, types));
  const columnName = (c: PlanColumn) => (isDoneColumn(setup, c) ? `${c.name} (done)` : c.name);
  const head = [
    `Board "${setup.title}"`,
    `Columns, left to right: ${setup.columns.map(columnName).join(', ') || 'none'}`,
    'Card types it takes, each with the fields its cards have (every card has a Title):',
    ...(taken.length ? taken.map(typeLine) : ['- none yet']),
  ];
  const byStatus = new Map<string, Item[]>();
  for (const item of items.values()) {
    if (isTrashed(item) || (isArchived(item) && !setup.archive)) continue;
    if (!boardShowsType(setup, item.type, types)) continue;
    const status = itemStatus(item);
    if (!status) continue;
    const list = byStatus.get(status) ?? [];
    list.push(item);
    byStatus.set(status, list);
  }
  const lines: string[] = [];
  const names: (string | null)[] = [];
  for (const column of setup.columns) {
    const cards = (byStatus.get(column.status) ?? []).sort((a, b) =>
      a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0,
    );
    lines.push(
      `Column "${column.name}" (${cards.length} ${cards.length === 1 ? 'card' : 'cards'}):`,
    );
    names.push(null);
    const marks = { done: isDoneColumn(setup, column), today };
    for (const item of cards) {
      lines.push(cardLine(item, types, items, marks));
      names.push(cardRefOrKey(item, types));
    }
  }
  return withinBound(head, lines, 'lines of cards', names);
}

/** A sheet: its title and size, and each row's cells that hold anything, as typed (a formula with what it shows). */
export function readSheet(wb: Workbook, sheetId: string): string | null {
  const read = readRange(wb, sheetId);
  const sheet = wb.sheet(sheetId);
  if (!read.ok || !sheet) return null;
  const extent = wb.filled(sheetId);
  const head = [
    `Sheet "${sheet.title}": ${extent.rows} rows by ${extent.cols} columns used` +
      (extent.cols ? ` (A to ${columnLetters(extent.cols - 1)})` : ''),
  ];
  const lines: string[] = [];
  read.rows.forEach((row, r) => {
    const cells: string[] = [];
    row.forEach((cell, c) => {
      if (cell.input === '' && (cell.value === null || cell.value === '')) return;
      const at = `${columnLetters(c)}${r + 1}`;
      const shown = cut(cell.display, VALUE_MAX);
      cells.push(
        cell.input.startsWith('=')
          ? `${at} ${cut(cell.input, VALUE_MAX)} → ${shown}`
          : `${at} ${cut(cell.input || shown, VALUE_MAX)}`,
      );
    });
    if (cells.length) lines.push(cells.join(' | '));
  });
  if (lines.length === 0) lines.push('(The sheet is empty.)');
  if (read.truncated) lines.push(`(Rows from ${read.rest} not read.)`);
  return withinBound(head, lines, 'rows');
}

function questionLine(q: FormQuestion): string {
  const parts = [`[${q.id}] ${q.type}: "${q.prompt}"`];
  if (q.required) parts.push('required');
  if (q.options?.length) parts.push(`options: ${q.options.join(', ')}`);
  if (q.help) parts.push(`help: "${cut(q.help, VALUE_MAX)}"`);
  return `- ${parts.join(' | ')}`;
}

/** A form: its heading and description, its sections and their questions with ids, and the question kinds. */
export function readFormTab(form: FormDefinition): string {
  const head = [
    `Form "${form.heading}"`,
    ...(form.description ? [`Description: ${cut(form.description, 400)}`] : []),
    `Question kinds: ${QUESTION_TYPES.filter((t) => t !== 'content').join(', ')}`,
    `${questionsOf(form).length} questions in ${form.sections.length} ${form.sections.length === 1 ? 'section' : 'sections'}:`,
  ];
  const lines: string[] = [];
  form.sections.forEach((section, i) => {
    lines.push(`Section ${i + 1}${section.title ? ` "${section.title}"` : ''}:`);
    for (const q of section.questions) if (q.type !== 'content') lines.push(questionLine(q));
  });
  return withinBound(head, lines, 'questions');
}

function contentText(
  content: DashboardContent | undefined,
  tabName: (tabId: string) => string | undefined,
): string {
  if (!content) return 'empty';
  switch (content.type) {
    case 'tab':
      return `the ${content.of ?? 'board'} tab "${tabName(content.tabId) ?? 'a deleted tab'}"`;
    case 'element':
      return content.name ? `a view "${content.name}"` : 'a view or chart';
    case 'note':
      return `a note "${content.title}": ${cut(content.text, VALUE_MAX)}`;
    case 'title':
      return `a title "${content.title}"`;
    default:
      return content.type;
  }
}

/** A dashboard: its rows top to bottom, each its height and its slots with their spans and what they show, and the
 *  Board and Sheet tabs a slot may show. */
export function readDashboard(
  layout: DashboardLayout,
  tabs: readonly { id: string; name: string; kind?: string }[],
): string {
  const name = (id: string) => tabs.find((t) => t.id === id)?.name;
  const shown = tabs.filter((t) => t.kind === 'board' || t.kind === 'sheet');
  const head = [
    `Dashboard of ${layout.rows.length} ${layout.rows.length === 1 ? 'row' : 'rows'}`,
    `Board and Sheet tabs a slot can show: ${shown.map((t) => `"${t.name}" (${t.kind})`).join(', ') || 'none'}`,
  ];
  const lines = layout.rows.map(
    (row, r) =>
      `Row ${r + 1}, ${row.height} px tall: ` +
      row.slots
        .map(
          (slot, s) => `slot ${s + 1} (span ${slot.span}) shows ${contentText(slot.content, name)}`,
        )
        .join('; '),
  );
  if (lines.length === 0) lines.push('(No rows yet.)');
  return withinBound(head, lines, 'rows');
}
