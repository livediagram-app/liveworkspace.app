import { describe, expect, it } from 'vitest';
import { runsSaying, settleTextRuns } from './text-runs';

describe('runsSaying', () => {
  const step = [{ text: 'Step 1', bold: true }, { text: ': pack' }];

  it('keeps the formatting of what stays and gives new words that of the ones they replace', () => {
    expect(runsSaying(step, 'Step 1: ship it')).toEqual([
      { text: 'Step 1', bold: true },
      { text: ': ship it' },
    ]);
    expect(runsSaying(step, 'Step 2: pack')).toEqual([
      { text: 'Step 2', bold: true },
      { text: ': pack' },
    ]);
    expect(runsSaying([{ text: 'Old', bold: true }], 'New')).toEqual([{ text: 'New', bold: true }]);
  });

  it('gives inserted words the formatting before them, or of the first words', () => {
    expect(runsSaying(step, 'Step 1b: pack')).toEqual([
      { text: 'Step 1b', bold: true },
      { text: ': pack' },
    ]);
    expect(runsSaying(step, 'My Step 1: pack')).toEqual([
      { text: 'My Step 1', bold: true },
      { text: ': pack' },
    ]);
  });

  it('never splits an emoji shared by half', () => {
    // The two share their first half, then (the other way about) their last.
    expect(runsSaying([{ text: '😀', bold: true }, { text: 'a' }], '😁a')).toEqual([
      { text: '😁', bold: true },
      { text: 'a' },
    ]);
    expect(runsSaying([{ text: 'a' }, { text: '\u{1F600}', bold: true }], 'a\u{1FA00}')).toEqual([
      { text: 'a' },
      { text: '\u{1FA00}', bold: true },
    ]);
  });
});

describe('settleTextRuns', () => {
  const runs = [{ text: 'Sign in', bold: true }];
  const prev = { label: 'Sign in', richText: runs };

  it('leaves an element whose words and runs agree, or that has no runs', () => {
    for (const next of [{ ...prev, x: 1 }, { label: 'Plain' }, { label: 'a', richText: 'junk' }])
      expect(settleTextRuns(prev, next)).toBe(next);
  });

  it('rewrites the runs for a new label, and drops them with the label', () => {
    expect(settleTextRuns(prev, { ...prev, label: 'Log in' })).toEqual({
      label: 'Log in',
      richText: [{ text: 'Log in', bold: true }],
    });
    expect(settleTextRuns(prev, { ...prev, label: '' })).toEqual({ label: '' });
    expect(settleTextRuns(prev, { richText: runs })).toEqual({});
  });

  it('takes the words of runs written on their own, a note’s too', () => {
    const written = [{ text: 'Go', italic: true }];
    expect(settleTextRuns(prev, { ...prev, richText: written })).toEqual({
      label: 'Go',
      richText: written,
    });
    expect(settleTextRuns({}, { noteRich: written })).toEqual({ note: 'Go', noteRich: written });
    // Both written and at odds: the plain words win.
    expect(settleTextRuns(prev, { label: 'Stop', richText: written })).toEqual({
      label: 'Stop',
      richText: [{ text: 'Stop', italic: true }],
    });
  });
});
