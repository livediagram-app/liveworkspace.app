import { describe, expect, it } from 'vitest';
import { createElementOps, type RoomElementOp } from '@liveworkspace/element-model/element-ops';
import {
  addTableColumn,
  addTableRow,
  moveTableColumn,
  moveTableRow,
  removeTableColumn,
  removeTableRow,
  setTableCell,
  type TableGrid,
} from '@liveworkspace/element-model/table';
import { tableChange } from '@liveworkspace/element-model/table-change';
import { seededRandom } from '@liveworkspace/model-core/seeded-random';
import { createPeerElementOps, type PeerElementOp } from './peer-element-ops';
import {
  rebasedSnapshot,
  stacksAfterStep,
  stepBack,
  stepForward,
  withPresent,
  withRemoteOp,
  type LeaveAsIs,
  type RebasingHistory,
  type RemoteOp,
} from './remote-op-log';
import {
  asRead,
  cellAt,
  edited,
  gridOf,
  key,
  taken,
  touches,
  type Edit,
  type Model,
} from './table-undo-model.test-support';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables": whole histories of two people in one table, made
// of few words so that most rows look alike, each undo and redo held to the exact answer (table-undo-model).

type El = TableGrid & { id: string; type: string } & Record<string, unknown>;
type Tab = { id: string; elements: El[] };
type H = RebasingHistory<Tab[]>;

const LIMIT = 500;
const { applyElementOps, applyRoomElementOp } = createElementOps<El>();
const peer = createPeerElementOps<El>({
  merge: (_local, incoming) => incoming,
  applyAll: applyElementOps,
  applyOne: applyRoomElementOp,
  live: [],
});
const applyAll = (tabs: Tab[], id: string, items: readonly unknown[], leave?: LeaveAsIs): Tab[] =>
  tabs.map((t) =>
    t.id === id
      ? { ...t, elements: peer.onSnapshot(t.elements, items as PeerElementOp<El>[], leave) }
      : t,
  );

// A peer's op, as every editor's room-op-apply.ts hands it to the history.
function remoteEl(element: El, base: Tab[]): RemoteOp<Tab[]> {
  const op: RoomElementOp<El> = { kind: 'update', element };
  const apply = (tabs: Tab[]) =>
    tabs.map((t) => ({ ...t, elements: applyRoomElementOp(t.elements, op) }));
  const items = peer.changedBy([op], base[0]!.elements)!;
  return Object.assign(apply, { run: { key: 't', items, applyAll } });
}
// A whole tab: what was edited here goes back on top of it, each field that differs whole.
function remoteTab(element: El, base: Tab[]): RemoteOp<Tab[]> {
  const was = base[0]!.elements[0]!;
  const take = (tabs: Tab[]) =>
    tabs.map((t) => ({
      ...t,
      elements: t.elements.map((el) => {
        const own = Object.entries(el).filter(
          ([f, v]) => JSON.stringify(v) !== JSON.stringify(was[f]),
        );
        return { ...element, ...Object.fromEntries(own) };
      }),
    }));
  return peer.wholeTabs(take, base, [{ id: 't', elements: [element] }]);
}

const shown = (el: El) => {
  const { cells } = el;
  return {
    cells,
    cellStyles: cells.map((row, r) => row.map((_, c) => el.cellStyles?.[r]?.[c] ?? null)),
    rowHeights: cells.map((_, r) => el.rowHeights?.[r] ?? null),
    colWidths: cells[0]!.map((_, c) => el.colWidths?.[c] ?? null),
  };
};

// The edit as the editor makes it (table.ts).
function onTable(el: El, e: Edit, m: Model): El {
  const at = (axis: 'rows' | 'cols', id: number) => m[axis].indexOf(id);
  if (e.kind === 'text') return setTableCell(el, at('rows', e.r), at('cols', e.c), e.text);
  if (e.kind === 'look')
    return {
      ...el,
      cellStyles: shown(el).cellStyles.map((row, r) =>
        row.map((v, c) => (r === at('rows', e.r) && c === at('cols', e.c) ? e.look : v)),
      ) as El['cellStyles'],
    };
  if (e.kind === 'size') {
    const row = m.rows.includes(e.id);
    const [field, i] = row
      ? (['rowHeights', at('rows', e.id)] as const)
      : (['colWidths', at('cols', e.id)] as const);
    return { ...el, [field]: shown(el)[field].map((v, k) => (k === i ? e.size : v)) };
  }
  const rows = e.axis === 'rows';
  const [from, to] = [at(e.axis, e.id), e.order.indexOf(e.id)];
  if (e.kind === 'add') return rows ? addTableRow(el, to) : addTableColumn(el, to);
  if (e.kind === 'remove') return rows ? removeTableRow(el, from) : removeTableColumn(el, from);
  return rows ? moveTableRow(el, from, to) : moveTableColumn(el, from, to);
}

const WORDS = ['', '', 'yes', 'no', 'x', '1', '2', '3', '4', '5'];

type Tally = { checks: number; wrong: string[]; lost: string[]; toldWrongly: string[] };

function play(seed: number, steps: number, tally: Tally): void {
  const rand = seededRandom(seed);
  const upTo = (n: number) => Math.floor(rand() * n);
  const pick = <T>(list: readonly T[]): T => list[upTo(list.length)]!;
  const words =
    rand() < 0.5
      ? WORDS
      : pick([
          ['yes', 'no'],
          ['', 'x'],
          ['1', '2', '3', '4', '5'],
        ]);
  let lastId = 0;
  const ids = (n: number) => Array.from({ length: n }, () => ++lastId);
  const start: Model = {
    rows: ids(1 + upTo(4)),
    cols: ids(1 + upTo(4)),
    cells: new Map(),
    sizes: new Map(),
  };
  if (rand() < 0.4)
    for (const r of start.rows)
      for (const c of start.cols) start.cells.set(key(r, c), { text: pick(words), look: null });

  const draw = (m: Model): Edit | null => {
    const roll = upTo(20);
    const [r, c] = [pick(m.rows), pick(m.cols)];
    if (roll < 11) {
      const text = pick(words);
      return text === cellAt(m, r, c).text ? null : { kind: 'text', r, c, text };
    }
    if (roll === 11) {
      const look = pick([null, { bold: true } as const, { bg: 'red' }]);
      return JSON.stringify(look) === JSON.stringify(cellAt(m, r, c).look)
        ? null
        : { kind: 'look', r, c, look };
    }
    if (roll === 12) {
      const [id, size] = [pick([r, c]), pick([40, 60, 80])];
      return m.sizes.get(id) === size ? null : { kind: 'size', id, size };
    }
    const axis = pick(['rows', 'cols'] as const);
    const order = [...m[axis]];
    if (roll < 15) {
      if (order.length > 5) return null;
      const id = ++lastId;
      order.splice(upTo(order.length + 1), 0, id);
      return { kind: 'add', axis, id, order };
    }
    if (order.length < 2) return null;
    const [id] = order.splice(upTo(order.length), 1) as [number];
    if (roll < 17) return { kind: 'remove', axis, id, order };
    order.splice(upTo(order.length + 1), 0, id);
    return String(order) === String(m[axis]) ? null : { kind: 'move', axis, id, order };
  };

  const el: El = { id: 'a', type: 'table', ...structuredClone(gridOf(start)) } as unknown as El;
  const first: Tab[] = [{ id: 't', elements: [el] }];
  let h: H = { past: [], present: first, future: [] };
  let model = start;
  // Each step beside its exact snapshot: the edits made in it, and how many of theirs had come by then.
  type Entry = { model: Model; edits: Edit[]; since: number };
  const past: Entry[] = [];
  let future: Entry[] = [];
  let takenWhole = false;
  const theirs: Edit[] = [];
  // What they wrote that nobody has changed or removed since.
  const written = new Map<string, string>();
  const log: string[] = [];
  const now = () => h.present[0]!.elements[0]!;
  const put = (next: El): Tab[] => [{ id: 't', elements: [next] }];
  const forget = (e: Edit) => {
    if (e.kind === 'text') written.delete(key(e.r, e.c));
    if (e.kind === 'remove')
      for (const k of written.keys()) if (k.split(':').includes(`${e.id}`)) written.delete(k);
  };
  const failed = (list: string[]) =>
    list.push(
      `seed ${seed}\n${log.join('\n')}\ngot  ${JSON.stringify(shown(now()))}\nwant ${JSON.stringify(gridOf(model))}`,
    );
  const same = (got: El, want: Model) =>
    JSON.stringify(shown(got)) === JSON.stringify(gridOf(want));

  for (let n = 0; n < steps; n++) {
    const roll = rand();
    if (roll < 0.33) {
      // Mine: one edit a step, or several in one step, as a gesture makes them.
      const edits: Edit[] = [];
      const was = model;
      for (let k = rand() < 0.15 ? 3 : 1; k > 0; k--) {
        const e = draw(model);
        if (!e) continue;
        const next = put(onTable(now(), e, model));
        if (edits.length === 0) h = { ...h, ...stacksAfterStep(h, LIMIT, next), present: next };
        else h = withPresent(h, next);
        model = edited(model, e);
        edits.push(e);
        forget(e);
      }
      if (edits.length === 0) continue;
      past.push({ model: was, edits, since: theirs.length });
      future = [];
      log.push(`mine ${JSON.stringify(edits)}`);
    } else if (roll < 0.66) {
      const drawn = draw(model);
      if (!drawn) continue;
      const left = edited(model, drawn);
      const wire = { ...now(), ...structuredClone(gridOf(left)) } as unknown as El;
      const read = tableChange(structuredClone(gridOf(model)), structuredClone(gridOf(left)));
      // Two blank rows swapped: nothing to send.
      if (!read) continue;
      const [e, after] = asRead(model, drawn, left, read.match, ++lastId);
      h = withRemoteOp(h, (rand() < 0.1 ? remoteTab : remoteEl)(wire, h.present));
      model = after;
      for (const entry of [...past, ...future]) {
        entry.model = taken(entry.model, e, after);
        // Nothing of the two together was left, so the table is as they left it, with rows or columns this step never
        // had: from then on a step can say again that one of them stays.
        takenWhole ||= entry.model === after;
      }
      theirs.push(e);
      forget(e);
      if (e.kind === 'text' && e.text !== '') written.set(key(e.r, e.c), e.text);
      log.push(`theirs ${JSON.stringify(e)}`);
    } else {
      const undo = roll < 0.86;
      const entry = undo ? past.pop() : future.shift();
      if (!entry) continue;
      const { snapshot, stacks } = undo ? stepBack(h, LIMIT, true) : stepForward(h, LIMIT);
      (undo ? future : past)[undo ? 'unshift' : 'push']({ ...entry, model });
      h = { ...h, ...stacks, present: snapshot };
      model = entry.model;
      log.push(undo ? 'undo' : 'redo');
      tally.checks++;
      if (!same(now(), model)) return void failed(tally.wrong);
      for (const [k, text] of written) {
        const [r, c] = k.split(':').map(Number) as [number, number];
        if (now().cells[model.rows.indexOf(r)]?.[model.cols.indexOf(c)] !== text)
          return void failed(tally.lost);
      }
      const touched =
        takenWhole || theirs.slice(entry.since).some((b) => entry.edits.some((a) => touches(b, a)));
      if (h.leftAsIs && !touched) return void failed(tally.toldWrongly);
    }
  }
  for (const [side, entries] of [
    ['past', past],
    ['future', future],
  ] as const)
    entries.forEach((entry, i) => {
      if (!same(rebasedSnapshot(h, side, i)[0]!.elements[0]!, entry.model)) failed(tally.wrong);
    });
}

describe('undo and redo in a table two people edit', () => {
  // By hand, 8,000 histories are some 65,000 checks.
  const HISTORIES = 1_200;

  it('are exact over whole histories of repeated words, lose nothing theirs, and say so only when they changed it', () => {
    const tally: Tally = { checks: 0, wrong: [], lost: [], toldWrongly: [] };
    for (let seed = 1; seed <= HISTORIES; seed++) play(seed, 40, tally);
    const { checks, ...bad } = tally;
    const count = Object.fromEntries(Object.entries(bad).map(([k, v]) => [k, v.length]));
    const shortest = Object.values(bad)
      .flat()
      .sort((a, b) => a.length - b.length)[0];
    expect(count, shortest).toEqual({ wrong: 0, lost: 0, toldWrongly: 0 });
    expect(checks).toBeGreaterThan(HISTORIES * 5);
  });
});
