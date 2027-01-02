// @vitest-environment jsdom
import { COARSE_PICTURE } from '@liveworkspace/model-core/testing/pictures';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedocuments/document';
import { renderTabToCanvas, renderTabToSvg } from './export-tab';

// What the canvas gives an element from its tab, in every image export (docs/specs/020-import-export/
// export-fidelity.md "The rule"): the wobble Sketch draws a face through, and a tagged card's colour.

let rasterised: string[] = [];

beforeEach(() => {
  rasterised = [];
  const ctx = new Proxy(
    {},
    {
      get: (_, key) =>
        key === 'measureText' ? (text: string) => ({ width: text.length * 7 }) : () => undefined,
      set: () => true,
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  class FakeImage {
    onload: (() => void) | null = null;
    set src(value: string) {
      rasterised.push(decodeURIComponent(value.slice(value.indexOf(',') + 1)));
      queueMicrotask(() => this.onload?.());
    }
  }
  vi.stubGlobal('Image', FakeImage);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const tabOf = (el: object, look: object) =>
  ({
    id: 't',
    name: 'T',
    elements: [{ id: 'e', x: 0, y: 0, width: 240, height: 160, ...el }],
    ...look,
  }) as unknown as Tab;

// The SVG export, and the SVG the PNG and PDF draw the element from.
async function pictures(tab: Tab): Promise<string[]> {
  await renderTabToCanvas(tab, { fontCss: '' });
  return [renderTabToSvg(tab), ...rasterised.filter((svg) => svg.includes('<g'))];
}

describe('image exports carry the tab look the canvas draws', () => {
  it('defines the wobble a sketched face is drawn through', async () => {
    const face = {
      type: 'shape',
      shape: 'pie-chart',
      pieSlices: [
        { label: 'A', value: 2 },
        { label: 'B', value: 3 },
      ],
    };
    const drawn = await pictures(tabOf(face, { finish: 'sketch' }));
    expect(drawn).toHaveLength(2);
    for (const svg of drawn) {
      expect(svg).toContain('filter="url(#lvd-sketch-face)"');
      expect(svg).toContain('<filter id="lvd-sketch-face"');
    }
  });

  it("draws a tagged card in its tag's colour", async () => {
    const card = { type: 'shape', shape: 'card', label: 'Card', tags: ['Payments'] };
    const drawn = await pictures(
      tabOf(card, { tagColours: [{ tag: 'payments', color: '#12ab34' }] }),
    );
    expect(drawn).toHaveLength(2);
    for (const svg of drawn) expect(svg).toContain('#12ab34');
  });

  it("draws a pointer note's tip past its box, not cut off at it", async () => {
    const note = { type: 'shape', shape: 'pointer-note', pointerTip: { x: -90, y: 300 } };
    const [, png] = await pictures(tabOf(note, {}));
    const [x, y, , h] = /viewBox="([^"]+)"/.exec(png!)![1]!.split(' ').map(Number);
    expect(x).toBeLessThanOrEqual(-90);
    expect(y! + h!).toBeGreaterThanOrEqual(300);
  });

  it("draws a live embed's snapshot, not an empty picture", async () => {
    const poster = COARSE_PICTURE;
    const embed = { type: 'video', embedProvider: 'live', livePoster: poster };
    const drawn = await pictures(tabOf(embed, {}));
    expect(drawn).toHaveLength(2);
    for (const svg of drawn) expect(svg).toContain(poster);
  });
});
