import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  describeBoxedExport,
  fitTextToColumn,
  growTextToLabel,
  growTextToRoom,
  LABEL_FONT_PX,
  LABEL_LINE_HEIGHT,
  labelCssFont,
  roomBoxesOf,
  shrinkTextToColumn,
  textWordsWidth,
  wrapLabel,
  type Element,
  type TextElement,
  type TextFace,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Stacks measured as the canvas sets them" (Work Tracker 1769) and
// docs/specs/008-canvas/canvas-and-palette.md "It keeps to its room" (Work Tracker 1768).

// Content boxes (the page less its margins) of an A4 page, a square and a 16:9 one.
const BOXES = {
  a4: { x: 56, y: 56, width: 682, height: 1011, bleed: 56 },
  square: { x: 76, y: 76, width: 929, height: 929, bleed: 76 },
  wide: { x: 64, y: 64, width: 1792, height: 952, bleed: 64 },
};

// A browser's measure stand-in that reads the CSS font it is given: a glyph is 0.5 em at the medium weight, wider
// bold, and a narrow letter or a space narrower, so lines break unevenly as real words do.
const measure = (s: string, font: string) => {
  const [weight, size] = font.split(' ');
  const em = weight === '700' ? 0.56 : weight === '500' ? 0.5 : 0.48;
  let w = 0;
  for (const ch of s) w += /[ iljt.,']/.test(ch) ? em * 0.5 : /[mwMW]/.test(ch) ? em * 1.5 : em;
  return w * parseFloat(size!);
};
const face: TextFace = { measure, family: () => undefined };

const texts = (els: readonly Element[]) =>
  els.filter((el): el is TextElement => el.type === 'text' && !!el.label?.trim());

// The lines a PNG, PDF or SVG export breaks a text into: its label wrapped across its room in its own weight and size.
function exportLines(el: TextElement): number {
  const label = describeBoxedExport(el).label!;
  const font = labelCssFont({
    weight: label.weight ?? (label.bold ? 600 : 400),
    italic: label.italic,
    px: label.size,
    family: label.fontFamily,
  });
  return wrapLabel(label.text, label.maxWidth, (s) => measure(s, font), true).length;
}

// A part as tall as its words (`block`): its box holds a whole number of lines at its size, and 2 px under them.
function blockLines(el: TextElement): number | null {
  const lineH = LABEL_FONT_PX.lg * (el.textScale ?? 1) * 1.25;
  const n = Math.round((el.height - 2) / lineH);
  return n > 0 && Math.abs(Math.ceil(n * lineH) + 2 - el.height) < 0.5 ? n : null;
}

// The two sweeps below build all 165 page and slide layouts on three page shapes and set long words over every text:
// about 0.7 s of CPU each locally, spread evenly over the layouts (no one hot spot), and the whole file took 9.6 s on a
// busy CI runner under coverage (Work Tracker 1901), past vitest's 5 s default. So each has an explicit timeout well above
// what a shared runner needs, and a CPU budget (not wall-clock time, which a busy runner stretches) that still fails a
// real slowdown in the measuring code.
const SWEEP_TIMEOUT_MS = 30_000;
const SWEEP_CPU_BUDGET_MS = 4_000;

const CONTENT = PAGE_LAYOUTS.filter((l) => l.category === 'content');

describe('a layout stack measured as the canvas sets it', () => {
  it('holds exactly the lines every export breaks its words into, on A4, a square and 16:9', () => {
    let parts = 0;
    for (const layout of CONTENT)
      for (const [shape, box] of Object.entries(BOXES)) {
        for (const el of texts(pageLayoutById(layout.id).build({ ...box, face }))) {
          const lines = blockLines(el);
          if (lines === null) continue;
          parts += 1;
          // No spare blank line: the box ends under the last line the export sets.
          expect(exportLines(el), `${layout.id} ${shape} "${el.label}"`).toBe(lines);
          expect(el.height).toBeLessThan(
            (lines + 1) * LABEL_FONT_PX.lg * (el.textScale ?? 1) * LABEL_LINE_HEIGHT,
          );
        }
      }
    expect(parts).toBeGreaterThan(100);
  });

  it('is tighter than the cautious estimate, which left a spare line under some parts', () => {
    let tighter = 0;
    for (const layout of CONTENT)
      for (const box of Object.values(BOXES)) {
        const measured = texts(pageLayoutById(layout.id).build({ ...box, face }));
        const estimated = texts(pageLayoutById(layout.id).build(box));
        measured.forEach((el, i) => {
          if (el.height < (estimated[i]?.height ?? 0)) tighter += 1;
        });
      }
    expect(tighter).toBeGreaterThan(0);
  });
});

describe('a layout text typed over keeps to its column', () => {
  const longer = (el: TextElement): TextElement => ({
    ...el,
    label: `${el.label} and a great many more words besides`,
  });

  it('wraps a longer value name in Our Values on A4, a square and 16:9 rather than growing across We Do', () => {
    for (const box of Object.values(BOXES)) {
      const els = pageLayoutById('values').build(box);
      const name = texts(els).find((t) => t.label === 'Dignity first')!;
      const typed = { ...name, label: 'Dignity first, always and for everyone' };
      const kept = growTextToLabel(name, typed, [...roomBoxesOf(els), box]);
      expect(kept.width).toBe(name.width);
      expect(kept.x).toBe(name.x);
      // Its type then steps down so the wrapped words stay in the row (livedocuments' commit).
      expect(shrinkTextToColumn(kept).width).toBe(name.width);
    }
  });

  it(
    'never grows any layout text, slide or infographic, into a neighbour or out of its page',
    { timeout: SWEEP_TIMEOUT_MS },
    () => {
      const cpu = cpuMsOf(() => {
        for (const layout of [...PAGE_LAYOUTS, ...SLIDE_LAYOUTS])
          for (const box of Object.values(BOXES)) {
            const els = layout.build(box);
            const around = [...roomBoxesOf(els), box];
            for (const el of texts(els)) {
              const typed = longer(el);
              const grown = growTextToLabel(el, typed, around);
              if (grown === typed) continue;
              // A text set inside the page's content box stays in it (one a layout bleeds past the margin is not held).
              if (el.x >= box.x - 0.5 && el.x + el.width <= box.x + box.width + 0.5) {
                expect(grown.x + grown.width, layout.id).toBeLessThanOrEqual(
                  box.x + box.width + 0.5,
                );
                expect(grown.x, layout.id).toBeGreaterThanOrEqual(box.x - 0.5);
              }
              for (const other of els) {
                if (other.id === el.id || other.type === 'arrow') continue;
                const o = other as TextElement;
                const clearBefore =
                  Math.min(el.x + el.width, o.x + o.width) - Math.max(el.x, o.x) <= 0.5 ||
                  Math.min(el.y + el.height, o.y + o.height) - Math.max(el.y, o.y) <= 0.5;
                const clearAfter =
                  Math.min(grown.x + grown.width, o.x + o.width) - Math.max(grown.x, o.x) <= 0.5 ||
                  Math.min(el.y + el.height, o.y + o.height) - Math.max(el.y, o.y) <= 0.5;
                if (clearBefore) expect(clearAfter, `${layout.id} "${el.label}"`).toBe(true);
              }
            }
          }
      });
      expect(cpu).toBeLessThan(cpuBudgetMs(SWEEP_CPU_BUDGET_MS));
    },
  );

  it('still grows a text in open room, as a free text sized to its words does', () => {
    const box = BOXES.wide;
    const els = pageLayoutById('values').build(box);
    const name = texts(els).find((t) => t.label === 'Dignity first')!;
    const free = { ...name, width: textWordsWidth(name) };
    const typed = { ...free, label: 'Dignity first, always' };
    expect(growTextToLabel(free, typed, [box]).width).toBe(textWordsWidth(typed));
  });
});

// The browser check (Work Tracker 1768): a long name wrapped in its column takes the room under it before its type
// shrinks, so it never drops to small print while its row has room.
describe('a layout text typed over grows into its free room before shrinking', () => {
  // What livedocuments' commit does with typed words (useSelectionEditing): keep to the room, grow taller, then shrink.
  const commit = (els: readonly Element[], box: object, el: TextElement, label: string) => {
    const room = [...roomBoxesOf(els), box as never];
    const next = { ...el, label };
    const grown = growTextToLabel(el, next, room);
    return grown === next ? shrinkTextToColumn(growTextToRoom(grown, room)) : grown;
  };

  it('keeps Our Values long name at 90% of its size or more, inside its row, on A4, a square and 16:9', () => {
    for (const [shape, box] of Object.entries(BOXES)) {
      const els = pageLayoutById('values').build(box);
      const name = texts(els).find((t) => t.label === 'Dignity first')!;
      const nextName = texts(els).find((t) => t.label === 'Nothing wasted')!;
      const typed = commit(els, box, name, 'Dignity first, always and for everyone');
      expect(typed.width, shape).toBe(name.width);
      expect((typed.textScale ?? 1) / (name.textScale ?? 1), shape).toBeGreaterThanOrEqual(0.9);
      expect(typed.y + typed.height, shape).toBeLessThanOrEqual(nextName.y);
    }
  });

  it('keeps the Top Tips footer and a slide column inside the page, shrinking no further than before', () => {
    for (const [layout, box] of [
      ['top-tips', BOXES.a4],
      ['slide-key-points', BOXES.wide],
    ] as const) {
      const els = pageLayoutById(layout).build(box);
      const room = [...roomBoxesOf(els), box];
      const lowest = texts(els).reduce((a, b) => (b.y + b.height > a.y + a.height ? b : a));
      const typed = { ...lowest, label: `${lowest.label} ${lowest.label} ${lowest.label}` };
      const tall = growTextToRoom(typed, room);
      // At the page's foot, nothing to grow into: the box stays inside the content box.
      expect(tall.y + tall.height, layout).toBeLessThanOrEqual(box.y + box.height + 0.5);
      expect(tall.y, layout).toBeGreaterThanOrEqual(box.y - 0.5);
      // Its type then shrinks no further than the shrink alone took it before (no regression).
      expect(shrinkTextToColumn(tall).textScale ?? 1, layout).toBeGreaterThanOrEqual(
        shrinkTextToColumn(typed).textScale ?? 1,
      );
    }
  });

  it(
    'never grows a typed-over layout text into a neighbour or out of its page',
    { timeout: SWEEP_TIMEOUT_MS },
    () => {
      const cpu = cpuMsOf(() => {
        for (const layout of [...PAGE_LAYOUTS, ...SLIDE_LAYOUTS])
          for (const box of Object.values(BOXES)) {
            const els = layout.build(box);
            const b = box.bleed;
            const page = {
              x: box.x - b,
              y: box.y - b,
              width: box.width + 2 * b,
              height: box.height + 2 * b,
            };
            const room = [...roomBoxesOf(els), page, box];
            for (const el of texts(els)) {
              const tall = growTextToRoom(
                { ...el, label: `${el.label} and a great many more words besides` },
                room,
              );
              if (tall.height === el.height) continue;
              // It stays in its page, and in the content box when it was set inside it.
              const within = (
                r: { x: number; y: number; width: number; height: number },
                t: { x: number; y: number; width: number; height: number },
              ) =>
                t.x >= r.x - 0.5 &&
                t.y >= r.y - 0.5 &&
                t.x + t.width <= r.x + r.width + 0.5 &&
                t.y + t.height <= r.y + r.height + 0.5;
              if (within(page, el)) expect(within(page, tall), layout.id).toBe(true);
              if (within(box, el)) expect(within(box, tall), layout.id).toBe(true);
              for (const other of els) {
                if (other.id === el.id || other.type === 'arrow') continue;
                const o = other as TextElement;
                const across = Math.min(el.x + el.width, o.x + o.width) - Math.max(el.x, o.x) > 0.5;
                const meets = (y: number, h: number) =>
                  across && Math.min(y + h, o.y + o.height) - Math.max(y, o.y) > 0.5;
                if (!meets(el.y, el.height))
                  expect(meets(tall.y, tall.height), `${layout.id} "${el.label}"`).toBe(false);
              }
            }
          }
      });
      expect(cpu).toBeLessThan(cpuBudgetMs(SWEEP_CPU_BUDGET_MS));
    },
  );
});

// docs/specs/008-canvas/canvas-and-palette.md "Text in a column" (Work Tracker 1742): a figure typed over with one far
// longer than its column holds is set smaller until it fits across on one line, never broken between its digits, and
// its box ends under that line, clear of the words under it.
describe('a long figure typed over a layout’s figure', () => {
  const LONG = '5,500,000,000';
  const cases = [
    ['did-you-know', '5,500'],
    ['big-number', null],
  ] as const;
  for (const [id, sample] of cases)
    for (const [shape, box] of Object.entries({ a4: BOXES.a4, square: BOXES.square })) {
      it(`${id} on ${shape}: stays on one whole line and never runs into the text under it`, () => {
        const els = pageLayoutById(id).build(box);
        const figures = texts(els).filter(
          (t) => /\d/.test(t.label!) && !/\p{L}{3,}/u.test(t.label!),
        );
        const fig = sample
          ? figures.find((t) => t.label === sample)!
          : figures.reduce((a, b) => ((b.textScale ?? 0) > (a.textScale ?? 0) ? b : a));
        const under = texts(els)
          .filter((t) => t.id !== fig.id && t.y >= fig.y + fig.height - 1)
          .filter((t) => Math.min(t.x + t.width, fig.x + fig.width) > Math.max(t.x, fig.x))
          .reduce((a, b) => (b.y < a.y ? b : a));
        const typed = { ...fig, label: LONG };
        const fitted = fitTextToColumn(typed, roomBoxesOf(els));
        // One whole line, as every export and the canvas break it.
        expect(exportLines(fitted), `${fitted.textScale}`).toBe(1);
        // Its box holds that line and ends clear of the text under it.
        const lineH = LABEL_FONT_PX.lg * (fitted.textScale ?? 1) * LABEL_LINE_HEIGHT;
        expect(fitted.height).toBeGreaterThanOrEqual(Math.floor(lineH));
        expect(fitted.y + fitted.height).toBeLessThanOrEqual(under.y + 0.5);
      });
    }

  it('draws its box back to the lines the shrunk figure takes, keeping no room for broken lines', () => {
    const els = pageLayoutById('did-you-know').build(BOXES.a4);
    const fig = texts(els).find((t) => t.label === '5,500')!;
    for (const label of [LONG, `${LONG} litres`]) {
      const fitted = fitTextToColumn({ ...fig, label }, roomBoxesOf(els));
      const lineH = LABEL_FONT_PX.lg * (fitted.textScale ?? 1) * LABEL_LINE_HEIGHT;
      expect(fitted.textScale!, label).toBeLessThan(fig.textScale!);
      expect(fitted.height, label).toBeLessThanOrEqual(Math.ceil(exportLines(fitted) * lineH) + 1);
    }
  });
});
