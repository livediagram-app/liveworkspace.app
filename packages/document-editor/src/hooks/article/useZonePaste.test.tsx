// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import type { ArticleBlock, ArticleZoneBlock } from '@liveworkspace/article/article-flow';
import {
  createShape,
  isBoxed,
  MAX_ELEMENTS_PER_TAB,
  type Element,
  type Tab,
} from '@liveworkspace/document-model';
import { describe, expect, it, vi } from 'vitest';
import { withElementsTakenIn, type ZoneModel } from '../../lib/article/zone-paste';
import { useZonePaste } from './useZonePaste';

// The tab's side of a drawing on the clipboard, over a model of one page at the canvas origin whose zones stand where
// their `at` says. Each product's own model is tested through its editor (article-zone-paste.test.tsx).
type Box = { x: number; y: number; width: number; height: number };
const flowOf = (t: Tab) => t.articles ?? {};
const boxOf = (z: ArticleZoneBlock): Box | null =>
  z.at ? { x: z.at.x, y: z.at.y, width: z.width, height: z.height } : null;
const members = (els: readonly Element[], b: Box) =>
  new Set(
    els
      .filter((e) => {
        const at = isBoxed(e)
          ? { x: e.x + e.width / 2, y: e.y + e.height / 2 }
          : { x: b.x + 1, y: b.y + 1 };
        return at.x >= b.x && at.x <= b.x + b.width && at.y >= b.y && at.y <= b.y + b.height;
      })
      .map((e) => e.id),
  );
const removed = vi.fn();
const model: ZoneModel = {
  articlesOf: flowOf,
  zoneBox: (_t, _f, z) => boxOf(z),
  zoneMemberIds: members,
  withArticleFlow: (t, f, doc) => ({ ...t, articles: { ...flowOf(t), [f]: doc } }),
  withPages: (t) => ({ tab: t, count: 1 }),
  withZonesSettled: (t, f, places) => ({
    ...t,
    articles: {
      ...flowOf(t),
      [f]: {
        ...flowOf(t)[f]!,
        blocks: flowOf(t)[f]!.blocks.map((b) => {
          const p = places.find((x) => x.id === b.id);
          return b.type === 'zone' && p ? { ...b, at: { page: `p${p.index}`, x: p.x, y: p.y } } : b;
        }),
      },
    },
  }),
  withZoneContentsRemoved: (t, _f, gone) => {
    removed(gone.map((z) => z.id));
    const ids = new Set(gone.flatMap((z) => [...members(t.elements, boxOf(z)!)]));
    return { ...t, elements: t.elements.filter((e) => !ids.has(e.id)) };
  },
  withElementsIntoZone: (els, _ids, plan, box) =>
    els.map((e) =>
      isBoxed(e)
        ? {
            ...e,
            x: box.x + (e.x - plan.bounds.x) * plan.scale,
            y: box.y + (e.y - plan.bounds.y) * plan.scale,
          }
        : e,
    ),
  // A drawing as wide as the text, 10 px to spare; one picture an object of its own.
  zonePlanFor: (added, _all, textWidth) => {
    const xs = added.flatMap((e) => (isBoxed(e) ? [e.x, e.x + e.width] : []));
    const ys = added.flatMap((e) => (isBoxed(e) ? [e.y, e.y + e.height] : []));
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    const bounds = { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    if (added[0]!.type === 'image')
      return { zone: 'object', width: 40, height: 40, bounds, scale: 1, align: 'left' };
    const scale = Math.min(1, (textWidth - 20) / bounds.width);
    return { zone: 'drawing', width: textWidth, height: bounds.height * scale + 20, bounds, scale };
  },
};

const zone = (id: string, y: number | null, more: object = {}): ArticleZoneBlock => ({
  id,
  type: 'zone',
  zone: 'drawing',
  width: 200,
  height: 100,
  ...(y === null ? {} : { at: { page: 'p0', x: 0, y } }),
  ...more,
});
const box = (id: string, y: number, more: object = {}) =>
  ({ ...createShape('square', 0, 0), id, x: 20, y, width: 40, height: 40, ...more }) as Element;
const tabOf = (blocks: ArticleBlock[], elements: Element[], more: object = {}): Tab =>
  ({
    id: 't',
    name: 'T',
    elements,
    articles: { f: { blocks, style: { look: 'clean' } } },
    ...more,
  }) as unknown as Tab;

function setUp(tab: Tab, more: { reshape?: boolean; storedTab?: (t: Tab) => Tab } = {}) {
  let now = tab;
  const markZoneReleased = vi.fn();
  const track = vi.fn();
  const { result } = renderHook(() =>
    useZonePaste({
      activeTab: tab,
      reshape: true,
      commitTabs: (map) => {
        now = map([{ ...tab, id: 'elsewhere' }, now])[1]!;
      },
      model,
      textBox: (t) => ({ width: t.name.length, height: 900 }),
      markZoneReleased,
      track,
      ...more,
    }),
  );
  return { paste: result.current, now: () => now, markZoneReleased, track };
}
const copied = (elements: Element[], y = 0) => ({
  id: 'new',
  scale: 1,
  elements,
  copy: {
    zone: 'drawing' as const,
    wrap: 'inline' as const,
    align: 'center' as const,
    roomAbove: false,
    box: { x: 0, y, width: 200, height: 100 },
  },
});

describe('what a copy takes', () => {
  it('takes what stands in the zone, an arrow’s end outside it coming free, and no comment marker', () => {
    const arrow = (id: string, from: object, to: object) =>
      ({ id, type: 'arrow', from, to }) as unknown as Element;
    const pin = (elementId: string) => ({ kind: 'pinned', elementId, anchor: 'e' });
    const tab = tabOf(
      [zone('z', 0, { wrap: 'left', align: 'right', roomAbove: true })],
      [
        box('in', 10),
        box('out', 500),
        { ...box('note', 10), type: 'article-note' } as unknown as Element,
        arrow('a', pin('in'), pin('out')),
        arrow('b', { kind: 'free', x: 1, y: 2 }, { kind: 'on-arrow', arrowId: 'a', t: 0.5 }),
      ],
    );
    const got = setUp(tab).paste.contents('f', 'z')!;
    expect(got.copy).toEqual({
      zone: 'drawing',
      wrap: 'left',
      align: 'right',
      roomAbove: true,
      box: { x: 0, y: 0, width: 200, height: 100 },
    });
    expect(got.elements.map((e) => e.id)).toEqual(['in', 'a', 'b']);
    expect(got.elements[1]).toMatchObject({ from: pin('in'), to: { kind: 'free', x: 60, y: 520 } });
    expect(got.elements[2]).toMatchObject({ to: { kind: 'on-arrow', arrowId: 'a' } });
  });

  it('takes an unplaced zone empty, and nothing for one not there', () => {
    const { paste } = setUp(tabOf([zone('z', null)], [box('a', 10)]));
    expect(paste.contents('f', 'z')).toMatchObject({ copy: { box: { width: 200 } }, elements: [] });
    expect(paste.contents('f', 'y')).toBeNull();
    expect(paste.contents('g', 'z')).toBeNull();
  });
});

describe('elements copied from a canvas', () => {
  const named = (width: number) => ({ ...tabOf([], [box('here', 700)]), name: 'x'.repeat(width) });
  const arrow = (id: string, from: object, to: object) =>
    ({ id, type: 'arrow', from, to }) as unknown as Element;
  const pin = (elementId: string) => ({ kind: 'pinned', elementId, anchor: 'e' });

  it('make a drawing round all of them, its box what the paste scales to the text', () => {
    const { paste } = setUp(named(120));
    const near = paste.fromCanvas('f', [box('a', 0), box('b', 60)])!;
    expect(near.copy).toEqual({
      zone: 'drawing',
      wrap: 'inline',
      align: 'center',
      roomAbove: false,
      // 120 wide round 40 px of shapes at x 20, 10 px above and below.
      box: { x: -20, y: -10, width: 120, height: 120 },
    });
    // 200 px of shapes into 100: the box twice the text.
    const far = paste.fromCanvas('f', [box('a', 0), box('b', 0, { x: 180 })])!;
    expect(far.copy.box.width).toBe(240);
    expect(members(far.elements, far.copy.box)).toEqual(new Set(['a', 'b']));
  });

  it('keep an arrow to something on this page with that end free, and leave out one to nowhere', () => {
    const { paste } = setUp(named(120));
    const got = paste.fromCanvas('f', [
      box('a', 0),
      arrow('kept', pin('a'), pin('here')),
      arrow('lost', pin('a'), pin('gone')),
      arrow('on', pin('a'), { kind: 'on-arrow', arrowId: 'lost', t: 0.5 }),
      { ...box('note', 10), type: 'article-note' } as unknown as Element,
    ])!;
    expect(got.elements.map((e) => e.id)).toEqual(['a', 'kept']);
    expect(got.elements[1]).toMatchObject({ from: pin('a'), to: { kind: 'free', x: 60, y: 720 } });
    expect(paste.fromCanvas('f', [arrow('lost', pin('x'), pin('y'))])).toBeNull();
  });

  it('are an object of its own when a picture comes alone', () => {
    const picture = { ...box('i', 5), type: 'image', imageId: 'x' } as unknown as Element;
    expect(setUp(named(120)).paste.fromCanvas('f', [picture])!.copy).toMatchObject({
      zone: 'object',
      align: 'left',
      box: { x: 20, y: 5, width: 40, height: 40 },
    });
  });
});

describe('whether a paste may go in', () => {
  const shut = [{ id: 'l', name: 'L', locked: true }];
  it('says why not', () => {
    const tab = tabOf([], [box('a', 0)]);
    expect(setUp(tab, { reshape: false }).paste.refuse(0)).toBe('role');
    const { paste } = setUp(tab);
    expect([0, 1, MAX_ELEMENTS_PER_TAB - 1, MAX_ELEMENTS_PER_TAB].map(paste.refuse)).toEqual([
      null,
      null,
      null,
      'full',
    ]);
    expect(setUp({ ...tab, layers: shut }).paste.refuse(1)).toBe('layers');
    // An empty drawing brings nothing to put on a layer.
    expect(setUp({ ...tab, layers: shut }).paste.refuse(0)).toBeNull();
  });
});

describe('landing a paste', () => {
  const written = (y: number, index = 0) => ({
    blocks: [zone('new', null)] as ArticleBlock[],
    places: [{ id: 'new', index, x: 0, y }],
  });

  it('puts copies in the new zone, only of what stood in the old one, the style kept', () => {
    const { paste, now, track, markZoneReleased } = setUp(tabOf([], []));
    paste.land('f', [copied([box('a', 10), box('far', 900)])], written(300, 4));
    expect(now().elements).toHaveLength(1);
    expect(now().elements[0]).toMatchObject({ x: 20, y: 310 });
    expect(now().elements[0]!.id).not.toBe('a');
    // Past the last page there may be, on the last there is.
    expect(flowOf(now()).f).toMatchObject({
      style: { look: 'clean' },
      blocks: [{ at: { page: 'p0' } }],
    });
    expect(track).toHaveBeenCalledExactlyOnceWith('drawing');
    expect(markZoneReleased).not.toHaveBeenCalled();
  });

  it('takes away what a replaced zone held before the new one stands there', () => {
    const { paste, now, markZoneReleased } = setUp(tabOf([zone('old', 0)], [box('was', 10)]));
    paste.land('f', [copied([box('a', 10)])], written(0));
    expect(markZoneReleased).toHaveBeenCalledExactlyOnceWith('old');
    expect(removed).toHaveBeenCalledWith(['old']);
    expect(now().elements).toHaveLength(1);
    expect(now().elements[0]!.id).not.toBe('was');
  });

  it('puts them on a layer that can be seen, keeping theirs where that is open', () => {
    const layers = [
      { id: 'low', name: 'Low' },
      { id: 'mid', name: 'Mid' },
      { id: 'top', name: 'Top', visible: false },
    ];
    const { paste, now } = setUp(tabOf([], [], { layers }));
    const els = ['low', 'top', 'gone', undefined].map((layerId, i) =>
      box(`e${i}`, 10, layerId ? { layerId } : {}),
    );
    paste.land('f', [copied(els)], written(0));
    expect(now().elements.map((e) => e.layerId)).toEqual(['low', 'mid', 'mid', 'mid']);
  });

  it('in a narrow window, copies at full size and stands clear of every zone, drawn or stored', () => {
    const real = tabOf([zone('z', 0), zone('y', 150)], [], { name: 'full size' });
    const tab = tabOf([zone('z', 0), zone('y', 320)], []);
    const { paste, now } = setUp(tab, { storedTab: () => real });
    expect(paste.textBox('f').width).toBe('full size'.length);
    paste.land('f', [copied([box('a', 10)]), { ...copied([box('b', 10)]), id: 'two' }], {
      blocks: [zone('z', 0), zone('new', null), zone('two', null), zone('y', 320)],
      places: [
        { id: 'new', index: 0, x: 0, y: 160 },
        { id: 'two', index: 0, x: 0, y: 160 },
      ],
    });
    // Under the stored zone it met (to 250), then the drawn one (to 420); the second under the first.
    expect(now().elements.map((e) => isBoxed(e) && e.y)).toEqual([446, 562]);
  });

  it('leaves an article gone meanwhile alone, and a zone the writing no longer has', () => {
    const { paste, now } = setUp(tabOf([], []));
    paste.land('g', [copied([box('a', 10)])], written(0));
    expect(now().elements).toEqual([]);
    paste.land('f', [copied([box('a', 10)])], { blocks: [], places: [] });
    expect(now().elements).toEqual([]);
  });
});

describe('elements on the page taken into a new zone', () => {
  const plan = {
    zone: 'drawing' as const,
    bounds: { x: 20, y: 110, width: 40, height: 40 },
    scale: 1,
  };
  // The new zone at 0 pushes the old one from 100 down to 200; `one` came down where the old one stood.
  const landed = {
    id: 'new',
    blocks: [zone('new', null), zone('old', 100)],
    index: 0,
    x: 0,
    y: 0,
    zones: [
      { id: 'new', index: 0, x: 0, y: 5 },
      { id: 'old', index: 0, x: 0, y: 200 },
    ],
  };
  const tab = tabOf([zone('old', 100)], [box('kept', 120), box('one', 110)]);
  const settled: Tab[] = [];
  const watching: ZoneModel = {
    ...model,
    withZonesSettled: (t, f, places) => {
      settled.push(t);
      return model.withZonesSettled(t, f, places);
    },
  };

  it('go in once what it pushed down has moved, so the drawing below never takes them along', () => {
    const out = withElementsTakenIn(tab, tab, 'f', landed, new Set(['one']), plan, watching);
    expect(settled.at(-1)!.elements.map((e) => e.id)).toEqual(['kept']);
    expect(out.elements).toMatchObject([{ id: 'kept' }, { id: 'one', x: 0, y: 0 }]);
    expect(out.articles!.f!.blocks).toMatchObject([{ at: { y: 0 } }, { at: { y: 200 } }]);
  });

  it('stand clear of what is stored elsewhere than a narrow window draws it', () => {
    const stored = tabOf([zone('old', 0), zone('unplaced', null)], []);
    const plain = { ...tab, articles: { f: { blocks: [zone('old', 100)] } } } as Tab;
    const out = withElementsTakenIn(plain, stored, 'f', landed, new Set(['one']), plan, model);
    expect(out.articles!.f).not.toHaveProperty('style');
    // Under the old drawing where it is stored (0 to 100), where it was drawn (100 to 200) and where the writing has
    // just moved it (200 to 300).
    expect(out.articles!.f!.blocks).toMatchObject([
      { id: 'new', at: { y: 316 } },
      { id: 'old', at: { y: 200 } },
    ]);
    expect(out.elements).toContainEqual(expect.objectContaining({ id: 'one', y: 316 }));
  });

  it('stay loose as they were when the zone has no place', () => {
    const gone = { ...landed, blocks: [zone('old', 100)] };
    expect(withElementsTakenIn(tab, tab, 'f', gone, new Set(['one']), plan, model)).toBe(tab);
    const bare = { ...tab, articles: undefined } as unknown as Tab;
    expect(withElementsTakenIn(bare, tab, 'f', gone, new Set(['one']), plan, model)).toBe(bare);
  });
});
