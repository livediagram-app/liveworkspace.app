import { describe, expect, it } from 'vitest';
import { landOnElement, landOverlay } from './gesture-landing';

type El = { id: string; x: number; label?: string; note?: string };

describe('landOnElement', () => {
  const found: El = { id: 'a', x: 0, label: 'Plan', note: 'old' };

  it('lands as it was made when nobody else touched the element', () => {
    const made = { ...found, x: 9 };
    expect(landOnElement(made, found, found)).toBe(made);
    expect(landOnElement(made, undefined, { ...found })).toBe(made);
  });

  it('takes what the gesture changed, added and cleared, and keeps the rest as it is now', () => {
    const now = { id: 'a', x: 3, label: 'Ship', note: 'old', comments: 1 } as El;
    const made = { id: 'a', x: 9, label: 'Plan', width: 5 } as El;
    expect(landOnElement(made, found, now)).toEqual({
      id: 'a',
      x: 9,
      label: 'Ship',
      width: 5,
      comments: 1,
    });
  });

  it('leaves out what someone else cleared meanwhile', () => {
    expect(landOnElement({ ...found, x: 9 }, found, { id: 'a', x: 0 })).toEqual({ id: 'a', x: 9 });
  });
});

describe('landOverlay', () => {
  const found: El[] = [
    { id: 'a', x: 0 },
    { id: 'b', x: 1 },
  ];
  const overlay = { changed: new Map([['a', { id: 'a', x: 9 } as El]]), added: ['kept'] };

  it('is the overlay itself over the board the gesture found, or when it changed nothing', () => {
    expect(landOverlay(overlay, found, found)).toBe(overlay);
    const none = { changed: new Map<string, El>() };
    expect(landOverlay(none, found, [])).toBe(none);
  });

  it('settles only the elements the gesture changed', () => {
    const now: El[] = [
      { id: 'a', x: 0, label: 'Ship' },
      { id: 'b', x: 7 },
    ];
    const landed = landOverlay(overlay, found, now);
    expect([...landed.changed]).toEqual([['a', { id: 'a', x: 9, label: 'Ship' }]]);
    expect(landed.added).toEqual(['kept']);
  });
});
