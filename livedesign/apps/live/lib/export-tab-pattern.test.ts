// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedesign/design';
import { renderTabToCanvas, renderTabToSvg } from './export-tab';

// Export fidelity (docs/specs/020-import-export/export-fidelity.md): the PNG's backdrop pattern is laid from the world
// origin, as the canvas (worldPatternOrigin) and the SVG export (userSpaceOnUse over the viewBox) lay it, so a grid
// sits under what is snapped to it.
let rasterised: string[] = [];
beforeEach(() => {
  rasterised = [];
  const ctx = new Proxy(
    {},
    {
      get: (_, key) =>
        key === 'measureText' ? (t: string) => ({ width: t.length * 7 }) : () => undefined,
      set: () => true,
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  class FakeImage {
    onload: (() => void) | null = null;
    set src(v: string) {
      rasterised.push(decodeURIComponent(v.slice('data:image/svg+xml;charset=utf-8,'.length)));
      queueMicrotask(() => this.onload?.());
    }
  }
  vi.stubGlobal('Image', FakeImage);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the PNG backdrop pattern', () => {
  it('is laid from the world origin, as the SVG export lays it', async () => {
    const tab = {
      id: 't',
      name: 'T',
      backgroundPattern: 'grid',
      elements: [{ id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 100, height: 80 }],
    } as unknown as Tab;
    const svgVb = /viewBox="([^"]+)"/.exec(renderTabToSvg(tab))![1];
    await renderTabToCanvas(tab, { fontCss: '' });
    const patternSvg = rasterised.find((s) => s.includes('lvd-export-bg'))!;
    expect(/viewBox="([^"]+)"/.exec(patternSvg)![1]).toBe(svgVb);
  });
});
