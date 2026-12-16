import { describe, expect, it } from 'vitest';
import type { Item, MergeLink } from '@liveplanner/items';
import {
  differencesText,
  linksLines,
  mergeSubtitle,
  mergeTitle,
  notCarriedLine,
  refParts,
  threadsLine,
} from './merge-words';

// The merge view's words (docs/specs/026-plan/items.md "The merge view").

const card = (id: string) => ({ id }) as Item;
const link = (id: string, movable = true, label = 'Related'): MergeLink => ({
  card: card(id),
  field: 'f',
  label,
  movable,
});
const refOf = (id: string) => `TSK-${id}`;

describe('merge words', () => {
  it('names the merge and what it does', () => {
    expect(mergeTitle('TSK-12', 'TSK-8')).toBe('Merge TSK-12 into TSK-8');
    expect(mergeSubtitle('TSK-8')).toBe('Pick what TSK-8 keeps from each side.');
    expect(differencesText(0)).toBe('Nothing to choose');
    expect(differencesText(1)).toBe('1 difference');
    expect(differencesText(5)).toBe('5 differences');
  });

  it('counts the comment threads that end up on the kept card', () => {
    expect(threadsLine(0, 0, 'TSK-12', 'TSK-8')).toBe('Neither card has comment threads yet.');
    expect(threadsLine(1, 0, 'TSK-12', 'TSK-8')).toBe(
      '1 comment thread moves from TSK-12 to TSK-8.',
    );
    expect(threadsLine(0, 2, 'TSK-12', 'TSK-8')).toBe(
      '2 comment threads stay on TSK-8; TSK-12 has none to add.',
    );
    expect(threadsLine(2, 1, 'TSK-12', 'TSK-8')).toBe(
      '3 comment threads end up on TSK-8: 2 from TSK-12, 1 already there.',
    );
  });

  it('says which links move, at most five by number, and which stay', () => {
    const types = () => 'Projects';
    expect(linksLines([], refOf, 'TSK-12', 'TSK-8', types)).toEqual(['No card links to TSK-12.']);
    expect(linksLines([link('4', false, 'Parent')], refOf, 'TSK-12', 'TSK-8', types)).toEqual([
      'TSK-4’s Parent links to Projects only, so it stays on TSK-12.',
    ]);
    expect(linksLines([link('3')], refOf, 'TSK-12', 'TSK-8', types)).toEqual([
      '1 card links to TSK-12 (TSK-3): it will link to TSK-8 instead.',
    ]);
    const many = ['1', '2', '3', '4', '5', '6', '7'].map((id) => link(id));
    expect(
      linksLines([...many, link('1'), link('9', false, 'Parent')], refOf, 'TSK-12', 'TSK-8', types),
    ).toEqual([
      '7 cards link to TSK-12 (TSK-1, TSK-2, TSK-3, TSK-4, TSK-5 and 2 more): they will link to TSK-8 instead.',
      'TSK-9’s Parent links to Projects only, so it stays on TSK-12.',
    ]);
  });

  it('names the fields another type would lose', () => {
    expect(notCarriedLine([], 'Bug', 'Task', 'BUG-31')).toBeNull();
    expect(notCarriedLine(['Severity'], 'Bug', 'Task', 'BUG-31')).toBe(
      'Severity is a Bug field. Task cards don’t have it, so it stays on BUG-31 in the Trash.',
    );
    expect(notCarriedLine(['Severity', 'Steps', 'Build'], 'Bug', 'Task', 'BUG-31')).toBe(
      'Severity, Steps and Build are Bug fields. Task cards don’t have them, so they stay on BUG-31 in the Trash.',
    );
  });
});

describe('refParts', () => {
  it('splits card numbers out of a sentence, keeping punctuation outside them', () => {
    expect(refParts('Merge US-15 into T-8.')).toEqual(['Merge ', 'US-15', ' into ', 'T-8', '.']);
    expect(refParts('(US-15, I-2): moved')).toEqual(['(', 'US-15', ', ', 'I-2', '): moved']);
  });

  it('leaves words with no number whole, and a sentence with none as one part', () => {
    expect(refParts('Keep Both is off for well-known reasons')).toEqual([
      'Keep Both is off for well-known reasons',
    ]);
    expect(refParts('')).toEqual(['']);
    expect(refParts('-12 and a-')).toEqual(['-12 and a-']);
  });

  it('reads a long run of one character in one pass', () => {
    const long = '!'.repeat(50_000) + '-' + '!'.repeat(50_000);
    expect(refParts(long)).toEqual([long]);
  });
});
