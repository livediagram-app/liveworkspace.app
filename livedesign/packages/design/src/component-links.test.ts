import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { instanceScreenLinks, withInstanceScreenLinks } from './component-links';
import { box, instanceOf, navMain } from './components.test.fixtures';
import type { DesignComponent } from './components';
import type { Element, ScreenLink, ShapeElement } from './index';

// docs/specs/009-elements/components.md "Screen links": what an instance plays from its main's linked elements.
const home: ScreenLink = { kind: 'page', pageId: 'page-home' };
const back: ScreenLink = { kind: 'back' };
const linkedMain = (): DesignComponent =>
  navMain({
    elements: [
      box('bar', 0, 0, 200, 40),
      box('signIn', 10, 10, 80, 20, { link: home }),
      box('later', 110, 10, 80, 20, { link: back }),
      box('plain', 0, 0, 10, 10, { link: { kind: 'url', url: 'https://example.com' } }),
    ],
  });

describe('withInstanceScreenLinks', () => {
  it('places each linked member right after its instance, as the instance draws it', () => {
    const main = linkedMain();
    const lookup = (id: string) => (id === main.id ? main : undefined);
    const els: Element[] = [
      box('a', 0, 0),
      instanceOf(main, { width: 400, height: 80 }),
      box('z', 0, 0),
    ];
    const out = withInstanceScreenLinks(els, lookup);
    expect(out.map((e) => e.id)).toEqual(['a', 'inst', 'inst/signIn', 'inst/later', 'z']);
    const signIn = out[2] as ShapeElement;
    // Scaled two times into the instance's box at (100, 50).
    expect(signIn).toMatchObject({ x: 120, y: 70, width: 160, height: 40, link: home });
  });

  it('turns members with the instance and keeps its layer', () => {
    const main = linkedMain();
    const out = withInstanceScreenLinks(
      [instanceOf(main, { rotation: 90, layerId: 'L' })],
      () => main,
    );
    expect(out[1]).toMatchObject({ rotation: 90, layerId: 'L' });
  });

  it('returns the elements themselves when no instance plays a link', () => {
    const els: Element[] = [box('a', 0, 0), instanceOf(navMain())];
    expect(withInstanceScreenLinks(els, () => navMain())).toBe(els);
    expect(withInstanceScreenLinks(els, undefined)).toBe(els);
    // A missing main plays nothing.
    const missing = [instanceOf(linkedMain())];
    expect(withInstanceScreenLinks(missing, () => undefined)).toBe(missing);
  });

  it('plays nothing from an instance whose edit session is open: its members are on the tab', () => {
    const main = linkedMain();
    const els = [instanceOf(main, { componentEditBy: 'me' })];
    expect(withInstanceScreenLinks(els, () => main)).toBe(els);
    expect(instanceScreenLinks(els[0]!, () => main)).toEqual([]);
  });

  it('expands a board of instances in linear time', () => {
    const main = linkedMain();
    const els = Array.from({ length: 2000 }, (_, i) => instanceOf(main, { id: `i${i}` }));
    expect(cpuLeastMsOf(() => withInstanceScreenLinks(els, () => main))).toBeLessThan(
      cpuBudgetMs(40),
    );
  });
});

describe('instanceScreenLinks', () => {
  it("lists the main's screen links in its order, and none for a plain element", () => {
    const main = linkedMain();
    expect(instanceScreenLinks(instanceOf(main), () => main)).toEqual([home, back]);
    expect(instanceScreenLinks(box('a', 0, 0, 1, 1, { link: home }), () => main)).toEqual([]);
    expect(instanceScreenLinks(instanceOf(main))).toEqual([]);
  });
});
