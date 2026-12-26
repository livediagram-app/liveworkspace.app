// Where the addresses sit in a run of words (addresses.ts), found in one pass.
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { addressSpans } from './addresses';
import { wordsHtml } from './render-html';

const spans = (text: string) => addressSpans(text).map(([s, e]) => text.slice(s, e));

describe('addressSpans', () => {
  it('finds an email address, leaving the sentence its full stop', () => {
    expect(spans('Mail hello@fieldwork.studio.')).toEqual(['hello@fieldwork.studio']);
    expect(spans('mail:a@b.co.uk; then')).toEqual(['mail:a@b.co.uk']);
  });

  it('ends an email address on its last letter or digit after a dot', () => {
    expect(spans('a@b.c!.')).toEqual(['a@b.c']);
    expect(spans('a@b!.')).toEqual([]);
    expect(spans('a@.bc')).toEqual([]);
  });

  it('needs a name before the @ and a host after it', () => {
    expect(spans('@a.bc')).toEqual([]);
    expect(spans('a@@b.cd')).toEqual([]);
  });

  it('reads on after an address in the same word', () => {
    expect(spans('a@b.c!@d.ef')).toEqual(['a@b.c', '!@d.ef']);
    expect(spans('q@r.st@u.vw')).toEqual(['q@r.st']);
  });

  it('finds a web address from a word edge to its last letter', () => {
    expect(spans('x https://a.b/c), www.d.e')).toEqual(['https://a.b/c', 'www.d.e']);
    expect(spans('a@b.c\twww.x')).toEqual(['a@b.c', 'www.x']);
  });

  it('needs a web address to start a word and to hold more than its prefix', () => {
    expect(spans('nowww.x.y')).toEqual([]);
    expect(spans('http://.')).toEqual([]);
    expect(spans('see https://')).toEqual([]);
  });

  it('reads an email address first where both start on one character', () => {
    expect(spans('www.a@b.cd')).toEqual(['www.a@b.cd']);
  });

  it('stays linear on a long word that is no address', () => {
    const bangs = '!'.repeat(40_000);
    const dots = `!@!.${'!.'.repeat(20_000)}`;
    const ats = `${'a@'.repeat(20_000)}`;
    for (const text of [bangs, dots, ats]) {
      expect(spans(text)).toEqual([]);
      expect(cpuMsOf(() => wordsHtml(text))).toBeLessThan(cpuBudgetMs(100));
    }
  });
});
