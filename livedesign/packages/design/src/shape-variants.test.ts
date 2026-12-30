import { describe, expect, it } from 'vitest';
import {
  applyShapeVariant,
  badgePresetFace,
  withVariantColours,
  BADGE_PRESET_VARIANTS,
  CARD_PRESET_VARIANTS,
  cardLayout,
  cardSlotsOf,
  createShape,
  isValidElement,
  type ShapeElement,
} from './index';

// docs/specs/009-elements/card.md "Card presets": each preset is an ordinary card with its own slots switched on.

const card = () => createShape('card', 0, 0);

describe('card presets', () => {
  it('gives every preset a valid card whose layout keeps every slot it switched on', () => {
    for (const v of CARD_PRESET_VARIANTS) {
      const c = applyShapeVariant(card(), v);
      expect(c.shape, v).toBe('card');
      expect(isValidElement(c), v).toBe(true);
      const slots = cardSlotsOf(c);
      const l = cardLayout(c.width, c.height, slots);
      expect(l.title, v).not.toBeNull();
      expect(!!l.meta, v).toBe(slots.meta);
      expect(!!l.media, v).toBe(slots.media);
      expect(l.tags.length, v).toBe(slots.tags.length);
    }
  });
});

// docs/specs/009-elements/badge.md "Badge presets".
describe('badge presets', () => {
  const badge = () => createShape('badge', 0, 0);

  it('gives each preset its text and look, and keeps it a valid badge', () => {
    expect(applyShapeVariant(badge(), 'beta')).toMatchObject({ label: 'Beta', chipLook: 'tinted' });
    expect(applyShapeVariant(badge(), 'warning')).toMatchObject({
      label: 'PII',
      chipLook: 'solid',
      strokeColor: '#e11d48',
    });
    for (const v of BADGE_PRESET_VARIANTS) {
      const b = applyShapeVariant(badge(), v);
      expect(b.shape, v).toBe('badge');
      expect(isValidElement(b), v).toBe(true);
    }
  });
});

describe('badgePresetFace', () => {
  it('reads each preset as it lands, the New preset a fresh badge', () => {
    expect(badgePresetFace(undefined)).toEqual({ label: 'New', look: 'solid' });
    expect(badgePresetFace('warning')).toEqual({ label: 'PII', look: 'solid', accent: '#e11d48' });
    expect(badgePresetFace('count')).toEqual({ label: '3×', look: 'ink' });
    expect(badgePresetFace('nope')).toEqual({ label: 'New', look: 'solid' });
  });

  it('matches what applyShapeVariant gives a fresh badge', () => {
    for (const variant of [undefined, ...BADGE_PRESET_VARIANTS]) {
      const el = applyShapeVariant(createShape('badge', 0, 0), variant);
      const face = badgePresetFace(variant);
      expect(face.label).toBe(el.label);
      expect(face.look).toBe(el.chipLook ?? 'solid');
      expect(face.accent).toBe(el.strokeColor);
    }
  });
});

describe('withVariantColours', () => {
  const badge = () => createShape('badge', 0, 0);
  it("puts the Warning preset's rose back over a theme or remembered colour, and its bindings go", () => {
    const dressed = { ...badge(), strokeColor: '#2563eb', strokeSwatch: 2 } as ShapeElement;
    const out = withVariantColours(dressed, 'warning');
    expect(out.strokeColor).toBe('#e11d48');
    expect(out).not.toHaveProperty('strokeSwatch');
  });

  it('leaves a preset with no colour of its own, another kind, and no variant as they are', () => {
    const dressed = { ...badge(), strokeColor: '#2563eb' } as ShapeElement;
    expect(withVariantColours(dressed, 'beta')).toBe(dressed);
    expect(withVariantColours(dressed, undefined)).toBe(dressed);
    const card = { ...createShape('card', 0, 0), strokeColor: '#2563eb' } as ShapeElement;
    expect(withVariantColours(card, 'warning')).toBe(card);
  });
});
