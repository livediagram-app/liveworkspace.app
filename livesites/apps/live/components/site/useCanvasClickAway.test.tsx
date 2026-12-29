// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { isEmptyCanvas } from './useCanvasClickAway';

describe('a press on the empty canvas', () => {
  document.body.innerHTML = `<main id="main"><div id="column"><div data-site-page="p1" id="row">
    <span data-site-page-label id="label">Home</span><div data-site-frame="desktop" id="frame"><p id="words">Hi</p></div>
  </div></div><button id="zoom">+</button></main><div id="outside"></div>`;
  const main = document.getElementById('main')!;
  const at = (id: string) => document.getElementById(id);

  it('counts the canvas and the space between frames', () => {
    expect(isEmptyCanvas(main, main)).toBe(true);
    expect(isEmptyCanvas(at('column'), main)).toBe(true);
    expect(isEmptyCanvas(at('row'), main)).toBe(true);
  });

  it('leaves a page, its label, a control and anything outside the canvas alone', () => {
    for (const id of ['frame', 'words', 'label', 'zoom', 'outside'])
      expect(isEmptyCanvas(at(id), main)).toBe(false);
    expect(isEmptyCanvas(null, main)).toBe(false);
  });
});
