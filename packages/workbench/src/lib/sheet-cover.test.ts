import { afterEach, describe, expect, it } from 'vitest';
import {
  currentSheetCover,
  onSheetCover,
  setSheetCover,
  SHEET_MIN_ROOM_PX,
  subjectInCanvas,
  viewClearOfSheet,
} from './sheet-cover';

const size = { width: 390, height: 800 };
const at = (zoom: number, y = 0) => ({ zoom, offset: { x: 10, y } });
const screenY = (v: { zoom: number; offset: { y: number } }, y: number) =>
  size.height / 2 + v.zoom * (y + v.offset.y - size.height / 2);

describe('viewClearOfSheet', () => {
  const room = { top: 96, bottom: 435 };

  it('moves nothing for an element already above the sheet', () => {
    expect(viewClearOfSheet(at(1), size, { top: 200, bottom: 400 }, room, 0.2)).toBeNull();
  });

  it('pans by the least that brings the element above the sheet, keeping the zoom', () => {
    const next = viewClearOfSheet(at(0.5), size, { top: 600, bottom: 700 }, room, 0.2)!;
    expect(next.zoom).toBe(0.5);
    expect(next.offset.x).toBe(10);
    expect(screenY(next, 700)).toBeCloseTo(room.bottom);
  });

  it('zooms out only as far as the room needs for an element taller than it, centred in the room', () => {
    const next = viewClearOfSheet(at(1), size, { top: 100, bottom: 778 }, room, 0.2)!;
    expect(next.zoom).toBeCloseTo(0.5);
    expect(screenY(next, 100)).toBeCloseTo(room.top);
    expect(screenY(next, 778)).toBeCloseTo(room.bottom);
  });

  it('never zooms out past the floor', () => {
    const next = viewClearOfSheet(at(1), size, { top: 0, bottom: 5000 }, room, 0.2)!;
    expect(next.zoom).toBe(0.2);
  });

  it('stays put when the sheet leaves too little room (dragged to fill the screen)', () => {
    const tight = { top: 96, bottom: 96 + SHEET_MIN_ROOM_PX - 1 };
    expect(viewClearOfSheet(at(1), size, { top: 600, bottom: 700 }, tight, 0.2)).toBeNull();
  });

  it('round-trips a screen span through canvas coords', () => {
    const v = at(0.6, 40);
    const span = subjectInCanvas(v, size, { top: 300, bottom: 360 });
    expect(screenY(v, span.top)).toBeCloseTo(300);
    expect(screenY(v, span.bottom)).toBeCloseTo(360);
  });
});

describe('setSheetCover', () => {
  afterEach(() => {
    setSheetCover(owner, null);
    setSheetCover(other, null);
  });
  const owner = {};
  const other = {};
  const subject = () => null;

  it('tells its listeners, and an earlier sheet closing never clears a later one', () => {
    const seen: (number | null)[] = [];
    const off = onSheetCover((c) => seen.push(c ? c.top : null));
    setSheetCover(owner, { top: 400, subject });
    setSheetCover(other, { top: 300, subject });
    setSheetCover(owner, null);
    expect(currentSheetCover()?.top).toBe(300);
    setSheetCover(other, null);
    expect(currentSheetCover()).toBeNull();
    off();
    expect(seen).toEqual([400, 300, null]);
  });
});
