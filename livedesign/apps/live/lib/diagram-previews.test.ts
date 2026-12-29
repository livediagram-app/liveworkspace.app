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
  previewElements,
  previewPaper,
  PREVIEW_PADDING,
} from './diagram-previews';

// docs/specs/010-palette/palette-top-level-categories.md "Concepts is a gallery of previews" (Work Tracker 1955): each
// card's preview is what its tile places, built by the builder that places it, in the tab's look and the viewer's
// half, drawn once and kept.

afterEach(clearDiagramPreviews);

const CONCEPTS = paletteCategoriesFor('pages').find((c) => c.id === 'concepts')!.tiles!;
const tile = (id: string) => PALETTE_TILES.find((t) => t.id === id)!;

describe('the Concepts previews', () => {
  it('has a preview for every Concepts tile, each drawing what it names', () => {
    expect(CONCEPTS.map((t) => t.id)).toEqual([
      'concepts:layer-stack',
      'concepts:pyramid',
      'concepts:funnel',
      'concepts:cycle',
      'concepts:hub',
      'concepts:onion',
      'concepts:chevrons',
      'tools:timeline',
      'tools:sankey',
    ]);
    for (const t of CONCEPTS) {
      expect(hasDiagramPreview(t.action), t.id).toBe(true);
      const svg = diagramPreviewSvg(t.action, {}, 'light');
      expect(svg, t.id).toMatch(/^<svg /);
      expect(svg.length, t.id).toBeGreaterThan(200);
    }
    // The builders' own default content, so the card shows the real rows and labels.
    expect(diagramPreviewSvg(tile('concepts:pyramid').action, {}, 'light')).toContain('Vision');
    expect(diagramPreviewSvg(tile('concepts:funnel').action, {}, 'light')).toContain('Visited');
  });

  it('builds exactly what a tap places: the shape, its preset and its tab’s colours', () => {
    const look = { theme: 'forest' };
    const [pyramid] = previewElements(tile('concepts:pyramid').action, look);
    const tapped = buildDrawnBoxed({ type: 'shape', kind: 'pyramid' }, 0, 0, 0, 0, null, {
      ...look,
      id: 't',
      name: '',
      elements: [],
    });
    const { id: _a, ...preview } = pyramid as typeof tapped;
    const { id: _b, ...placed } = tapped;
    expect(preview).toEqual(placed);
    const [funnel] = previewElements(tile('concepts:funnel').action, {});
    expect(funnel).toMatchObject({ type: 'shape', shape: 'pyramid' });
  });

  it('fills its picture: a hairline of canvas round what is drawn, and a big strip marked wide for a row of its own', () => {
    const pyramid = /width="([\d.]+)"/.exec(
      diagramPreviewSvg(tile('concepts:pyramid').action, {}, 'light'),
    )!;
    // The pyramid's 320 wide, 6 either side.
    expect(Number(pyramid[1])).toBe(320 + 2 * PREVIEW_PADDING);
    const wide = CONCEPTS.filter((t) => diagramPreview(t.id, t.action, {}, 'light').wide).map(
      (t) => t.id,
    );
    expect(wide).toEqual(['concepts:chevrons', 'tools:timeline']);
  });

  it('draws nothing for a tile that places nothing drawable', () => {
    const text = tile('tools:sticky');
    expect(hasDiagramPreview(text.action)).toBe(false);
    expect(previewElements(text.action, {})).toEqual([]);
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

  // The paint of the page a tap lands on decides how what lands is drawn, not the viewer's chrome (Work Tracker 1955
  // rework): a dark page in a light app and a light page in a dark app.
  it('draws for the page it lands on: a dark page in a light app, a light page in a dark app', () => {
    const pyramid = tile('concepts:pyramid').action;
    const darkPage = { pageTone: '#0f3d3e' };
    const lightPage = { pageTone: '#ffffff' };
    expect(previewPaper(darkPage, 'light')).toBe('#0f3d3e');
    const onDarkInLight = diagramPreviewSvg(pyramid, darkPage, 'light');
    expect(onDarkInLight).toContain('fill="#0f3d3e"');
    // What lands on a page is drawn for the page whichever half the viewer is in.
    expect(onDarkInLight).toBe(diagramPreviewSvg(pyramid, darkPage, 'dark'));
    expect(onDarkInLight).not.toBe(diagramPreviewSvg(pyramid, {}, 'light'));
    const onLightInDark = diagramPreviewSvg(pyramid, lightPage, 'dark');
    expect(onLightInDark).toBe(diagramPreviewSvg(pyramid, lightPage, 'light'));
    expect(onLightInDark).not.toBe(diagramPreviewSvg(pyramid, {}, 'dark'));
    // And keyed apart, so a page change draws afresh.
    expect(lookKey(darkPage)).not.toBe(lookKey(lightPage));
    expect(diagramPreview('concepts:pyramid', pyramid, darkPage, 'light').paper).toBe('#0f3d3e');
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

  it('keys a look on every field it is drawn in', () => {
    expect(lookKey({})).toBe(lookKey({}));
    expect(lookKey({ font: 'serif' })).not.toBe(lookKey({}));
    expect(lookKey({ theme: 'forest' })).not.toBe(lookKey({}));
  });

  // Opening the category draws its first group's previews: well under a frame each, the whole category in a few.
  it('draws every Concepts preview, cold, within its budget', () => {
    const ms = cpuMsOf(() => {
      for (const t of CONCEPTS) diagramPreview(t.id, t.action, {}, 'light');
    });
    expect(ms).toBeLessThan(cpuBudgetMs(150));
    const warm = cpuMsOf(() => {
      for (const t of CONCEPTS) diagramPreview(t.id, t.action, {}, 'light');
    });
    expect(warm).toBeLessThan(cpuBudgetMs(5));
  });
});
