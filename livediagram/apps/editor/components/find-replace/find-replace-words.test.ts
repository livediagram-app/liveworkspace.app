import { describe, expect, it } from 'vitest';
import { DEFAULT_FIND_OPTIONS } from '@liveworkspace/workbench/lib/find/find-text';
import { shape, tab, table } from './find-replace-fixture';
import { findReplaceMatches } from './find-replace-search';
import {
  emptyLine,
  heldLine,
  matchesSummary,
  replacedSummary,
  rowContext,
  rowName,
} from './find-replace-words';

// docs/specs/007-editor/find-and-replace.md "The list", "Replace", "States", "Keyboard and screen reader".

describe('matchesSummary', () => {
  it('counts matches, and tabs for All tabs', () => {
    expect(matchesSummary(0, 0, false, 'all')).toBe('No matches');
    expect(matchesSummary(1, 1, false, 'tab')).toBe('1 match');
    expect(matchesSummary(14, 6, false, 'all')).toBe('14 matches in 6 tabs');
    expect(matchesSummary(2, 1, false, 'all')).toBe('2 matches in 1 tab');
    expect(matchesSummary(5000, 9, true, 'all')).toBe('5,000+ matches in 9 tabs');
  });
});

describe('replacedSummary', () => {
  it('says how many and on how many tabs, and what was held', () => {
    expect(replacedSummary(14, 6, 0)).toBe('Replaced 14 in 6 tabs');
    expect(replacedSummary(1, 1, 0)).toBe('Replaced 1 in 1 tab');
    expect(replacedSummary(12, 5, 2)).toBe('Replaced 12 in 5 tabs. 2 locked were left.');
    expect(replacedSummary(0, 0, 1)).toBe('Replaced 0 in 0 tabs. 1 locked was left.');
  });
});

describe('emptyLine', () => {
  const base = {
    query: '',
    scope: 'tab' as const,
    hasText: true,
    matchCase: false,
    wholeWord: false,
  };
  it('says there is no text, on the tab or in the diagram', () => {
    expect(emptyLine({ ...base, hasText: false }).line).toBe('There is no text on this tab yet.');
    expect(emptyLine({ ...base, hasText: false, scope: 'all' }).line).toBe(
      'There is no text in this diagram yet.',
    );
  });
  it('asks for a query', () => {
    expect(emptyLine(base).line).toBe('Type to find text on this tab.');
    expect(emptyLine({ ...base, scope: 'all' }).line).toBe('Type to find text on every tab.');
  });
  it('says no matches, with a hint while an option narrows it', () => {
    expect(emptyLine({ ...base, query: 'zz' })).toEqual({ line: 'No matches for “zz”.' });
    expect(emptyLine({ ...base, query: 'zz', wholeWord: true }).hint).toBe(
      'Try turning off Match case or Whole word.',
    );
    expect(emptyLine({ ...base, query: 'zz', matchCase: true }).hint).toBeDefined();
  });
});

describe('heldLine', () => {
  it('says why a match is held', () => {
    expect(heldLine('locked')).toBe('This match is locked.');
    expect(heldLine('linked')).toBe('This table comes from a Sheet.');
  });
});

describe('rowName and rowContext', () => {
  const t = tab('t', [
    shape('s', 'The Payment Service talks to the ledger every night at nine', { locked: true }),
    shape('p', 'Payment'),
    table('tb', [['payment']], { chartSheetSource: { planId: 'p', tabId: 's' } }),
  ]);
  const [locked, plain, linked] = findReplaceMatches([t], 'payment', DEFAULT_FIND_OPTIONS).matches;

  it('names the kind, the tab and the words, and a hold', () => {
    expect(rowName(plain!, 'Payments')).toBe('Square on Payments: Payment');
    expect(rowName(locked!, 'Payments')).toMatch(
      /^Square on Payments: The Payment Service .*…, locked$/,
    );
    expect(rowName(linked!, 'Data')).toBe('Table cell on Data: payment, from a Sheet');
  });

  it('gives the words around the match', () => {
    expect(rowContext(plain!)).toMatchObject({ before: '', match: 'Payment', after: '' });
  });

  it('marks a cut at the start', () => {
    const long = tab('l', [shape('s', `${'word '.repeat(20)}payment`)]);
    const [m] = findReplaceMatches([long], 'payment', DEFAULT_FIND_OPTIONS).matches;
    expect(rowName(m!, 'L')).toMatch(/^Square on L: …word .*payment$/);
  });
});
