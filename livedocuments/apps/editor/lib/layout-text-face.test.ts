import { beforeEach, describe, expect, it, vi } from 'vitest';
import { labelCssFont, labelWeight, textLinesAt } from '@livedocuments/document';

// docs/specs/007-editor/pages-mode.md "Stacks measured as the canvas sets them" (Work Tracker 1769).
const measured = vi.hoisted(() => ({
  fn: undefined as undefined | ((t: string, f: string) => number),
}));
vi.mock('@liveworkspace/document-editor/lib/article/canvas-text-measure', () => ({
  canvasTextMeasure: () => measured.fn,
}));

import { layoutTextFace } from './layout-text-face';

describe('layoutTextFace', () => {
  beforeEach(() => {
    measured.fn = (text) => text.length * 10;
  });

  it('is absent where the browser cannot measure, so a layout keeps its estimate', () => {
    measured.fn = undefined;
    expect(layoutTextFace({})).toBeUndefined();
  });

  it('measures each text in the face the canvas paints it: its own, else the tab font', () => {
    const face = layoutTextFace({ font: 'inter' }, undefined)!;
    expect(face.measure('abc', '500 22px Inter')).toBe(30);
    expect(face.family({ type: 'text', x: 0, width: 10 })).toMatch(/Inter/);
    expect(face.family({ type: 'text', x: 0, width: 10, font: 'caveat' })).toMatch(/Kalam/);
    expect(
      layoutTextFace({}, undefined)!.family({ type: 'text', x: 0, width: 10 }),
    ).toBeUndefined();
  });

  it('waits for a face still loading, and treats a font it cannot read as not ready', () => {
    const fonts = { check: vi.fn((font: string) => !font.includes('Kalam')) };
    const face = layoutTextFace({}, fonts)!;
    expect(face.ready!('500 22px Inter')).toBe(true);
    expect(face.ready!('500 22px Kalam')).toBe(false);
    const broken = layoutTextFace(
      {},
      {
        check: () => {
          throw new SyntaxError('bad font');
        },
      },
    )!;
    expect(broken.ready!('nonsense')).toBe(false);
    expect(layoutTextFace({}, {})!.ready!('500 22px Inter')).toBe(true);
  });

  it('counts lines in the weight the canvas sets: medium, and 700 bold', () => {
    const fonts: string[] = [];
    measured.fn = (text, font) => {
      fonts.push(font);
      return text.length * 10;
    };
    const face = layoutTextFace({}, undefined)!;
    const el = { type: 'text', x: 0, width: 200, label: 'one two three', textSize: 'md' as const };
    textLinesAt(el, 1, face);
    textLinesAt({ ...el, textBold: true }, 1, face);
    expect(fonts).toContain(labelCssFont({ weight: labelWeight({}), px: 22 }));
    expect(fonts).toContain(labelCssFont({ weight: 700, px: 22 }));
  });
});
