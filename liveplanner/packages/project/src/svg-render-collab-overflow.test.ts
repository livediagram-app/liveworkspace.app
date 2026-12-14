import { describe, expect, it } from 'vitest';
import { fitLine, wrapLines } from './svg-render-face-kit';

// A face's text exports without running off its element (docs/specs/020-import-export/export-fidelity.md).

describe('fitLine', () => {
  it('keeps a short line and cuts a long one with an ellipsis', () => {
    expect(fitLine('Retro', 200, 10)).toBe('Retro');
    const cut = fitLine('x'.repeat(100), 52, 10);
    expect(cut.endsWith('…')).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(10);
  });

  it('cuts a single word longer than a wrapped line', () => {
    const [line] = wrapLines('y'.repeat(200), 104, 10, 2);
    expect(line!.length).toBeLessThanOrEqual(20);
    expect(line!.endsWith('…')).toBe(true);
  });
});
