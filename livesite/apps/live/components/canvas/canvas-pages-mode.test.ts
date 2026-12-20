import { describe, expect, it } from 'vitest';
import { canvasPagesMode } from './canvas-pages-mode';

describe('canvasPagesMode', () => {
  const view = { pages: [{ id: 'p1' }] };

  it('draws the pages on a wireframe tab with its start closed', () => {
    expect(canvasPagesMode(view, { startOpen: false, siteTab: false })).toBe(view);
  });

  it('draws none while the start is open', () => {
    expect(canvasPagesMode(view, { startOpen: true, siteTab: false })).toBeNull();
  });

  // A Viewer on a shared site saw an A4 page and the Contents sidebar over the site's frames.
  it('draws none on a site tab, whoever is looking', () => {
    expect(canvasPagesMode(view, { startOpen: false, siteTab: true })).toBeNull();
  });
});
