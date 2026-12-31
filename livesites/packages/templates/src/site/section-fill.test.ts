// fill_section on a section's tree (docs/specs/024-agents/site-for-agents.md "fill_section"): what is left out stays,
// in the item it was in, and every part still there keeps its id and what a person set on it.
import { describe, expect, it } from 'vitest';
import {
  findNode,
  isConnectedKind,
  setPropsAt,
  walkNodes,
  type NodeProps,
  type SiteNode,
} from '@livesites/design/site';
import {
  SECTION_VARIANTS,
  SLOTS,
  buildSection,
  contentItems,
  extractContent,
  fillSection,
  groupItems,
  sectionVariant,
  type GivenContent,
  type ItemContent,
  type SectionContent,
} from './index';

const give = (
  content: SectionContent,
  extra: Partial<Omit<GivenContent, 'content'>> = {},
): GivenContent => ({
  content,
  without: [],
  items: (content.items ?? []).map((i) => ({ content: i, without: [] })),
  ...extra,
});

const bare = (n: SiteNode): unknown => {
  const { id: _, children, ...rest } = n;
  return { ...rest, ...(children ? { children: children.map(bare) } : {}) };
};
const ids = (n: SiteNode) => [...walkNodes(n)].map((x) => x.id);
const slot = (root: SiteNode, name: string) => [...walkNodes(root)].filter((n) => n.name === name);
const withProps = (root: SiteNode, id: string, props: NodeProps, at: 'desktop' | 'phone') => {
  const walk = (n: SiteNode): SiteNode =>
    n.id === id
      ? setPropsAt(n, at, props)
      : n.children
        ? { ...n, children: n.children.map(walk) }
        : n;
  return walk(root);
};

const own = SECTION_VARIANTS.filter((v) => !isConnectedKind(v.kind));

describe('every layout', () => {
  it.each(own.map((v) => v.id))('%s built again from its own words is the same tree', (id) => {
    const { root } = buildSection(id);
    // Taking away a part it never had changes nothing, and goes the long way round: a rebuild, matched back.
    const again = fillSection(root, sectionVariant(id)!, give({}, { without: ['concept'] }));
    expect(again).toEqual(root);
  });

  it.each(own.map((v) => v.id))('%s filled in place reads as if built with those words', (id) => {
    const v = sectionVariant(id)!;
    const { root } = buildSection(id);
    const was = extractContent(root);
    const given: SectionContent = {
      ...(was.heading ? { heading: 'A new heading' } : {}),
      ...(was.body ? { body: 'A new body' } : {}),
      ...(was.items
        ? {
            items: was.items.map((i, k) => ({
              ...(i.title ? { title: `Title ${k}` } : {}),
              ...(i.text ? { text: `Text ${k}` } : {}),
            })),
          }
        : {}),
    };
    const out = fillSection(root, v, give(given));
    expect(ids(out)).toEqual(ids(root));
    const again = fillSection(root, v, give(given, { without: ['concept'] }));
    expect(bare(again)).toEqual(bare(out));
    expect(ids(again)).toEqual(ids(out));
  });
});

const shot = (k: number) => ({ src: `/api/images/shot-${k}?d=site`, alt: `Screen ${k}` });
const page = (k: number) => ({ kind: 'page' as const, pageId: `p${k}` });
const full = (k: number): ItemContent => ({
  title: `Old ${k}`,
  text: `Old text ${k}`,
  meta: `Meta ${k}`,
  icon: 'star',
  image: shot(k),
  link: page(k),
  button: { text: `Go ${k}`, link: page(k) },
});
const made = (id: string, count: number) =>
  buildSection(id, { heading: 'Ours', items: Array.from({ length: count }, (_, k) => full(k)) })
    .root;
const words = (count: number) => ({
  items: Array.from({ length: count }, (_, k) => ({ title: `New ${k}`, text: `New text ${k}` })),
});
const items = (root: SiteNode) => extractContent(root).items ?? [];

describe('items that leave parts out', () => {
  const LAYOUTS = [
    'features.alternating',
    'features.bento',
    'work.cases',
    'work.feature',
    'pricing.cards',
  ];

  it('are tried in layouts that draw each part between them', () => {
    const drawn = LAYOUTS.flatMap((id) => Object.keys(items(made(id, 3))[0]!));
    expect(drawn).toEqual(expect.arrayContaining(['image', 'link', 'icon', 'meta', 'button']));
  });

  describe.each(LAYOUTS)('%s', (id) => {
    it.each([
      ['fewer', 2],
      ['equal', 3],
      ['more', 4],
    ])('keep their pictures, links, icons, metas and buttons by place with %s', (_, count) => {
      const root = made(id, 3);
      const was = groupItems(root).map((n) => n.id);
      const out = fillSection(root, sectionVariant(id)!, give(words(count)));
      const now = groupItems(out);
      expect(now).toHaveLength(count);
      items(out)
        .slice(0, count)
        .forEach((item, k) => {
          expect(item).toMatchObject({ title: `New ${k}`, text: `New text ${k}` });
          if (k >= 3) return;
          const { title: _t, text: _x, ...rest } = items(root)[k]!;
          expect(item).toMatchObject(rest);
        });
      // Each item still there is the same node; one gone leaves its ids unused, one new has its own.
      expect(now.slice(0, 3).map((n) => n.id)).toEqual(was.slice(0, count));
      const before = new Set(ids(root));
      if (count > 3) expect(ids(now[3]!).filter((x) => before.has(x))).toEqual([]);
      if (count < 3) {
        const removed = new Set(ids(groupItems(root)[2]!));
        expect(ids(out).filter((x) => removed.has(x))).toEqual([]);
      }
      expect(new Set(ids(out)).size).toBe(ids(out).length);
      const parts = (n: SiteNode) =>
        [SLOTS.itemTitle, SLOTS.itemImage, SLOTS.itemButton].map((s) => slot(n, s)[0]?.id);
      now.slice(0, 3).forEach((n, k) => {
        const old = parts(groupItems(root)[k]!);
        expect(parts(n).map((x, i) => old[i] && x)).toEqual(old);
      });
    });
  });

  it('follow the item they name by id, and a picture of their own wins', () => {
    const root = made('features.alternating', 3);
    const [a, b, c] = groupItems(root).map((n) => n.id);
    const content = { items: [{ title: 'Third' }, { title: 'First', image: { src: '/mine' } }] };
    const out = fillSection(root, sectionVariant('features.alternating')!, {
      content,
      without: [],
      items: [
        { content: content.items[0]!, id: c!, without: [] },
        { content: content.items[1]!, id: a!, without: [] },
      ],
    });
    expect(groupItems(out).map((n) => n.id)).toEqual([c, a]);
    expect(items(out)[0]).toMatchObject({ title: 'Third', text: 'Old text 2', image: shot(2) });
    expect(items(out)[1]!.image).toEqual({ src: '/mine', art: 'blob' });
    expect(ids(out)).not.toContain(b);
  });

  it('give an unnamed item no picture of one that another names', () => {
    const root = made('features.cards', 2);
    const second = groupItems(root)[1]!.id;
    const content = { items: [{ title: 'Two' }, { title: 'New' }] };
    const out = fillSection(root, sectionVariant('features.cards')!, {
      content,
      without: [],
      items: [
        { content: content.items[0]!, id: second, without: [] },
        { content: content.items[1]!, without: [] },
      ],
    });
    expect(items(out)[0]!.image).toEqual({ ...shot(1), art: 'blob' });
    expect(items(out)[1]!.image?.src).toBeUndefined();
  });

  it('keep a footer line’s link while its words stay, and none for new words', () => {
    const root = buildSection('footer.columns', {
      items: [{ title: 'Pages', points: ['Menu', 'About'], pointLinks: [page(1), page(2)] }],
    }).root;
    const out = fillSection(
      root,
      sectionVariant('footer.columns')!,
      give({ items: [{ points: ['About', 'Find us'] }] }),
    );
    expect(items(out)[0]).toMatchObject({
      title: 'Pages',
      points: ['About', 'Find us'],
      pointLinks: [page(2), null],
    });
  });
});

describe('what a person set', () => {
  const v = sectionVariant('features.alternating')!;

  it('stays on its part through a rebuild: colour, Phone settings and animation', () => {
    let root = made('features.alternating', 2);
    const title = slot(root, SLOTS.itemTitle)[1]!.id;
    const card = groupItems(root)[0]!.id;
    root = withProps(root, title, { color: { token: 'accent' } }, 'desktop');
    root = withProps(root, title, { textStyle: 'h3' }, 'phone');
    root = withProps(root, card, { background: { token: 'surface' }, hover: 'lift' }, 'desktop');
    const out = fillSection(root, v, give(words(3)));
    expect(findNode(out, title)).toMatchObject({
      props: { text: 'New 1', color: { token: 'accent' } },
      overrides: { phone: { textStyle: 'h3' } },
    });
    expect(findNode(out, card)!.props).toMatchObject({
      background: { token: 'surface' },
      hover: 'lift',
    });
    const fresh = groupItems(out)[2]!;
    expect(fresh.props.background).toBeUndefined();
  });

  it('goes with its item when an earlier one is dropped by id', () => {
    let root = made('features.alternating', 2);
    const second = groupItems(root)[1]!.id;
    root = withProps(root, second, { background: { token: 'accent' } }, 'desktop');
    const content = { items: [{ title: 'Only' }] };
    const out = fillSection(root, v, {
      content,
      without: [],
      items: [{ content: content.items[0]!, id: second, without: [] }],
    });
    expect(groupItems(out)).toHaveLength(1);
    expect(groupItems(out)[0]).toMatchObject({
      id: second,
      props: { background: { token: 'accent' } },
    });
  });

  it.each([2, 3])('drops a Phone picture and a cut-out’s original of a replaced one (%i)', (n) => {
    let root = made('features.alternating', 2);
    const picture = slot(root, SLOTS.itemImage)[0]!.id;
    root = withProps(root, picture, { originalSrc: '/before-cut' }, 'desktop');
    root = withProps(root, picture, { src: '/phone-only', aspect: '1/1' }, 'phone');
    const given = Array.from({ length: n }, (_, k) => ({
      title: `T${k}`,
      image: { src: `/fresh-${k}` },
    }));
    const out = findNode(fillSection(root, v, give({ items: given })), picture)!;
    expect(out.props.src).toBe('/fresh-0');
    expect(out.props.alt).toBeUndefined();
    expect(out.props.originalSrc).toBeUndefined();
    expect(out.overrides!.phone).toMatchObject({ aspect: '1/1' });
    expect(out.overrides!.phone!.src).toBeUndefined();
  });
});

describe('a section’s own parts', () => {
  it('go when taken away, with nothing from the sample in their place', () => {
    const { root } = buildSection('hero.split');
    const out = fillSection(
      root,
      sectionVariant('hero.split')!,
      give({ heading: 'Ours' }, { without: ['body', 'buttons', 'image'] }),
    );
    expect(extractContent(out)).toMatchObject({ heading: 'Ours' });
    for (const s of [SLOTS.body, SLOTS.button, SLOTS.image]) expect(slot(out, s)).toEqual([]);
    expect(slot(out, SLOTS.heading)[0]!.id).toBe(slot(root, SLOTS.heading)[0]!.id);
  });

  it('keep the picture a layout sets behind its words', () => {
    const { root } = buildSection('hero.photo', { heading: 'Was', image: { src: '/harbour' } });
    const v = sectionVariant('hero.photo')!;
    for (const without of [[], ['note']] as const) {
      const out = fillSection(root, v, give({ heading: 'Is' }, { without }));
      expect(out.props.bgSrc).toBe('/harbour');
      expect(out.id).toBe(root.id);
    }
  });

  it('keep a button’s link while it is renamed, by place', () => {
    const { root } = buildSection('hero.split', {
      buttons: [{ text: 'Book', link: page(1) }, { text: 'Call' }],
    });
    const v = sectionVariant('hero.split')!;
    const same = fillSection(root, v, give({ buttons: [{ text: 'Reserve' }, { text: 'Ring' }] }));
    expect(extractContent(same).buttons).toEqual([
      { text: 'Reserve', link: page(1) },
      { text: 'Ring' },
    ]);
    const one = fillSection(root, v, give({ buttons: [{ text: 'Reserve' }] }));
    expect(extractContent(one).buttons).toEqual([{ text: 'Reserve', link: page(1) }]);
    expect(slot(one, SLOTS.button)[0]!.id).toBe(slot(root, SLOTS.button)[0]!.id);
  });

  it('keep what Swap Layout hid, by the same ids', () => {
    const v = sectionVariant('testimonials.single')!;
    const root = made('testimonials.single', 1);
    const hidden = contentItems(root)[0]!;
    const out = fillSection(root, v, give({ heading: 'Kind words' }));
    expect(contentItems(out)[0]!.id).toBe(hidden.id);
  });
});
