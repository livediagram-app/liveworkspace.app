import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { codeSpan, commentText, fenceFor, markdownText, plainLine } from './markdown';

// Names and outlines made safe in Markdown (docs/specs/027-repositories/blueprints/repository-link.md "INDEX.md",
// RL32).

describe('markdownText', () => {
  it('escapes every character Markdown reads, and a leading list marker', () => {
    expect(markdownText('a\\b `c` *d* _e_ [f] <g> #h |i| ~j')).toBe(
      'a\\\\b \\`c\\` \\*d\\* \\_e\\_ \\[f\\] \\<g\\> \\#h \\|i\\| \\~j',
    );
    expect(markdownText('- item')).toBe('\\- item');
    expect(markdownText('+ item')).toBe('\\+ item');
    expect(markdownText('12. Steps')).toBe('12\\. Steps');
    expect(markdownText('Home screen 2.0')).toBe('Home screen 2.0');
  });
});

describe('markdownText and entities', () => {
  it('escapes an ampersand that starts an entity, and leaves any other', () => {
    expect(markdownText('&#64;octocat &lt;b&gt; &#x40;')).toBe(
      '\\&\\#64;octocat \\&lt;b\\&gt; \\&\\#x40;',
    );
    expect(markdownText('Q&A, R & D; x')).toBe('Q&A, R & D; x');
  });
});

describe('plainLine', () => {
  it('folds white space and drops hidden and direction characters, keeping an emoji whole', () => {
    expect(plainLine(' a\n\tb\u202e c\u200b\u0007 ')).toBe('a b c');
    expect(plainLine('\u{1f469}\u200d\u{1f4bb} ok')).toBe('\u{1f469}\u200d\u{1f4bb} ok');
  });
});

describe('commentText', () => {
  // What GitHub reads once the comment's Markdown is undone: a break is a zero-width space.
  it.each([
    ['a person', 'ask @octocat', 'ask @&#8203;octocat'],
    ['a team', '@acme/ops', '@&#8203;acme/ops'],
    ['an email address', 'me@example.com', 'me@&#8203;example.com'],
    ['an issue', 'see #123', 'see \\#&#8203;123'],
    ['an issue elsewhere', 'acme/shop#7', 'acme/shop\\#&#8203;7'],
    ['an issue by GH', 'gh-12', 'gh-&#8203;12'],
    ['an address', 'https://evil.example/a_b', 'https:&#8203;//evil.example/a\\_b'],
    ['a www address', '_WWW.evil.example', '\\_WWW&#8203;.evil.example'],
    ['a pull request by its path', 'acme/shop/pull/7', 'acme/shop/pull/&#8203;7'],
    ['an issue by its path', '/issues/7 /discussions/8', '/issues/&#8203;7 /discussions/&#8203;8'],
    [
      'an emoji by its name',
      ':tada: :white_check_mark:',
      ':&#8203;tada: :&#8203;white\\_check\\_mark:',
    ],
    ['a commit', 'at 66a67aa7d8', 'at 66a67a&#8203;a7d8'],
    ['maths', '$x$', '<span>$</span>x<span>$</span>'],
    ['a mention as an entity', '&#64;octocat', '\\&\\#&#8203;64;octocat'],
    ['lines', ' a\n\n# b\r\n| c ', 'a \\# b \\| c'],
  ])('stops %s', (_what, text, safe) => {
    expect(commentText(text)).toBe(safe);
  });

  it('leaves everyday words alone', () => {
    expect(commentText('Home screen 2.0, step 12: pay (Q&A)')).toBe(
      'Home screen 2.0, step 12: pay (Q&A)',
    );
    expect(commentText('open 9:30, pull/push')).toBe('open 9:30, pull/push');
    expect(commentText('added decade, colour \u{1f600}')).toBe('added decade, colour \u{1f600}');
  });

  it('reads a very long run of any one character once', () => {
    for (const run of ['a', '@', '&', '&a', ' ', 'GH-', '#', ':', ':a', '/pull/'])
      expect(
        cpuLeastMsOf(() => commentText(run.repeat(50_000) + 'g'), 3),
        run,
      ).toBeLessThan(cpuBudgetMs(100));
  });
});

describe('codeSpan', () => {
  it('wraps in a backtick run one longer than the longest inside, padded beside a backtick', () => {
    expect(codeSpan('tab a "Flow" · 3 elements')).toBe('`tab a "Flow" · 3 elements`');
    expect(codeSpan('a `b` c')).toBe('``a `b` c``');
    expect(codeSpan('`x``')).toBe('``` `x`` ```');
  });
});

describe('fenceFor', () => {
  it('is three backticks, or one more than the longest run in the text', () => {
    expect(fenceFor('no ticks')).toBe('```');
    expect(fenceFor('a ``` b')).toBe('````');
    expect(fenceFor('a ````` b')).toBe('``````');
  });
});
