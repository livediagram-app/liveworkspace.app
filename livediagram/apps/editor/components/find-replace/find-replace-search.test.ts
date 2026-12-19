import { describe, expect, it } from 'vitest';
import { DEFAULT_FIND_OPTIONS } from '@liveworkspace/workbench/lib/find/find-text';
import { rich, shape, sticky, tab } from './find-replace-fixture';
import {
  anyText,
  findReplaceMatches,
  firstMatchOnTab,
  groupByTab,
  matchKey,
  placeOf,
  sameMatchAgain,
  stepMatch,
} from './find-replace-search';

// docs/specs/007-editor/find-and-replace.md "Matching", "The list", "Going to a match".

const any = DEFAULT_FIND_OPTIONS;
const where = (ms: ReturnType<typeof findReplaceMatches>['matches']) =>
  ms.map((m) => `${m.target.tabId}/${m.target.elementId}@${m.start}`);

const one = tab('t1', [shape('a', 'Pay the payment'), sticky('b', 'PAYMENTS')]);
const two = tab('t2', [shape('c', 'payment service')]);

describe('findReplaceMatches', () => {
  it('finds every match in any case by default, tab by tab in the order given', () => {
    expect(where(findReplaceMatches([one, two], 'payment', any).matches)).toEqual([
      't1/a@8',
      't1/b@0',
      't2/c@0',
    ]);
  });

  it('matches case exactly with Match case', () => {
    const opts = { matchCase: true, wholeWord: false };
    expect(where(findReplaceMatches([one, two], 'PAYMENT', opts).matches)).toEqual(['t1/b@0']);
  });

  it('keeps to whole words with Whole word', () => {
    const opts = { matchCase: false, wholeWord: true };
    expect(where(findReplaceMatches([one, two], 'pay', opts).matches)).toEqual(['t1/a@0']);
  });

  it('searches only the tabs given (This tab)', () => {
    expect(where(findReplaceMatches([two], 'payment', any).matches)).toEqual(['t2/c@0']);
  });

  it('finds a match that runs across differently formatted runs', () => {
    const t = tab('t', [rich('r', [{ text: 'Pay', bold: true }, { text: 'ment' }])]);
    expect(where(findReplaceMatches([t], 'payment', any).matches)).toEqual(['t/r@0']);
  });

  it('finds nothing for an empty query', () => {
    expect(findReplaceMatches([one], '', any)).toEqual({ matches: [], capped: false });
  });

  it('stops at the cap and says so', () => {
    const many = tab('m', [shape('x', 'a a a a a')]);
    const out = findReplaceMatches([many, one], 'a', any, 3);
    expect(out.matches).toHaveLength(3);
    expect(out.capped).toBe(true);
    expect(findReplaceMatches([many], 'a', any, 5).capped).toBe(false);
  });
});

describe('anyText', () => {
  it('says whether any tab holds a searched text', () => {
    expect(anyText([tab('e', [])])).toBe(false);
    expect(anyText([tab('e', []), one])).toBe(true);
  });
});

describe('stepMatch and firstMatchOnTab', () => {
  it('goes round at the ends', () => {
    expect(stepMatch(null, 0, 1)).toBeNull();
    expect(stepMatch(null, 3, 1)).toBe(0);
    expect(stepMatch(null, 3, -1)).toBe(2);
    expect(stepMatch(2, 3, 1)).toBe(0);
    expect(stepMatch(0, 3, -1)).toBe(2);
  });

  it('starts on the tab on show, else at the first', () => {
    const ms = findReplaceMatches([one, two], 'payment', any).matches;
    expect(firstMatchOnTab(ms, 't2')).toBe(2);
    expect(firstMatchOnTab(ms, 'nowhere')).toBe(0);
    expect(firstMatchOnTab([], 't1')).toBeNull();
  });
});

describe('sameMatchAgain', () => {
  const rank = new Map([
    ['t1', 0],
    ['t2', 1],
  ]);
  const ms = findReplaceMatches([one, two], 'payment', any).matches;

  it('keeps the same match by its key', () => {
    const was = { key: matchKey(ms[1]!), place: placeOf(ms[1]!, rank) };
    expect(sameMatchAgain(was, ms, rank)).toBe(1);
  });

  it('moves to the first match at or after where it was when it is gone', () => {
    // The first match was replaced: what remains starts with the sticky.
    const rest = ms.slice(1);
    const was = { key: null, place: { ...placeOf(ms[0]!, rank), start: ms[0]!.start + 3 } };
    expect(sameMatchAgain(was, rest, rank)).toBe(0);
    // Later in the same text.
    const late = { key: 'gone', place: { tab: 0, order: 0, start: 2 } };
    expect(sameMatchAgain(late, ms, rank)).toBe(0);
    // Past every match on the first tab: the next tab's.
    expect(sameMatchAgain({ key: null, place: { tab: 0, order: 9, start: 0 } }, ms, rank)).toBe(2);
  });

  it('is none with nothing in hand, nothing found, or nothing after', () => {
    expect(sameMatchAgain(null, ms, rank)).toBeNull();
    expect(
      sameMatchAgain({ key: null, place: { tab: 0, order: 0, start: 0 } }, [], rank),
    ).toBeNull();
    expect(
      sameMatchAgain({ key: null, place: { tab: 5, order: 0, start: 0 } }, ms, rank),
    ).toBeNull();
  });

  it('places a match on an unknown tab first', () => {
    expect(placeOf(ms[0]!, new Map())).toEqual({ tab: -1, order: 0, start: 8 });
  });
});

describe('groupByTab', () => {
  it('runs of one tab each, with where each starts and how many', () => {
    const ms = findReplaceMatches([one, two], 'payment', any).matches;
    expect(groupByTab(ms, (id) => `Name ${id}`)).toEqual([
      { tabId: 't1', name: 'Name t1', first: 0, count: 2 },
      { tabId: 't2', name: 'Name t2', first: 2, count: 1 },
    ]);
  });
});

describe('matchKey', () => {
  it('names a cell by its row and column', () => {
    const t = tab('t', [
      {
        id: 'tb',
        type: 'table',
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        cells: [['x', 'pay']],
      } as never,
    ]);
    const [m] = findReplaceMatches([t], 'pay', any).matches;
    expect(matchKey(m!)).toBe('t\u0000tb\u0000cell\u00000,1\u00000');
  });
});
