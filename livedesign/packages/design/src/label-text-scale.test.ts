import { describe, expect, it } from 'vitest';
import { withPickedTextSize } from './label-text-scale';
import { layOutPages, type Page } from './page';
import { pageTurned } from './pages-edits';
import { TEXT_SCALE_MIN } from '@liveworkspace/design-model/validate';
import { isValidElement } from './element-union';
import type { ShapeElement, StickyElement, Tab, TextElement } from './index';

// docs/specs/007-editor/pages-mode.md "Sizes": a re-fit scales a shape's own label with its box
// (textScale), as it scales a text's text, and every renderer draws it at that scale.

const shape = (extra: Partial<ShapeElement> = {}): ShapeElement => ({
  id: 's',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 220,
  height: 52,
  label: 'Continue with Google',
  textSize: 16,
  ...extra,
});
const text = (extra: Partial<TextElement> = {}): TextElement => ({
  id: 't',
  type: 'text',
  x: 0,
  y: 0,
  width: 220,
  height: 30,
  label: 'Sign In',
  textSize: 24,
  ...extra,
});
const sticky: StickyElement = {
  id: 'n',
  type: 'sticky',
  x: 0,
  y: 0,
  width: 200,
  height: 200,
  label: 'Note',
};

describe('a picked text size', () => {
  it('drops the scale, so the size picked is the size drawn', () => {
    const picked = withPickedTextSize(shape({ textScale: 0.46 }), 18);
    expect(picked.textSize).toBe(18);
    expect('textScale' in picked).toBe(false);
    expect(picked.label).toBe('Continue with Google');
  });

  it('sets the size on an element without a scale', () => {
    expect(withPickedTextSize(sticky, 'lg')).toEqual({ ...sticky, textSize: 'lg' });
  });
});

describe('turning a page', () => {
  // A column as tall as a portrait A4 page's margin box, so a landscape turn has to shrink it.
  const page: Page = { id: 'p', orientation: 'portrait' };
  const tall = (): Tab => {
    const r = layOutPages([page])[0]!.rect;
    return {
      id: 't',
      name: 'T',
      pages: [page],
      elements: [
        shape({ x: r.x + 100, y: r.y + 40, width: 300, height: r.height - 80 }),
        text({ x: r.x + 100, y: r.y + 60 }),
        { ...sticky, x: r.x + 120, y: r.y + 300 },
        shape({ id: 'floor', x: r.x + 100, y: r.y + 400, textScale: TEXT_SCALE_MIN }),
      ],
    };
  };

  it("scales a shape's label with its box, as a text's text", () => {
    const out = pageTurned(tall(), 'p', 'landscape');
    if (!('tab' in out)) throw new Error('refused');
    const [box, words, note, floor] = out.tab.elements as [
      ShapeElement,
      TextElement,
      StickyElement,
      ShapeElement,
    ];
    expect(box.textScale).toBeGreaterThan(0);
    expect(box.textScale).toBeLessThan(1);
    expect(box.textScale).toBe(words.textScale);
    expect('textScale' in note).toBe(false);
    // However often it is turned, the scale stays one a stored element takes.
    expect(floor.textScale).toBe(TEXT_SCALE_MIN);
    expect(isValidElement(floor)).toBe(true);
  });
});
