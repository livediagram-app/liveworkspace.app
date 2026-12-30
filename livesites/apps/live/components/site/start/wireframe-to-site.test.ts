import { describe, expect, it } from 'vitest';
import { SITE_FOOTER, SITE_HEADER, walkNodes } from '@livesites/design/site';
import {
  aspectOf,
  bands,
  columns,
  nodeFor,
  siteFromWireframe,
  textStyleFor,
  type WireframeElement,
} from './wireframe-to-site';

const el = (
  id: string,
  type: string,
  x: number,
  y: number,
  width: number,
  height: number,
  extra: Partial<WireframeElement> = {},
): WireframeElement => ({ id, type, x, y, width, height, ...extra });

describe('a wireframe page as a site', () => {
  it('chooses a text style by font size', () => {
    expect(textStyleFor(64)).toBe('display');
    expect(textStyleFor(44)).toBe('h1');
    expect(textStyleFor(32)).toBe('h2');
    expect(textStyleFor(24)).toBe('h3');
    expect(textStyleFor(18)).toBe('lead');
    expect(textStyleFor(16)).toBe('body');
    expect(textStyleFor(11)).toBe('small');
    expect(textStyleFor(undefined)).toBe('body');
  });

  it('groups elements into vertical bands, and a band into columns', () => {
    const els = [
      el('title', 'text', 0, 0, 600, 60),
      el('pic', 'image', 700, 10, 400, 300),
      el('lede', 'text', 0, 80, 600, 40),
      el('footer-note', 'text', 0, 600, 600, 20),
    ];
    const got = bands(els);
    expect(got.map((b) => b.map((e) => e.id))).toEqual([['title', 'pic', 'lede'], ['footer-note']]);
    expect(columns(got[0]!).map((c) => c.map((e) => e.id))).toEqual([['title', 'lede'], ['pic']]);
  });

  it('makes words text, pictures images and the rest stacks', () => {
    expect(nodeFor(el('t', 'text', 0, 0, 10, 10, { text: 'Hello', fontSize: 40 }))).toMatchObject({
      type: 'text',
      props: { text: 'Hello', textStyle: 'h1' },
    });
    expect(nodeFor(el('t', 'text', 0, 0, 10, 10, { text: '  ' }))).toBeNull();
    expect(nodeFor(el('i', 'image', 0, 0, 400, 300, { src: 'https://x/y.png' }))).toMatchObject({
      type: 'image',
      props: { src: 'https://x/y.png', aspect: '4/3' },
    });
    const box = nodeFor(el('r', 'rectangle', 0, 0, 100, 40, { text: 'Buy' }))!;
    expect(box.type).toBe('stack');
    expect(box.children?.[0]).toMatchObject({ type: 'text', props: { text: 'Buy' } });
  });

  it('picks the nearest aspect', () => {
    expect(aspectOf(1600, 900)).toBe('16/9');
    expect(aspectOf(500, 500)).toBe('1/1');
    expect(aspectOf(300, 400)).toBe('3/4');
  });

  it('puts one section per band on the home page, between the header and footer', () => {
    const site = siteFromWireframe(
      'Bakery Wireframe',
      [
        el('a', 'text', 0, 0, 300, 50, { text: 'Hi', fontSize: 48 }),
        el('b', 'image', 0, 300, 300, 200),
      ],
      { designId: 'd1', name: 'Bakery Wireframe' },
    );
    expect(site.settings).toMatchObject({
      name: 'Bakery Wireframe',
      startedFrom: { designId: 'd1' },
    });
    const ids = site.sections.map((s) => s.pageId);
    expect(ids[0]).toBe(SITE_HEADER);
    expect(ids.at(-1)).toBe(SITE_FOOTER);
    const page = site.sections.filter((s) => s.pageId === site.pages[0]!.id);
    expect(page).toHaveLength(2);
    expect(page.every((s) => s.kind === 'custom' && s.root.type === 'section')).toBe(true);
    expect([...walkNodes(page[1]!.root)].some((n) => n.type === 'image')).toBe(true);
  });
});
