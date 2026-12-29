import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { inlineLinks, inlineParts, plainText } from './inline';

// A guide's inline text (lib/blog/inline.ts): words, `[words](href)` links and backtick code, read left to right.
describe('inlineParts', () => {
  it('reads words, links and code in order', () => {
    expect(inlineParts('See [Send to Plan](/help/x/) and run `claude mcp add` now.')).toEqual([
      { text: 'See ' },
      { text: 'Send to Plan', href: '/help/x/' },
      { text: ' and run ' },
      { text: 'claude mcp add', code: true },
      { text: ' now.' },
    ]);
  });

  it('keeps marks that open nothing whole as text', () => {
    for (const line of [
      'a [b] c',
      'a [b](c d) e',
      'a [](x) b',
      'a [b]( ) c',
      'a [b](x',
      'a ` b',
      'a `` b',
      '[',
      '`',
    ])
      expect(plainText(line)).toBe(line);
    expect(inlineParts('')).toEqual([]);
  });

  it('opens a link at the nearest [ before its ](', () => {
    expect(inlineParts('a [b [c](x) d')).toEqual([
      { text: 'a [b ' },
      { text: 'c', href: 'x' },
      { text: ' d' },
    ]);
  });

  it('reads code before a link and a link before code', () => {
    expect(inlineLinks('`a` [b](c) `d` [e](f)')).toEqual(['c', 'f']);
    expect(plainText('`a` [b](c) `d` [e](f)')).toBe('a b d e');
  });

  it('reads a long line of marks that open nothing in one pass', () => {
    for (const line of [
      '['.repeat(60_000),
      '[a]('.repeat(20_000),
      '`'.repeat(60_000),
      '[`'.repeat(30_000),
      `${'['.repeat(30_000)}](x)`,
    ])
      expect(cpuMsOf(() => inlineParts(line))).toBeLessThan(cpuBudgetMs(200));
  });
});
