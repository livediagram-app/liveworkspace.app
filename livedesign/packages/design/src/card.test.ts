import { describe, expect, it } from 'vitest';
import { createComponent, createShape, normaliseElement, type ShapeElement } from './index';

const card = (over: Partial<ShapeElement> = {}): ShapeElement => ({
  ...createShape('card', 0, 0),
  id: 'c1',
  ...over,
});

describe('the Callout preset and migration', () => {
  it('places the Callout as a badge card with its old size and copy', () => {
    const el = createComponent('callout', 100, 100, {
      accent: '#123456',
      surface: '#ffffff',
      ink: '#111111',
    }) as ShapeElement;
    expect(el.shape).toBe('card');
    expect(el.cardMedia).toBe('badge');
    expect(el.pageTitle).toBe('Heads up');
    expect([el.width, el.height]).toEqual([380, 116]);
  });

  it('turns an agent-written callout into a card on write', () => {
    const out = normaliseElement({ ...card(), shape: 'callout' }) as ShapeElement;
    expect(out.shape).toBe('card');
  });
});
