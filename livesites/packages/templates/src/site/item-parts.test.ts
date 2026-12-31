// A feature's subtitle and detail (docs/specs/030-site/section-library.md "A feature's subtitle and detail"): optional,
// drawn in all seven layouts, kept by Swap Layout, and never brought out by themselves from a site saved before them.
import { describe, expect, it } from 'vitest';
import {
  hiddenEverywhere,
  insertSection,
  renderSitePage,
  resolveProps,
  walkNodes,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import type { ItemContent } from './section-content';
import { extractContent } from './section-content';
import {
  addItemPart,
  addSectionItem,
  blankSite,
  buildSection,
  duplicateSectionItem,
  itemParts,
  sampleParts,
  setDetailsSit,
  setItemParts,
  swapSectionLayout,
  variantsOf,
} from './index';

const JOBS: ItemContent[] = [
  { title: 'Head of Design', subtitle: 'Fernway Bank', meta: '2022 to now', text: 'Leads nine.' },
  { title: 'Senior Designer', subtitle: 'Oakline Health', text: 'Built the booking service.' },
  { title: 'Designer', meta: '2015 to 2018', text: 'Tracked parcels.' },
];
const PLAIN = JOBS.map(({ title, text }) => ({ title, text }));
const LAYOUTS = variantsOf('features').map((v) => v.id);

function siteWith(variant: string, items: ItemContent[], look?: object): Site {
  const site = blankSite('Maya');
  return insertSection(site, site.pages[0]!.id, {
    ...buildSection(
      variant,
      { heading: 'Work', items, ...(look ? { look } : {}) },
      { sample: false },
    ),
    id: 'feat',
  });
}
const sec = (site: Site) => site.sections.find((s) => s.id === 'feat')!;
const root = (site: Site) => sec(site).root;
const nodes = (site: Site) => [...walkNodes(root(site))];
const text = (site: Site) => renderSitePage(site, site.pages[0]!.id).html;
const byWords = (site: Site, words: string) => nodes(site).find((n) => n.props.text === words)!;
const parentOf = (site: Site, n: SiteNode) => nodes(site).find((p) => p.children?.includes(n))!;
const parts = (site: Site) => itemParts(site, sec(site)).map(({ id: _id, ...p }) => p);
const sits = (site: Site) => root(site).props.details;

/** The section as a site saved before the parts held it: a meta never drawn, hidden in its item. */
function saved(variant = 'features.list'): Site {
  const site = siteWith(variant, PLAIN);
  const first = nodes(site).find((n) => n.name === 'Item')!;
  first.children!.push({
    id: 'old',
    type: 'text',
    name: 'Item Meta',
    props: { text: '2018 to 2022', textStyle: 'body', hidden: true },
  });
  return site;
}

describe('the seven layouts', () => {
  it.each(LAYOUTS)(
    '%s draws each part, wherever the details sit, and leaves no gap for one missing',
    (v) => {
      for (const details of [undefined, 'above', 'beside', 'column'] as const) {
        const site = siteWith(v, JOBS, details && { details });
        const html = text(site);
        for (const j of JOBS)
          for (const words of [j.title, j.subtitle, j.meta, j.text])
            if (words) expect(html, `${details} ${words}`).toContain(words);
        expect(nodes(site).filter((n) => n.name === 'Item Subtitle')).toHaveLength(2);
        expect(nodes(site).filter((n) => n.name === 'Item Meta')).toHaveLength(2);
        expect(nodes(site).some((n) => n.type === 'text' && !n.props.text)).toBe(false);
      }
    },
  );

  it('sets the detail over the title, at the end of its line, or in a column of its own', () => {
    const order = (site: Site) => {
      const all = nodes(site);
      return (
        all.indexOf(byWords(site, '2022 to now')) - all.indexOf(byWords(site, 'Head of Design'))
      );
    };
    const above = siteWith('features.list', JOBS);
    expect(order(above)).toBe(-1);
    const beside = siteWith('features.list', JOBS, { details: 'beside' });
    expect(order(beside)).toBe(1);
    expect(parentOf(beside, byWords(beside, '2022 to now')).props).toMatchObject({
      direction: 'row',
      justify: 'between',
      align: 'baseline',
    });
    const column = siteWith('features.list', JOBS, { details: 'column' });
    const cell = parentOf(column, byWords(column, '2022 to now'));
    expect(parentOf(column, cell).props).toMatchObject({ direction: 'row', align: 'baseline' });
    // An item with no detail keeps the column's room, so its words stay in line, but not on a phone.
    const empty = nodes(column).filter((n) => n.type === 'stack' && n.children?.length === 0);
    expect(empty).toHaveLength(1);
    expect(resolveProps(empty[0]!, 'phone').hidden).toBe(true);
  });

  it('drops a detail under its title where four sit across, and has no column where one has no room', () => {
    const four = [...JOBS, { title: 'Junior', meta: '2013' }];
    for (const v of ['features.grid', 'features.steps', 'features.photo']) {
      const site = siteWith(v, four, { details: 'beside' });
      expect(parentOf(site, byWords(site, '2013')).props.direction, v).toBe('column');
    }
    const cards = siteWith('features.cards', JOBS, { details: 'column' });
    expect(parentOf(cards, byWords(cards, '2022 to now')).props.direction).toBe('column');
    expect(sits(cards)).toBe('column');
    // Nothing to set in a column: the words alone.
    const none = siteWith('features.list', PLAIN, { details: 'column' });
    expect(JSON.stringify(shape(root(none)))).toBe(
      JSON.stringify(shape(root(siteWith('features.list', PLAIN, { details: 'above' })))).replace(
        '"details":"above"',
        '"details":"column"',
      ),
    );
  });
});

const shape = (n: SiteNode): unknown => [
  n.type,
  n.name,
  n.props,
  n.overrides,
  n.children?.map(shape),
];

describe('a site saved before the parts', () => {
  it('shows a detail it kept hidden in no layout, until someone asks', () => {
    let site = saved();
    expect(parts(site)[0]).toEqual({ hiddenMeta: '2018 to 2022' });
    for (const v of LAYOUTS) {
      site = swapSectionLayout(site, 'feat', v);
      expect(text(site), v).not.toContain('2018 to 2022');
      expect(parts(site)[0], v).toEqual({ hiddenMeta: '2018 to 2022' });
    }
    site = setDetailsSit(site, 'feat', 'beside');
    expect(text(site)).not.toContain('2018 to 2022');
    const shown = addItemPart(site, 'feat', 'meta', itemParts(site, sec(site))[0]!.id);
    expect(text(shown)).toContain('2018 to 2022');
    expect(parts(shown)[0]).toEqual({ meta: '2018 to 2022' });
    expect(nodes(shown).some((n) => n.name === 'Item Meta' && hiddenEverywhere(n))).toBe(false);
  });

  it('gives a new item none of it', () => {
    const { site, id } = addSectionItem(saved(), 'feat', { at: 1 });
    const made = itemParts(site, sec(site)).find((i) => i.id === id);
    expect(made).toEqual({ id });
  });
});

describe('the parts, added', () => {
  it('goes to one item, or to every item without one, keeping ids and a person’s settings', () => {
    const start = siteWith('features.list', PLAIN);
    const title = byWords(start, 'Senior Designer');
    title.props.color = { token: 'accent' };
    const [, second] = itemParts(start, sec(start));
    const one = addItemPart(start, 'feat', 'subtitle', second!.id);
    expect(parts(one)).toEqual([{}, { subtitle: 'New Subtitle' }, {}]);
    expect(byWords(one, 'Senior Designer')).toMatchObject({
      id: title.id,
      props: { color: { token: 'accent' } },
    });
    const all = addItemPart(one, 'feat', 'subtitle');
    expect(parts(all).every((p) => p.subtitle === 'New Subtitle')).toBe(true);
    // Every item has one: nothing to do.
    expect(addItemPart(all, 'feat', 'subtitle')).toBe(all);
    expect(sampleParts(sec(all), root(all)).filter((p) => p.part === 'subtitle')).toHaveLength(3);
    const dated = addItemPart(all, 'feat', 'meta');
    expect(sampleParts(sec(dated), root(dated)).filter((p) => p.part === 'meta')).toHaveLength(3);
  });

  it('keeps every part’s words through every layout, and a copy’s', () => {
    let site = siteWith('features.list', JOBS, { details: 'column' });
    const before = parts(site);
    for (const v of [...LAYOUTS, 'features.list']) {
      site = swapSectionLayout(site, 'feat', v);
      expect(parts(site), v).toEqual(before);
      expect(sits(site), v).toBe('column');
    }
    const copy = duplicateSectionItem(site, 'feat', itemParts(site, sec(site))[0]!.id).site;
    expect(parts(copy)[1]).toEqual(before[0]);
  });

  it('builds a new item like its neighbour, with words to write over', () => {
    for (const v of ['features.list', 'features.bento']) {
      const { site } = addSectionItem(siteWith(v, JOBS.slice(0, 1)), 'feat');
      expect(parts(site)[1], v).toEqual({ subtitle: 'New Subtitle', meta: 'New Detail' });
    }
  });

  it('leaves another kind, and a section that is not there, alone', () => {
    const site = blankSite('Maya');
    const text = insertSection(site, site.pages[0]!.id, {
      ...buildSection('text.prose'),
      id: 'feat',
    });
    expect(setDetailsSit(text, 'feat', 'beside')).toBe(text);
    expect(addItemPart(text, 'gone', 'meta')).toBe(text);
    expect(setItemParts(text, 'gone', new Map())).toBe(text);
    expect(extractContent(root(text)).look).toBeUndefined();
  });
});
