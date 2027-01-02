import { describe, expect, it } from 'vitest';
import { matchCandidates, mentionQueryAt, pickedMention } from './mention-pick';

// liveworkspace/docs/specs/011-workbench/mention-picking.md.

describe('mentionQueryAt', () => {
  it('finds the @query the caret ends, at the start or after a space', () => {
    expect(mentionQueryAt('@pri', 4)).toEqual({ start: 0, text: 'pri' });
    expect(mentionQueryAt('hi @Pri', 7)).toEqual({ start: 3, text: 'pri' });
    expect(mentionQueryAt('hi @', 4)).toEqual({ start: 3, text: '' });
  });

  it('ignores an email address and a finished word', () => {
    expect(mentionQueryAt('me@pri', 6)).toBeNull();
    expect(mentionQueryAt('@priya done', 11)).toBeNull();
  });
});

describe('matchCandidates', () => {
  const priya = { name: 'Priya Kaur', handle: 'priya-kaur' };
  const sam = { name: 'Sam Lee', handle: 'sam-lee' };
  it('matches the handle or any word of the name, six at most', () => {
    expect(matchCandidates([priya, sam], 'kau')).toEqual([priya]);
    expect(matchCandidates([priya, sam], 'sam-')).toEqual([sam]);
    expect(matchCandidates([priya, sam], '')).toEqual([priya, sam]);
    expect(matchCandidates(Array(9).fill(sam), 's')).toHaveLength(6);
  });
});

describe('pickedMention', () => {
  // `|` is the caret, before and after.
  const pick = (words: string) => {
    const caret = words.indexOf('|');
    const text = words.replace('|', '');
    const { from, to, insert } = pickedMention(
      text,
      mentionQueryAt(text, caret)!.start,
      caret,
      'priya',
    );
    return `${text.slice(0, from)}${insert}|${text.slice(to)}`;
  };
  it.each([
    ['hi @pr|', 'hi @priya |'],
    ['hi @pr| there', 'hi @priya |there'],
    ['hi @pr|\u00a0there', 'hi @priya |there'],
    ['hi @|there', 'hi @priya |there'],
    ['hi @pr|\nthere', 'hi @priya |\nthere'],
    ['hi @pr|, there', 'hi @priya|, there'],
    ['(hi @pr|)', '(hi @priya|)'],
    ['hi @pr|。', 'hi @priya|。'],
    ['hi @pr|…', 'hi @priya|…'],
  ])('%j becomes %j', (before, after) => {
    expect(pick(before)).toBe(after);
  });
});
