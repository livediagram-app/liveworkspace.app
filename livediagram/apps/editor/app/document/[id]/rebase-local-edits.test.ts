import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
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

  it('keeps the answers, ideas and ticks of both sides, of one round only', () => {
    const card = (extra: object): Element => ({
      id: 's',
      type: 'shape',
      shape: 'idea-box',
      x: 0,
      y: 0,
      width: 9,
      height: 9,
      ...extra,
    });
    const answer = (participantId: string) => ({ participantId, value: 'yes', at: 1 });
    const start = {
      collabRound: 'r1',
      responses: [answer('a')],
      ideaCards: ['One'],
      ideaCardIds: ['i1'],
      checklistItems: [
        { text: 'x', done: false },
        { text: 'y', done: false },
      ],
    };
    const theirs = {
      ...start,
      responses: [answer('a'), answer('peer')],
      ideaCards: ['One', 'Peer'],
      ideaCardIds: ['i1', 'i2'],
      checklistItems: [start.checklistItems[0]!, { text: 'y', done: true }],
    };
    const mine = {
      ...start,
      responses: [answer('a'), answer('me')],
      ideaCards: ['One', 'Mine'],
      ideaCardIds: ['i1', 'i3'],
      checklistItems: [{ text: 'x', done: true }, start.checklistItems[1]!],
    };
    const rebase = (m: object) =>
      rebaseLocalEdits(tab([card(theirs)]), tab([card(m)]), tab([card(start)])).elements[0];
    expect(rebase(mine)).toEqual(
      card({
        ...start,
        responses: [answer('a'), answer('peer'), answer('me')],
        ideaCards: ['One', 'Peer', 'Mine'],
        ideaCardIds: ['i1', 'i2', 'i3'],
        checklistItems: [
          { text: 'x', done: true },
          { text: 'y', done: true },
        ],
      }),
    );
    // Only moved here: all of theirs.
    expect(rebase({ ...start, x: 5 })).toEqual(card({ ...theirs, x: 5 }));
    // A new round started here holds none of the old one's answers.
    const fresh = card({ collabRound: 'r2', checklistItems: start.checklistItems });
    expect(rebase(fresh)).toEqual(
      card({ collabRound: 'r2', checklistItems: theirs.checklistItems }),
    );
  });
});

describe("the tab's vote", () => {
  const vote = (votes: Record<string, string[]>): Tab['vote'] => ({
    active: true,
    revealed: false,
    votesPerPerson: 3,
    round: 'r1',
    votes,
  });

  it('keeps the dots cast on both sides, and stays cleared once a peer cleared it', () => {
    const baseline = tab([el('a')], { vote: vote({ a: ['pat'] }) });
    const screen = tab([el('a')], { vote: vote({ a: ['pat', 'me'] }) });
    const fetched = tab([el('a')], { vote: vote({ a: ['pat', 'sam'] }) });
    expect(rebaseLocalEdits(fetched, screen, baseline).vote?.votes).toEqual({
      a: ['pat', 'sam', 'me'],
    });
    expect(rebaseLocalEdits(tab([el('a')]), screen, baseline).vote).toBeUndefined();
  });
});
