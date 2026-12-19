// docs/specs/020-import-export/pdf-import.md "Its words become its description".
import { describe, expect, it } from 'vitest';
import { IMAGE_ALT_MAX } from '@livedocuments/document';
import { pageAltText } from './alt-text';

describe('pageAltText', () => {
  it('is the page’s text on one line', () => {
    expect(pageAltText('  Quarterly\nreview \t 2026 ')).toBe('Quarterly review 2026');
  });

  it('is empty for a page with no text', () => {
    expect(pageAltText(' \n ')).toBe('');
  });

  it('keeps a text of exactly the limit', () => {
    const text = 'a'.repeat(IMAGE_ALT_MAX);
    expect(pageAltText(text)).toBe(text);
  });

  it('cuts a longer page at the last whole word, with an ellipsis', () => {
    const words = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ');
    const alt = pageAltText(words);
    expect(alt.length).toBeLessThanOrEqual(IMAGE_ALT_MAX);
    expect(alt.endsWith('…')).toBe(true);
    expect(words.startsWith(alt.slice(0, -1))).toBe(true);
    expect(words.charAt(alt.length - 1)).toBe(' ');
  });

  it('cuts one long word where it must, and drops trailing punctuation before the ellipsis', () => {
    expect(pageAltText('x'.repeat(400))).toBe(`${'x'.repeat(IMAGE_ALT_MAX - 1)}…`);
    const text = `${'y'.repeat(200)}, ${'z'.repeat(100)}`;
    expect(pageAltText(text)).toBe(`${'y'.repeat(200)}…`);
  });
});
