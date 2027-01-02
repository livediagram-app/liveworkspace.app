import { describe, expect, it } from 'vitest';
import { safeLink } from './links';

describe('a PDF’s links', () => {
  it('opens web pages and email addresses', () => {
    expect(safeLink('https://example.com/a?b=c')).toBe('https://example.com/a?b=c');
    expect(safeLink('http://example.com')).toBe('http://example.com/');
    expect(safeLink('mailto:hello@example.com')).toBe('mailto:hello@example.com');
  });

  it('opens nothing else', () => {
    for (const bad of [
      'javascript:alert(1)',
      ' JaVaScRiPt:alert(1)',
      'java\nscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:x',
      'file:///etc/passwd',
      'blob:https://example.com/x',
      'example.com',
      '/relative',
      '',
      null,
      undefined,
      7,
      `https://example.com/${'a'.repeat(5_000)}`,
    ])
      expect(safeLink(bad), String(bad).slice(0, 40)).toBeNull();
  });
});
