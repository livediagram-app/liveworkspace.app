import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  fitTextToColumn,
  fitTextWidth,
  fitTextWidths,
  growTextToLabel,
  growTextToRoom,
  keepsToRoom,
  roomBoxesOf,
  shrinkTextToBox,
  shrinkTextToColumn,
  TEXT_GROW_MAX,
  TEXT_SHRINK_FLOOR,
  textLinesAt,
  textScaleHundredths,
  textWordsWidth,
  type FitText,
  type TextFace,
} from './text-fit';

const text = (fields: Partial<FitText> = {}): FitText => ({
  type: 'text',
  x: 100,
  width: 1200,
  label: 'Sprint 14 retro',
  textSize: 'lg',
  textBold: true,
  ...fields,
});

describe('textWordsWidth', () => {
  it('runs wider than the flat headless estimate and the bare advances, so the words never wrap early', () => {
    const w = textWordsWidth(text());
    // 15 glyphs at 32 px: the headless wrap's 0.55 em each is 264 px.
    expect(w).toBeGreaterThan(264);
    expect(w).toBeLessThan(400);
  });

  it('measures the widest line, the case it shows in, its tracking and its padding', () => {
    const one = textWordsWidth(text({ label: 'Short\nA much longer second line' }));
    expect(one).toBe(textWordsWidth(text({ label: 'A much longer second line' })));
    expect(textWordsWidth(text({ textCase: 'upper' }))).toBeGreaterThan(textWordsWidth(text()));
    expect(textWordsWidth(text({ label: 'ABC', textCase: 'lower' }))).toBe(
      textWordsWidth(text({ label: 'abc' })),
    );
    expect(textWordsWidth(text({ letterSpacing: 0.2 }))).toBeGreaterThan(textWordsWidth(text()));
    expect(textWordsWidth(text({ padding: 'md' }))).toBe(textWordsWidth(text()) + 28);
  });

  it('widens bold and heavy words, and scales with a Shift-resized size', () => {
    // Wide capitals, where the advances outrun the flat estimate.
    const wide = { label: 'MOMENTUM', textBold: false };
    const plain = textWordsWidth(text(wide));
    expect(textWordsWidth(text({ ...wide, fontWeight: 700 }))).toBeGreaterThan(plain);
    expect(textWordsWidth(text({ ...wide, textScale: 2 }))).toBeGreaterThan(plain * 1.9);
    expect(textWordsWidth(text({ label: undefined }))).toBe(8);
  });
});

describe('fitTextWidth', () => {
  it('narrows a left-aligned title at its left edge', () => {
    const el = text({ textAlignX: 'left' });
    const fitted = fitTextWidth(el);
    expect(fitted.width).toBe(textWordsWidth(el));
    expect(fitted.x).toBe(100);
  });

  it('keeps a centred text centred, and a right-aligned one at its right edge', () => {
    const centred = fitTextWidth(text());
    expect(centred.x + centred.width / 2).toBe(700);
    const right = fitTextWidth(text({ textAlignX: 'right' }));
    expect(right.x + right.width).toBe(1300);
  });

  it('turns a centred text about the same point', () => {
    const fitted = fitTextWidth(text({ rotation: -90 }));
    expect(fitted.width).toBeLessThan(1200);
    expect(fitted.x + fitted.width / 2).toBe(700);
  });

  it('leaves text it cannot size, or that wraps, as it is', () => {
    const kept: Partial<FitText>[] = [
      { type: 'shape' },
      { label: '  ' },
      { sizing: 'fit' },
      { richText: [] },
      { textArc: 40 },
      { fillColor: '#fff' },
      { strokeColor: '#000' },
      { font: 'abril-fatface' },
      { rotation: 30, textAlignX: 'left' },
      { width: 120 },
    ];
    for (const fields of kept) {
      const el = text(fields);
      expect(fitTextWidth(el)).toBe(el);
    }
    expect(fitTextWidth(text({ font: 'caveat' })).width).toBeLessThan(1200);
  });

  it('measures the hand face wider than Inter, so a hand-lettered line is not cut short', () => {
    const sans = textWordsWidth(text());
    const hand = textWordsWidth(text({ font: 'caveat' }));
    expect(hand).toBeGreaterThan(sans * 1.1);
  });

  it('fits every text in a list and passes everything else through', () => {
    const shape = { type: 'shape', x: 0, width: 50 };
    const [a, b] = fitTextWidths([shape, text()]);
    expect(a).toBe(shape);
    expect(b!.width).toBeLessThan(1200);
  });

  it('fits a thousand titles in a few milliseconds', () => {
    const many = Array.from({ length: 1000 }, (_, i) => text({ label: `Title number ${i}` }));
    expect(cpuMsOf(() => fitTextWidths(many))).toBeLessThan(cpuBudgetMs(50));
  });
});

describe('growTextToLabel', () => {
  const fitted = fitTextWidth(text({ textAlignX: 'left' }));

  it('widens a one-line text to hold longer words on one line, never narrowing', () => {
    const longer = { ...fitted, label: 'Sprint 14 retro, the team in Lisbon' };
    const grown = growTextToLabel(fitted, longer);
    expect(grown.width).toBe(textWordsWidth(longer));
    expect(grown.x).toBe(fitted.x);
    const shorter = { ...fitted, label: 'Retro' };
    expect(growTextToLabel(fitted, shorter)).toBe(shorter);
  });

  // Work Tracker 1733: a layout's column, a box far wider than its sample, keeps its width and wraps longer words.
  it('leaves a text in a box well wider than its words, so new words wrap in its column', () => {
    const column = { ...fitted, width: Math.round(fitted.width * 1.6) };
    const next = { ...column, label: 'paying teams across every region we serve, and more' };
    expect(growTextToLabel(column, next)).toBe(next);
    const snug = { ...fitted, width: fitted.width + 2 };
    expect(
      growTextToLabel(snug, { ...snug, label: 'Sprint 14 retro, the team in Lisbon' }).width,
    ).toBeGreaterThan(snug.width);
  });

  it('stops at TEXT_GROW_MAX, past which the words wrap', () => {
    const long = { ...fitted, label: 'word '.repeat(200) };
    expect(growTextToLabel(fitted, long).width).toBe(TEXT_GROW_MAX);
  });

  it('leaves a text whose words already wrapped, and anything but a text', () => {
    const wrapped = { ...fitted, width: 60 };
    const next = { ...wrapped, label: 'Sprint 14 retro, the team in Lisbon' };
    expect(growTextToLabel(wrapped, next)).toBe(next);
    const after = { ...fitted, label: 'Longer words than before, by far' };
    expect(growTextToLabel({ type: 'shape' }, after)).toBe(after);
    const shape = text({ type: 'shape' });
    expect(growTextToLabel(fitted, shape)).toBe(shape);
  });
});

describe('shrinkTextToBox', () => {
  // A column heading's box: one line of bold md type, 300 px wide.
  const heading = (label: string) => ({
    ...text({ width: 300, textSize: 'md', label }),
    height: 30,
  });

  it('keeps words that already fit as they are', () => {
    const el = heading('Stale beans');
    expect(shrinkTextToBox(el)).toBe(el);
  });

  it('shrinks longer words until they fit the box, on fewer lines', () => {
    const el = heading('Supermarket coffee is stale');
    expect(textLinesAt(el, 1)).toBeGreaterThan(1);
    const out = shrinkTextToBox(el);
    expect(out.textScale).toBeLessThan(1);
    expect(out.textScale).toBeGreaterThanOrEqual(TEXT_SHRINK_FLOOR);
    expect(textLinesAt(out, out.textScale!)).toBe(1);
  });

  it('never shrinks past the floor, and leaves what the estimate cannot size', () => {
    const out = shrinkTextToBox(
      heading('A heading far too long for its box to ever hold on one line'),
    );
    expect(out.textScale).toBe(TEXT_SHRINK_FLOOR);
    const filled = { ...heading('Supermarket coffee is stale'), fillColor: '#fff' };
    expect(shrinkTextToBox(filled)).toBe(filled);
  });

  // Work Tracker 1771: in Cycle's middle on a 4:5 post, "12 months" stepped to 0.956, which fits, and was set at 0.96,
  // which wraps again. The same here: two lines of it fit a box 54 px tall once 1.13 steps down to 0.6852, and
  // rounded to the nearest hundredth (0.69) they no longer did. Rounded down, it is set at 0.68 and fits.
  it('rounds a shrunk scale down, never back up past where the words fit', () => {
    const el = { ...text({ label: '12 months', textScale: 1.13, width: 80 }), height: 54 };
    const fitsAt = (scale: number) =>
      shrinkTextToBox({ ...el, textScale: scale }).textScale === scale;
    expect(fitsAt(0.685)).toBe(true);
    expect(fitsAt(0.69)).toBe(false);
    const out = shrinkTextToBox(el);
    expect(out.textScale).toBe(0.68);
    expect(shrinkTextToBox(out)).toBe(out);
  });

  it('keeps a scale already at a hundredth, and rounds the floor up so it never drops below it', () => {
    // 0.96 * 100 is 95.99999...: a scale already at a hundredth stays there rather than dropping to the one below.
    for (const scale of [0.6, 0.7, 0.96, 0.29, 1.13])
      expect(textScaleHundredths(scale, true)).toBe(scale);
    expect(textScaleHundredths(0.9569, true)).toBe(0.95);
    expect(textScaleHundredths(0.678, false)).toBe(0.68);
    // 1.13 * 0.6 is 0.678: words that fit at no size it allows stay at 0.68, above the floor.
    const odd = shrinkTextToBox({
      ...heading('A heading far too long for its box to ever hold on one line'),
      textScale: 1.13,
    });
    expect(odd.textScale).toBe(0.68);
  });

  it('stays linear in long words (a worst case well inside budget)', () => {
    const long = heading('word '.repeat(2000));
    const ms = cpuMsOf(() => shrinkTextToBox(long));
    expect(ms).toBeLessThan(cpuBudgetMs(50));
  });
});

// Work Tracker 1733: a layout's column typed over keeps its box; a long figure shrinks to fit across it, longer words
// to fit down it.
describe('shrinkTextToColumn', () => {
  const figure = (label: string) => ({
    ...text({ width: 300, textSize: 'lg', textScale: 2, textBold: true, label }),
    height: 120,
  });

  it('shrinks a figure wider than its column until it fits across, and leaves one that fits', () => {
    const fits = figure('48k');
    expect(shrinkTextToColumn(fits)).toBe(fits);
    const long = shrinkTextToColumn(figure('1,284,000'));
    expect(long.textScale).toBeLessThan(2);
    expect(textWordsWidth(long)).toBeLessThanOrEqual(300 + 12);
  });

  it('shrinks a figure past the floor rather than break it between its digits; a word stops at the floor', () => {
    // Work Tracker 1742: 5,500,000,000 needs well under the floor's share of its size to fit across.
    const long = shrinkTextToColumn(figure('5,500,000,000,000,000'));
    expect(long.textScale!).toBeLessThan(2 * TEXT_SHRINK_FLOOR);
    expect(textWordsWidth(long)).toBeLessThanOrEqual(300);
    const word = shrinkTextToColumn(figure('Supercalifragilisticexpialidocious'));
    expect(word.textScale).toBe(2 * TEXT_SHRINK_FLOOR);
  });

  it('shrinks words that wrap past the box’s height, as shrinkTextToBox does', () => {
    const note = {
      ...text({
        width: 300,
        textSize: 'md',
        label: 'the lowest monthly figure since we launched in 2023, by a long way',
      }),
      height: 24,
    };
    expect(shrinkTextToColumn(note).textScale).toBeLessThan(1);
  });
});

// Work Tracker 1768: a text keeps to its room (keepsToRoom), so a column text whose words nearly fill it wraps there.
describe('growTextToLabel keeps to its room', () => {
  // Our Values: a value's name in its column, the We Do panel a little to its right.
  const name = fitTextWidth(
    text({ id: 'name', label: 'Dignity first', textAlignX: 'left', y: 300, height: 40 }),
  );
  const panel = { id: 'panel', x: name.x + name.width + 12, y: 280, width: 300, height: 400 };
  const longer = { ...name, label: 'Dignity first, always and for everyone' };

  it('leaves a column text whose wider box would run into the next column', () => {
    expect(growTextToLabel(name, longer, [panel])).toBe(longer);
  });

  it('still grows a free text in open room, ignoring itself and what it already straddles', () => {
    const far = { id: 'far', x: name.x, y: 900, width: 300, height: 40 };
    const under = { id: 'under', x: name.x - 10, y: 310, width: 40, height: 10 };
    const grown = growTextToLabel(name, longer, [far, under, { ...name, height: 40, y: 300 }]);
    expect(grown.width).toBe(textWordsWidth(longer));
  });

  it('never grows out of a box it sat inside (a page content box), and grows within one', () => {
    const tight = { x: name.x - 5, y: 0, width: name.width + 20, height: 1000 };
    expect(growTextToLabel(name, longer, [tight])).toBe(longer);
    const roomy = { ...tight, width: 2000 };
    expect(growTextToLabel(name, longer, [roomy]).width).toBe(textWordsWidth(longer));
  });

  it('skips the check for a text with no height, and boxes with no size', () => {
    const { y: _y, height: _h, ...flat } = longer;
    void _y;
    void _h;
    expect(growTextToLabel(name, flat, [panel]).width).toBe(textWordsWidth(flat));
    expect(growTextToLabel(name, longer, [{ x: 0, y: 0, width: 0, height: 0 }]).width).toBe(
      textWordsWidth(longer),
    );
  });

  it('keepsToRoom: clear of, straddling and inside', () => {
    const was = { x: 0, y: 0, width: 100, height: 20 };
    const grown = { ...was, width: 200 };
    expect(keepsToRoom(was, grown, [{ x: 150, y: 0, width: 50, height: 20 }])).toBe(false);
    expect(keepsToRoom(was, grown, [{ x: 50, y: 0, width: 200, height: 20 }])).toBe(true);
    expect(keepsToRoom(was, grown, [{ x: 0, y: 20, width: 300, height: 20 }])).toBe(true);
    expect(keepsToRoom(was, grown, [{ x: -10, y: -10, width: 150, height: 50 }])).toBe(false);
  });

  it('roomBoxesOf takes every element with a box and skips an arrow', () => {
    expect(
      roomBoxesOf([
        { id: 'a', x: 1, y: 2, width: 3, height: 4 },
        { id: 'arrow', type: 'arrow', points: [] },
      ]),
    ).toEqual([{ id: 'a', x: 1, y: 2, width: 3, height: 4 }]);
  });
});

// Work Tracker 1769: lines counted as the canvas sets them, given its measure.
describe('textLinesAt with the canvas measure', () => {
  // A measure that reads the font it is asked for: 0.5 em a glyph, 0.55 at 700.
  const fonts: string[] = [];
  const measure = (s: string, font: string) => {
    fonts.push(font);
    const [weight, size] = font.split(' ');
    return [...s].length * parseFloat(size!) * (weight === '700' ? 0.55 : 0.5);
  };
  const face: TextFace = { measure, family: (el) => (el.font === 'inter' ? 'Inter' : undefined) };
  const para = (fields: Partial<FitText> = {}) =>
    text({ label: 'aaaa bbbb cccc dddd', textSize: 'md', textBold: false, width: 200, ...fields });

  it('wraps across the box less its padding in the canvas font', () => {
    const px = 22;
    // Each word 4 glyphs at 11 px = 44 px, a space 11: three words take 154 px, four 209.
    expect(textLinesAt(para(), 1, face)).toBe(2);
    expect(fonts.at(-1)).toBe(`500 ${px}px system-ui, sans-serif`);
    expect(textLinesAt(para({ width: 230 }), 1, face)).toBe(1);
    expect(textLinesAt(para({ width: 230, padding: 'md' }), 1, face)).toBe(2);
    expect(textLinesAt(para({ width: 230, letterSpacing: 0.1 }), 1, face)).toBe(2);
  });

  it('measures bold at 700, italic, the face and its case, and counts each paragraph', () => {
    textLinesAt(
      para({ textBold: true, textItalic: true, font: 'inter', textCase: 'upper' }),
      1,
      face,
    );
    expect(fonts.at(-1)).toBe('700 italic 22px Inter');
    expect(textLinesAt(para({ label: 'a\nb\n\nc', width: 400 }), 1, face)).toBe(4);
  });

  it('falls back to the cautious estimate while the face has not loaded', () => {
    const el = para({ label: 'Serve every guest at a table, on a real plate', width: 300 });
    expect(textLinesAt(el, 1, { ...face, ready: () => false })).toBe(textLinesAt(el, 1));
    expect(textLinesAt(el, 1, { ...face, ready: () => true })).toBeLessThanOrEqual(
      textLinesAt(el, 1),
    );
  });
});

// Work Tracker 1768, after the browser check: a column text whose words wrap past its box grows into its free room
// before its type shrinks.
describe('growTextToRoom', () => {
  const cell = (fields: Partial<FitText> & { y?: number; height?: number } = {}) => ({
    ...text({
      id: 'name',
      label: 'Dignity first, always and for everyone',
      textSize: 'md',
      width: 200,
      textAlignY: 'top',
    }),
    y: 100,
    height: 30,
    ...fields,
  });
  const lines = (el: FitText) => textLinesAt(el, 1);

  it('grows a top-aligned text down to hold its lines in open room', () => {
    const el = cell();
    const tall = growTextToRoom(el, []);
    expect(tall.y).toBe(100);
    expect(tall.height).toBeGreaterThanOrEqual(lines(el) * 22 * 1.25 - 1);
  });

  it('stops at the next box below and at the foot of a box it sits in, and passes others by', () => {
    const el = cell();
    expect(growTextToRoom(el, [{ x: 0, y: 150, width: 2000, height: 5 }]).height).toBe(50);
    expect(growTextToRoom(el, [{ x: 0, y: 0, width: 2000, height: 160 }]).height).toBe(60);
    const beside = { x: 400, y: 120, width: 100, height: 400 };
    const straddled = { x: 50, y: 110, width: 100, height: 400 };
    expect(growTextToRoom(el, [beside, straddled, { ...el, height: 30 }]).height).toBe(
      growTextToRoom(el, []).height,
    );
  });

  it('grows a bottom-aligned text up, and leaves a middle one, one that fits and one it cannot size', () => {
    const up = growTextToRoom(cell({ textAlignY: 'bottom' }), [
      { x: 0, y: 80, width: 2000, height: 5 },
    ]);
    expect(up.y).toBe(85);
    expect(up.height).toBe(45);
    const middle = cell({ textAlignY: 'middle' });
    expect(growTextToRoom(middle, [])).toBe(middle);
    const fits = cell({ label: 'Short', height: 40 });
    expect(growTextToRoom(fits, [])).toBe(fits);
    const filled = cell({ fillColor: '#fff' });
    expect(growTextToRoom(filled, [])).toBe(filled);
    const blocked = cell();
    expect(growTextToRoom(blocked, [{ x: 0, y: 130, width: 2000, height: 5 }])).toBe(blocked);
  });
});

// Work Tracker 1742: a layout's figure typed over with a far longer one fits across on one line, and its box hugs that
// line rather than keep the height its larger type, or wrapped lines, took.
describe('fitTextToColumn', () => {
  const fig = (label: string, textAlignY: 'top' | 'bottom' | 'middle' = 'top') => ({
    ...text({ x: 0, width: 300, textSize: 'lg', textScale: 2, textBold: true, label, textAlignY }),
    y: 100,
    height: 80,
  });

  it('leaves a figure that fits as it is', () => {
    const fits = fig('48k');
    expect(fitTextToColumn(fits, [])).toBe(fits);
  });

  it('shrinks a long figure to one line across and hugs the line, keeping its top, foot or middle', () => {
    const top = fitTextToColumn(fig('5,500,000,000,000'), []);
    expect(textWordsWidth(top)).toBeLessThanOrEqual(300);
    expect(top.height).toBeLessThan(80);
    expect(top.y).toBe(100);
    const foot = fitTextToColumn(fig('5,500,000,000,000', 'bottom'), []);
    expect(foot.y + foot.height).toBe(180);
    const middle = fitTextToColumn(fig('5,500,000,000,000', 'middle'), []);
    expect(middle.y + middle.height / 2).toBeCloseTo(140, 0);
  });
});
