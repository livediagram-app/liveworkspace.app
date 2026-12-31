// fill_section through change_site (docs/specs/024-agents/site-for-agents.md "fill_section"): what is left out stays,
// the ids later changes name still hold, and the line says which are new and which are gone.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { findNode, sectionsOf, walkNodes, type Site } from '@livesites/design/site';
import { SLOTS, extractContent, groupItems } from '@livesites/templates/site';
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges } from './index';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const apply = (changes: unknown[], from?: Site) => {
  const tab: Tab = { id: 't1', name: 'Site', elements: [], ...(from ? { site: from } : {}) };
  return applySiteChanges(tab, changes as SiteChange[], { links });
};
function run(changes: unknown[], from?: Site) {
  const out = apply(changes, from);
  if ('refusal' in out) throw new Error(out.refusal.message);
  return { site: out.tab.site!, lines: out.lines };
}
const first = (site: Site) => sectionsOf(site, site.pages[0]!.id)[0]!;
const src = (k: number) => `https://x.example/screen-${k}.png`;
const withFeatures = () =>
  run([
    { op: 'start', blank: true },
    {
      op: 'add_section',
      variant: 'features.alternating',
      content: {
        heading: 'What it does',
        body: null,
        items: [1, 2].map((k) => ({ title: `Old ${k}`, text: 'Words', image: { src: src(k) } })),
      },
    },
  ]).site;
const pictures = (site: Site) => extractContent(first(site).root).items!.map((i) => i.image?.src);

describe('fill_section', () => {
  it('keeps each item’s screenshot when only words are given', () => {
    const site = withFeatures();
    const items = [
      { title: 'New 1', text: 'A' },
      { title: 'New 2', text: 'B' },
    ];
    const out = run([{ op: 'fill_section', section: first(site).id, content: { items } }], site);
    expect(pictures(out.site)).toEqual([src(1), src(2)]);
    expect(out.lines[0]).toBe(`~ section ${first(site).id} features.alternating: items`);
  });

  it('lets a later change in the same call name a node read before it', () => {
    const made = run([
      { op: 'start', blank: true },
      { op: 'add_section', variant: 'hero.statement', content: { heading: 'One', body: 'Two' } },
    ]).site;
    const s = first(made);
    const heading = [...walkNodes(s.root)].find((n) => n.name === SLOTS.heading)!.id;
    const content = { heading: 'Three', buttons: null, image: null };
    const { site } = run(
      [
        { op: 'fill_section', section: s.id, content },
        { op: 'set_node', section: s.id, node: heading, props: { textStyle: 'h1' } },
        { op: 'set_node', section: s.id, node: heading, at: 'phone', props: { textStyle: 'h2' } },
        { op: 'fill_section', section: s.id, content: { heading: 'Four', body: null } },
      ],
      made,
    );
    expect(findNode(first(site).root, heading)).toMatchObject({
      props: { text: 'Four', textStyle: 'h1' },
      overrides: { phone: { textStyle: 'h2' } },
    });
  });

  it('says the ids of what is new and what is gone', () => {
    const site = withFeatures();
    const { id } = first(site);
    const [, second] = groupItems(first(site).root).map((n) => n.id);
    const three = [1, 2, 3].map((k) => ({ title: `New ${k}` }));
    const more = run([{ op: 'fill_section', section: id, content: { items: three } }], site);
    const third = groupItems(first(more.site).root)[2]!.id;
    expect(more.lines[0]).toContain(`: items; new: item 3 ${third}`);
    const fewer = run(
      [{ op: 'fill_section', section: id, content: { heading: null, items: [{ title: 'One' }] } }],
      site,
    );
    expect(fewer.lines[0]).toMatch(
      new RegExp(`: items; left out heading; gone: heading \\S+, item 2 ${second}$`),
    );
    expect(pictures(fewer.site)).toEqual([src(1)]);
  });

  it('says nothing of the items a layout keeps hidden', () => {
    const items = ['Calm.', 'Built to last.', 'Light.'].map((text) => ({ title: 'Cy', text }));
    const { site } = run([
      { op: 'start', blank: true },
      { op: 'add_section', variant: 'testimonials.cards', content: { items } },
    ]);
    const { id } = first(site);
    const single = run(
      [{ op: 'swap_section', section: id, variant: 'testimonials.single' }],
      site,
    ).site;
    const content = { items: [{ text: 'Calmer.' }] };
    const { lines } = run([{ op: 'fill_section', section: id, content }], single);
    expect(lines[0]).toBe(`~ section ${id} testimonials.single: items`);
  });

  it('matches an item that names an id to that item, and refuses one that is not there or named twice', () => {
    const site = withFeatures();
    const { id } = first(site);
    const [a, b] = groupItems(first(site).root).map((n) => n.id);
    const swap = [
      { id: b, title: 'Was second' },
      { id: a, title: 'Was first' },
    ];
    const out = run([{ op: 'fill_section', section: id, content: { items: swap } }], site);
    expect(pictures(out.site)).toEqual([src(2), src(1)]);
    expect(groupItems(first(out.site).root).map((n) => n.id)).toEqual([b, a]);
    const refused = (items: unknown[]) =>
      apply([{ op: 'fill_section', section: id, content: { items } }], site);
    expect(refused([{ id: 'nope', title: 'X' }])).toMatchObject({
      refusal: { code: 'node_unknown' },
    });
    expect(refused([{ id: 4, title: 'X' }])).toMatchObject({ refusal: { code: 'invalid_change' } });
    expect(refused([{ id: a }, { id: a }])).toMatchObject({ refusal: { code: 'invalid_change' } });
  });

  it('never fills a part left out with the sample', () => {
    const site = withFeatures();
    const { id } = first(site);
    const out = run([{ op: 'fill_section', section: id, content: { heading: '' } }], site);
    const { heading, body } = extractContent(first(out.site).root);
    expect([heading, body]).toEqual([undefined, undefined]);
  });
});
