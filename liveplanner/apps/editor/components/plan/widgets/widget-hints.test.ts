// What the header's widgets and a column's count say (docs/specs/026-plan/board-widgets.md "Widgets speak plainly",
// Work Tracker 1644): words, never "WIP" alone or a bare ratio.
import { describe, expect, it } from 'vitest';
import { LIMIT_HINT, WIP_HINT, completionWords, limitWords, wipSpoken } from './widget-hints';

describe('completionWords', () => {
  it('says the share done in words, and which columns count as done', () => {
    expect(completionWords(4, 12, 33, ['Done'])).toEqual({
      title: '33% done',
      spoken: '4 of 12 cards done, 33%',
      hint: 'Cards in a done column count as done: Done.',
    });
    expect(completionWords(0, 1, 0, ['Shipped', 'Done', 'Won’t Do']).hint).toBe(
      'Cards in a done column count as done: Shipped, Done and Won’t Do.',
    );
    expect(completionWords(1, 1, 100, ['Done', 'Archive']).spoken).toBe('1 of 1 card done, 100%');
    expect(completionWords(1, 1, 100, ['Done', 'Archive']).hint).toMatch(/Done and Archive\.$/);
  });
});

describe('wipSpoken', () => {
  it('says every column within its work limit, or how many are over', () => {
    expect(wipSpoken(0)).toBe('Every column within its work limit');
    expect(wipSpoken(1)).toBe('1 column over its work limit');
    expect(wipSpoken(3)).toBe('3 columns over their work limit');
  });
});

describe('limitWords', () => {
  it('reads a column’s count against its limit in words', () => {
    expect(limitWords(0, 3)).toBe('0 of 3 max');
    expect(limitWords(3, 3)).toBe('3 of 3 max');
    expect(limitWords(5, 4)).toBe('5 of 4 max, over the limit');
  });
});

describe('the hints', () => {
  it('explain WIP in plain words each time they name it', () => {
    for (const hint of [WIP_HINT, LIMIT_HINT]) {
      expect(hint).toMatch(/work limit \(.*WIP limit\)/);
      expect(hint).toMatch(/most cards it should hold at once/);
    }
  });
});
