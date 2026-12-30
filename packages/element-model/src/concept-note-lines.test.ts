// A chevron stage's note (docs/specs/009-elements/concept-graphics.md "Chevrons"): it wraps over two lines before it
// shrinks, and is cut with an ellipsis only once two lines at the smallest size cannot hold it.
import { describe, expect, it } from 'vitest';
import { lineChars } from './svg-render-web';
import { noteLines } from './svg-render-concept';

describe('noteLines', () => {
  it('keeps a short note on one line at its size', () => {
    expect(noteLines('A first chat', 240, 76, 14)).toEqual({ lines: ['A first chat'], px: 14 });
  });

  it('wraps a longer note over two lines at its size before shrinking it', () => {
    const fit = noteLines('Ideas to choose from, drawn and priced with you', 200, 76, 14);
    expect(fit.px).toBe(14);
    expect(fit.lines).toHaveLength(2);
    expect(fit.lines.join(' ')).toBe('Ideas to choose from, drawn and priced with you');
    expect(fit.lines.every((l) => l.length <= lineChars(200, 14))).toBe(true);
  });

  it('shrinks only once two lines cannot hold it, then cuts the second line', () => {
    const long = 'word '.repeat(30).trim();
    const fit = noteLines(long, 160, 76, 14);
    expect(fit.px).toBe(10);
    expect(fit.lines).toHaveLength(2);
    expect(fit.lines[1]!.endsWith('…')).toBe(true);
    expect(fit.lines[0]!.endsWith('…')).toBe(false);
  });

  it('keeps one line where its slot is too short for two', () => {
    const fit = noteLines('Ideas to choose from, drawn and priced with you', 120, 20, 14);
    expect(fit.lines).toHaveLength(1);
    expect(fit.lines[0]!.endsWith('…')).toBe(true);
  });
});
