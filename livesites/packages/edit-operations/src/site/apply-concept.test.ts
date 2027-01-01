// An agent's Concept Graphic (docs/specs/024-agents/site-for-agents.md "A Concept Graphic's rows"): its rows and
// centre added and changed through content.concept, read strictly, bounded by the graphic, and written to the
// component on a component's use, as the editor's Design panel writes them.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { conceptOf, saveAsComponent, placeComponent, type Site } from '@livesites/design/site';
import { extractContent } from '@livesites/templates/site';
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges } from './index';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const blankTab = (): Tab => ({ id: 't1', name: 'Harbour', elements: [] });

function apply(changes: unknown[], tab: Tab = blankTab()) {
  return applySiteChanges(tab, changes as SiteChange[], { links });
}

function run(changes: unknown[], tab?: Tab) {
  const out = apply(changes, tab);
  if ('refusal' in out) throw new Error(`${out.refusal.code}: ${out.refusal.message}`);
  return { site: out.tab.site as Site, lines: out.lines, tab: out.tab };
}

const refusal = (changes: unknown[], tab?: Tab) => {
  const out = apply(changes, tab);
  if (!('refusal' in out)) throw new Error('not refused');
  return out.refusal;
};

const START = { op: 'start', blank: true };
const rows = (...labels: string[]) => labels.map((label) => ({ label }));
const concepts = (site: Site) => site.sections.filter((s) => s.kind === 'concept');

describe('Concept Graphics through change_site', () => {
  it('adds one with the rows and centre given, else its graphic’s sample', () => {
    const { site, lines } = run([
      START,
      {
        op: 'add_section',
        page: 1,
        variant: 'concept.cycle',
        content: {
          heading: 'How we work',
          concept: {
            rows: [
              { label: '  Plan  ', note: 'A chat' },
              { label: 'Make', note: null },
              ...rows('Ship'),
            ],
            label: 'Every week',
          },
        },
      },
      { op: 'add_section', page: 1, variant: 'concept.pyramid' },
      { op: 'add_section', page: 1, variant: 'concept.hub', content: { concept: { label: '' } } },
      {
        op: 'add_page',
        title: 'Values',
        sections: [{ variant: 'concept.onion', content: { concept: { rows: rows('Me', 'Us') } } }],
      },
    ]);
    const [cycle, pyramid, hub, onion] = concepts(site);
    expect(cycle!.concept).toEqual({
      rows: [{ label: 'Plan', note: 'A chat' }, { label: 'Make' }, { label: 'Ship' }],
      label: 'Every week',
    });
    expect(extractContent(cycle!.root).heading).toBe('How we work');
    expect(pyramid!.concept!.rows.map((r) => r.label)).toEqual([
      'Purpose',
      'Values',
      'Goals',
      'Everyday work',
    ]);
    // "" clears the sample's centre.
    expect(hub!.concept!.label).toBeUndefined();
    expect(hub!.concept!.rows).toHaveLength(6);
    expect(onion!.concept!.rows).toEqual(rows('Me', 'Us'));
    expect(lines[1]).toMatch(/^\+ section \S+ concept\.cycle on \//);
  });

  it('changes only the rows or only the centre, its words kept, and says so', () => {
    const { tab, site } = run([
      START,
      { op: 'add_section', page: 1, variant: 'concept.hub', content: { heading: 'All of us' } },
    ]);
    const id = concepts(site)[0]!.id;
    const rowsOnly = run(
      [{ op: 'fill_section', section: id, content: { concept: { rows: rows('A', 'B', 'C') } } }],
      tab,
    );
    const s = concepts(rowsOnly.site)[0]!;
    expect(s.concept).toEqual({ rows: rows('A', 'B', 'C'), label: 'You' });
    expect(extractContent(s.root).heading).toBe('All of us');
    expect(rowsOnly.lines[0]).toBe(`~ section ${id} concept.hub: concept`);
    const both = run(
      [{ op: 'fill_section', section: id, content: { heading: 'Us', concept: { label: 'Me' } } }],
      rowsOnly.tab,
    );
    const t = concepts(both.site)[0]!;
    expect(t.concept).toEqual({ rows: rows('A', 'B', 'C'), label: 'Me' });
    expect(extractContent(t.root).heading).toBe('Us');
    expect(both.lines[0]).toBe(`~ section ${id} concept.hub: heading, concept`);
    // A section that held no rows of its own changes its graphic's sample.
    const bare = {
      ...both.site,
      sections: both.site.sections.map((x) => (x.id === id ? { ...x, concept: undefined } : x)),
    };
    const fromSample = run(
      [{ op: 'fill_section', section: id, content: { concept: { label: 'Centre' } } }],
      { ...tab, site: bare },
    );
    expect(concepts(fromSample.site)[0]!.concept!.rows).toHaveLength(6);
  });

  it('writes a component’s use to the component, so every page that shows it changes', () => {
    const { site } = run([START, { op: 'add_section', page: 1, variant: 'concept.pyramid' }]);
    const id = concepts(site)[0]!.id;
    const saved = saveAsComponent(site, id, 'Values').site;
    const placed = placeComponent(
      saved,
      saved.components![0]!.id,
      site.pages[0]!.id,
      undefined,
      'su',
    );
    const out = run(
      [{ op: 'fill_section', section: 'su', content: { concept: { rows: rows('One', 'Two') } } }],
      { ...blankTab(), site: placed },
    );
    expect(out.site.components![0]!.concept!.rows).toEqual(rows('One', 'Two'));
    for (const s of concepts(out.site))
      expect(conceptOf(out.site, s)!.rows).toEqual(rows('One', 'Two'));
  });

  it('gives a Cycle it swaps to a centre', () => {
    const { tab, site } = run([
      START,
      { op: 'add_section', page: 1, variant: 'concept.pyramid', content: { heading: 'Our year' } },
    ]);
    const id = concepts(site)[0]!.id;
    const out = run([{ op: 'swap_section', section: id, variant: 'concept.cycle' }], tab);
    expect(concepts(out.site)[0]!.concept!.label).toBe('Our year');
  });

  it('refuses rows outside the graphic’s bounds, or on another kind', () => {
    expect(
      refusal([
        START,
        {
          op: 'add_section',
          variant: 'concept.pyramid',
          content: { concept: { rows: rows('A') } },
        },
      ]),
    ).toMatchObject({
      code: 'limit',
      change: 1,
      message: 'A Pyramid draws 2 to 6 rows; content.concept.rows has 1.',
    });
    expect(
      refusal([
        START,
        {
          op: 'add_section',
          variant: 'concept.pyramid',
          content: { concept: { rows: rows(...'abcdefg') } },
        },
      ]),
    ).toMatchObject({ code: 'limit' });
    expect(
      refusal([
        START,
        { op: 'add_section', page: 1, variant: 'hero.split', content: { concept: { label: 'X' } } },
      ]),
    ).toMatchObject({
      code: 'invalid_change',
      message: expect.stringMatching(
        /^content\.concept is a Concept Graphic's rows; this is a hero section/,
      ),
    });
    const { tab, site } = run([START, { op: 'add_section', page: 1, variant: 'hero.split' }]);
    const hero = site.sections.find((s) => s.kind === 'hero')!.id;
    expect(
      refusal([{ op: 'fill_section', section: hero, content: { concept: { label: 'X' } } }], tab),
    ).toMatchObject({ code: 'invalid_change' });
  });

  it('reads content.concept strictly, naming what it takes', () => {
    const bad = (concept: unknown) =>
      refusal([
        START,
        { op: 'add_section', page: 1, variant: 'concept.cycle', content: { concept } },
      ]);
    expect(bad('rows')).toMatchObject({
      code: 'invalid_change',
      message: 'content.concept is { rows: [{ label, note? }], label? }.',
    });
    expect(bad({})).toMatchObject({
      message: 'content.concept is { rows: [{ label, note? }], label? }, not empty.',
    });
    expect(bad({ rows: [], centre: 'x' })).toMatchObject({
      message: expect.stringMatching(/, not centre\.$/),
    });
    expect(bad({ rows: 'a, b' })).toMatchObject({ message: 'content.concept.rows is a list.' });
    expect(bad({ rows: ['a'] })).toMatchObject({
      message: 'content.concept.rows[0] is { label, note? }.',
    });
    expect(bad({ rows: [{}] })).toMatchObject({
      message: 'content.concept.rows[0].label is words (a string).',
    });
    expect(bad({ rows: [{ label: 3 }] })).toMatchObject({
      message: 'content.concept.rows[0].label is words (a string).',
    });
    expect(bad({ rows: [{ label: '  ' }] })).toMatchObject({
      message: 'content.concept.rows[0].label is 1 to 60 characters.',
    });
    expect(bad({ rows: [{ label: 'x'.repeat(61) }] })).toMatchObject({
      code: 'too_long',
      message: 'content.concept.rows[0].label is 61 characters; it holds 60.',
    });
    expect(bad({ rows: [{ label: 'A', note: 'n'.repeat(41) }] })).toMatchObject({
      code: 'too_long',
    });
    expect(bad({ label: 7 })).toMatchObject({
      message: 'content.concept.label is words (a string).',
    });
    // Content's own reader names concept among what it takes.
    expect(
      refusal([
        START,
        { op: 'add_section', page: 1, variant: 'concept.cycle', content: { rowz: [] } },
      ]),
    ).toMatchObject({
      message:
        'content takes eyebrow, heading, body, note, brand, image, buttons, items, fields, concept, details and pictures, not rowz.',
    });
  });

  it('names concept among the kinds for an unknown variant', () => {
    expect(
      refusal([START, { op: 'add_section', page: 1, variant: 'graphic.pyramid' }]).message,
    ).toMatch(/form, design, concept;/);
  });
});
