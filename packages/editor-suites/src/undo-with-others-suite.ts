import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { diffToElementOps } from '@liveworkspace/element-model/element-ops';
import type { Bound, TestTab } from './bindings';

// Two people on one tab, each with the product's own undo history and save baseline, and the room between them
// (liveworkspace/docs/specs/011-workbench/undo-with-others.md): undo and redo take back a person's own edits after the
// other has edited the same element, and never the other's.

type El = { id: string; type: string } & Record<string, unknown>;
type Tabs = TestTab[];
type Apply = (tabs: Tabs) => Tabs;
type History = {
  past: Tabs[];
  present: Tabs;
  future: Tabs[];
  leftAsIs?: object;
};

// A product's own types for its tabs and ops are its own: the suite hands it plain ones.
type Step = Bound<[h: never], object>;
type StepWith = Bound<[h: never, apply: never], object>;
type Logged = Bound<[op: never, base: never], object>;
export type UndoWithOthersBindings = {
  historyCommit: StepWith;
  historyTick: StepWith;
  historyApplyRemoteOp: StepWith;
  historyMarkCheckpoint: Step;
  historyCancel: Step;
  historyUndo: Step;
  historyRedo: Step;
  remoteRoomOp: Logged;
  remoteTabOp: Logged;
  applyRoomOpToTabs: Bound<[tabs: never, op: never], unknown>;
};

const T = 't1';
const table = (cells: string[][], more: object = {}): El => ({
  id: 'a',
  type: 'table',
  x: 0,
  y: 0,
  width: 300,
  height: 200,
  cells,
  ...more,
});
const box = (more: object = {}): El => ({
  id: 'a',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 60,
  ...more,
});

export function describeUndoWithOthers(b: UndoWithOthersBindings): void {
  function room(...start: El[]) {
    const everyone: { receive: (op: object, whole?: boolean) => void }[] = [];
    function person() {
      const first: Tabs = [{ id: T, name: 'Shared', elements: start }];
      let h = { past: [], present: first, future: [] } as History;
      let saved = first;
      const on = (map: (els: El[]) => El[]): Apply => {
        return (tabs) => tabs.map((t) => ({ ...t, elements: map(t.elements) }));
      };
      const els = () => h.present[0]!.elements as unknown as El[];
      const me = {
        els,
        el: (id = 'a') => els().find((e) => e.id === id),
        cells: () => els().find((e) => e.id === 'a')!.cells,
        left: () => h.leftAsIs !== undefined,
        // Edits without saving, then sends what the last save did not have, as the autosave does.
        edit: (map: (els: El[]) => El[]) =>
          void (h = b.historyCommit(h as never, on(map) as never) as History),
        set: (fields: object, id = 'a') =>
          me.change((list) => list.map((e) => (e.id === id ? { ...e, ...fields } : e))),
        change: (map: (els: El[]) => El[]) => {
          me.edit(map);
          me.save();
        },
        type: (r: number, c: number, text: string) =>
          me.change((list) =>
            list.map((e) =>
              e.id !== 'a'
                ? e
                : {
                    ...e,
                    cells: (e.cells as string[][]).map((row, i) =>
                      row.map((t, j) => (i === r && j === c ? text : t)),
                    ),
                  },
            ),
          ),
        drag: (x: number) => {
          h = b.historyMarkCheckpoint(h as never) as History;
          h = b.historyTick(h as never, on((l) => l.map((e) => ({ ...e, x }))) as never) as History;
        },
        cancel: () => void (h = b.historyCancel(h as never) as History),
        undo: () => {
          h = b.historyUndo(h as never) as History;
          me.save();
        },
        // What an undo pressed now would leave, without taking it.
        undone: () => b.historyUndo(h as never),
        redo: () => {
          h = b.historyRedo(h as never) as History;
          me.save();
        },
        receive: (op: object, whole = false) => {
          const wire = JSON.parse(JSON.stringify(op)) as object;
          const logged = whole
            ? b.remoteTabOp(wire as never, saved as never)
            : b.remoteRoomOp(wire as never, saved as never);
          h = b.historyApplyRemoteOp(h as never, logged as never) as History;
          saved = b.applyRoomOpToTabs(saved as never, wire as never) as Tabs;
        },
        others: () => everyone.filter((p) => p !== me),
        save: () => {
          const ops = diffToElementOps(saved[0]!.elements as never, els() as never);
          saved = h.present;
          for (const op of ops)
            for (const p of me.others()) p.receive({ kind: 'el', tabId: T, op });
        },
        saveWhole: () => {
          saved = h.present;
          for (const p of me.others())
            p.receive({ kind: 'tab', tabId: T, tab: h.present[0]! }, true);
        },
      };
      everyone.push(me);
      return me;
    }
    return [person(), person()] as const;
  }

  describe('a table two people edit', () => {
    const grid = () => [
      ['h1', 'h2'],
      ['', ''],
      ['', ''],
    ];

    it('undo takes back my cell, keeps theirs, and redo brings mine back', () => {
      const [me, peer] = room(table(grid()));
      me.type(1, 0, 'mine');
      peer.type(2, 1, 'theirs');
      me.undo();
      const undone = [
        ['h1', 'h2'],
        ['', ''],
        ['', 'theirs'],
      ];
      expect(me.cells()).toEqual(undone);
      expect(peer.cells()).toEqual(undone);
      expect(me.left()).toBe(false);
      me.redo();
      const redone = [
        ['h1', 'h2'],
        ['mine', ''],
        ['', 'theirs'],
      ];
      expect(me.cells()).toEqual(redone);
      expect(peer.cells()).toEqual(redone);
      expect(me.left()).toBe(false);
    });

    it('leaves the same cell as they wrote it, says so, and redo leaves it too', () => {
      const [me, peer] = room(table(grid()));
      me.type(1, 0, 'mine');
      peer.type(1, 0, 'theirs');
      me.undo();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['theirs', ''],
        ['', ''],
      ]);
      expect(me.left()).toBe(true);
      me.redo();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['theirs', ''],
        ['', ''],
      ]);
      expect(me.left()).toBe(false);
    });

    it('takes back several edits in turn, telling only of the one they changed', () => {
      const [me, peer] = room(table(grid()));
      me.type(1, 0, 'one');
      me.type(1, 1, 'two');
      me.type(2, 0, 'three');
      peer.type(1, 1, 'theirs');
      me.undo();
      expect([me.cells(), me.left()]).toEqual([
        [
          ['h1', 'h2'],
          ['one', 'theirs'],
          ['', ''],
        ],
        false,
      ]);
      me.undo();
      expect([me.cells(), me.left()]).toEqual([
        [
          ['h1', 'h2'],
          ['one', 'theirs'],
          ['', ''],
        ],
        true,
      ]);
      me.undo();
      expect([me.cells(), me.left()]).toEqual([
        [
          ['h1', 'h2'],
          ['', 'theirs'],
          ['', ''],
        ],
        false,
      ]);
      me.redo();
      me.redo();
      me.redo();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['one', 'theirs'],
        ['three', ''],
      ]);
    });

    it('takes back a row I added after they wrote elsewhere, and brings back one I removed', () => {
      const [me, peer] = room(table(grid()));
      me.set({ cells: [...grid(), ['', '']] });
      peer.type(1, 1, 'theirs');
      me.undo();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['', 'theirs'],
        ['', ''],
      ]);
      me.redo();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['', 'theirs'],
        ['', ''],
        ['', ''],
      ]);

      const [a, c] = room(table([['h'], ['x'], ['y']]));
      a.set({ cells: [['h'], ['y']] });
      c.type(1, 0, 'Y');
      a.undo();
      expect(a.cells()).toEqual([['h'], ['x'], ['Y']]);
      expect(c.cells()).toEqual(a.cells());
    });

    it('keeps the row I added once they wrote in it, and says so', () => {
      const [me, peer] = room(table(grid()));
      me.set({ cells: [...grid(), ['', '']] });
      peer.type(3, 0, 'theirs');
      me.undo();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['', ''],
        ['', ''],
        ['theirs', ''],
      ]);
      expect(me.left()).toBe(true);
    });

    it('takes back my cell and keeps the rows and columns they added or removed', () => {
      const [me, peer] = room(
        table([
          ['h1', 'h2'],
          ['p', ''],
          ['q', ''],
        ]),
      );
      me.type(1, 1, 'mine');
      peer.set({
        cells: [
          ['h1', 'new', 'h2'],
          ['p', '', 'mine'],
          ['r', '', ''],
          ['q', '', ''],
        ],
      });
      me.undo();
      expect(me.cells()).toEqual([
        ['h1', 'new', 'h2'],
        ['p', '', ''],
        ['r', '', ''],
        ['q', '', ''],
      ]);

      const [a, c] = room(table([['h'], ['p'], ['q']]));
      a.type(2, 0, 'Q');
      c.set({ cells: [['h'], ['Q']] });
      a.undo();
      expect(a.cells()).toEqual([['h'], ['q']]);
    });

    it('takes back a column I added or removed', () => {
      const [me, peer] = room(
        table([
          ['h1', 'h2'],
          ['p', 'q'],
        ]),
      );
      me.set({
        cells: [
          ['h1', 'h2', ''],
          ['p', 'q', ''],
        ],
      });
      peer.type(1, 0, 'P');
      me.undo();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['P', 'q'],
      ]);
      me.set({ cells: [['h2'], ['q']] });
      peer.type(1, 0, 'Q');
      me.undo();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['P', 'Q'],
      ]);
    });

    it('takes back a resize of a row or a column after they typed', () => {
      const [me, peer] = room(table(grid()));
      me.set({ colWidths: [90, null] });
      me.set({ rowHeights: [null, 50, null] });
      peer.type(1, 1, 'theirs');
      me.undo();
      expect(me.el()!.rowHeights ?? null).toBeNull();
      expect(me.el()!.colWidths).toEqual([90, null]);
      me.undo();
      expect(me.el()!.colWidths ?? null).toBeNull();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['', 'theirs'],
        ['', ''],
      ]);
    });

    it("keeps a cell's own look apart from the next one's", () => {
      const none = [
        [null, null],
        [null, null],
        [null, null],
      ];
      const [me, peer] = room(table(grid(), { cellStyles: none }));
      me.set({
        cellStyles: [
          [{ bold: true }, null],
          [null, null],
          [null, null],
        ],
      });
      peer.set({
        cellStyles: [
          [{ bold: true }, null],
          [null, { italic: true }],
          [null, null],
        ],
      });
      me.undo();
      expect(me.el()!.cellStyles).toEqual([
        [null, null],
        [null, { italic: true }],
        [null, null],
      ]);
    });

    it('takes back my words one at a time and never theirs, in an empty table of the same few words', () => {
      const [me, peer] = room(table(Array.from({ length: 3 }, () => ['', '', ''])));
      me.type(2, 0, 'no');
      peer.type(2, 2, 'yes');
      me.type(1, 0, 'yes');
      peer.type(1, 2, 'no');
      const rows = (...of: string[]) => of.map((r) => r.split('|'));
      const after = [
        rows('||', 'yes||no', 'no||yes'),
        rows('||', '||no', 'no||yes'),
        rows('||', '||no', '||yes'),
      ];
      expect(me.cells()).toEqual(after[0]);
      for (const [press, want] of [
        [me.undo, after[1]],
        [me.undo, after[2]],
        [me.redo, after[1]],
        [me.redo, after[0]],
      ] as const) {
        press();
        expect(me.cells()).toEqual(want);
        expect(peer.cells()).toEqual(want);
        expect(me.left()).toBe(false);
      }
    });

    it('keeps their cell when it came in a whole tab', () => {
      const [me, peer] = room(table(grid()));
      me.type(1, 0, 'mine');
      peer.edit((l) =>
        l.map((e) => ({
          ...e,
          cells: [
            ['h1', 'h2'],
            ['mine', ''],
            ['', 'theirs'],
          ],
        })),
      );
      peer.saveWhole();
      me.undo();
      expect(me.cells()).toEqual([
        ['h1', 'h2'],
        ['', ''],
        ['', 'theirs'],
      ]);
      expect(peer.cells()).toEqual(me.cells());
    });
  });

  describe('any element two people edit', () => {
    it('takes back a move after they recoloured it, and a colour after they moved it', () => {
      const [me, peer] = room(box());
      me.set({ x: 50, y: 40 });
      peer.set({ fillColor: '#ff0000' });
      me.undo();
      expect(me.el()).toMatchObject({ x: 0, y: 0, fillColor: '#ff0000' });
      me.redo();
      expect(me.el()).toMatchObject({ x: 50, y: 40, fillColor: '#ff0000' });
      me.set({ strokeColor: '#00ff00' });
      peer.set({ x: 70 });
      me.undo();
      expect(me.el()).toMatchObject({ x: 70, y: 40 });
      expect(me.el()!.strokeColor).toBeUndefined();
      expect(peer.el()).toEqual(me.el());
    });

    it('leaves the same field as they set it and says so', () => {
      const [me, peer] = room(box({ label: 'start' }));
      me.set({ label: 'mine' });
      peer.set({ label: 'theirs' });
      me.undo();
      expect(me.el()!.label).toBe('theirs');
      expect(me.left()).toBe(true);
    });

    it('never tears a position from its size', () => {
      const [me, peer] = room(box());
      me.set({ x: -50, width: 150 });
      peer.set({ x: 20, y: 30 });
      me.undo();
      expect(me.el()).toMatchObject({ x: 20, y: 30, width: 150, height: 60 });
      expect(me.left()).toBe(true);
    });

    it('leaves an element they deleted deleted', () => {
      const [me, peer] = room(box(), { ...box(), id: 'b' });
      me.set({ x: 50 });
      peer.change((l) => l.filter((e) => e.id !== 'a'));
      me.undo();
      expect(me.els().map((e) => e.id)).toEqual(['b']);
    });

    it('brings back an element I deleted, with what they did to the others', () => {
      const [me, peer] = room(box(), { ...box(), id: 'b' });
      me.change((l) => l.filter((e) => e.id !== 'a'));
      peer.set({ x: 9 }, 'b');
      me.undo();
      expect(me.els().map((e) => [e.id, e.x])).toEqual([
        ['a', 0],
        ['b', 9],
      ]);
    });

    it('a cancelled drag goes back to where it was, with their change, and says nothing', () => {
      const [me, peer] = room(box());
      me.drag(80);
      peer.set({ fillColor: '#ff0000' });
      me.cancel();
      expect(me.el()).toMatchObject({ x: 0, fillColor: '#ff0000' });
      expect(me.left()).toBe(false);
    });

    it("keeps an agent's changeset and takes back mine", () => {
      const [me] = room(table([['', '']]), { ...box(), id: 'b' });
      me.type(0, 0, 'mine');
      me.set({ x: 40 }, 'b');
      const [a, other] = me.els();
      me.receive({
        kind: 'changeset',
        tabId: T,
        id: 'cs_0000000001',
        rev: 2,
        prevRev: null,
        author: { name: 'Webber', color: '#0ea5e9' },
        counts: { added: 0, changed: 3, removed: 0 },
        elementOps: [
          { kind: 'update', element: { ...a, cells: [['mine', 'agent']] } },
          { kind: 'update', element: { ...other, fillColor: '#ff0000' } },
          { kind: 'update', element: { ...other, fillColor: '#ff0000', label: 'agent' } },
        ],
      });
      me.undo();
      expect(me.el('b')).toMatchObject({ x: 0, fillColor: '#ff0000', label: 'agent' });
      expect(me.cells()).toEqual([['mine', 'agent']]);
      me.undo();
      expect(me.cells()).toEqual([['', 'agent']]);
    });

    it("keeps a Participant's change, sent as the fields it set", () => {
      const [me] = room(table([['', '']]));
      me.type(0, 0, 'mine');
      me.receive({
        kind: 'el',
        tabId: T,
        op: { kind: 'patch', id: 'a', set: { cells: [['mine', 'theirs']] } },
      });
      me.undo();
      expect(me.cells()).toEqual([['', 'theirs']]);
    });
  });

  describe('what it costs', () => {
    const OPS = 500;
    const wide = Array.from({ length: 50 }, (_, r) =>
      Array.from({ length: 20 }, (_, c) => `${r}:${c}`),
    );
    const many = Array.from({ length: 2_000 }, (_, i) => ({ ...box(), id: `e${i}` }));
    const peerOp = (k: number, cells: string[][]) => ({
      kind: 'el',
      tabId: T,
      op: {
        kind: 'update',
        element: table(
          cells.map((row, r) => row.map((t, c) => (r === k % 50 && c === 3 ? `p${k}` : t))),
        ),
      },
    });
    const ARRIVAL_MS = 3;
    // About five times what the worst case takes alone: each of the 500 matches every row and column again.
    const RESTORE_MS = 1_000;

    it(`takes a peer's edit of a 1,000-cell table inside ${ARRIVAL_MS} ms, and undoes under ${OPS} of them inside ${RESTORE_MS} ms`, () => {
      const [me] = room(...many, table(wide));
      me.set({ cells: [['mine', ...wide[0]!.slice(1)], ...wide.slice(1), wide[0]!.map(() => '')] });
      for (let k = 0; k < OPS - 5; k++) me.receive(peerOp(k, me.cells() as string[][]));
      const next = peerOp(7, me.cells() as string[][]);
      expect(cpuLeastMsOf(() => me.receive(next))).toBeLessThan(cpuBudgetMs(ARRIVAL_MS));
      expect(cpuLeastMsOf(() => void me.undone(), 3)).toBeLessThan(cpuBudgetMs(RESTORE_MS));
      me.undo();
      expect((me.cells() as string[][]).length).toBe(50);
      expect((me.cells() as string[][])[0]![0]).toBe('0:0');
    }, 60_000);
  });
}
