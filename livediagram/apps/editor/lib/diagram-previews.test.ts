import { afterEach, describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { buildDrawnBoxed } from '@/lib/draw-commit';
import { paletteCategoriesFor } from '@/components/palette/palette-layouts';
import { PALETTE_TILES } from '@/components/palette/palette-tile-defs';
import {
  clearDiagramPreviews,
  diagramPreview,
  diagramPreviewSvg,
  hasDiagramPreview,
  lookKey,
  placedPreviewElements,
  previewPaper,
  PREVIEW_PADDING,
} from './diagram-previews';

// docs/specs/010-palette/palette-top-level-categories.md "Diagrams" (Work Tracker 1922): each card's preview is what
// its tile places, built by the builder that places it, in the tab's look and the viewer's half, drawn once and kept.

afterEach(clearDiagramPreviews);

const DIAGRAMS = paletteCategoriesFor('diagram').find((c) => c.id === 'concepts')!.tiles!;
const tile = (id: string) => PALETTE_TILES.find((t) => t.id === id)!;

describe('the Diagrams previews', () => {
  it('has a preview for every Diagrams tile, each drawing what it names', () => {
    expect(DIAGRAMS).toHaveLength(13);
    for (const t of DIAGRAMS) {
      expect(hasDiagramPreview(t.action), t.id).toBe(true);
      const svg = diagramPreviewSvg(t.action, {}, 'light');
      expect(svg, t.id).toMatch(/^<svg /);
      expect(svg.length, t.id).toBeGreaterThan(200);
    }
    // The builders' own default content, so the card shows the real rows and labels.
    expect(diagramPreviewSvg(tile('concepts:pyramid').action, {}, 'light')).toContain('Vision');
    expect(diagramPreviewSvg(tile('concepts:funnel').action, {}, 'light')).toContain('Visited');
    expect(diagramPreviewSvg(tile('tools:org-chart').action, {}, 'light')).toContain('Ana Kim');
    expect(diagramPreviewSvg(tile('tools:flowchart').action, {}, 'light')).toContain('Start');
  });

  it('builds exactly what a tap places: the shape, its preset and its tab’s colours', () => {
    const look = { theme: 'ocean' };
    const [pyramid] = placedPreviewElements(tile('concepts:pyramid').action, look);
    const tapped = buildDrawnBoxed({ type: 'shape', kind: 'pyramid' }, 0, 0, 0, 0, null, {
      ...look,
      id: 't',
      name: '',
      elements: [],
    });
    const { id: _a, ...preview } = pyramid as typeof tapped;
    const { id: _b, ...placed } = tapped;
    expect(preview).toEqual(placed);
    const [funnel] = placedPreviewElements(tile('concepts:funnel').action, {});
    expect(funnel).toMatchObject({ type: 'shape', shape: 'pyramid' });
    const [org] = placedPreviewElements(tile('tools:org-chart').action, {});
    expect(org).toMatchObject({ type: 'shape', shape: 'mind-node' });
    const [flow] = placedPreviewElements(tile('tools:flowchart').action, {});
    expect(flow?.type).not.toBe('arrow');
  });

  it('fills its picture: a hairline of canvas round what is drawn, and a big strip marked wide for a row of its own', () => {
    const svg = diagramPreviewSvg(tile('concepts:chevrons').action, {}, 'light');
    const size = /width="([\d.]+)" height="([\d.]+)"/.exec(svg)!;
    const pyramid = /width="([\d.]+)"/.exec(
      diagramPreviewSvg(tile('concepts:pyramid').action, {}, 'light'),
    )!;
    // The pyramid's 320 wide, 6 either side.
    expect(Number(pyramid[1])).toBe(320 + 2 * PREVIEW_PADDING);
    expect(PREVIEW_PADDING).toBeLessThanOrEqual(8);
    expect(Number(size[1]) / Number(size[2])).toBeGreaterThan(2.5);
    const wide = DIAGRAMS.filter((t) => diagramPreview(t.id, t.action, {}, 'light').wide).map(
      (t) => t.id,
    );
    // The grown Org Chart (three people across, Work Tracker 1958) is a strip too.
    expect(wide).toEqual(['tools:org-chart', 'concepts:chevrons', 'tools:timeline']);
  });

  it('draws nothing for a tile that places nothing drawable', () => {
    const pen = tile('tools:pencil');
    expect(hasDiagramPreview(pen.action)).toBe(false);
    expect(placedPreviewElements(pen.action, {})).toEqual([]);
  });

  it('follows the viewer’s half: a dark canvas in dark, a light one in light', () => {
    const light = previewPaper({}, 'light');
    const dark = previewPaper({}, 'dark');
    expect(light).not.toBe(dark);
    const svg = diagramPreviewSvg(tile('concepts:onion').action, {}, 'dark');
    expect(svg).toContain(`fill="${dark}"`);
  });

  it('follows the tab’s theme', () => {
    const a = diagramPreviewSvg(tile('concepts:hub').action, {}, 'light');
    const b = diagramPreviewSvg(tile('concepts:hub').action, { theme: 'forest' }, 'light');
    expect(a).not.toBe(b);
  });

  it('draws each tile once per look and appearance, as an image source on its paper', () => {
    const t = tile('concepts:cycle');
    const first = diagramPreview(t.id, t.action, {}, 'light');
    expect(first.src).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/);
    expect(first.paper).toBe(previewPaper({}, 'light'));
    expect(diagramPreview(t.id, t.action, {}, 'light')).toBe(first);
    expect(diagramPreview(t.id, t.action, {}, 'dark')).not.toBe(first);
    expect(diagramPreview(t.id, t.action, { theme: 'forest' }, 'light')).not.toBe(first);
  });

  it('keeps the cache bounded, dropping the oldest', () => {
    const t = tile('concepts:cycle');
    const first = diagramPreview(t.id, t.action, { backgroundColor: '#000000' }, 'light');
    for (let i = 0; i < 130; i++)
      diagramPreview(
        t.id,
        t.action,
        { backgroundColor: `#0000${(i + 1).toString(16).padStart(2, '0')}` },
        'light',
      );
    expect(diagramPreview(t.id, t.action, { backgroundColor: '#000000' }, 'light')).not.toBe(first);
  });

  it('keys a look on every field it is drawn in', () => {
    expect(lookKey({})).toBe(lookKey({}));
    expect(lookKey({ font: 'serif' })).not.toBe(lookKey({}));
    expect(lookKey({ finish: 'sketch' })).not.toBe(lookKey({ finish: 'flexible' }));
  });

  // Opening the category draws its first group's previews: well under a frame each, the whole category in a few.
  it('draws every Diagrams preview, cold, within its budget', () => {
    const ms = cpuMsOf(() => {
      for (const t of DIAGRAMS) diagramPreview(t.id, t.action, {}, 'light');
    });
    expect(ms).toBeLessThan(cpuBudgetMs(150));
    const warm = cpuMsOf(() => {
      for (const t of DIAGRAMS) diagramPreview(t.id, t.action, {}, 'light');
    });
    expect(warm).toBeLessThan(cpuBudgetMs(5));
  });
});
