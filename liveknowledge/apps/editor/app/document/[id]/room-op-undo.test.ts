import { describe, expect, it } from 'vitest';
import type { ArticleFlow, ArticleOp, Tab } from '@liveknowledge/document';
import {
  historyApplyRemoteOp,
  historyCommit,
  historyUndo,
  type History,
} from '@/hooks/canvas/useDocumentHistory';
import { remoteRoomOp } from './room-op-apply';

// Undo in an article someone else writes in too (liveworkspace/docs/specs/011-workbench/undo-with-others.md "Writing"):
// a table whose rows they changed travels whole, and my cell still comes off.

const table = (rows: string[][]): ArticleFlow => ({
  blocks: [
    {
      id: 't',
      type: 'table',
      cols: [{ id: 'c1', w: 1 }],
      rows: rows.map(([id, t]) => ({ id: id!, cells: [t ? [{ text: t }] : []] })),
    },
  ],
});
const tab = (flow: ArticleFlow): Tab =>
  ({
    id: 't1',
    name: 'T',
    elements: [],
    pages: [{ id: 'p', x: 0, y: 0, width: 10, height: 10, flow: 'a' }],
    articles: { a: flow },
  }) as unknown as Tab;
const flowOf = (h: History) => h.present[0]!.articles!.a;
const wrote = (was: ArticleFlow, mine: ArticleFlow) =>
  historyCommit({ past: [], present: [tab(was)], future: [] }, () => [tab(mine)]);
const peer = (h: History, ops: ArticleOp[], base?: Tab[]) =>
  historyApplyRemoteOp(h, remoteRoomOp({ kind: 'article', tabId: 't1', flow: 'a', ops }, base));

describe('undo after a peer changed the same article', () => {
  it('takes back my cell and keeps the row they added', () => {
    const mine = table([['r1', 'mine']]);
    const theirs = table([
      ['r1', 'mine'],
      ['n', 'theirs'],
    ]);
    const h = peer(
      wrote(table([['r1', '']]), mine),
      [{ kind: 'put', block: theirs.blocks[0]! }],
      [tab(mine)],
    );
    expect(flowOf(h)).toEqual(theirs);
    const undone = historyUndo(h);
    expect(flowOf(undone)).toEqual(
      table([
        ['r1', ''],
        ['n', 'theirs'],
      ]),
    );
    expect(undone.leftAsIs).toBeUndefined();
  });

  it('leaves a cell they wrote over and says so', () => {
    const mine = table([['r1', 'mine']]);
    const op: ArticleOp = {
      kind: 'cell',
      block: 't',
      row: 'r1',
      col: 'c1',
      runs: [{ text: 'theirs' }],
    };
    const undone = historyUndo(peer(wrote(table([['r1', '']]), mine), [op], [tab(mine)]));
    expect(flowOf(undone)).toEqual(table([['r1', 'theirs']]));
    expect(undone.leftAsIs).toBeDefined();
  });

  it('applies the op as it is where what it changed cannot be told', () => {
    const mine = table([['r1', 'mine']]);
    const put: ArticleOp[] = [{ kind: 'put', block: table([['r1', 'theirs']]).blocks[0]! }];
    expect(flowOf(historyUndo(peer(wrote(table([['r1', '']]), mine), put)))).toEqual(
      table([['r1', 'theirs']]),
    );
  });
});
