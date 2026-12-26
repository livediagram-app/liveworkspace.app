import { describe, expect, it } from 'vitest';
import { BOARD_MARKS_MAX, type Element, type ShapeElement, type Tab } from '@livehuddle/document';
import { rebaseLocalEdits } from './rebase-local-edits';

// docs/specs/012-collaboration/resync-without-reload.md "Fault 2": a resync keeps what was not saved yet.
const el = (id: string, x = 0): Element => ({
  id,
  type: 'text',
  x,
  y: 0,
  width: 10,
  height: 10,
  label: id,
});
const tab = (els: Element[], extra: Partial<Tab> = {}): Tab => ({
  id: 't',
  name: 'T',
  elements: els,
  ...extra,
});

describe('rebaseLocalEdits', () => {
  it("puts this editor's unsaved edits on top of the server's copy, keeping the peer's", () => {
    const baseline = tab([el('mine'), el('gone'), el('theirs')]);
    // Offline here: moved one, deleted one, added one.
    const screen = tab([el('mine', 50), el('theirs'), el('new')]);
    // Meanwhile a peer moved theirs and added another.
    const fetched = tab([el('mine'), el('gone'), el('theirs', 9), el('peer')]);
    const out = rebaseLocalEdits(fetched, screen, baseline);
    expect(out.elements.map((e) => [e.id, (e as { x: number }).x])).toEqual([
      ['mine', 50],
      ['theirs', 9],
      ['peer', 0],
      ['new', 0],
    ]);
  });

  it('counts a peer op that made new but equal objects as no edit, and keeps tab fields changed here', () => {
    const baseline = tab([el('a')], { theme: 'ocean' });
    const screen = tab([{ ...el('a') }], { theme: 'forest' });
    const fetched = tab([el('a', 7)], { theme: 'ocean' });
    const out = rebaseLocalEdits(fetched, screen, baseline);
    expect((out.elements[0] as { x: number }).x).toBe(7);
    expect(out.theme).toBe('forest');
  });

  it('keeps a tab field cleared here cleared, rather than taking the server’s back', () => {
    // A look reset deletes the tab's font; the server still has it, unsaved.
    const baseline = tab([el('a')], { font: 'serif' });
    const screen = tab([el('a')]);
    const fetched = tab([el('a', 4)], { font: 'serif' });
    const out = rebaseLocalEdits(fetched, screen, baseline);
    expect('font' in out).toBe(false);
    expect((out.elements[0] as { x: number }).x).toBe(4);
  });

  it('is the fetched copy when nothing here is unsaved', () => {
    const baseline = tab([el('a')]);
    const fetched = tab([el('a', 3)]);
    expect(rebaseLocalEdits(fetched, tab([el('a')]), baseline)).toBe(fetched);
  });

  it('keeps the comments a peer added to an element changed here', () => {
    const said = (...ids: string[]) => ({
      commentThread: {
        comments: ids.map((id) => ({
          id,
          text: id,
          authorName: 'Peer',
          authorColor: '#123456',
          createdAt: 1,
        })),
        resolved: false,
      },
    });
    const baseline = tab([{ ...el('a'), ...said('old') }]);
    const screen = tab([{ ...el('a', 50), ...said('old') }]);
    const fetched = tab([{ ...el('a'), ...said('old', 'theirs') }]);
    const [out] = rebaseLocalEdits(fetched, screen, baseline).elements;
    expect(out).toEqual({ ...el('a', 50), ...said('old', 'theirs') });
    // A comment posted here in the gap joins theirs.
    const both = tab([{ ...el('a'), ...said('old', 'mine') }]);
    expect(rebaseLocalEdits(fetched, both, baseline).elements[0]).toEqual({
      ...el('a'),
      ...said('old', 'theirs', 'mine'),
    });
  });

  it("keeps what everyone added to a piece moved here: a board's strokes, notes, scores, a clock and a game", () => {
    const piece = (shape: string, extra: object, x = 0): Element =>
      ({ id: 'p', type: 'shape', shape, x, y: 0, width: 9, height: 9, ...extra }) as Element;
    const text = (id: string) => ({
      id,
      by: 'k',
      tool: 'text',
      x: 1,
      y: 1,
      text: id,
      ink: 'black',
    });
    const note = (id: string) => ({ id, text: id, author: 'A', by: 'k', at: 1 });
    const score = (id: string, n: number) => ({
      id,
      name: 'A',
      score: n,
      ms: 60_000,
      by: 'k',
      at: 1,
    });
    const clock = (startedAt: number) => ({
      pieceTimer: { running: true, startedAt, accumulatedMs: 0, durationMs: 60_000 },
    });
    const cases: [string, object, object][] = [
      ['whiteboard', { whiteboardMarks: [text('a')] }, { whiteboardMarks: [text('a'), text('b')] }],
      ['notice-board', {}, { noticeNotes: [note('a')] }],
      ['arcade-machine', {}, { arcadeScores: [score('a', 5)] }],
      ['timer', clock(1), clock(2)],
      [
        'garden-bed',
        {},
        { piecePlay: { piece: 'garden', minutes: 3, lastVisit: 1, lastWater: 0, ids: [] } },
      ],
    ];
    for (const [shape, was, now] of cases) {
      const out = rebaseLocalEdits(
        tab([piece(shape, now)]),
        tab([piece(shape, was, 50)]),
        tab([piece(shape, was)]),
      );
      expect(out.elements[0]).toEqual(piece(shape, now, 50));
    }
  });

  it('keeps the clock pressed here, whose press lands last, and the game as the room has it', () => {
    const at = (shape: string, startedAt: number, minutes: number): Tab =>
      tab([
        {
          id: 'p',
          type: 'shape',
          shape,
          x: 0,
          y: 0,
          width: 9,
          height: 9,
          pieceTimer: { running: true, startedAt, accumulatedMs: 0, durationMs: 60_000 },
          piecePlay: { piece: 'garden', minutes, lastVisit: 1, lastWater: 0, ids: [] },
        } as Element,
      ]);
    const out = rebaseLocalEdits(at('timer', 2, 2), at('timer', 3, 3), at('timer', 1, 1));
    expect(out).toEqual(at('timer', 3, 2));
  });

  it('settles a table and a board added to on both sides within their limits', () => {
    const piece = (extra: object): Element => ({
      id: 'p',
      type: 'shape',
      shape: 'arcade-machine',
      x: 0,
      y: 0,
      width: 9,
      height: 9,
      ...extra,
    });
    const scores = (from: number) =>
      Array.from({ length: 8 }, (_, i) => ({
        id: `s${from + i}`,
        name: 'A',
        score: from + i,
        ms: 600_000,
        by: 'k',
        at: 1,
      }));
    const rebase = (theirs: object, mine: object) =>
      rebaseLocalEdits(tab([piece(theirs)]), tab([piece(mine)]), tab([piece({})]))
        .elements[0] as ShapeElement;
    const table = rebase({ arcadeScores: scores(10) }, { arcadeScores: scores(20) }).arcadeScores!;
    expect(table.map((s) => s.score)).toEqual([27, 26, 25, 24, 23, 22, 21, 20, 17, 16]);
    const marks = (prefix: string, n: number) => ({
      whiteboardMarks: Array.from({ length: n }, (_, i) => ({
        id: `${prefix}${i}`,
        by: 'k',
        tool: 'text',
        x: 1,
        y: 1,
        text: 'a',
        ink: 'black',
      })),
    });
    const drawn = rebase(marks('t', BOARD_MARKS_MAX - 1), marks('m', 3)).whiteboardMarks!;
    expect(drawn).toHaveLength(BOARD_MARKS_MAX);
    expect(drawn.at(-1)!.id).toBe('m0');
  });
});
