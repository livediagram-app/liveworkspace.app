import { describe, expect, it } from 'vitest';
import { matchContext, replaceInRuns, replaceInString } from './replace-text';

// Every editor's Replace (livedocuments' and livediagram's docs/specs/007-editor/find-and-replace.md "Replace"): the
// words swapped in runs keep each run's formatting; the words around a match for a result row.

describe('replaceInRuns', () => {
  const runs = [{ text: 'Our ' }, { text: 'pl', b: true }, { text: 'an is a plan.' }];

  it('gives the new words the formatting of the run the match starts in', () => {
    expect(replaceInRuns(runs, [[4, 8]], 'scheme')).toEqual([
      { text: 'Our ' },
      { text: 'scheme', b: true },
      { text: ' is a plan.' },
    ]);
  });

  it('swaps several ranges, one at a run boundary, and deletes with empty words', () => {
    expect(
      replaceInRuns(
        [{ text: 'ab' }, { text: 'cd', i: true }],
        [
          [0, 1],
          [2, 3],
        ],
        'X',
      ),
    ).toEqual([{ text: 'Xb' }, { text: 'Xd', i: true }]);
    expect(replaceInRuns([{ text: 'abc' }], [[0, 3]], '')).toEqual([{ text: '' }]);
  });

  it('swaps a range running across three runs, the others keeping their format', () => {
    expect(
      replaceInRuns([{ text: 'ab' }, { text: 'cd', b: true }, { text: 'ef' }], [[1, 5]], '-'),
    ).toEqual([{ text: 'a-' }, { text: '', b: true }, { text: 'f' }]);
  });

  it('leaves runs with no range as they were', () => {
    expect(replaceInRuns([{ text: 'one' }, { text: 'two', b: true }], [], 'x')).toEqual([
      { text: 'one' },
      { text: 'two', b: true },
    ]);
  });
});

describe('replaceInString', () => {
  it('swaps each range', () => {
    expect(
      replaceInString(
        'plan a plan',
        [
          [0, 4],
          [7, 11],
        ],
        'map',
      ),
    ).toBe('map a map');
  });

  it('is the text itself with no range', () => {
    expect(replaceInString('plan', [], 'x')).toBe('plan');
  });
});

describe('matchContext', () => {
  it('shows a short text whole, uncut', () => {
    expect(matchContext('Payment Service', 0, 7, 32)).toEqual({
      before: '',
      match: 'Payment',
      after: ' Service',
      cutStart: false,
      cutEnd: false,
    });
  });

  it('cuts a long text at a word on each side, saying where', () => {
    const text = 'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo';
    const at = text.indexOf('echo');
    const c = matchContext(text, at, at + 4, 12);
    expect(c.match).toBe('echo');
    expect(c.cutStart).toBe(true);
    expect(c.cutEnd).toBe(true);
    // Whole words only at the cuts.
    expect(c.before).toBe('delta ');
    expect(c.after).toBe(' foxtrot');
  });

  it('cuts mid-word when no space is near', () => {
    const text = `${'x'.repeat(40)}MATCH${'y'.repeat(40)}`;
    const c = matchContext(text, 40, 45, 10);
    expect(c.before).toBe('x'.repeat(10));
    expect(c.after).toBe('y'.repeat(10));
    expect(c).toMatchObject({ cutStart: true, cutEnd: true });
  });

  it('shows line breaks and tabs as spaces', () => {
    expect(matchContext('one\ntwo\tthree', 4, 7, 32)).toMatchObject({
      before: 'one ',
      match: 'two',
      after: ' three',
    });
  });
});
