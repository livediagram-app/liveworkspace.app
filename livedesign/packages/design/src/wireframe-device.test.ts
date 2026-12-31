import { describe, expect, it } from 'vitest';
import { layOutPages, pagesOf, type Page } from './page';
import { pageClipPathData, pageContentBox, pageScreenRect } from './wireframe-page';
import { pageDeviceSet, pageAdded, pageAddedLike } from './pages-edits';

const inside = (
  inner: { x: number; y: number; width: number; height: number },
  outer: { x: number; y: number; width: number; height: number },
) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

describe('wireframe pages', () => {
  const tab = (pages: Page[]) => ({ elements: [], pages });
  const kinds = (t: { pages?: unknown }) => pagesOf(t);

  it('puts content on the screen and its safe area, and clips to the screen', () => {
    const [page] = layOutPages(
      pagesOf(tab([{ id: 'a', orientation: 'portrait', kind: 'wireframe', device: 'ipad' }])),
    );
    const screen = pageScreenRect(page!);
    expect(inside(screen, page!.rect)).toBe(true);
    expect(inside(pageContentBox(page!), screen)).toBe(true);
    expect(pageClipPathData(page!)).toMatch(/^M/);
  });

  it('adds a wireframe page in the device chosen, else the last one', () => {
    const one = pageAdded(
      tab([{ id: 'a', orientation: 'portrait', kind: 'wireframe', device: 'iphone' }]),
      'wireframe',
      'b',
      'watch',
    );
    expect('tab' in one && kinds(one.tab).at(-1)).toMatchObject({
      kind: 'wireframe',
      device: 'watch',
    });
    const two = 'tab' in one ? pageAdded(one.tab, 'wireframe', 'c') : one;
    expect('tab' in two && kinds(two.tab).at(-1)).toMatchObject({ device: 'watch' });
  });

  it('changes its turn, look and bars, never its device; refuses any other page', () => {
    const t = tab([{ id: 'a', orientation: 'landscape', kind: 'wireframe', device: 'iphone' }]);
    const out = pageDeviceSet(t, 'a', {
      frameLook: 'light',
      systemBars: false,
      orientation: 'portrait',
    });
    expect('tab' in out && kinds(out.tab)[0]).toMatchObject({
      device: 'iphone',
      orientation: 'portrait',
      frameLook: 'light',
      systemBars: false,
    });
    // A device that never turns stays upright.
    const laptop = tab([{ id: 'l', orientation: 'portrait', kind: 'wireframe', device: 'laptop' }]);
    expect(pageDeviceSet(laptop, 'l', { orientation: 'landscape' })).toEqual({ tab: laptop });
    expect(pageDeviceSet(t, 'a', {})).toEqual({ tab: t });
    expect(
      pageDeviceSet(tab([{ id: 'x', orientation: 'portrait' }]), 'x', { frameLook: 'dark' }),
    ).toEqual({ refused: 'not_a_wireframe' });
  });

  it('adds another page like a page: its kind and shape, a wireframe its device and frame too', () => {
    const t = tab([
      {
        id: 'w',
        orientation: 'landscape',
        kind: 'wireframe',
        device: 'iphone-duo',
        frameLook: 'outline',
        systemBars: false,
      },
    ]);
    const w = pageAddedLike(t, 'w', 'n');
    expect('tab' in w && kinds(w.tab).at(-1)).toMatchObject({
      id: 'n',
      kind: 'wireframe',
      device: 'iphone-duo',
      frameLook: 'outline',
      orientation: 'landscape',
      systemBars: false,
    });
    const logos = tab([{ id: 'a', orientation: 'portrait', size: 'logo', kind: 'logo' }]);
    const a = pageAddedLike(logos, 'a', 'm');
    expect('tab' in a && kinds(a.tab).at(-1)).toMatchObject({ size: 'logo', kind: 'logo' });
    expect(pageAddedLike(t, 'nope', 'x')).toEqual({ refused: 'unknown_page' });
  });
});
