import { describe, expect, it } from 'vitest';
import type { ShapeElement } from './element';
import { supportsFillColor } from './element-colours';
import {
  iconActsAsShape,
  iconGlyphWords,
  iconShapeLine,
  isIconGlyph,
  iconShapeKeepsAspect,
  iconTakesShapeMode,
  isShapeModeIcon,
  withIconMode,
} from './icon-mode';
import { svgIconShape } from './svg-render-image-icon';
import { createShape } from './testing/elements';

// livediagram/docs/specs/004-interface-design/iconography.md "Acts as a shape".
const icon = (over: Partial<ShapeElement> & { aspectLocked?: boolean } = {}): ShapeElement => ({
  ...createShape('icon', 10, 20),
  id: 'el:1',
  width: 200,
  height: 100,
  iconId: 'folder',
  ...over,
});
const art = {
  markup: '<rect x="2" y="4" width="20" height="16"/>',
  colored: false,
  shape: {
    viewBox: '2 4 20 16',
    markup:
      '<rect x="2" y="4" width="20" height="16"/><line x1="2" y1="8" x2="22" y2="8" fill="none"/>',
  },
};

describe('which icons take Shape mode', () => {
  it('is the line art only: not a Technology mark, not an emoji, not a missing id', () => {
    expect(iconTakesShapeMode('folder')).toBe(true);
    expect(iconTakesShapeMode('aws-s3')).toBe(false);
    expect(iconTakesShapeMode('emoji-rocket')).toBe(false);
    expect(iconTakesShapeMode(undefined)).toBe(false);
    expect(isShapeModeIcon(icon())).toBe(true);
    expect(isShapeModeIcon({ ...icon(), shape: 'square' })).toBe(false);
  });

  it('acts as a shape only in Shape mode, and ignores a stored mode on a mark that does not take it', () => {
    expect(iconActsAsShape(icon())).toBe(false);
    expect(iconActsAsShape(icon({ iconMode: 'shape' }))).toBe(true);
    expect(iconActsAsShape(icon({ iconMode: 'shape', iconId: 'aws-s3' }))).toBe(false);
  });

  it('keeps its aspect only when locked', () => {
    expect(iconShapeKeepsAspect({ aspectLocked: true })).toBe(true);
    expect(iconShapeKeepsAspect({})).toBe(false);
  });

  it('shows the fill swatch in Shape mode alone', () => {
    expect(supportsFillColor(icon())).toBe(false);
    expect(supportsFillColor(icon({ iconMode: 'shape' }))).toBe(true);
  });
});

describe('withIconMode', () => {
  it('moves a default caption inside going to Shape, and back beneath going to Icon, keeping the text', () => {
    const shaped = withIconMode(icon({ label: 'Files', textAlignY: 'bottom' }), 'shape');
    expect(shaped).toMatchObject({ iconMode: 'shape', textAlignY: 'middle', label: 'Files' });
    const back = withIconMode(shaped, 'icon');
    expect(back.iconMode).toBeUndefined();
    expect(back).toMatchObject({ textAlignY: 'bottom', label: 'Files' });
    expect(withIconMode(icon(), 'shape').textAlignY).toBe('middle');
  });

  it('keeps any other alignment', () => {
    const top = withIconMode(icon({ textAlignY: 'top' }), 'shape');
    expect(top.textAlignY).toBe('top');
    expect(withIconMode(icon({ iconMode: 'shape', textAlignX: 'left' }), 'icon').textAlignX).toBe(
      'left',
    );
  });

  it('leaves an element that does not take the mode, or is already in it, as it is', () => {
    const tech = icon({ iconId: 'aws-s3' });
    expect(withIconMode(tech, 'shape')).toBe(tech);
    const square = { ...icon(), shape: 'square' };
    expect(withIconMode(square, 'shape')).toBe(square);
    const shaped = icon({ iconMode: 'shape' });
    expect(withIconMode(shaped, 'shape')).toBe(shaped);
    const plain = icon();
    expect(withIconMode(plain, 'icon')).toBe(plain);
  });
});

describe('svgIconShape in Shape mode', () => {
  it('draws the ink box over the whole box, filled, the open lines unfilled', () => {
    const out = svgIconShape(icon({ iconMode: 'shape', aspectLocked: true }), art, '#123', '#abc');
    expect(out).toContain('x="10" y="20" width="200" height="100"');
    expect(out).toContain('viewBox="2 4 20 16"');
    expect(out).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(out).toContain('fill="#abc" stroke="#123"');
    expect(out).toContain('fill="none"/>');
    // Locked: the one uniform scale (min(200/20, 100/16) = 6.25) divides the regular 1.25px.
    expect(out).toContain('stroke-width="0.2"');
  });

  it('stretches when unlocked, the stroke over the mean of the two scales', () => {
    const out = svgIconShape(icon({ iconMode: 'shape', aspectLocked: false }), art, '#123', '#abc');
    expect(out).toContain('preserveAspectRatio="none"');
    // sqrt(10 * 6.25) = 7.9057; 1.25 / 7.9057 = 0.158.
    expect(out).toContain('stroke-width="0.16"');
  });

  it('draws as an icon in Icon mode, with no fill passed, or with no shape art', () => {
    const iconMode = svgIconShape(icon(), art, '#123', '#abc');
    expect(iconMode).toContain('viewBox="0 0 24 24"');
    expect(iconMode).toContain('fill="none"');
    expect(svgIconShape(icon({ iconMode: 'shape' }), art, '#123')).toContain('viewBox="0 0 24 24"');
    expect(
      svgIconShape(icon({ iconMode: 'shape' }), { ...art, shape: undefined }, '#123', '#abc'),
    ).toContain('viewBox="0 0 24 24"');
  });
});

// iconography.md "Acts as a shape" (Work Tracker 1916): a glyph in Shape mode is a shape everywhere else.
describe('isIconGlyph', () => {
  it('is an icon drawn as one, never a glyph in Shape mode or another shape', () => {
    expect(isIconGlyph(icon())).toBe(true);
    expect(isIconGlyph(icon({ iconMode: 'shape' }))).toBe(false);
    // A Technology mark has no Shape mode: a stored one is still an icon.
    expect(isIconGlyph(icon({ iconId: 'aws-s3', iconMode: 'shape' }))).toBe(true);
    expect(isIconGlyph(createShape('square', 0, 0))).toBe(false);
    expect(isIconGlyph({ type: 'text' })).toBe(false);
  });
});

describe('iconGlyphWords', () => {
  it('reads a glyph id as words', () => {
    expect(iconGlyphWords('file-text')).toBe('file text');
    expect(iconGlyphWords('folder')).toBe('folder');
    expect(iconGlyphWords(undefined)).toBe('icon');
  });
});

describe('the line a glyph acting as a shape draws', () => {
  it('is the icon weight, solid, until a Border is set', () => {
    expect(iconShapeLine({}, 1.25)).toEqual({ px: 1.25, dash: null });
  });

  it('takes the Border strength and pattern as a shape does', () => {
    expect(iconShapeLine({ strokeWidth: 'thick', strokeStyle: 'dashed' }, 1.25)).toEqual({
      px: 4,
      dash: '6 5',
    });
    expect(iconShapeLine({ strokeWidth: 'none' }, 1.25).px).toBe(0);
  });

  it('reaches the export, the dash scaled like the stroke', () => {
    const out = svgIconShape(
      icon({ iconMode: 'shape', aspectLocked: true, strokeWidth: 'thick', strokeStyle: 'dashed' }),
      art,
      '#123',
      '#abc',
    );
    // 4px and the 6 5 dash over the one scale, 6.25.
    expect(out).toContain('stroke-width="0.64"');
    expect(out).toContain('stroke-dasharray="0.96 0.8"');
  });
});
