import { describe, expect, it } from 'vitest';
import type { Element } from '@livedocuments/document';
import { boardPages, edit, editBoard, prng } from './board-edits-test-support';
import { minimapBuild, minimapParts } from './Minimap';

// docs/specs/008-canvas/canvas-performance.md "The Map draws what changed": the picture built from the parts carried
// over is the picture built afresh, after any edit, the pages' fills among them.
describe('minimapBuild', () => {
  for (const tabFinish of ['flexible', 'professional', 'sketch'] as const)
    it(`carries over only the parts an edit cannot reach (${tabFinish})`, () => {
      const rand = prng(tabFinish.length * 31);
      const parts = minimapParts();
      const base = {
        writing: undefined,
        tabFont: undefined,
        tabFinish,
        iconsLoaded: false,
        surface: 'light' as const,
        chartPalette: undefined,
      };
      let els: Element[] = editBoard(5, 300);
      let dark = true;
      for (let step = 0; step < 60; step++) {
        els = edit(els, rand, step);
        // Now and then the dark page turns plain, or back: what is on it is inked again.
        if (step % 9 === 4) dark = !dark;
        const ctx = { ...base, pages: boardPages(dark) };
        const got = minimapBuild(parts, els, ctx);
        const want = minimapBuild(minimapParts(), els, ctx);
        expect(got.picture?.href === want.picture?.href, `step ${step}`).toBe(true);
        expect(got.bounds).toEqual(want.bounds);
      }
      // 120 pictures of a 300-element board: about a second of CPU, twice that in Sketch. The timeout is on the wall
      // clock, and with every core busy that second took 7.8 s to come by (2026-11-23), past Vitest's 5.
    }, 60_000);

  it('draws a tagged card in its colour, and again when the colour changes', () => {
    const parts = minimapParts();
    const els = [
      {
        id: 'k',
        type: 'shape',
        shape: 'card',
        x: 40,
        y: 40,
        width: 200,
        height: 120,
        label: 'Pay',
        tags: ['Urgent'],
      },
    ] as unknown as Element[];
    const at = (color: string) =>
      decodeURIComponent(
        minimapBuild(parts, els, {
          pages: undefined,
          writing: undefined,
          tabFont: undefined,
          tabFinish: 'flexible',
          iconsLoaded: false,
          surface: 'light',
          chartPalette: undefined,
          tagColours: [{ tag: 'urgent', color }],
        }).picture!.href,
      );
    expect(at('#e11d48')).toContain('#e11d48');
    expect(at('#0ea5e9')).toContain('#0ea5e9');
  });

  it('draws every part again under another surface', () => {
    const parts = minimapParts();
    const els = editBoard(2, 80);
    const base = {
      pages: undefined,
      writing: undefined,
      tabFont: undefined,
      tabFinish: 'flexible' as const,
      iconsLoaded: false,
      chartPalette: undefined,
    };
    const light = minimapBuild(parts, els, { ...base, surface: 'light' });
    const dark = minimapBuild(parts, els, { ...base, surface: 'dark' });
    expect(dark.picture?.href).toBe(
      minimapBuild(minimapParts(), els, { ...base, surface: 'dark' }).picture?.href,
    );
    expect(dark.picture?.href).not.toBe(light.picture?.href);
  });
});
