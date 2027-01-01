// A timed change laid over a site (docs/specs/040-publishing/timed-changes.md "The layer", "What a rule may change").
import { describe, expect, it } from 'vitest';
import { hoursPart, layParts, partName, pickPart, pickableParts, readPart } from './timed-parts';
import type { TimedPart } from './timed-parts';
import { noticeBarHtml, withNotice } from './notice';
import type { Site, SiteNode } from './types';
import { defaultSiteTheme } from './presets';

const text = (id: string, words: string): SiteNode => ({
  id,
  type: 'text',
  props: { text: words },
});
const site = (): Site => ({
  v: 1,
  settings: { name: 'Bakery' },
  theme: defaultSiteTheme(),
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'menu', route: '/menu', title: 'Menu' },
    { id: 'post', route: '/journal/[slug]', title: 'Journal' },
  ],
  sections: [
    {
      id: 's1',
      pageId: 'home',
      kind: 'hero',
      root: {
        id: 'r1',
        type: 'section',
        props: {},
        children: [
          { ...text('t1', 'Tuesday to Sunday'), overrides: { phone: { text: 'Tue to Sun' } } },
          {
            id: 'b1',
            type: 'button',
            props: { text: 'See the Menu', link: { kind: 'page', pageId: 'menu' } },
          },
          { id: 'i1', type: 'image', props: { src: '/api/images/a', alt: 'Bread' } },
          { id: 'f1', type: 'field', props: { text: 'Email' } },
        ],
      },
    },
    {
      id: 's2',
      pageId: 'home',
      kind: 'text',
      root: {
        id: 'r2',
        type: 'section',
        props: { hidden: true },
        children: [text('t2', 'Secret')],
      },
    },
    {
      id: 's3',
      pageId: 'home',
      kind: 'text',
      componentId: 'c1',
      root: { id: 'x', type: 'section', props: {} },
    },
  ],
  components: [
    {
      id: 'c1',
      name: 'Band',
      kind: 'text',
      root: { id: 'cr', type: 'section', props: {}, children: [text('ct', 'Shared')] },
    },
  ],
});
const words = (nodeId: string, now: string, sectionId = 's1'): TimedPart => ({
  kind: 'part',
  target: { sectionId, nodeId, field: 'text' },
  now,
});
const at = (s: Site, nodeId: string, sectionId = 's1') =>
  readPart(s, { sectionId, nodeId, field: 'text' });

describe('a change laid over a site', () => {
  it('changes only its part, at every size, and never the site given', () => {
    const before = site();
    const copy = structuredClone(before);
    const { site: out } = layParts(before, [words('t1', 'Closed for Christmas')]);
    expect(before).toEqual(copy);
    expect(at(out, 't1')).toBe('Closed for Christmas');
    expect(out.sections[0]!.root.children![0]!.overrides!.phone!.text).toBeUndefined();
    expect(out.sections[0]!.root.children![1]).toBe(before.sections[0]!.root.children![1]);
    expect(out.pages).toBe(before.pages);
  });

  it('shows the last of two on one part, and the other without it', () => {
    const a = words('t1', 'Winter hours');
    const b = words('t1', 'Closed');
    expect(at(layParts(site(), [a, b]).site, 't1')).toBe('Closed');
    expect(at(layParts(site(), [a]).site, 't1')).toBe('Winter hours');
    const one: TimedPart = { kind: 'notice', notice: { words: 'One' } };
    const two: TimedPart = { kind: 'notice', notice: { words: 'Two' } };
    expect(layParts(site(), [one, two]).notice!.words).toBe('Two');
  });

  it('says which parts are gone and changes nothing for them', () => {
    const s = site();
    const lost = words('deleted', 'x');
    const link: TimedPart = {
      kind: 'part',
      target: { sectionId: 's1', nodeId: 'b1', field: 'link' },
      now: { kind: 'page', pageId: 'removed' },
    };
    const unsafe: TimedPart = { ...link, now: { kind: 'url', url: 'javascript:alert(1)' } };
    const collection: TimedPart = { ...link, now: { kind: 'page', pageId: 'post' } };
    const out = layParts(s, [lost, link, unsafe, collection]);
    expect(out.gone).toEqual([lost, link, unsafe, collection]);
    expect(out.site).toBe(s);
  });

  it('never changes what it may not: a field, or words with a picture', () => {
    const s = site();
    const field = words('f1', 'Password');
    const picture: TimedPart = {
      kind: 'part',
      target: { sectionId: 's1', nodeId: 't1', field: 'picture' },
      now: { src: '/api/images/b', alt: '' },
    };
    expect(layParts(s, [field, picture]).site).toBe(s);
  });

  it('changes a component everywhere it is used, a link and a picture', () => {
    const out = layParts(site(), [
      words('ct', 'Changed', 's3'),
      {
        kind: 'part',
        target: { sectionId: 's1', nodeId: 'b1', field: 'link' },
        now: { kind: 'url', url: 'https://example.com' },
      },
      {
        kind: 'part',
        target: { sectionId: 's1', nodeId: 'i1', field: 'picture' },
        now: { src: '/api/images/b', alt: 'Cake' },
      },
      {
        kind: 'part',
        target: { sectionId: 's2', nodeId: '', field: 'shown' },
        now: { show: true },
      },
    ]).site;
    expect(out.components![0]!.root.children![0]!.props.text).toBe('Changed');
    const [, button, image] = out.sections[0]!.root.children!;
    expect(button!.props.link).toEqual({ kind: 'url', url: 'https://example.com' });
    expect(image!.props).toMatchObject({ src: '/api/images/b', alt: 'Cake' });
    expect(out.sections[1]!.root.props.hidden).toBeUndefined();
  });
});

describe('picking a part', () => {
  it('names what can be picked and says why the rest can’t', () => {
    const s = site();
    expect(pickPart(s, 's1', 'b1')).toMatchObject({
      ok: true,
      part: { name: 'Button · See the Menu', fields: ['text', 'link'] },
    });
    expect(pickPart(s, 's1', 'f1')).toMatchObject({
      ok: false,
      why: expect.stringMatching(/form/),
    });
    expect(pickPart(s, 's2', 't2')).toMatchObject({
      ok: false,
      why: expect.stringMatching(/hidden/),
    });
    const plan: Site = {
      ...s,
      sections: [
        {
          ...s.sections[0]!,
          kind: 'articles',
          source: {
            kind: 'articles',
            app: 'livedocuments',
            itemId: 'd',
            name: 'Notes From the Bakehouse',
            show: 'grid',
            count: 3,
          },
        },
      ],
    };
    expect(pickPart(plan, 's1', 'r1')).toEqual({
      ok: false,
      why: 'This comes from Notes From the Bakehouse. Change it there.',
    });
    expect(pickableParts(s, 'home').map((p) => p.nodeId)).toEqual(['t1', 'b1', 'i1', 'ct']);
    expect(partName({ id: 'h', type: 'text', props: { text: 'Hi', textStyle: 'h2' } })).toBe(
      'Heading · Hi',
    );
  });

  it('finds the words that read like opening hours, or none', () => {
    expect(hoursPart(site())).toMatchObject({ nodeId: 't1', text: 'Tuesday to Sunday' });
    const none = site();
    none.sections[0]!.root.children![0]!.props.text = 'Slow bread for quick mornings';
    expect(hoursPart(none)).toBeNull();
  });

  it('reads two days joined as hours, and a sentence that only names one day as none', () => {
    const said = (words: string) => {
      const s = site();
      s.sections[0]!.root.children![0]!.props.text = words;
      return hoursPart(s)?.text ?? null;
    };
    for (const hours of ['Mon-Fri', 'Saturday and Sunday', 'Wednesday until Saturday'])
      expect(said(hours)).toBe(hours);
    const flour = 'Stoneground wheat and rye from a mill inland, delivered every Monday.';
    expect(said(flour)).toBeNull();
    expect(said('Sunday lunch, from farm to table.')).toBeNull();
    // A range of days anywhere on the site beats a sentence that only sounds like hours.
    const both = site();
    both.sections[0]!.root.children!.unshift(text('t0', 'Closed on Mondays so we can sleep.'));
    expect(hoursPart(both)?.text).toBe('Tuesday to Sunday');
  });
});

describe('a notice', () => {
  it('is escaped as typed words are, and its link goes through the site’s check', () => {
    const s = site();
    const html = noticeBarHtml(s, {
      words: '<script>alert(1)</script>',
      link: { words: 'Shop & Save', to: { kind: 'page', pageId: 'menu' } },
    });
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('<a href="/menu">Shop &amp; Save</a>');
    expect(
      noticeBarHtml(s, {
        words: 'Hi',
        link: { words: 'x', to: { kind: 'url', url: 'javascript:1' } },
      }),
    ).not.toContain('<a ');
    expect(withNotice('<div class="ls-site" style="a"><header></header></div>', html)).toMatch(
      /^<div class="ls-site" style="a"><aside/,
    );
  });
});
