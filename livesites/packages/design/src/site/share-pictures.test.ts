// A link's share picture (docs/specs/030-site/section-library.md "A link's share picture").
import { describe, expect, it } from 'vitest';
import {
  framedTree,
  isSharePicture,
  parseProps,
  sectionCss,
  type FramedNode,
  type NodeProps,
  type SiteLink,
  type SiteNode,
} from './index';
import { SHARE_FRAME } from './share-pictures';

const SRC = 'https://www.tool.example/opengraph.png';
const LINK: SiteLink = { kind: 'url', url: 'https://tool.example/start' };
const pic = (id: string, props: NodeProps = {}, overrides?: SiteNode['overrides']): SiteNode => ({
  id,
  type: 'image',
  name: 'Item Image',
  props: { src: SRC, aspect: '4/3', radius: 'theme', ...props },
  ...(overrides ? { overrides } : {}),
});
const words = (id: string, props: NodeProps = {}): SiteNode => ({
  id,
  type: 'stack',
  props: { direction: 'row', ...props },
  children: [],
});
const item = (id: string, children: SiteNode[], props: NodeProps = { link: LINK }): SiteNode => ({
  id,
  type: 'stack',
  name: 'Item',
  props,
  children,
});
const section = (
  items: SiteNode[],
  group: NodeProps = { direction: 'grid', columns: 2 },
  root: NodeProps = { pictures: { show: 'whole' } },
): SiteNode => ({
  id: 'root',
  type: 'section',
  props: root,
  children: [{ id: 'items', type: 'stack', name: 'Items', props: group, children: items }],
});
const find = (n: SiteNode, id: string): FramedNode | undefined =>
  n.id === id
    ? n
    : n.children?.reduce<FramedNode | undefined>((a, c) => a ?? find(c, id), undefined);
const drawn = (root: SiteNode, id = 'p', variant = 'work.grid') =>
  find(framedTree(root, variant), id)!;

describe('isSharePicture', () => {
  const is = (src: string, url = 'https://tool.example/', more: NodeProps = {}) =>
    isSharePicture({ src, ...more }, { kind: 'url', url });

  it('knows one by its site, or by an address that says what it is', () => {
    expect(is('https://www.tool.example/a.png')).toBe(true);
    expect(is('https://cdn.tool.example/a.png')).toBe(true);
    expect(is('https://tool.example/a.png', 'https://app.tool.example/')).toBe(true);
    expect(is('https://opengraph.githubassets.com/1/a/b', 'https://github.com/a/b')).toBe(true);
    for (const path of [
      'opengraph-image',
      'og-image.png',
      'x/twitter_image-1.jpg',
      'social-card.png',
    ])
      expect(is(`https://cdn.other.example/${path}`), path).toBe(true);
  });

  it('never takes an uploaded or chosen picture for one', () => {
    expect(is('/api/images/p1?d=s1')).toBe(false);
    expect(is('data:image/png;base64,AA')).toBe(false);
    expect(is('https://photos.example/harbour.jpg')).toBe(false);
    expect(is('https://nottool.example/a.png')).toBe(false);
    expect(is('https://photos.example/dog-images.jpg')).toBe(false);
    expect(is(SRC, undefined, { media: 'video' })).toBe(false);
  });

  it('is only a link to a website’s', () => {
    expect(isSharePicture({ src: SRC }, undefined)).toBe(false);
    expect(isSharePicture({ src: SRC }, { kind: 'page', pageId: 'home' })).toBe(false);
    expect(is(SRC, '/menu')).toBe(false);
    expect(is(SRC, 'https://')).toBe(false);
    expect(isSharePicture({}, LINK)).toBe(false);
  });

  it('believes a record of the very picture, and no other', () => {
    const up = '/api/images/p1?d=s1';
    expect(is(up, undefined, { shareSrc: up })).toBe(true);
    expect(is('/api/images/p2?d=s1', undefined, { shareSrc: up })).toBe(false);
    expect(parseProps({ shareSrc: up })).toEqual({ shareSrc: up });
  });
});

describe('a share picture’s frame', () => {
  it('is 1200 by 630 at every width, the whole picture in it, in a new section or an old one', () => {
    const root = section([item('i', [pic('p', { fit: 'cover' }, { phone: { aspect: '4/5' } })])]);
    for (const r of [root, { ...root, props: {} }]) {
      const p = drawn(r);
      expect(p).toMatchObject({
        share: true,
        flush: 0,
        props: { show: 'whole', aspect: SHARE_FRAME },
      });
      expect(p.props.fit).toBeUndefined();
      expect(p.overrides).toEqual({ phone: {} });
    }
    expect(sectionCss(root, 'work.grid')).toMatch(
      /\.n-p\{[^}]*padding:0[^}]*aspect-ratio:1200 \/ 630/,
    );
  });

  it('gives way to any choice', () => {
    for (const own of [
      { show: 'whole' },
      { show: 'fill' },
      { shape: '1/1' },
      { focus: 'top' },
      { fit: 'contain' },
      { imageWidth: 320 },
      { aspect: 'auto' },
    ] satisfies NodeProps[])
      expect(
        drawn(section([item('i', [pic('p', own)])])).share,
        JSON.stringify(own),
      ).toBeUndefined();
    for (const pictures of [
      { show: 'fill' },
      { show: 'own' },
      { shape: '1/1' },
      { size: 720 },
    ] as const) {
      const root = section([item('i', [pic('p')])], undefined, { pictures });
      expect(drawn(root, 'p', 'work.showcase').share, JSON.stringify(pictures)).toBeUndefined();
    }
    const phone = pic('p', {}, { phone: { src: 'https://x.example/b.png' } });
    expect(drawn(section([item('i', [phone])])).share).toBeUndefined();
  });

  it('is the layout’s where another picture stands beside it, so the titles line up', () => {
    const other = item('j', [pic('q', { src: '/api/images/p1' })]);
    const mixed = section([item('i', [pic('p')]), other]);
    expect(drawn(mixed).props.aspect).toBe('4/3');
    expect(drawn(mixed).share).toBe(true);
    expect(drawn(mixed, 'q').share).toBeUndefined();
    const stacked = section([item('i', [pic('p')]), other], {});
    expect(drawn(stacked).props.aspect).toBe(SHARE_FRAME);
    const wordsOnly = section([item('i', [pic('p')]), item('j', [words('w')])]);
    expect(drawn(wordsOnly).props.aspect).toBe(SHARE_FRAME);
  });

  it('is a Work section’s alone, and leaves every other tree the very one it was', () => {
    const root = section([item('i', [pic('p')])], undefined, {});
    expect(framedTree(root, 'features.grid')).toBe(root);
    expect(framedTree(root)).toBe(root);
    const uploads = section([item('i', [pic('p', { src: '/api/images/p1' })])], undefined, {});
    expect(framedTree(uploads, 'work.showcase')).toBe(uploads);
  });
});

describe('a share picture’s size', () => {
  it('is half of a Showcase project, its words beside it, and the full width on a phone', () => {
    const root = section([item('i', [pic('p'), words('w')])], {});
    const i = drawn(root, 'i', 'work.showcase');
    expect(i.props).toMatchObject({ direction: 'row', align: 'center' });
    expect(i.children!.map((c) => c.props.grow)).toEqual([1, 1]);
    expect(i.children![1]!.props.direction).toBe('column');
    expect(sectionCss(root, 'work.showcase')).toMatch(
      /max-width: 639px[\s\S]*\.n-i\{[^}]*flex-direction:column/,
    );
  });

  it('is half a Case Studies panel, with room round it', () => {
    const root = section(
      [item('i', [pic('p', { grow: 4, radius: 'none' }), words('w', { grow: 3 })])],
      {},
    );
    expect(drawn(root, 'p', 'work.cases').props.grow).toBe(3);
    expect(drawn(root, 'p', 'work.cases').flush).toBeUndefined();
  });

  it('is half of Feature’s row, and an even half of its side pair', () => {
    const root = section([item('i', [pic('p')], { link: LINK, grow: 3 })], { direction: 'row' });
    expect(drawn(root, 'i', 'work.feature').props.grow).toBe(2);
    const side = section(
      [item('i', [pic('p')]), item('j', [pic('q', { src: '/api/images/p1' })])],
      {},
    );
    side.children![0]!.overrides = { tablet: { direction: 'row' } };
    for (const id of ['i', 'j']) expect(drawn(side, id, 'work.feature').props.grow).toBe(1);
  });

  it('keeps Index Rows’ column as wide as one with another picture', () => {
    const row = words('r');
    row.children = [words('w', { grow: 3 }), pic('p', { grow: 1 })];
    const root = section([item('i', [row])], {});
    expect(sectionCss(root, 'work.index')).toMatch(/\.n-p\{[^}]*flex:1 1 48px/);
  });
});
