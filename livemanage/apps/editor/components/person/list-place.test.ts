import { describe, expect, it } from 'vitest';
import { cutRow, placeList, scrollFor } from './list-place';

const field = (top: number) => ({ top, bottom: top + 48 });
/** A field at `top` with its label 28px over it. */
const place = (top: number, seen: { top: number; bottom: number }, wants: number) =>
  placeList(field(top), top - 28, seen, wants);

describe('where the list stands', () => {
  it('stands under the field, as tall as it wants', () => {
    expect(place(100, { top: 0, bottom: 800 }, 300)).toEqual({ top: 154, height: 300 });
  });
  it('takes eight rows at most', () => {
    expect(place(100, { top: 0, bottom: 900 }, 2000).height).toBe(424);
  });
  it('flips over the field and its label when there is no room under it', () => {
    expect(place(600, { top: 0, bottom: 720 }, 300)).toEqual({ top: 266, height: 300 });
  });
  it('stays under it, shorter, while a few rows fit there', () => {
    expect(place(400, { top: 0, bottom: 800 }, 424)).toEqual({ top: 454, height: 338 });
  });
  it('stays under it where that still has the more room', () => {
    expect(place(60, { top: 0, bottom: 300 }, 400)).toEqual({ top: 114, height: 178 });
  });
  it('ends above an on-screen keyboard, wherever the page has been panned to', () => {
    const { top, height } = place(260, { top: 200, bottom: 520 }, 400);
    expect(top + height).toBe(512);
  });
  it('keeps a row where there is room for none', () => {
    expect(place(40, { top: 0, bottom: 100 }, 400).height).toBe(56);
  });
});

describe('a list with more below', () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({ top: 34 + i * 46, bottom: 78 + i * 46 }));
  it('ends part of the way down a row, so that it shows there is more', () => {
    expect(cutRow(300, rows)).toBe(286);
    // Just at a row's edge is no different.
    expect(cutRow(308, rows)).toBe(286);
    expect(placeList(field(400), 372, { top: 0, bottom: 769 }, 410, 0, rows).height).toBe(286);
  });
  it('is left alone where it all fits, or where there is room for no more than a row', () => {
    expect(placeList(field(100), 72, { top: 0, bottom: 900 }, 410, 0, rows).height).toBe(410);
    expect(cutRow(56, rows)).toBe(56);
  });
  it('never opens over what stands above its form, such as Details’ tabs', () => {
    const { top } = placeList(field(600), 572, { top: 0, bottom: 720 }, 424, 240);
    expect(top).toBe(248);
  });
});

describe('how far the page moves', () => {
  it('not at all where the list fits', () => {
    expect(scrollFor(field(100), 72, { top: 0, bottom: 800 }, 300)).toBe(0);
  });
  it('just enough for the list to fit', () => {
    expect(scrollFor(field(400), 372, { top: 0, bottom: 600 }, 200)).toBe(62);
  });
  it('never past the field’s own label', () => {
    expect(scrollFor(field(400), 372, { top: 0, bottom: 500 }, 424)).toBe(364);
  });
  it('past the label, never the field, where a phone is held sideways over its keyboard', () => {
    expect(scrollFor(field(400), 372, { top: 0, bottom: 150 }, 424)).toBe(392);
  });
});
