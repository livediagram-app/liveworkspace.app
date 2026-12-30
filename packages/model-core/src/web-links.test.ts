import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { WEB_ADDRESS_MAX, linkedTextParts, webAddress } from './web-links';

// liveworkspace/docs/specs/022-interface-design/linked-text.md
const links = (text: string) =>
  linkedTextParts(text)
    .filter((p) => p.href)
    .map((p) => [p.text, p.href]);
const shown = (text: string) =>
  linkedTextParts(text)
    .map((p) => p.text)
    .join('');

describe('addresses in text', () => {
  it('links an address and keeps the words around it', () => {
    expect(linkedTextParts('See https://example.com/a?b=1#c now')).toEqual([
      { text: 'See ' },
      { text: 'https://example.com/a?b=1#c', href: 'https://example.com/a?b=1#c' },
      { text: ' now' },
    ]);
    expect(linkedTextParts('no address')).toEqual([{ text: 'no address' }]);
    expect(linkedTextParts('')).toEqual([{ text: '' }]);
  });

  it('links several, over lines, in any case, and a bare www. one as https', () => {
    expect(links('http://a.com\nHTTPS://B.com/X www.example.com/y')).toEqual([
      ['http://a.com', 'http://a.com/'],
      ['HTTPS://B.com/X', 'https://b.com/X'],
      ['www.example.com/y', 'https://www.example.com/y'],
    ]);
  });

  it.each([
    ['https://a.com/x.', 'https://a.com/x'],
    ['https://a.com/x, and', 'https://a.com/x'],
    ['https://a.com/x?!', 'https://a.com/x'],
    ['(https://a.com/x)', 'https://a.com/x'],
    ['(see https://a.com/x).', 'https://a.com/x'],
    ['[https://a.com/x]', 'https://a.com/x'],
    ['"https://a.com/x"', 'https://a.com/x'],
    ['“https://a.com/x”', 'https://a.com/x'],
    ['<https://a.com/x>', 'https://a.com/x'],
    ['`https://a.com/x`', 'https://a.com/x'],
    ['**https://a.com/x**', 'https://a.com/x'],
    ['https://a.com/x(', 'https://a.com/x'],
    ['见https://a.com/x。', 'https://a.com/x'],
  ])('leaves the punctuation around it out: %s', (text, href) => {
    expect(links(text)).toEqual([[href, href]]);
    expect(shown(text)).toBe(text);
  });

  it('keeps brackets the address opened itself', () => {
    const wiki = 'https://en.wikipedia.org/wiki/Link_(film)';
    expect(links(`(${wiki})`)).toEqual([[wiki, wiki]]);
    expect(links('https://a.com/?q[]=1.')[0]![0]).toBe('https://a.com/?q[]=1');
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript://www.example.com/%0aalert(1)',
    'data:text/html,<b>x</b>',
    'vbscript:x',
    'file:///etc/passwd',
    'ftp://www.example.com/a',
    'mailto:sam@www.example.com',
    'https://',
    'https://?',
    'http://[bad',
    'https://bank.com@evil.com/',
    'https://user:pass@evil.com/',
    'xhttps://a.com',
    'www.',
    'www.example',
    'wwwhttp',
    `https://a.com/${'x'.repeat(WEB_ADDRESS_MAX)}`,
  ])('keeps as text: %s', (text) => {
    expect(linkedTextParts(text)).toEqual([{ text }]);
  });

  it('keeps an address a preview cut short as text', () => {
    expect(links('See https://example.com/lo…')).toEqual([]);
    expect(links('See https://example.com/lo... ok')).toHaveLength(1);
  });

  it('never takes in a character that hides or reorders what is shown', () => {
    expect(links('https://a.com/\u202Emoc.b')[0]![0]).toBe('https://a.com/');
    expect(links('https://a.com/x\u200By')[0]![0]).toBe('https://a.com/x');
    expect(links('https://a.com/x\u00A0y')[0]![0]).toBe('https://a.com/x');
  });
});

describe('Markdown links', () => {
  it('shows the words, linked to the address', () => {
    expect(linkedTextParts('Read [the plan](https://a.com/p_(1)), then reply')).toEqual([
      { text: 'Read ' },
      { text: 'the plan', href: 'https://a.com/p_(1)' },
      { text: ', then reply' },
    ]);
    expect(links('[ site ](www.example.com)')).toEqual([['site', 'https://www.example.com/']]);
    expect(links('[a](https://a.com)[b](https://b.com)')).toHaveLength(2);
  });

  it.each([
    '[click](javascript:alert(1))',
    '[click](data:text/html,x)',
    '[click](/settings)',
    '[click](https://bank.com@evil.com)',
    '[](nothing)',
    '[x] done',
    '[open',
    '[a\nb](x)',
  ])('keeps as written: %s', (text) => {
    expect(linkedTextParts(text)).toEqual([{ text }]);
  });

  it('links the address itself where the Markdown is not whole', () => {
    expect(links('[](https://a.com/x)')).toEqual([['https://a.com/x', 'https://a.com/x']]);
    expect(links('[a](https://a.com/x "title")')[0]![0]).toBe('https://a.com/x');
    expect(links('[a\u202Eb](https://a.com/x)')[0]![0]).toBe('https://a.com/x');
  });

  it('never shows one site’s address on a link to another', () => {
    expect(links('[https://bank.com](https://evil.com)')).toEqual([
      ['https://bank.com', 'https://bank.com/'],
      ['https://evil.com', 'https://evil.com/'],
    ]);
    expect(links('[www.bank.com](https://evil.com)')[0]![1]).toBe('https://www.bank.com/');
    expect(links('[at https://bank.com now](https://evil.com)')).toHaveLength(2);
    expect(links('[https://a.com/long](https://www.a.com/long/er)')).toEqual([
      ['https://a.com/long', 'https://www.a.com/long/er'],
    ]);
  });
});

it('webAddress reads one whole address', () => {
  expect(webAddress('https://a.com')).toBe('https://a.com/');
  expect(webAddress('see https://a.com')).toBeNull();
});

it('stays linear on very long worst cases', () => {
  const n = 100_000;
  const hostile = [
    '['.repeat(n),
    '[a]('.repeat(n / 4),
    '[a](https://a.com'.repeat(n / 16),
    '[a](https://a.com/ '.repeat(n / 16),
    `[${'a'.repeat(n)}`,
    `https://a.com/${'.'.repeat(n)}`,
    `https://a.com/${'('.repeat(n)}`,
    `https://a.com/${')'.repeat(n)}`,
    'https://'.repeat(n / 8),
    'www.'.repeat(n / 4),
    'h'.repeat(n),
    'https://a.com '.repeat(n / 16),
  ];
  const ms = cpuMsOf(() => {
    for (const text of hostile) linkedTextParts(text);
  });
  expect(ms).toBeLessThan(cpuBudgetMs(1_000));
});
