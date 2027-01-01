import { describe, expect, it, vi } from 'vitest';
import {
  catchUpToasts,
  changesetAuthorName,
  changesetLandedInView,
  duringRoomCatchUp,
  inRoomCatchUp,
  pageHidden,
  type ChangesetListed,
} from './changeset-unseen';

// agent-changesets.md "In the editor": a changeset seen landing gets the highlight alone; one nobody saw also gets
// the toast with Show and Undo.
describe('changesetLandedInView', () => {
  const landing = { tabId: 't1', activeTabId: 't1', hidden: false, catchUp: false };

  it('is seen on the tab in view while the page is visible and live', () => {
    expect(changesetLandedInView(landing)).toBe(true);
  });

  it('is unseen on another tab, with the page hidden, or in a catch-up', () => {
    expect(changesetLandedInView({ ...landing, activeTabId: 't2' })).toBe(false);
    expect(changesetLandedInView({ ...landing, activeTabId: null })).toBe(false);
    expect(changesetLandedInView({ ...landing, hidden: true })).toBe(false);
    expect(changesetLandedInView({ ...landing, catchUp: true })).toBe(false);
  });
});

describe('pageHidden', () => {
  it("is the page's own word, and no where there is no page", () => {
    expect(pageHidden()).toBe(false);
    vi.stubGlobal('document', { visibilityState: 'hidden' });
    expect(pageHidden()).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('catchUpToasts on its own', () => {
  it('names a person by their own name', () => {
    const listed = {
      id: 'c',
      tabId: 't',
      rev: 2,
      author: { name: 'Ann' },
      agent: true,
      summary: null,
      counts: { added: 1, changed: 0, removed: 0 },
      revertOf: null,
      createdAt: 1,
    };
    expect(catchUpToasts([listed], () => true).map((t) => t.name)).toEqual(['Ann']);
  });
});

describe('duringRoomCatchUp', () => {
  it('marks the ops handed on during the replay, and nothing after, even when one throws', () => {
    const seen: boolean[] = [];
    duringRoomCatchUp(() => seen.push(inRoomCatchUp()));
    expect(seen).toEqual([true]);
    expect(inRoomCatchUp()).toBe(false);
    expect(() =>
      duringRoomCatchUp(() => {
        throw new Error('bad op');
      }),
    ).toThrow();
    expect(inRoomCatchUp()).toBe(false);
  });
});

describe('catchUpToasts', () => {
  const listed = (id: string, over: Partial<ChangesetListed> = {}): ChangesetListed => ({
    id,
    tabId: 't1',
    rev: 2,
    author: { name: 'Webber' },
    summary: null,
    counts: { added: 1, changed: 0, removed: 0 },
    revertOf: null,
    createdAt: 0,
    ...over,
  });
  const behind = (tabId: string, rev: number) => tabId === 't1' && rev > 1;

  it("makes one toast per author of what landed unseen, oldest first, with the latest's summary", () => {
    const toasts = catchUpToasts(
      [
        listed('b', {
          rev: 3,
          createdAt: 20,
          summary: 'second',
          counts: { added: 0, changed: 2, removed: 0 },
        }),
        listed('a', { rev: 2, createdAt: 10, summary: 'first' }),
        listed('c', { rev: 4, createdAt: 30, author: { name: 'Ana' } }),
      ],
      behind,
    );
    expect(toasts).toEqual([
      {
        key: 'catch-up:Webber',
        changesetIds: ['a', 'b'],
        count: 3,
        name: 'Webber',
        summary: 'second',
        lastAt: 20,
        tabId: 't1',
        touched: [],
      },
      expect.objectContaining({ key: 'catch-up:Ana', changesetIds: ['c'] }),
    ]);
  });

  it('leaves out what was already seen, an unloaded tab, and a revert this editor is making', () => {
    expect(
      catchUpToasts(
        [
          listed('seen', { rev: 1 }),
          listed('other', { tabId: 't2', rev: 5 }),
          listed('undo', { rev: 3, revertOf: 'mine' }),
        ],
        behind,
        new Set(['mine']),
      ),
    ).toEqual([]);
  });

  it("names an agent's changesets as the agent, apart from the person's own", () => {
    const nameAgent = (owner: string) => `${owner}'s Agent`;
    const toasts = catchUpToasts(
      [listed('a', { agent: true }), listed('b', { rev: 3, createdAt: 5 })],
      behind,
      new Set(),
      nameAgent,
    );
    expect(toasts.map((t) => [t.key, t.name])).toEqual([
      ["catch-up:Webber's Agent", "Webber's Agent"],
      ['catch-up:Webber', 'Webber'],
    ]);
  });
});

// agent-presence.md "Attribution": the editor names an agent's change as the agent; an Undo made in an editor (no
// token) as the person.
describe('changesetAuthorName', () => {
  const nameAgent = (owner: string) => `${owner}'s Agent`;
  it('names a token-written changeset as the agent, and an editor-made one as the person', () => {
    expect(changesetAuthorName({ author: { name: 'Webber' }, agentKey: 'k' }, nameAgent)).toBe(
      "Webber's Agent",
    );
    expect(changesetAuthorName({ author: { name: 'Webber' }, agent: true }, nameAgent)).toBe(
      "Webber's Agent",
    );
    expect(changesetAuthorName({ author: { name: 'Webber' } }, nameAgent)).toBe('Webber');
  });
});
