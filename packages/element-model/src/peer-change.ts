// What someone else changed in one element, and that change put onto an older copy of it
// (liveworkspace/docs/specs/011-workbench/undo-with-others.md).
//
// A person's edit reaches the others as the whole element, which already holds the edits made here before it. Put whole
// into an undo snapshot it brought those back, so Undo did nothing. `peerChange` tells what the op changed, field by
// field (a table cell by cell, table-change.ts), and `withPeerChange` changes only that. Pure, and generic over every
// product's elements.
import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';
import {
  GRID_FIELDS,
  tableChange,
  withTableChange,
  type GridFields,
  type LeaveMine,
  type TableChange,
} from './table-change';
import { followTracks } from './table-tracks';
import type { OpElement } from './element-ops';

/** Fields that mean something only together: changed by both, the whole group is the other person's. */
export const FIELDS_TOGETHER: readonly (readonly string[])[] = [
  // Where it is: its box, what is drawn inside that box, and the host and point it hangs from.
  [
    ...['x', 'y', 'width', 'height', 'textScale', 'nodes', 'subpaths', 'closed', 'packedPoints'],
    ...['attachedTo', 'attachAt', 'pointerAnchor', 'pointerTip', 'roomOutline', 'wallEnds'],
  ],
  // An arrow's start, its end and the way between them.
  [
    ...['from', 'to', 'arrowStyle', 'curveOffset', 'curvePoints', 'elbowOffset'],
    ...['exactStart', 'exactEnd'],
  ],
  // Words and the formatting laid over them.
  ['label', 'richText'],
  ['note', 'noteRich'],
  ['code', 'codeLanguage'],
  // A colour and the swatch it came from.
  ['fillColor', 'fillSwatch'],
  ['strokeColor', 'strokeSwatch', 'penColour'],
  ['textColor', 'textSwatch', 'penTextColour'],
  // Data read by position or by name.
  ['pieSlices', 'lineCategories', 'lineSeries', 'chartSheetSource', 'chartSheetPending'],
  ['sankeyFlows', 'sankeyNodes'],
  ['sequenceParticipants', 'sequenceMessages'],
  ['agendaItems', 'agendaCurrent', 'agendaTimerStartedAt'],
  ['quizOptions', 'quizCorrect'],
  ['quizSeconds', 'quizStartedAt', 'quizLockedAt', 'quizRevealed'],
  ['startField', 'dueField'],
  ['swimlaneBy', 'swimlaneField'],
  ['qaNotes', 'qaRev'],
  ['collabRound', 'responses', 'ideaCards', 'ideaCardIds'],
  // A picture, and what was measured or made from it.
  [
    ...['imageId', 'naturalWidth', 'naturalHeight', 'crop', 'mask', 'greyscale'],
    ...['originalImageId', 'credit'],
  ],
  // A link, and what was read from it.
  [
    ...['link', 'meta', 'embedProvider', 'liveItem', 'liveName', 'livePoster', 'liveTab'],
    'liveTabFixed',
  ],
];

// A look's name holds only while every colour is the look's, so it is as they left it whenever they changed a colour.
const COLOURS = ['fillColor', 'strokeColor', 'textColor', 'headerFill', 'headerTextColor'];
const NAMED_LOOKS = ['colorPreset', 'tablePreset'];

const groupOf = new Map(FIELDS_TOGETHER.flatMap((group) => group.map((f) => [f, group] as const)));

type Bag = Record<string, unknown>;

type Step = {
  fields: readonly string[];
  // What the element held before their change, and after.
  was: readonly unknown[];
  now: readonly unknown[];
  // Never told: no edit of the older copy's own can be in the way (live content, a look's name).
  quiet: boolean;
  // A table whose rows grew downward to fit their words: by how much.
  taller?: number;
};

/** What an op changed in one element. */
export type PeerChange<E extends OpElement = OpElement> = {
  after: E;
  steps: readonly Step[];
  table: TableChange | null;
};

const isTable = (el: OpElement): boolean =>
  el.type === 'table' && Array.isArray((el as { cells?: unknown }).cells);

const values = (el: object, fields: readonly string[]) => fields.map((f) => (el as Bag)[f]);

// How much taller a table grew, when that is all that became of its box: each side's growth is for its own words.
function growth(fields: readonly string[], was: readonly unknown[], now: readonly unknown[]) {
  const other = fields.some((f, i) => f !== 'height' && !sameJsonValue(was[i], now[i]));
  const at = fields.indexOf('height');
  const by = Number(now[at]) - Number(was[at]);
  return !other && by > 0 ? by : undefined;
}

/** What `after` changed in `before`, or null when it is another kind of element and can only be taken whole. `quiet`:
 *  the fields everyone writes, which undo never takes back. `named`: fields the op itself says it sets. */
export function peerChange<E extends OpElement>(
  before: E,
  after: E,
  quiet: readonly string[] = [],
  named: readonly string[] = [],
): PeerChange<E> | null {
  if (before.type !== after.type) return null;
  const grid = isTable(before) && isTable(after);
  const skip = new Set<string>(grid ? ['id', 'type', ...GRID_FIELDS] : ['id', 'type']);
  const groups = new Set<readonly string[]>();
  const alone: string[] = [];
  const changed = new Set<string>();
  for (const field of new Set([...Object.keys(before), ...Object.keys(after), ...named])) {
    if (skip.has(field)) continue;
    if (!named.includes(field) && sameJsonValue((before as Bag)[field], (after as Bag)[field]))
      continue;
    changed.add(field);
    const group = groupOf.get(field);
    if (group) groups.add(group);
    else alone.push(field);
  }
  const look = COLOURS.some((f) => changed.has(f))
    ? NAMED_LOOKS.filter((f) => !changed.has(f))
    : [];
  const steps = [...groups, ...[...alone, ...look].map((f) => [f])].map((fields): Step => {
    const [was, now] = [values(before, fields), values(after, fields)];
    return {
      fields,
      was,
      now,
      quiet: fields.some((f) => quiet.includes(f) || look.includes(f)),
      ...(grid && fields.includes('height') ? { taller: growth(fields, was, now) } : {}),
    };
  });
  const table = grid
    ? tableChange(before as unknown as GridFields, after as unknown as GridFields)
    : null;
  return { after, steps, table };
}

/** `mine`, an older copy of the element, with their change and nothing else: `mine` itself when that changes nothing.
 *  `leave` is told of each part both changed, which is theirs now. */
export function withPeerChange<E extends OpElement>(
  mine: E,
  change: PeerChange<E>,
  leave: LeaveMine,
): E {
  const { after, steps, table } = change;
  if (mine.type !== after.type) return after;
  let out: Bag | null = null;
  const put = (field: string, value: unknown) => {
    out ??= { ...mine };
    if (value === undefined) delete out[field];
    else out[field] = value;
  };
  for (const { fields, was, now, quiet, taller } of steps) {
    const here = values(mine, fields);
    if (taller !== undefined) {
      put('height', Number((mine as Bag).height) + taller);
      continue;
    }
    if (sameJsonValue(here, now)) continue;
    if (!quiet && !sameJsonValue(here, was)) leave(fields[0]!, here);
    fields.forEach((f, i) => {
      if (!sameJsonValue(here[i], now[i])) put(f, now[i]);
    });
  }
  if (table && isTable(mine)) {
    const grid = mine as unknown as GridFields;
    const next = withTableChange(grid, table, leave);
    for (const f of GRID_FIELDS) if (next[f] !== grid[f]) put(f, next[f]);
  }
  return (out as E | null) ?? mine;
}

/** Whose value stands where both changed the same thing. */
export type KeepWhose = 'mine' | 'theirs';

/** An element two people changed since `was`, the copy both had: `mine` as it is here with edits nobody else has yet,
 *  `theirs` as someone else left it. Every change of either is in the result; where both changed the same thing `keep`
 *  says whose stands (liveworkspace/docs/specs/011-workbench/two-people-one-element.md). `leave` is told of each part of
 *  mine that gave way. `apart`: fields the caller settles itself, left as the side kept has them. `live`: fields everyone
 *  writes, theirs when both changed them. */
export function mergeEdits<E extends OpElement>(
  was: E,
  mine: E,
  theirs: E,
  by: { keep: KeepWhose; live?: readonly string[]; apart?: readonly string[] },
  leave: LeaveMine,
): E {
  const { keep, live = [], apart = [] } = by;
  const mineKept = keep === 'mine';
  // Made another kind of element by either: nothing of the two can be told apart.
  if (was.type !== theirs.type || (was.type !== mine.type && !mineKept)) {
    leave('type', mine);
    return theirs;
  }
  const change = mineKept ? peerChange(was, mine, live) : peerChange(was, theirs, live);
  if (!change) return mine;
  if (isTable(was)) {
    const grid = (el: E) => el as unknown as GridFields;
    followTracks(grid(was), grid(mine));
    followTracks(grid(was), grid(theirs));
  }
  const steps = change.steps.filter(
    (s) =>
      !s.fields.some((f) => apart.includes(f)) &&
      (!mineKept ||
        !s.fields.some((f) => live.includes(f)) ||
        sameJsonValue(values(theirs, s.fields), s.was)),
  );
  return mineKept
    ? withPeerChange(theirs, { ...change, steps }, () => {})
    : withPeerChange(mine, { ...change, steps }, leave);
}
