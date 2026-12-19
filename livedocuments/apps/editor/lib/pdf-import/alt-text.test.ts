// docs/specs/020-import-export/pdf-import.md "Its words become its description".
import { describe, expect, it } from 'vitest';
import { IMAGE_ALT_MAX } from '@livedocuments/document';
import { pageAltText, pageNotesText } from './alt-text';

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

describe('pageNotesText', () => {
  it('keeps the page’s lines, collapsing spaces and dropping blank lines', () => {
    expect(pageNotesText('  Title \n\n  first   line\nsecond\t line \n ', 100)).toBe(
      'Title\nfirst line\nsecond line',
    );
    expect(pageNotesText(' \n ', 100)).toBe('');
  });

  it('cuts a longer page at a whole word, across lines, with an ellipsis', () => {
    expect(pageNotesText('one two\nthree four', 13)).toBe('one two…');
    expect(pageNotesText('one two\nthree four', 17)).toBe('one two\nthree…');
    expect(pageNotesText('one two\nthree four', 100)).toBe('one two\nthree four');
  });
});
