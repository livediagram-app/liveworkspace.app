// How the whiteboard dock fits its room (docs/specs/023-draw-mode/draw-mode.md "When the bar is too
// wide"): pins leave first, then the least-used drawing tools fold into More Tools, only as far as
// they must.
import { describe, expect, it } from 'vitest';
import {
  DOCK_FOLD_ORDER,
  dockBarWidth,
  drawingRuns,
  fitDock,
  leastDockWidth,
  placeTopDock,
  foldedInBarOrder,
  type FoldableTool,
} from './whiteboard-dock-fold';
import type { WhiteboardPenId } from './whiteboard-prefs';

const PENS: WhiteboardPenId[] = ['main', 'second', 'third'];
const none = new Set<FoldableTool>();
const set = (...tools: FoldableTool[]) => new Set<FoldableTool>(tools);

describe('drawingRuns', () => {
  it('is Select, the markers, Text and Path, Fill and Eraser', () => {
    expect(drawingRuns(PENS, none)).toEqual([
      ['select'],
      ['main', 'second', 'third'],
      ['text', 'path'],
      ['fill', 'eraser'],
    ]);
  });

  it('leaves folded tools out and drops a run left empty', () => {
    expect(drawingRuns(PENS, set('path', 'fill', 'eraser', 'third'))).toEqual([
      ['select'],
      ['main', 'second'],
      ['text'],
    ]);
  });
});

describe('foldedInBarOrder', () => {
  it('lists folded tools as the bar orders them, not as they fold', () => {
    expect(foldedInBarOrder(PENS, set('eraser', 'path', 'third', 'fill'))).toEqual([
      'third',
      'path',
      'fill',
      'eraser',
    ]);
  });
});

describe('dockBarWidth', () => {
  // Measured in Chromium: 466 px of scroller content plus its 2 px border, with one pin.
  it('matches the bar as drawn, with one pin', () => {
    expect(dockBarWidth(PENS, 1, none)).toBe(468);
  });

  it('adds a tile and a gap per pin', () => {
    expect(dockBarWidth(PENS, 2, none)).toBe(506);
  });

  it('drops the pinned separator with no pins, unless shapes drag', () => {
    expect(dockBarWidth(PENS, 0, none)).toBe(468 - 38 - 7);
    expect(dockBarWidth(PENS, 0, none, true)).toBe(468 - 38);
  });

  it('counts More Tools once anything folds, and a run that folds whole takes its hairline', () => {
    const base = dockBarWidth(PENS, 0, none);
    // Path: one tile and its gap out, More Tools in.
    expect(dockBarWidth(PENS, 0, set('path'))).toBe(base);
    // Fill and Eraser: their whole run and its hairline out.
    expect(dockBarWidth(PENS, 0, set('path', 'fill', 'eraser'))).toBe(base - 2 * 38 - 7);
  });
});

describe('fitDock', () => {
  it('folds nothing until the room is measured', () => {
    expect(fitDock({ room: null, pens: PENS, pins: 2, canDrag: true })).toEqual({
      pins: 2,
      folded: none,
    });
  });

  it('keeps everything when it fits', () => {
    const fit = fitDock({ room: 468, pens: PENS, pins: 1, canDrag: false });
    expect(fit.pins).toBe(1);
    expect(fit.folded.size).toBe(0);
  });

  it('takes pins off first, the last first', () => {
    const fit = fitDock({ room: 500, pens: PENS, pins: 7, canDrag: true });
    expect(fit.pins).toBe(1);
    expect(fit.folded.size).toBe(0);
  });

  it('then folds the least-used tools, only as far as it must', () => {
    // No pins: 423 px. Path alone saves nothing (More Tools takes its place), so Fill folds too.
    const fit = fitDock({ room: 400, pens: PENS, pins: 1, canDrag: false });
    expect(fit.pins).toBe(0);
    expect([...fit.folded]).toEqual(['path', 'fill']);
  });

  it('folds in order down to Select and More Tools, Marker 1 last of all', () => {
    const fit = fitDock({ room: 10, pens: PENS, pins: 1, canDrag: false });
    expect([...fit.folded]).toEqual([...DOCK_FOLD_ORDER]);
    expect(DOCK_FOLD_ORDER.at(-1)).toBe('main');
    expect(drawingRuns(PENS, fit.folded)).toEqual([['select']]);
  });

  it('folds Marker 1 only when everything else is folded and it still does not fit', () => {
    const allButMain = new Set(DOCK_FOLD_ORDER.filter((t) => t !== 'main'));
    const width = dockBarWidth(PENS, 0, allButMain);
    expect(fitDock({ room: width, pens: PENS, pins: 0, canDrag: false }).folded.has('main')).toBe(
      false,
    );
    expect(
      fitDock({ room: width - 1, pens: PENS, pins: 0, canDrag: false }).folded.has('main'),
    ).toBe(true);
  });

  it('never folds a marker the bar does not show', () => {
    const fit = fitDock({ room: 10, pens: ['main'], pins: 0, canDrag: false });
    expect(fit.folded.has('main')).toBe(true);
    expect(fit.folded.has('second')).toBe(false);
    expect(fit.folded.has('third')).toBe(false);
  });

  it('fits every width from the narrowest tablet room to the widest, never wider than the room', () => {
    for (let room = 250; room <= 700; room++) {
      const fit = fitDock({ room, pens: PENS, pins: 1, canDrag: false });
      const width = dockBarWidth(PENS, fit.pins, fit.folded);
      if (fit.folded.size < DOCK_FOLD_ORDER.length) expect(width).toBeLessThanOrEqual(room + 0.5);
    }
  });
});

describe('placeTopDock', () => {
  const args = { pens: PENS, pins: 1, canDrag: false, clear: 243 };

  it('stays beside the menu card below lg', () => {
    expect(placeTopDock({ ...args, leftRoom: 900, wide: false }).centred).toBe(false);
  });

  it('centres from lg before measuring, folding nothing', () => {
    const placed = placeTopDock({ ...args, leftRoom: null, wide: true });
    expect(placed.centred).toBe(true);
    expect(placed.fit).toEqual({ pins: 1, folded: new Set() });
  });

  it('centred, keeps the wider of the menu card’s and the corner card’s clearances on both sides', () => {
    // A corner card as wide as the menu card's clearance: the room beside the card already left it out, so centring
    // costs nothing (600 + 243 + 243 - 2 * 243 = 600) and the bar centres whole, where the 12 px margin left 369.
    expect(placeTopDock({ ...args, leftRoom: 600, wide: true }).centred).toBe(false);
    const placed = placeTopDock({ ...args, leftRoom: 600, clearRight: 243, wide: true });
    expect(placed.centred).toBe(true);
    expect(placed.fit).toEqual({ pins: 1, folded: new Set() });
  });

  it('centres from lg where the whole bar fits centred', () => {
    // Centred room: 731 - 243 + 12 = 500.
    expect(placeTopDock({ ...args, leftRoom: 731, wide: true }).centred).toBe(true);
  });

  it('centres where centring folds no more than beside the card would', () => {
    // Beside 440 and centred 440 - 20 + 12 = 432 both take the pin off (423) and nothing else.
    const placed = placeTopDock({ ...args, clear: 20, leftRoom: 440, wide: true });
    expect(placed.centred).toBe(true);
    expect(placed.fit.pins).toBe(0);
  });

  it('stays beside the card where centring would fold more of the bar', () => {
    // Beside: 600, the whole bar. Centred: 369, which folds.
    const placed = placeTopDock({ ...args, leftRoom: 600, wide: true });
    expect(placed.centred).toBe(false);
    expect(placed.fit).toEqual({ pins: 1, folded: new Set() });
  });

  it('stays beside the card where even the fully folded bar is too wide centred', () => {
    // The narrowest pane of a split view: beside takes the folded bar, centred (200 - 2 * 20) does not, though both
    // fold everything.
    const everything = new Set(DOCK_FOLD_ORDER);
    const width = dockBarWidth(PENS, 0, everything);
    const narrow = { ...args, clear: 244, clearRight: 110, leftRoom: width + 20, wide: true };
    const placed = placeTopDock(narrow);
    expect(placed.centred).toBe(false);
    expect(placed.fit.folded).toEqual(everything);
  });
});

// Work Tracker 2199: a guest's corner card is wider by its menu's chevron, which left the narrowest right pane of a
// split view, at the largest toolbar scale, 165 dock px for a bar whose fully folded form is 174.
describe('the last step, the hairlines between the groups', () => {
  const everything = new Set(DOCK_FOLD_ORDER);
  const folded = dockBarWidth(PENS, 0, everything);

  it('keeps them wherever the fully folded bar fits', () => {
    expect(fitDock({ room: folded, pens: PENS, pins: 1, canDrag: false }).bare).toBeFalsy();
  });

  it('drops them where it does not, and fits the guest’s room', () => {
    const fit = fitDock({ room: 165, pens: PENS, pins: 1, canDrag: false });
    expect(fit).toEqual({ pins: 0, folded: everything, bare: true });
    expect(dockBarWidth(PENS, 0, everything, false, { bare: true })).toBeLessThanOrEqual(165);
    expect(folded).toBeGreaterThan(165);
  });

  // Work Tracker 2206: what each corner card leaves the narrowest right pane (640 px) at 140% (drawn at 1.61), in dock
  // px, beside the menu card at its smallest (108). The card's buttons as corner-actions.css draws them without names.
  describe('the corner card of each person, in the narrowest right pane at 140%', () => {
    const SCALE = 1.4 * 1.15;
    const SHARE = 36;
    const CALL = 36;
    const ACCOUNT = 36;
    const GUEST = 36 + 24 - 4;
    const roomBeside = (...buttons: number[]) => {
      const card = 10 + buttons.reduce((sum, w) => sum + w, 0) + 4 * (buttons.length - 1);
      const clearRight = Math.round((Math.ceil(card * SCALE) + 12 + 16) / SCALE);
      return Math.round(640 / SCALE - 108 - clearRight);
    };
    const fitIn = (room: number, pins = 2) => fitDock({ room, pens: PENS, pins, canDrag: true });
    const widthOf = (fit: ReturnType<typeof fitDock>, pins = 2) =>
      dockBarWidth(PENS, fit.pins, fit.folded, fit.pins === pins, fit);

    it('signed in with no Call: everything folded fits, hairlines, Shapes and Settings on the bar', () => {
      const room = roomBeside(SHARE, ACCOUNT);
      expect(fitIn(room)).toEqual({ pins: 0, folded: everything });
      expect(widthOf(fitIn(room))).toBeLessThanOrEqual(room);
    });

    it('a guest: the hairlines go, Shapes and Settings stay', () => {
      const room = roomBeside(SHARE, GUEST);
      expect(fitIn(room)).toEqual({ pins: 0, folded: everything, bare: true });
      expect(widthOf(fitIn(room))).toBeLessThanOrEqual(room);
    });

    it('signed in with Call: Settings folds, and the hairline before Shapes stays', () => {
      const room = roomBeside(CALL, SHARE, ACCOUNT);
      expect(dockBarWidth(PENS, 0, everything, false, { bare: true })).toBeGreaterThan(room);
      expect(fitIn(room)).toEqual({ pins: 0, folded: everything, openers: ['settings'] });
      expect(widthOf(fitIn(room))).toBeLessThanOrEqual(room);
      // With no shape pinned the bar keeps the separator shapes drag to, and still fits.
      expect(widthOf(fitIn(room, 0), 0)).toBeLessThanOrEqual(room);
    });

    it('with an approval in the card as well: Shapes folds too', () => {
      const room = roomBeside(36, CALL, SHARE, ACCOUNT);
      expect(fitIn(room).openers).toEqual(['shapes', 'settings']);
      expect(widthOf(fitIn(room))).toBeLessThanOrEqual(room);
    });

    it('never leaves the bar wider than its room while a step is left, and folds no sooner than it must', () => {
      const least = dockBarWidth(PENS, 0, everything, false, { openers: ['shapes', 'settings'] });
      for (let room = least; room <= 700; room++) {
        const fit = fitIn(room);
        expect(widthOf(fit)).toBeLessThanOrEqual(room + 0.5);
        if (room >= 160) expect(fit.openers).toBeUndefined();
      }
    });
  });

  it('still asks the menu card for the room with them, so the card steps down first', () => {
    expect(leastDockWidth({ pens: PENS, pins: 1, canDrag: false })).toBe(folded);
  });
});

describe('leastDockWidth', () => {
  it('is the bar with every pin off it and every tool folded', () => {
    const least = leastDockWidth({ pens: PENS, pins: 3, canDrag: true });
    expect(least).toBe(dockBarWidth(PENS, 0, new Set(DOCK_FOLD_ORDER)));
  });

  it('counts the separator shapes are dragged to where there is no pin to take off', () => {
    const least = leastDockWidth({ pens: PENS, pins: 0, canDrag: true });
    expect(least).toBe(dockBarWidth(PENS, 0, new Set(DOCK_FOLD_ORDER), true));
  });
});
