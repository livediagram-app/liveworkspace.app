import { describe, expect, it } from 'vitest';
import { seededRandom } from '@liveworkspace/model-core/seeded-random';
import {
  draftDiffers,
  draftOf,
  withDraftSaved,
  type ArticleBlock,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import type { RoomOp } from '@liveknowledge/api-schema';
import {
  historyApplyRemoteOp,
  historyCommit,
  historyRedo,
  historyUndo,
  type History,
} from '@/hooks/canvas/useDocumentHistory';
import { liftTabs, lowerTabs } from '@/lib/page-edit/lens';
import { rebaseLocalEdits } from './rebase-local-edits';
import { applyRoomOpToTabs, remoteRoomOp } from './room-op-apply';
import { tabBroadcastOps } from './tab-broadcast-ops';

// The first change of a page's draft undone after someone else wrote in it (docs/specs/030-knowledgebase/editing.md "Edit
// mode"): only the change goes. Two people through the real lens, history, ops and save baseline.

const para = (id: string, text: string): ArticleBlock => ({
  id,
  type: 'paragraph',
  runs: text ? [{ text }] : [],
});
const grid = (...rows: string[][]): ArticleBlock => ({
  id: 'grid',
  type: 'table',
  cols: [
    { id: 'c1', w: 0.5 },
    { id: 'c2', w: 0.5 },
  ],
  rows: rows.map(([id, ...cells]) => ({
    id: id!,
    cells: cells.map((t) => (t ? [{ text: t }] : [])),
  })),
});
const ROWS = [
  ['r1', 'Mon', 'Shop'],
  ['r2', 'Tue', 'Cook'],
];
const PAGE = {
  id: 't1',
  name: 'Page',
  elements: [],
  pages: [{ id: 'p', x: 0, y: 0, width: 800, height: 900, kind: 'article', flow: 'a' }],
  articles: { a: { blocks: [para('title', 'Title'), para('p1', 'words'), grid(...ROWS)] } },
} as unknown as Tab;

const textOf = (b: ArticleBlock): string =>
  b.type === 'table'
    ? b.rows.map((r) => r.cells.map((c) => c.map((x) => x.text).join('')).join('|')).join('/')
    : 'runs' in b
      ? b.runs.map((x) => x.text).join('')
      : b.type;

function two() {
  type Person = ReturnType<typeof person>;
  const everyone: Person[] = [];
  function person(name: string) {
    let h = { past: [], present: [PAGE], future: [] } as unknown as History;
    let saved: Tab[] = [PAGE];
    const writer = { by: name, now: () => 1 };
    const me = {
      tab: () => h.present[0]!,
      reads: () => (draftOf(me.tab())?.flow ?? me.tab().articles!.a!).blocks.map(textOf),
      // A change made in edit mode, through the lens every commit passes.
      edit: (map: (t: Tab) => Tab) => {
        h = historyCommit(h, (ts) => {
          const lifted = liftTabs(ts, 't1');
          return lowerTabs(ts, lifted, lifted.map(map), 't1', writer);
        });
      },
      write: (block: ArticleBlock) =>
        me.edit((t) => ({
          ...t,
          articles: {
            ...t.articles,
            a: { blocks: t.articles!.a!.blocks.map((b) => (b.id === block.id ? block : b)) },
          },
        })),
      save: () => {
        const ops = tabBroadcastOps(saved[0], h.present[0]!);
        saved = h.present;
        for (const p of everyone) if (p !== me) for (const op of ops) p.receive(op);
      },
      receive: (op: RoomOp) => {
        const wire = JSON.parse(JSON.stringify(op)) as RoomOp;
        h = historyApplyRemoteOp(h, remoteRoomOp(wire, saved));
        saved = applyRoomOpToTabs(saved, wire);
      },
      undo: () => void (h = historyUndo(h)),
      redo: () => void (h = historyRedo(h)),
      // The tab read again after a gap, as the history takes it.
      reread: (stored: Tab) => {
        const base = saved[0];
        h = historyApplyRemoteOp(h, (ts) => ts.map((t) => rebaseLocalEdits(stored, t, base)));
        saved = [stored];
      },
      stored: () => saved[0]!,
    };
    return me;
  }
  const pair = [person('A'), person('B')] as const;
  everyone.push(...pair);
  return pair;
}
const say = (p: ReturnType<typeof two>[number], map: (t: Tab) => Tab) => {
  p.edit(map);
  p.save();
};
const put = (p: ReturnType<typeof two>[number], block: ArticleBlock) => {
  p.write(block);
  p.save();
};

describe('undo of the change that made the draft', () => {
  const CHANGES: [string, (t: Tab) => Tab][] = [
    ['a table cell', (t) => withBlock(t, grid(['r1', 'Mon', 'mine'], ROWS[1]!))],
    ['a paragraph', (t) => withBlock(t, para('p1', 'mine'))],
    ['the title', (t) => withBlock(t, para('title', 'mine'))],
    ['a new row', (t) => withBlock(t, grid(...ROWS, ['r3', '', '']))],
    [
      'a new column',
      (t) => {
        const was = grid(...ROWS.map((row) => [...row, '']));
        return withBlock(t, {
          ...was,
          cols: ['c1', 'c2', 'c3'].map((id) => ({ id, w: 1 / 3 })),
        } as ArticleBlock);
      },
    ],
    [
      'a drawing',
      (t) => ({
        ...withBlock(t, para('p1', 'words')),
        elements: [{ id: 'd', type: 'shape', shape: 'square', x: 0, y: 0 } as unknown as Element],
      }),
    ],
  ];
  function withBlock(t: Tab, block: ArticleBlock): Tab {
    return {
      ...t,
      articles: {
        ...t.articles,
        a: { blocks: t.articles!.a!.blocks.map((b) => (b.id === block.id ? block : b)) },
      },
    };
  }
  // What the other types: a cell of the table as it then stands.
  const theirs = (p: ReturnType<typeof two>[number]) => {
    const now = draftOf(p.tab())!.flow.blocks.find((b) => b.id === 'grid')!;
    if (now.type !== 'table') return now;
    return {
      ...now,
      rows: now.rows.map((r) =>
        r.id === 'r2' ? { ...r, cells: [[{ text: 'theirs' }], ...r.cells.slice(1)] } : r,
      ),
    };
  };

  it.each(CHANGES)('takes back %s alone, and redo brings it back beside theirs', (_, change) => {
    const [a, b] = two();
    say(a, change);
    put(b, theirs(b));
    const both = a.reads();
    a.undo();
    a.save();
    const left = ['Title', 'words', 'Mon|Shop/theirs|Cook'];
    for (const p of [a, b]) {
      expect(p.reads()).toEqual(left);
      expect(p.tab().elements).toEqual([]);
    }
    expect(a.tab().articles!.a).toEqual(PAGE.articles!.a);
    // Save stores the draft as it now is.
    expect(withDraftSaved(b.tab()).articles!.a!.blocks.map(textOf)).toEqual(left);
    a.redo();
    a.save();
    for (const p of [a, b]) expect(p.reads()).toEqual(both);
  });

  it('leaves no draft with nobody else typing', () => {
    const [a, b] = two();
    say(a, CHANGES[0]![1]);
    a.undo();
    a.save();
    for (const p of [a, b]) {
      expect(p.tab()).toEqual(PAGE);
      expect(draftDiffers(p.tab())).toBe(false);
    }
  });

  it('keeps what they typed while the undo was not saved yet', () => {
    const [a, b] = two();
    say(a, CHANGES[0]![1]);
    a.undo();
    put(b, theirs(b));
    a.save();
    for (const p of [a, b]) expect(p.reads()).toEqual(['Title', 'words', 'Mon|Shop/theirs|Cook']);
  });

  it('keeps what they typed when it came in a tab read again', () => {
    const [a, b] = two();
    say(a, CHANGES[0]![1]);
    b.write(theirs(b));
    a.reread(b.tab());
    a.undo();
    expect(a.reads()).toEqual(['Title', 'words', 'Mon|Shop/theirs|Cook']);
    // Nothing of theirs in it: the draft goes with the change that made it.
    const [c, d] = two();
    say(c, CHANGES[0]![1]);
    c.reread(d.tab());
    c.undo();
    expect(draftOf(c.tab())).toBeNull();
  });

  it('keeps both when each makes the first change at once', () => {
    const [a, b] = two();
    a.write(para('p1', 'mine'));
    put(b, grid(['r1', 'theirs', 'Shop'], ROWS[1]!));
    expect(a.reads()).toEqual(['Title', 'mine', 'theirs|Shop/Tue|Cook']);
    a.save();
    expect(b.reads()).toEqual(a.reads());
    a.undo();
    expect(a.reads()).toEqual(['Title', 'words', 'theirs|Shop/Tue|Cook']);
  });

  it('puts nothing in a draft the page was saved from', () => {
    const [a, b] = two();
    say(a, CHANGES[1]![1]);
    a.edit((t) => t);
    const savedPage = withDraftSaved(a.tab());
    a.reread(savedPage);
    b.write(theirs(b));
    for (const op of tabBroadcastOps(b.stored(), b.tab())) a.receive(op);
    expect(draftOf(a.tab())).toBeNull();
    expect(a.tab().articles!.a!.blocks.map(textOf)[1]).toBe('mine');
  });

  it('never takes a word of the other, whatever is undone when', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const random = seededRandom(seed);
      const pick = (n: number) => Math.floor(random() * n);
      const people = two();
      const word = ['', ''];
      for (let step = 0; step < 14; step++) {
        const who = pick(2);
        const me = people[who]!;
        if (who === 0 && pick(3) === 0) {
          me.undo();
          me.save();
          continue;
        }
        // A writes the title and undoes it at will; B writes the paragraph.
        word[who] = `${who}-${step}`;
        put(me, para(who === 0 ? 'title' : 'p1', word[who]));
      }
      const [a, b] = people;
      expect(a.reads(), `seed ${seed}`).toEqual(b.reads());
      if (word[1]) expect(a.reads()[1], `seed ${seed}`).toBe(word[1]);
    }
  });
});
