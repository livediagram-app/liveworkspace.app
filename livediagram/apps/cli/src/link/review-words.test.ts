import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { REVIEW_DETAIL_CHARS, REVIEW_DETAIL_CONTEXT } from './constants';
import { changeText, shortWords, wordsAround } from './review-words';

// Old and new words (docs/specs/027-repositories/blueprints/link-review.md "Words").

const many = (word: string, n: number) => Array.from({ length: n }, () => word).join(' ');

describe('wordsAround', () => {
  it('keeps short words whole', () => {
    expect(wordsAround('image storage limit', 'file storage limit')).toEqual([
      'image storage limit',
      'file storage limit',
    ]);
  });

  it('shortens long words around where they differ, back to whole words', () => {
    const note = (kind: string) =>
      `SUBSCRIPTION binding, SUBSCRIPTION_KEY: an owner's plan and its ${kind} storage limit`;
    expect(wordsAround(note('image'), note('file'))).toEqual([
      "…an owner's plan and its image storage limit",
      "…an owner's plan and its file storage limit",
    ]);
    const [was, now] = wordsAround(
      `${many('before', 40)} red ${many('after', 40)}`,
      `${many('before', 40)} blue ${many('after', 40)}`,
    );
    expect(was).toMatch(/^…(before )+red( after)+…$/);
    expect(now).toMatch(/^…(before )+blue( after)+…$/);
  });

  it.each([
    ['words added at the end', many('same', 60), `${many('same', 60)} and the new end`, 'new'],
    ['words added at the start', many('same', 60), `new ${many('same', 60)}`, 'new'],
    ['a word with no spaces', 'x'.repeat(300), `${'x'.repeat(150)}Y${'x'.repeat(150)}`, 'Y'],
    ['all of it', many('old', 100), many('new', 100), 'new'],
    ['two far places', `a ${many('same', 90)} b`, `new ${many('same', 90)} d`, 'new'],
  ])('shows the difference for %s, and stays short', (_what, before, after, seen) => {
    const [was, now] = wordsAround(before, after);
    expect(now).toContain(seen);
    expect(was).not.toBe(now);
    for (const text of [was, now])
      expect(Array.from(text).length).toBeLessThanOrEqual(REVIEW_DETAIL_CHARS + 2);
  });

  it('never splits an emoji', () => {
    const [was, now] = wordsAround('\u{1f600}'.repeat(200), `${'\u{1f600}'.repeat(199)}\u{1f601}`);
    expect(now).toBe(`…${'\u{1f600}'.repeat(REVIEW_DETAIL_CONTEXT)}\u{1f601}`);
    expect(was).toBe(`…${'\u{1f600}'.repeat(REVIEW_DETAIL_CONTEXT + 1)}`);
  });
});

describe('shortWords', () => {
  it('keeps the start of long words', () => {
    expect(shortWords(' a\n b ')).toBe('a b');
    expect(shortWords('abcdef', 3)).toBe('abc…');
  });
});

describe('changeText', () => {
  it.each([
    ['note: image, now file', 'image', 'file', null],
    ['note added: hello', null, 'hello', 'added'],
    ['note removed: hello', 'hello', '', 'removed'],
    ['note added', null, null, 'added'],
    ['note changed', null, null, null],
    ['note changed', 'same', 'same', null],
    ['note changed, only in its spacing', 'a b', 'a\n\nb', null],
    ['note: \\*a\\*, now @&#8203;octocat', '*a*', '@octocat', null],
  ] as const)('%s', (text, before, after, one) => {
    expect(changeText('note', before, after, one)).toBe(text);
  });

  it('reads a very long note once', () => {
    const long = (word: string) => `${'note `*[@# '.repeat(20_000)}${word} ${'x'.repeat(200_000)}`;
    const [was, now] = [long('old'), long('new')];
    expect(changeText('note', was, now, null)).toContain('new');
    expect(cpuLeastMsOf(() => changeText('note', was, now, null), 3)).toBeLessThan(
      cpuBudgetMs(250),
    );
  });
});
