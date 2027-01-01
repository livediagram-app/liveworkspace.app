import { onEditLeft, watchRoom, type Side } from '@liveworkspace/workbench/lib/away-edits';
import { createOwnWrites, type OwnWrites } from '@liveworkspace/workbench/lib/own-writes';
import { sameJsonValue } from '@liveworkspace/model-core/same-json-value';
import { seededRandom } from '@liveworkspace/model-core/seeded-random';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound, TestElement, TestTab } from './bindings';

// Two people on one tab, the room between them and the store under both, and nobody's words lost
// (liveworkspace/docs/specs/011-workbench/two-people-one-element.md): typing at the same moment, and working while
// disconnected. Each person is the product's own receiver, save and rebase; the store refuses a save made over an older
// copy, as the api does.

type Tabs = TestTab[];
type Op = { kind: string };
type Prepared = { ops: readonly Op[]; release: (() => void) | null };

export type KeepWordsBindings = {
  /** The product's receiver, as its room hands it a peer's op. */
  receive: (op: never, options: never) => void;
  prepareTabSave: Bound<[before: never, tab: never, writes: OwnWrites], Prepared>;
  rebaseLocalEdits: Bound<[fetched: never, screen: never, baseline: never, side?: Side], object>;
  createRemoteOpJournal: () => object;
  openSaveWindow: Bound<[journal: never], number>;
  closeSaveWindow: Bound<[journal: never], void>;
  baselineAfterSave: Bound<
    [journal: never, mark: number, tabs: never, name: string],
    { tabs: object }
  >;
};

const T = 't1';
const copy = <V>(v: V): V => JSON.parse(JSON.stringify(v)) as V;
const table = (rows: string[][]): TestElement => ({
  id: 'table',
  type: 'table',
  x: 0,
  y: 0,
  width: 300,
  height: 200,
  cells: rows,
});
const box = (id: string, more: object = {}): TestElement => ({
  id,
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 60,
  label: id,
  ...more,
});
const BLANK = () => [
  ['r1', '', ''],
  ['r2', '', ''],
  ['r3', '', ''],
];

export function describeKeepWords(b: KeepWordsBindings): void {
  function together(...start: TestElement[]) {
    const store = { tab: { id: T, name: 'Shared', elements: start } as TestTab, rev: 1 };
    const people: Person[] = [];

    class Person {
      screen: Tabs = [store.tab];
      readonly saved = { current: [store.tab] as Tabs };
      rev = 1;
      gone = false;
      readonly inbox: (() => void)[] = [];
      private readonly journal = { current: b.createRemoteOpJournal() };
      private readonly writes = createOwnWrites();
      private going: { tab: TestTab; mark: number; prepared: Prepared } | null = null;

      get tab() {
        return this.screen[0]!;
      }
      el(id: string) {
        return this.tab.elements.find((e) => e.id === id);
      }
      get cells() {
        return this.el('table')!.cells as string[][];
      }
      change(map: (els: TestElement[]) => TestElement[]) {
        this.screen = this.screen.map((t) => ({ ...t, elements: map(t.elements) }));
      }
      set(id: string, fields: object) {
        this.change((els) => els.map((e) => (e.id === id ? { ...e, ...fields } : e)));
      }
      type(r: number, c: number, text: string) {
        this.set('table', {
          cells: this.cells.map((row, i) => row.map((t, j) => (i === r && j === c ? text : t))),
        });
      }
      // What this editor does between its drop and its catch-up is done as its room client has it.
      private asHere<V>(run: () => V): V {
        const room = watchRoom();
        room.joined();
        if (this.gone) room.dropped();
        try {
          return run();
        } finally {
          room.leave();
        }
      }
      // An op that came as a save went out, or since, may have been written over in the store: the tab is written again.
      private again = false;
      private saves = 0;
      receive(op: Op) {
        this.again ||= this.saves > 0;
        this.asHere(() =>
          b.receive(
            copy(op) as never,
            this.options(() => {}),
          ),
        );
      }
      options(receiveTabSaved: (tab: TestTab) => void): never {
        return {
          markSeen: () => {},
          markTabLoaded: () => {},
          countAppliedOp: () => {},
          receiveTabSaved,
          loadedTabIdsRef: { current: new Set([T]) },
          ownWrites: this.writes,
          saveBaseline: { tabs: this.saved, name: { current: 'Shared' }, journal: this.journal },
          applyRemoteOp: (apply: (tabs: Tabs) => Tabs) => {
            this.screen = apply(this.screen);
          },
        } as never;
      }
      hear(most = Infinity) {
        if (this.gone) return;
        for (const next of this.inbox.splice(0, most)) next();
      }
      cut() {
        this.gone = true;
      }
      // Back: the catch-up first, still as someone who was away, then live.
      back() {
        for (const next of this.inbox.splice(0)) next();
        this.gone = false;
      }
      startSave() {
        if (this.going || (!this.again && sameJsonValue(this.tab, this.saved.current[0]))) return;
        this.again = false;
        this.saves++;
        this.going = {
          tab: this.tab,
          mark: b.openSaveWindow(this.journal.current as never),
          prepared: b.prepareTabSave(
            this.saved.current[0] as never,
            this.tab as never,
            this.writes,
          ),
        };
      }
      // The save reaching the store. The room hears of it only after, in order with everyone else's.
      endSave() {
        const { going } = this;
        if (!going || (this.gone && !this.reachable)) return;
        this.going = null;
        const { ops, release } = going.prepared;
        if (this.rev < store.rev) {
          b.closeSaveWindow(this.journal.current as never);
          release?.();
          this.readAgain();
          return;
        }
        Object.assign(store, { tab: copy(going.tab), rev: store.rev + 1 });
        const rev = store.rev;
        this.rev = rev;
        this.saved.current = b.baselineAfterSave(
          this.journal.current as never,
          going.mark,
          [going.tab] as never,
          'Shared',
        ).tabs as Tabs;
        b.closeSaveWindow(this.journal.current as never);
        const stored = store.tab;
        for (const p of people) {
          if (p === this) {
            p.inbox.push(() => release?.());
            continue;
          }
          for (const op of ops) p.inbox.push(() => p.receive(op));
          p.inbox.push(() => {
            b.receive(
              { kind: 'tab-saved', tabId: T, rev, digest: '' } as never,
              p.options((tab) => {
                if (sameJsonValue(tab, stored)) p.rev = Math.max(p.rev, rev);
              }),
            );
          });
        }
      }
      // Whether the api answers though the room has not caught up yet, as it can just after a reconnect.
      reachable = false;
      readAgain() {
        const fetched = copy(store.tab);
        this.asHere(() => {
          this.screen = [
            b.rebaseLocalEdits(
              fetched as never,
              this.tab as never,
              this.saved.current[0] as never,
              { keep: this.gone ? 'theirs' : 'mine', leave: () => {} },
            ) as TestTab,
          ];
        });
        this.saved.current = [fetched];
        this.rev = store.rev;
      }
      save() {
        this.startSave();
        this.endSave();
      }
    }
    const a = new Person();
    const c = new Person();
    people.push(a, c);
    const settle = () => {
      for (let i = 0; i < 40; i++) {
        for (const p of people) p.hear();
        for (const p of people) p.save();
      }
      expect(a.tab.elements).toEqual(c.tab.elements);
      expect(store.tab.elements).toEqual(a.tab.elements);
    };
    return { a, c, store, settle };
  }

  describe('two people typing in one table at the same moment', () => {
    it('keeps both cells when one arrives before the other is saved', () => {
      const { a, c, settle } = together(table(BLANK()));
      a.type(0, 1, 'a');
      c.type(1, 2, 'c');
      a.save();
      c.hear();
      expect(c.cells).toEqual([
        ['r1', 'a', ''],
        ['r2', '', 'c'],
        ['r3', '', ''],
      ]);
      settle();
      expect(a.cells).toEqual(c.cells);
    });

    it('keeps both when one arrives while the other is being saved, whichever the store takes', () => {
      for (const first of ['a', 'c'] as const) {
        const t = together(table(BLANK()));
        t.a.type(0, 1, 'a');
        t.c.type(1, 2, 'c');
        t.a.startSave();
        t.c.startSave();
        t[first].endSave();
        t[first === 'a' ? 'c' : 'a'].hear();
        t.a.endSave();
        t.c.endSave();
        t.settle();
        expect(t.a.cells.slice(0, 2)).toEqual([
          ['r1', 'a', ''],
          ['r2', '', 'c'],
        ]);
      }
    });

    it('ends on the later one of the same cell, for both', () => {
      const { a, c, settle } = together(table(BLANK()));
      a.type(0, 1, 'first');
      c.type(0, 1, 'later');
      a.save();
      settle();
      expect(a.cells[0]).toEqual(['r1', 'later', '']);
    });

    it('keeps a move and a name of one shape', () => {
      const { a, c, settle } = together(box('one'));
      a.set('one', { x: 40 });
      c.set('one', { label: 'named' });
      a.save();
      c.hear();
      settle();
      expect(a.el('one')).toEqual(box('one', { x: 40, label: 'named' }));
    });
  });

  describe('work done while disconnected', () => {
    const left = vi.fn();
    let stop = () => {};
    // Each test long after the last: the notice is said once for what gives way together.
    let hour = 0;
    beforeEach(() => {
      vi.useFakeTimers({ now: ++hour * 3_600_000 });
      left.mockClear();
      stop = onEditLeft(left);
    });
    afterEach(() => {
      stop();
      vi.runAllTimers();
      vi.useRealTimers();
    });
    const told = () => {
      vi.advanceTimersByTime(10);
      return left.mock.calls.length > 0;
    };
    const all = () => together(table(BLANK()), box('words'), box('moved'), box('theirs'));

    it('stays beside what the other did: a cell, words, a move and a new shape', () => {
      const { a, c, settle } = all();
      c.cut();
      c.type(1, 1, 'offline');
      c.set('words', { label: 'offline' });
      c.set('moved', { x: 70 });
      c.change((els) => [...els, box('new')]);
      a.type(2, 0, 'meanwhile');
      a.set('moved', { label: 'renamed' });
      a.set('theirs', { x: 9 });
      a.save();
      c.back();
      expect(told()).toBe(false);
      settle();
      expect(a.cells).toEqual([
        ['r1', '', ''],
        ['r2', 'offline', ''],
        ['meanwhile', '', ''],
      ]);
      expect([a.el('words')!.label, a.el('new')]).toEqual(['offline', box('new')]);
      expect(a.el('moved')).toEqual(box('moved', { x: 70, label: 'renamed' }));
      expect(a.el('theirs')!.x).toBe(9);
    });

    it('gives way where the other changed the same cell, and says so', () => {
      const { a, c, settle } = all();
      c.cut();
      c.type(1, 1, 'offline');
      c.type(1, 2, 'kept');
      a.type(1, 1, 'meanwhile');
      a.save();
      c.back();
      expect(told()).toBe(true);
      settle();
      expect(a.cells[1]).toEqual(['r2', 'meanwhile', 'kept']);
    });

    it('says so too when the other deleted what was changed here', () => {
      const { a, c, settle } = all();
      c.cut();
      c.set('words', { label: 'offline' });
      a.change((els) => els.filter((e) => e.id !== 'words'));
      a.save();
      c.back();
      expect(told()).toBe(true);
      settle();
      expect(c.el('words')).toBeUndefined();
    });

    it('brings back what was deleted here and the other changed', () => {
      const { a, c, settle } = all();
      c.cut();
      c.change((els) => els.filter((e) => e.id !== 'words'));
      a.set('words', { label: 'meanwhile' });
      a.save();
      c.back();
      expect(told()).toBe(true);
      settle();
      expect(c.el('words')!.label).toBe('meanwhile');
    });

    it('is the same when its save is going out as the catch-up arrives', () => {
      const { a, c, settle } = all();
      c.cut();
      c.type(1, 1, 'offline');
      c.type(0, 2, 'kept');
      a.type(1, 1, 'meanwhile');
      a.save();
      c.startSave();
      c.back();
      settle();
      expect(a.cells.slice(0, 2)).toEqual([
        ['r1', '', 'kept'],
        ['r2', 'meanwhile', ''],
      ]);
    });

    it('is the same when the tab is read again before the catch-up', () => {
      const { a, c, settle } = all();
      c.cut();
      c.type(1, 1, 'offline');
      c.type(0, 2, 'kept');
      a.type(1, 1, 'meanwhile');
      a.type(2, 2, 'more');
      a.save();
      c.reachable = true;
      c.save();
      c.back();
      settle();
      expect(a.cells).toEqual([
        ['r1', '', 'kept'],
        ['r2', 'meanwhile', ''],
        ['r3', '', 'more'],
      ]);
    });
  });

  it('never loses a word of either, whatever arrives when', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const random = seededRandom(seed);
      const pick = (n: number) => Math.floor(random() * n);
      const { a, c, settle } = together(table(BLANK()), box('a'), box('c'));
      const wrote = new Map<string, string>();
      for (let step = 0; step < 40; step++) {
        const [me, name] = pick(2) ? ([a, 'a'] as const) : ([c, 'c'] as const);
        const doing = pick(10);
        if (doing < 4) {
          // Each in a column of their own, so neither ever writes over the other.
          const [r, col] = [pick(3), name === 'a' ? 1 : 2];
          const word = `${name}${step}`;
          const at = me.cells.findIndex((row) => row[0] === `r${r + 1}`);
          me.type(at, col, word);
          wrote.set(`r${r + 1}:${col}`, word);
        } else if (doing === 4) me.set(name, { x: step });
        else if (doing === 5 && name === 'a') {
          const at = pick(a.cells.length + 1);
          a.set('table', { cells: a.cells.toSpliced(at, 0, [`n${step}`, '', '']) });
        } else if (doing === 6) me.startSave();
        else if (doing === 7) me.endSave();
        else if (doing === 8) me.hear(1 + pick(3));
        else if (me.gone) me.back();
        else if (pick(3) === 0) me.cut();
      }
      for (const p of [a, c]) if (p.gone) p.back();
      settle();
      for (const [key, word] of wrote) {
        const [row, col] = key.split(':');
        // A row may stand twice where a tab was read again well ahead of the room: no word is gone for it.
        const held = a.cells.filter((r) => r[0] === row).map((r) => r[Number(col)]);
        expect(held, `seed ${seed}, ${key}`).toContain(word);
      }
    }
  });

  it('keeps an element added here when an op names it before its save has landed', () => {
    const { a } = together(table([['a', '', '']]));
    const made = { ...table([['mine', '', '']]), id: 'new' } as TestElement;
    a.change((els) => [...els, made]);
    a.startSave();
    const other = { ...made, cells: [['theirs', '', '']] };
    a.receive({ kind: 'el', tabId: T, op: { kind: 'update', element: other } } as Op);
    expect(a.el('new')!.cells).toEqual([['mine', '', '']]);
  });

  it('costs little when an edit arrives in a table of 200 cells with one typed here', () => {
    const cells = Array.from({ length: 20 }, (_, r) =>
      Array.from({ length: 10 }, (_, c) => `cell ${r} ${c}`),
    );
    const { c } = together(table(cells));
    c.type(3, 3, 'mine');
    let n = 0;
    const ms = cpuLeastMsOf(() => {
      const theirs = cells.map((row, r) => (r === 9 ? [`t${n++}`, ...row.slice(1)] : row));
      c.receive({ kind: 'el', tabId: T, op: { kind: 'update', element: table(theirs) } } as Op);
    });
    expect(c.cells[3]![3]).toBe('mine');
    expect(ms).toBeLessThan(cpuBudgetMs(3));
  });
}
