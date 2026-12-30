import { describe, expect, it } from 'vitest';
import {
  COMPONENT_SIZE,
  createAvatar,
  createComponent,
  createHero,
  isValidElement,
  type ComponentKind,
  type ShapeElement,
} from './index';

const colors = { accent: '#be123c', surface: '#ffe4e6', ink: '#881337' };
const KINDS: ComponentKind[] = ['banner', 'hero', 'header', 'callout', 'stat', 'process', 'avatar'];

describe('components are single elements (docs/specs/009-elements/web-components-and-no-groups.md)', () => {
  it('every component builds exactly one element, centred on the drop point', () => {
    for (const k of KINDS) {
      const el = createComponent(k, 100, 50, colors);
      expect(el.type === 'arrow').toBe(false);
      if (el.type === 'arrow') continue;
      expect(el.x + el.width / 2).toBe(100);
      expect(el.y + el.height / 2).toBe(50);
      expect({ width: el.width, height: el.height }).toEqual(COMPONENT_SIZE[k]);
      // Nothing is held together by a group any more.
      expect('groupId' in el).toBe(false);
    }
  });

  it('maps the palette ids onto the shape kinds', () => {
    const kind = (k: ComponentKind) => (createComponent(k, 0, 0, colors) as ShapeElement).shape;
    expect(kind('banner')).toBe('banner');
    expect(kind('header')).toBe('site-header');
    // The Callout is a Card preset (docs/specs/009-elements/card.md).
    expect(kind('callout')).toBe('card');
    expect(kind('stat')).toBe('stat-row');
    expect(kind('process')).toBe('process');
  });

  it('dresses the accent-bar kinds in the accent with white text, the cards in surface + ink', () => {
    const banner = createComponent('banner', 0, 0, colors) as ShapeElement;
    expect(banner).toMatchObject({ strokeColor: '#be123c', textColor: '#ffffff' });
    expect(banner.fillColor).toBeUndefined(); // the bar paints in the stroke
    const callout = createComponent('callout', 0, 0, colors) as ShapeElement;
    expect(callout).toMatchObject({
      fillColor: '#ffe4e6',
      strokeColor: '#be123c',
      textColor: '#881337',
    });
  });

  it('the hero is an image with a caption card in the accent', () => {
    const hero = createHero(0, 0, '#15803d');
    expect(hero).toMatchObject({
      type: 'image',
      objectFit: 'cover',
      fillColor: '#15803d',
      heroCaption: { title: 'Hero title' },
    });
    expect(isValidElement(hero)).toBe(true);
    // The avatar is a plain circular image, no caption.
    expect(createAvatar(0, 0).heroCaption).toBeUndefined();
  });
});
