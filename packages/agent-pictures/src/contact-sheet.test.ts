import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { contactSheetSvg, SHEET_CELL } from './contact-sheet';
import { wasmPeakBytes } from './testing/node-tools';
import { contactSheet } from './testing/node-worker';
import {
  colourOf,
  fixture,
  MIXED_GALLERY,
  pixelAt,
  pixelsOf,
  quartersOf,
} from './testing/pictures';

// list_images' contact sheet (liveworkspace/docs/specs/021-mcp/mcp.md "Contact sheets"), drawn by the real renderer.

const GAP = 24;
const DOWN = SHEET_CELL.height + 30 + GAP;
const ACROSS = SHEET_CELL.width + GAP;
const listed = (names: readonly string[]) => names.map((name) => ({ name, width: 1, height: 1 }));
const sheetOf = (names: readonly string[]) =>
  contactSheet(listed(names), async (i) => fixture(names[i]!));

// The middle of the i-th cell, where a square picture of its height lies.
const squareIn = (i: number, columns: number): [number, number, number, number] => [
  GAP + (i % columns) * ACROSS + (SHEET_CELL.width - 160) / 2,
  GAP + Math.floor(i / columns) * DOWN + 10,
  160,
  SHEET_CELL.height - 20,
];

describe('the contact sheet', () => {
  it('shows every picture of a gallery of mixed sizes and types, whole and in its cell', async () => {
    const { png, notDrawn } = await sheetOf(MIXED_GALLERY);
    expect(notDrawn).toEqual([]);
    const sheet = await pixelsOf(png);
    expect([sheet.width, sheet.height]).toEqual([4 * ACROSS + GAP, 3 * DOWN + GAP]);
    for (const [i, name] of MIXED_GALLERY.entries()) {
      // A see-through corner shows the plate behind it.
      const last = /^clear|^interlaced/.test(name) ? 'grey' : 'white';
      const quarters =
        name === 'turned.jpg' ? ['blue', 'red', 'white', 'green'] : ['red', 'green', 'blue', last];
      expect(quartersOf(sheet, squareIn(i, 4)), name).toEqual(quarters);
    }
  });

  it.each([
    [1, 1, 1],
    [2, 2, 1],
    [5, 3, 2],
    [7, 4, 2],
    [9, 3, 3],
    [12, 4, 3],
  ])('lays %i pictures in %i columns and %i rows', (count, columns, rows) => {
    const cells = listed(Array.from({ length: count }, (_, i) => `${i}.png`)).map((p) => ({
      ...p,
      drawn: null,
    }));
    expect(contactSheetSvg(cells)).toContain(
      `width="${columns * ACROSS + GAP}" height="${rows * DOWN + GAP}"`,
    );
  });

  it('says which it could not draw and why, and draws the rest', async () => {
    const files = [fixture('clear.png'), null, new Uint8Array(40), fixture('grey.jpg')];
    const { png, notDrawn } = await contactSheet(listed(['a', 'gone', 'odd', 'd']), async (i) => {
      if (i === 1) throw new Error('404');
      return files[i]!;
    });
    expect(notDrawn).toEqual([
      { place: 2, why: 'its file could not be read' },
      { place: 3, why: 'its file is damaged, or in a form that is not drawn here' },
    ]);
    const sheet = await pixelsOf(png);
    expect(quartersOf(sheet, squareIn(0, 4))[0]).toBe('red');
    expect(colourOf(pixelAt(sheet, GAP + ACROSS + 10, GAP + 10))).toBe('grey');
  });

  it('captions each with its place and name, cut whole and safe to draw', () => {
    const names = [
      'A very long screenshot name that goes on and on.png',
      `${'x'.repeat(35)}📷.png`,
      '<script>&"\u0000\ud800',
    ];
    const svg = contactSheetSvg(listed(names).map((p) => ({ ...p, drawn: null })));
    expect(svg).toContain('>1. A very long screenshot name that goe…<');
    // An emoji across the cut goes whole, never half of it.
    expect(svg).toContain(`>2. ${'x'.repeat(35)}…<`);
    expect(svg).toContain('>3. &lt;script&gt;&amp;"  <');
  });

  // What a Worker has is 128 MB, its own code and the file being read included; both WebAssembly memories together may
  // take what a preview's renderer alone may (livedesign/apps/mcp/src/preview-budget.test.ts).
  it('draws twelve large pictures within a Worker’s memory and time', async () => {
    const twelve = Array.from(
      { length: 12 },
      (_, i) => ['large.webp', 'large.png', 'large.jpg', 'large.gif'][i % 4]!,
    );
    const ms = await cpuMsOfAsync(() => sheetOf(twelve));
    expect(ms).toBeLessThan(cpuBudgetMs(8000));
    const { resvg, webp } = wasmPeakBytes();
    expect(webp).toBeGreaterThan(20 * 1024 * 1024);
    expect(resvg + webp).toBeLessThanOrEqual(88 * 1024 * 1024);
  }, 30_000);
});
