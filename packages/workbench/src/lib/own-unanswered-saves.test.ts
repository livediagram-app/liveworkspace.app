import { describe, expect, it } from 'vitest';
import { baseWithOwnSaves, elementsWithOwnSaves, fieldsOntoStored } from './own-unanswered-saves';

// "A save nobody answered" (each product's docs/specs/006-*/delta-saves.md).
type El = { id: string; label: string };
type Tab = {
  id: string;
  name: string;
  theme?: string;
  articles?: Record<string, string>;
  elements: El[];
};
const el = (id: string, label = id): El => ({ id, label });
const tab = (elements: El[], more: Partial<Tab> = {}): Tab => ({
  id: 't1',
  name: 'A',
  ...more,
  elements,
});

describe('elementsWithOwnSaves', () => {
  it('takes what the save changed, added and removed, where the stored copy holds it', () => {
    const base = [el('a'), el('b'), el('c')];
    const sent = [el('a', 'mine'), el('b'), el('n', 'new')];
    // The save landed, then someone else changed b and the added one.
    const stored = [el('a', 'mine'), el('b', 'theirs'), el('n', 'theirs too')];
    expect(elementsWithOwnSaves(base, [sent], stored)).toEqual([
      el('a', 'mine'),
      el('b'),
      el('n', 'new'),
    ]);
  });

  it('takes nothing of a save that never landed', () => {
    const base = [el('a'), el('b')];
    const sent = [el('a', 'mine'), el('n', 'new')];
    expect(elementsWithOwnSaves(base, [sent], [el('a'), el('b')])).toEqual(base);
  });

  it('knows which of several landed by what is stored', () => {
    const first = [el('a'), el('n', 'one')];
    const second = [el('a'), el('n', 'two')];
    const out = elementsWithOwnSaves([el('a')], [first, second], [el('a'), el('n', 'one')]);
    expect(out).toEqual([el('a'), el('n', 'one')]);
  });
});

describe('baseWithOwnSaves', () => {
  it('is the baseline itself with no save unanswered, none landed, or no baseline', () => {
    const base = tab([el('a')]);
    expect(baseWithOwnSaves(base, undefined, base)).toBe(base);
    expect(baseWithOwnSaves(base, [], base)).toBe(base);
    expect(baseWithOwnSaves(base, [tab([el('a', 'mine')], { name: 'B' })], base)).toBe(base);
    expect(baseWithOwnSaves(undefined, [base], base)).toBeUndefined();
  });

  it("takes the tab's own fields the same way, an article at a time, and one it cleared", () => {
    const base = tab([], { theme: 'dark', articles: { f: 'f', g: 'g' } });
    const sent = tab([], { name: 'Mine', articles: { f: 'mine', g: 'g' } });
    const stored = tab([], { name: 'Mine', articles: { f: 'mine', g: 'theirs' } });
    expect(baseWithOwnSaves(base, [sent], stored)).toEqual(
      tab([], { name: 'Mine', articles: { f: 'mine', g: 'g' } }),
    );
  });
});

describe('fieldsOntoStored', () => {
  const was = { name: 'A', theme: 'dusk', cover: 'x', elements: [1] };

  it('puts on what changed here and leaves the rest as stored', () => {
    const mine = { name: 'Mine', theme: 'dusk', note: 'new', elements: [2] };
    const stored = { name: 'A', theme: 'theirs', cover: 'x', extra: 1, elements: [3] };
    expect(fieldsOntoStored(was, [], mine, stored)).toEqual({
      ...{ name: 'Mine', theme: 'theirs', note: 'new', extra: 1 },
      elements: [3],
    });
  });

  it('takes back what an own save stored, once it is changed back here', () => {
    const mine = { ...was };
    const own = { ...was, name: 'Own' };
    expect(fieldsOntoStored(was, [own], mine, { ...own, theme: 'theirs' })).toEqual({
      ...{ ...was, theme: 'theirs' },
    });
    // That save was refused: the name is theirs to have.
    expect(fieldsOntoStored(was, [own], mine, { ...was, name: 'Theirs' }).name).toBe('Theirs');
  });

  it('sends the page’s own fields when nothing says what changed', () => {
    const mine = { name: 'Mine' };
    expect(fieldsOntoStored(undefined, [], mine, { name: 'Theirs' })).toBe(mine);
  });
});
