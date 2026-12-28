import { describe, expect, it } from 'vitest';
import type { Item, ItemWrite } from '@liveplanner/items';
import { ListEdits, mergedList } from './list-merge';

// docs/specs/026-plan/items.md "Changing items": two people changing one list of a card at the same moment.
const step = (text: string, done = false) => ({ text, done });
const [A, B, C] = [step('a'), step('b'), step('c')];

describe('mergedList', () => {
  it.each([
    [
      'each ticks another step',
      [A, B],
      [step('a', true), B],
      [A, step('b', true)],
      [step('a', true), step('b', true)],
    ],
    ['each adds one', [A], [A, B], [A, C], [A, C, B]],
    ['they remove what I left', [A, B, C], [step('a', true), B, C], [A, C], [step('a', true), C]],
    ['I remove, they tick another', [A, B], [B], [A, step('b', true)], [step('b', true)]],
    ['they reword, I tick it', [A, B], [step('a', true), B], [step('z'), B], [step('z', true), B]],
    ['I reword, they tick it', [A, B], [step('z'), B], [step('a', true), B], [step('z', true), B]],
    ['both reword one: mine', [A, B], [step('y'), B], [step('z'), B], [step('y'), B]],
    ['they remove one I ticked: mine', [A, B], [step('a', true), B], [B], [step('a', true), B]],
    ['they reword one I removed', [A, B], [B], [step('z'), B], [B]],
    ['both add the same', [A], [A, B], [A, B], [A, B]],
    ['they add at the top', [A], [step('a', true)], [B, A], [B, step('a', true)]],
    [
      'two steps of one name',
      [A, A],
      [step('a', true), A],
      [A, step('a', true)],
      [step('a', true), step('a', true)],
    ],
    ['labels', ['x', 'y'], ['x', 'y', 'mine'], ['y', 'theirs'], ['y', 'theirs', 'mine']],
    ['a list first filled by both', undefined, ['x'], ['y'], ['y', 'x']],
    ['both empty it', [A], undefined, undefined, undefined],
  ])('%s', (_what, base, mine, theirs, value) => {
    expect(mergedList(base, mine, theirs)).toEqual({ value });
  });

  it('takes a person or a picture by its id', () => {
    const sam = { id: 'p-sam', name: 'Sam', color: '#111111' };
    const ana = { id: 'p-ana', name: 'Ana', color: '#222222' };
    expect(mergedList([sam], [sam, ana], [{ ...sam, name: 'Samuel' }])).toEqual({
      value: [{ ...sam, name: 'Samuel' }, ana],
    });
  });

  it('merges nothing that is no list', () => {
    expect(mergedList('a', ['b'], ['c'])).toBeNull();
  });
});

describe('ListEdits', () => {
  const at = (rev: number, checklist: unknown, notes = 'n') =>
    ({ id: 'i1', rev, fields: { checklist, notes } }) as unknown as Item;
  const set = (fields: Record<string, unknown>): ItemWrite => ({
    kind: 'patch',
    id: 'i1',
    patch: { set: fields as Item['fields'] },
  });
  const mine = [step('a', true), B];
  const theirs = [A, step('b', true)];
  const both = [step('a', true), step('b', true)];

  it.each(['before', 'after'] as const)('puts theirs back, heard %s mine is answered', (when) => {
    const edits = new ListEdits();
    const done = edits.sent(set({ checklist: mine }), [at(5, [A, B])]);
    if (when === 'before') edits.heard([at(6, theirs)]);
    done(at(7, mine));
    if (when === 'after') {
      expect(edits.repairs(() => at(7, mine))).toEqual([]);
      edits.heard([at(6, theirs)]);
    }
    expect(edits.repairs(() => at(7, mine))).toEqual([set({ checklist: both })]);
    // Asked for once.
    expect(edits.repairs(() => at(7, mine))).toEqual([]);
  });

  it('leaves it to the other side when mine landed first', () => {
    const edits = new ListEdits();
    const done = edits.sent(set({ checklist: mine }), [at(5, [A, B])]);
    done(at(6, mine));
    edits.heard([at(7, theirs)]);
    expect(edits.repairs(() => at(7, theirs))).toEqual([]);
  });

  it('writes nothing for text, another field, a refusal, or a change never heard', () => {
    let now = 0;
    const edits = new ListEdits(() => now);
    edits.sent(set({ notes: 'mine' }), [at(5, [A, B])])(at(7, [A, B], 'mine'));
    edits.sent(set({ checklist: mine }), [at(5, [A, B])])();
    edits.heard([at(6, theirs, 'theirs')]);
    expect(edits.repairs(() => at(7, mine))).toEqual([]);
    edits.sent(set({ checklist: mine }), [at(7, [A, B])])(at(9, mine));
    edits.heard([at(8, [A, B], 'their note')]);
    expect(edits.repairs(() => at(9, mine))).toEqual([]);
    edits.sent(set({ checklist: mine }), [at(9, [A, B])])(at(12, mine));
    now = 11_000;
    expect(edits.repairs(() => at(12, mine))).toEqual([]);
    edits.heard([at(11, theirs)]);
    expect(edits.repairs(() => at(12, mine))).toEqual([]);
  });

  it('lays what was lost over what the list has become, and never past the most a checklist holds', () => {
    const edits = new ListEdits();
    edits.sent(set({ checklist: mine }), [at(5, [A, B])])(at(7, mine));
    edits.heard([at(6, theirs)]);
    expect(edits.repairs(() => at(8, [...mine, C]))).toEqual([set({ checklist: [...both, C] })]);
    const full = Array.from({ length: 49 }, (_, i) => step(`s${i}`));
    edits.sent(set({ checklist: [...full, A] }), [at(8, full)])(at(10, [...full, A]));
    edits.heard([at(9, [...full, B])]);
    expect(edits.repairs(() => at(10, [...full, A]))).toEqual([]);
  });

  it('empties a list both emptied between them', () => {
    const edits = new ListEdits();
    const clear: ItemWrite = { kind: 'patch', id: 'i1', patch: { set: { checklist: [B] } } };
    edits.sent(clear, [at(5, [A, B])])(at(7, [B]));
    edits.heard([at(6, [A])]);
    expect(edits.repairs(() => at(7, [B]))).toEqual([
      { kind: 'patch', id: 'i1', patch: { clear: ['checklist'] } },
    ]);
  });
});
