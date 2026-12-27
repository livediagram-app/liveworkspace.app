import { describe, expect, it } from 'vitest';
import { linkFromText, withLinkObject } from './link-text';

describe('linkFromText', () => {
  it('reads a web or mail address, and a host typed without its scheme', () => {
    expect(linkFromText(' https://example.com/a?b=c ')).toEqual({
      kind: 'url',
      url: 'https://example.com/a?b=c',
    });
    expect(linkFromText('mailto:team@example.com')?.url).toBe('mailto:team@example.com');
    expect(linkFromText('docs.example.com/guide')?.url).toBe('https://docs.example.com/guide');
  });

  it('reads nothing else as a link', () => {
    for (const text of ['', 'javascript:alert(1)', 'tab:t2', 'see the doc', 'https://a b', 'v1.2'])
      expect(linkFromText(text)).toBeNull();
  });
});

describe('withLinkObject', () => {
  it('makes a link written as text one, and leaves any other element', () => {
    expect(withLinkObject({ id: 'a', link: 'https://example.com' })).toEqual({
      id: 'a',
      link: { kind: 'url', url: 'https://example.com' },
    });
    for (const el of [{ id: 'a' }, { link: { kind: 'tab', tabId: 't' } }, { link: 'nowhere' }])
      expect(withLinkObject(el)).toBe(el);
  });
});
