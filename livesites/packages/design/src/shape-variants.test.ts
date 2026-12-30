import { describe, expect, it } from 'vitest';
import { applyShapeVariant, createShape } from './index';

// docs/specs/009-elements/card.md "Card presets": each preset is an ordinary card with its own slots switched on.

const card = () => createShape('card', 0, 0);

describe('card presets', () => {
  it('leaves the Service preset (no variant) as the card it was', () => {
    const c = card();
    expect(applyShapeVariant(c, undefined)).toBe(c);
  });

  it('Compact keeps the tile, title and meta line, and drops the body and tags', () => {
    const c = applyShapeVariant(card(), 'compact');
    expect(c).toMatchObject({ width: 240, height: 64, cardMedia: 'tile', label: '' });
    expect(c.pageTitle).toBeTruthy();
    expect(c.pageSubtitle).toBeTruthy();
    expect(c.tags).toBeUndefined();
  });

  it('Panel turns on the header band with a badge, and drops the tags', () => {
    const c = applyShapeVariant(card(), 'panel');
    expect(c).toMatchObject({ cardHeader: true, cardMedia: 'badge', iconId: 'server' });
    expect(c.tags).toBeUndefined();
  });

  it('Person is an initial with a name, role, line and Persona tag, and no icon', () => {
    const c = applyShapeVariant(card(), 'person');
    expect(c).toMatchObject({ cardMedia: 'initial', pageTitle: 'Maya Chen', tags: ['Persona'] });
    expect(c.iconId).toBeUndefined();
  });

  it('Accent has a left accent edge and no media, meta line or tags', () => {
    const c = applyShapeVariant(card(), 'accent');
    expect(c.accentEdge).toBe('left');
    expect(c.cardMedia).toBeUndefined();
    expect(c.pageSubtitle).toBeUndefined();
    expect(c.tags).toBeUndefined();
  });

  it('ignores a card variant on another kind', () => {
    const sq = createShape('square', 0, 0);
    expect(applyShapeVariant(sq, 'panel')).toBe(sq);
  });
});

// docs/specs/009-elements/badge.md "Badge presets".
describe('badge presets', () => {
  const badge = () => createShape('badge', 0, 0);

  it('leaves the New preset (no variant) and an unknown variant as the badge it was', () => {
    const b = badge();
    expect(applyShapeVariant(b, undefined)).toBe(b);
    expect(applyShapeVariant(b, 'toString')).toBe(b);
  });
});
