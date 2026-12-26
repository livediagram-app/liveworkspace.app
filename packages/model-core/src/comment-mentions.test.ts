import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';
import {
  assignHandles,
  mentionHandle,
  mentionTokens,
  mentionSegments,
  scrubMentions,
  mentionsInText,
  sanitizeMentions,
  textMentions,
  type CommentMention,
  handlesWithoutIds,
  jsonWithMentionsByName,
  withMentionsByName,
} from './comment-mentions';

// docs/specs/012-collaboration/comment-mentions.md

const tom: CommentMention = {
  userId: 'u1',
  memberId: 'm1',
  name: 'Thomas McClean',
  handle: 'thomas-mcclean',
};

describe('mentionHandle', () => {
  it('kebab-cases a name and folds accents', () => {
    expect(mentionHandle('Thomas McClean')).toBe('thomas-mcclean');
    expect(mentionHandle('  Zoë  O’Brien ')).toBe('zoe-o-brien');
    expect(mentionHandle('!!!')).toBe('');
  });

  it('never ends on a dash when a long name is cut, so the handle reads back as a chip', () => {
    const handle = mentionHandle(`${'a'.repeat(99)} B`);
    expect(handle).toBe('a'.repeat(99));
    const mention = { ...tom, handle };
    expect(mentionSegments(`hi @${handle}`, [mention]).at(-1)?.mention).toEqual(mention);
  });
});

describe('assignHandles', () => {
  it('suffixes duplicates in list order and falls back to the email', () => {
    const out = assignHandles([
      { name: 'Sam Lee' },
      { name: 'Sam Lee' },
      { name: '', email: 'priya.k@example.com' },
      { name: '' },
    ]);
    expect(out.map((p) => p.handle)).toEqual(['sam-lee', 'sam-lee-2', 'priya-k', 'teammate']);
  });

  it('keeps a suffixed handle within the field limit, so saving never drops it', () => {
    const long = 'a'.repeat(120);
    const [first, second] = assignHandles([{ name: long }, { name: long }]).map((p) => p.handle);
    expect(first).toHaveLength(100);
    expect(second).toBe(`${'a'.repeat(98)}-2`);
    const [, dashed] = assignHandles([
      { name: `${'a'.repeat(98)} bb` },
      { name: `${'a'.repeat(98)} bb` },
    ]);
    expect(dashed!.handle).toBe(`${'a'.repeat(98)}-2`);
  });

  it('never suffixes onto a handle someone already has', () => {
    const handles = (names: string[]) =>
      assignHandles(names.map((name) => ({ name }))).map((p) => p.handle);
    expect(handles(['Sam Lee', 'Sam Lee', 'Sam Lee 2'])).toEqual([
      'sam-lee',
      'sam-lee-2',
      'sam-lee-2-2',
    ]);
    expect(handles(['Sam Lee 2', 'Sam Lee', 'Sam Lee', 'Sam Lee'])).toEqual([
      'sam-lee-2',
      'sam-lee',
      'sam-lee-3',
      'sam-lee-4',
    ]);
    const many = handles(Array.from({ length: 500 }, () => 'Sam'));
    expect(new Set(many).size).toBe(500);
  });
});

describe('textMentions', () => {
  it('matches a whole @handle token only', () => {
    expect(textMentions('hey @thomas-mcclean!', 'thomas-mcclean')).toBe(true);
    expect(textMentions('@thomas-mcclean-2 hi', 'thomas-mcclean')).toBe(false);
    expect(textMentions('mail me@thomas-mcclean', 'thomas-mcclean')).toBe(false);
    expect(textMentions('no mention', 'thomas-mcclean')).toBe(false);
  });
});

describe('mentionsInText', () => {
  it('keeps only mentions still in the text, once each', () => {
    const sam = { ...tom, userId: 'u2', memberId: 'm2', handle: 'sam' };
    expect(mentionsInText('@thomas-mcclean and @thomas-mcclean', [tom, tom, sam])).toEqual([tom]);
  });
});

describe('sanitizeMentions', () => {
  it('keeps well-formed entries and drops the rest', () => {
    expect(
      sanitizeMentions([
        tom,
        { userId: null, memberId: 'm9', name: 'Invited', handle: 'invited' },
        { userId: null, name: 'No key', handle: 'x' },
        { userId: 'u', name: 'x'.repeat(101), handle: 'x' },
        'junk',
      ]),
    ).toEqual([tom, { userId: null, memberId: 'm9', name: 'Invited', handle: 'invited' }]);
    expect(sanitizeMentions('nope')).toBeUndefined();
    expect(sanitizeMentions([])).toBeUndefined();
  });

  it('caps the list at 20', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({
      ...tom,
      userId: `u${i}`,
      handle: `h${i}`,
    }));
    expect(sanitizeMentions(many)).toHaveLength(20);
  });
});

describe('mentionSegments', () => {
  it('splits matching handles out as mention runs', () => {
    expect(mentionSegments('hi @thomas-mcclean, and @nobody', [tom])).toEqual([
      { text: 'hi ' },
      { text: '@thomas-mcclean', mention: tom },
      { text: ', and @nobody' },
    ]);
    expect(mentionSegments('plain', undefined)).toEqual([{ text: 'plain' }]);
  });

  it('chips only whole tokens, as textMentions reads them', () => {
    const text = 'hi @thomas-mcclean and @thomas-mcclean_x and @thomas-mcclean-';
    expect(textMentions('@thomas-mcclean_x', tom.handle)).toBe(false);
    expect(mentionSegments(text, [tom])).toEqual([
      { text: 'hi ' },
      { text: '@thomas-mcclean', mention: tom },
      { text: ' and @thomas-mcclean_x and @thomas-mcclean-' },
    ]);
  });

  it('stays linear on a long run of hyphenated words', () => {
    const text = `@${'a-'.repeat(50_000)}_`;
    const started = process.cpuUsage();
    expect(mentionSegments(text, [tom])).toEqual([{ text }]);
    const { user, system } = process.cpuUsage(started);
    expect((user + system) / 1000).toBeLessThan(500);
  });
});

describe('scrubMentions (Work Tracker 1947)', () => {
  const tokens = mentionTokens([{ name: 'Ada Lovelace' }, { name: 'Al' }], 'Deleted account');

  it('replaces whole mentions by name and by handle, and nothing that only starts the same', () => {
    expect(
      scrubMentions(
        '@Ada Lovelace, @ada-lovelace: see @al and @Al. Not @alice, @al-2, @Ada Lovelaces, ada@al.com or al@x',
        tokens,
      ),
    ).toBe(
      '@Deleted account, @deleted-account: see @deleted-account and @Deleted account. Not @alice, @al-2, @Ada Lovelaces, ada@al.com or al@x',
    );
  });

  it('leaves a plain name with no @ alone, and text with nothing to look for', () => {
    expect(scrubMentions('Ada Lovelace said hi to Al', tokens)).toBe('Ada Lovelace said hi to Al');
    expect(scrubMentions('@Ada Lovelace', [])).toBe('@Ada Lovelace');
  });

  it('takes a handle as given, a suffixed one included, and skips blanks', () => {
    expect(
      mentionTokens([{ name: ' ', handle: 'ada-lovelace-2' }, { name: null }], 'Deleted account'),
    ).toEqual([{ text: '@ada-lovelace-2', becomes: '@deleted-account' }]);
    expect(mentionTokens([{ name: '***' }], 'Deleted account')).toEqual([
      { text: '@***', becomes: '@Deleted account' },
    ]);
  });

  it('stays linear on a long run of near misses', () => {
    const long = mentionTokens([{ name: 'a'.repeat(120) }, { name: 'b'.repeat(120) }], 'X');
    const text = `@${'a'.repeat(119)}`.repeat(2_000) + '@'.repeat(50_000);
    const started = cpuNowMs();
    expect(scrubMentions(text, long)).toBe(text);
    expect(cpuNowMs() - started).toBeLessThan(cpuBudgetMs(500));
  });
});

// docs/specs/012-collaboration/comment-mentions.md "Reading a mention": who cannot edit reads a mention by name.
describe('mentions by name', () => {
  const robin = { userId: 'u1', memberId: 'm1', name: 'Robin', handle: 'robin' };
  const named = { userId: null, name: 'Robin', handle: 'robin' };

  it('takes the ids and keeps what the chip is drawn from', () => {
    expect(withMentionsByName({ text: '@robin', mentions: [robin] })).toEqual({
      text: '@robin',
      mentions: [named],
    });
    expect(mentionSegments('@robin', [named])).toEqual([{ text: '@robin', mention: named }]);
    const none = { text: 'x', mentions: [named] };
    expect(withMentionsByName(none)).toBe(none);
  });

  it('reaches every mention in a payload however deep, and leaves the rest and a payload with none alone', () => {
    const payload = { op: [{ el: { cells: { a: { comments: [{ mentions: [robin] }] } } } }] };
    const out = jsonWithMentionsByName(JSON.stringify({ ...payload, mentions: ['x', robin] }));
    expect(JSON.parse(out)).toEqual({
      op: [{ el: { cells: { a: { comments: [{ mentions: [named] }] } } } }],
      mentions: ['x', named],
    });
    const words = JSON.stringify({ text: '"mentions":[{"userId":"u1"}]' });
    expect(jsonWithMentionsByName(words)).toBe(words);
  });

  it('names the handles sent without an id', () => {
    expect(handlesWithoutIds([robin, named, null, { name: 'x' }, 'y'])).toEqual(['robin']);
    expect(handlesWithoutIds('robin')).toEqual([]);
  });
});
