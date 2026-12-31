// Sample text an agent leaves behind (docs/specs/024-agents/site-for-agents.md "Sample text"): named in the answer's
// checks for the sections a call touched, left out on a swap or with null, and warned of when publishing.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { SITE_FOOTER, sectionRoot, sectionsOf, type Site } from '@livesites/design/site';
import {
  SITE_TEMPLATES,
  buildSection,
  extractContent,
  swapSectionLayout,
} from '@livesites/templates/site';
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges, samplePublishWarnings, siteChecks } from './index';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };

function run(changes: SiteChange[], from?: Site) {
  const tab: Tab = { id: 't1', name: 'Site', elements: [], ...(from ? { site: from } : {}) };
  const out = applySiteChanges(tab, changes, { links });
  if ('refusal' in out) throw new Error(out.refusal.message);
  const site = out.tab.site!;
  return {
    site,
    lines: out.lines,
    checks: siteChecks(site, from).filter((c) => c.startsWith('sample text')),
  };
}
const blank = () => run([{ op: 'start', blank: true, name: 'Ours' }]).site;
const add = (variant: string, content: object, from = blank()) =>
  run([{ op: 'add_section', variant, content }], from);
const footerOf = (site: Site) => site.sections.find((s) => s.pageId === SITE_FOOTER)!;

describe('the checks of a call that adds a section', () => {
  it('name the heading stats.band filled in', () => {
    const { checks, site } = add('stats.band', { items: [{ title: '12', text: 'Shops open' }] });
    const [s] = sectionsOf(site, site.pages[0]!.id);
    expect(checks).toHaveLength(1);
    expect(checks[0]).toContain(
      `section ${s!.id} stats.band on /: heading "Twelve years in numbers"`,
    );
    expect(checks[0]).not.toContain('item');
    expect(checks[0]).toContain('null');
  });

  it('name the words work.cases filled in, and items left to it', () => {
    const mine = add('work.cases', {
      heading: 'Our work',
      items: [
        { title: 'Quay', text: 'A shop.', meta: '2026', image: { src: 'https://x.example/q.jpg' } },
      ],
    });
    expect(mine.checks[0]).toContain('body "Twelve years of projects across Yorkshire, from');
    expect(mine.checks[0]).not.toContain('item');
    const none = add('work.cases', { heading: 'Our work', body: 'All of it.' });
    expect(none.checks[0]).toContain(
      ': items 1 to 4 (title, text, meta, picture) "Headingley Library"',
    );
  });

  it('name the words and the built-in pictures features.alternating drew', () => {
    const { checks } = add('features.alternating', {
      heading: 'Why us',
      items: [
        { title: 'Fast', text: 'Same day.', image: { src: 'https://x.example/1.png' } },
        { title: 'Near', text: 'On the quay.' },
      ],
    });
    expect(checks[0]).toContain('body "The people who draw your building are');
    expect(checks[0]).toContain('item 2 (picture)');
  });

  it('name the picture and buttons hero.statement comes with, until they are given or left out', () => {
    const { checks, site } = add('hero.statement', { heading: 'Bread', body: 'Baked at four.' });
    expect(checks[0]).toContain('2 buttons "See Our Work", "How We Work"');
    expect(checks[0]).toContain('picture');
    const s = sectionsOf(site, site.pages[0]!.id)[0]!;
    const filled = run(
      [
        {
          op: 'fill_section',
          section: s.id,
          content: { buttons: [{ text: 'See Our Work', page: '/' }], image: null },
        } as unknown as SiteChange,
      ],
      site,
    );
    expect(filled.checks).toEqual([]);
    const out = add('hero.statement', { heading: 'Bread', body: null, buttons: null, image: null });
    expect(out.checks).toEqual([]);
    const made = sectionsOf(out.site, out.site.pages[0]!.id)[0]!;
    expect(extractContent(made.root)).toEqual({ heading: 'Bread' });
  });

  it('name footer.big’s address and brand on a site with no footer of its own', () => {
    const site = blank();
    const none: Site = { ...site, sections: site.sections.filter((s) => s.pageId !== SITE_FOOTER) };
    const { checks } = add('footer.big', { brand: 'Ours' }, none);
    expect(checks[0]).toContain('footer.big on the footer');
    expect(checks[0]).toContain('note "© 2026 Fieldwork Studio Ltd"');
    expect(checks[0]).toContain('items 1 to 3 (title, points) "14 Mill Lane"');
  });

  it('name a Concept Graphic’s own rows', () => {
    const { checks, site } = run([{ op: 'add_section', variant: 'concept.pyramid' }], blank());
    const s = site.sections.find((x) => x.kind === 'concept')!;
    expect(checks).toHaveLength(1);
    expect(checks[0]).toContain(`section ${s.id} concept.pyramid on /: `);
    const rows = [{ label: 'Bread' }, { label: 'Butter' }, { label: 'Jam' }];
    const content = { heading: 'Ours', body: null, concept: { rows } };
    expect(add('concept.pyramid', content).checks).toEqual([]);
  });

  it('name a section with no layout by its kind, and one whose page is gone by no route', () => {
    const { site } = add('hero.statement', {});
    const id = sectionsOf(site, site.pages[0]!.id)[0]!.id;
    const loose: Site = {
      ...site,
      sections: site.sections.map((s) =>
        s.id === id ? { ...s, variant: undefined, pageId: 'gone' } : s,
      ),
    };
    expect(siteChecks(loose).join('\n')).toContain(`section ${id} hero on ?: `);
  });

  it('say nothing of sections the call left alone, and count past the few it names', () => {
    const { site } = add('stats.band', {});
    expect(run([{ op: 'theme', preset: 'night' }], site).checks).toEqual([]);
    const many = run(
      Array.from({ length: 9 }, () => ({ op: 'add_section', variant: 'cta.band' })),
      site,
    );
    expect(many.checks).toHaveLength(7);
    expect(many.checks.at(-1)).toBe('sample text: 3 more sections; read_site marks each part');
  });
});

describe('a swap by an agent', () => {
  it('brings no address or phone number into footer.big, where the editor’s keeps its sample', () => {
    const site = blank();
    const footer = footerOf(site);
    expect(footer.variant).toBe('footer.simple');
    const swap = { op: 'swap_section', section: 'footer', variant: 'footer.big' } as SiteChange;
    const { site: after, checks } = run([swap], site);
    const text = JSON.stringify(sectionRoot(after, footerOf(after)));
    expect(text).not.toMatch(/Mill Lane|fieldwork|0113|Leeds/i);
    expect(extractContent(footerOf(after).root)).toMatchObject({ brand: 'Ours', note: '© Ours' });
    expect(checks).toEqual([]);
    const edited = swapSectionLayout(site, footer.id, 'footer.big');
    expect(JSON.stringify(footerOf(edited).root)).toContain('14 Mill Lane');
  });

  it('is what a new footer in the old one’s place does too', () => {
    const site = blank();
    for (const content of [undefined, { note: 'Open daily' }]) {
      const change = { op: 'add_section', variant: 'footer.big', content } as SiteChange;
      const { site: after, checks } = run([change], site);
      expect(checks).toEqual([]);
      expect(extractContent(footerOf(after).root)).toMatchObject({
        brand: 'Ours',
        note: content?.note ?? '© Ours',
      });
    }
  });

  it('never brings back what was left out when an item changes in a spotlight layout', () => {
    const { site } = add('features.bento', { heading: 'Why', body: null });
    const s = sectionsOf(site, site.pages[0]!.id)[0]!;
    const content = { title: 'New', text: 'Ours.' };
    const { site: after } = run([{ op: 'add_item', section: s.id, content }], site);
    expect(extractContent(sectionsOf(after, after.pages[0]!.id)[0]!.root).body).toBeUndefined();
  });
});

describe('publishing', () => {
  const withSections = (...variants: string[]): Site => {
    const site = blank();
    const pageId = site.pages[0]!.id;
    return {
      ...site,
      sections: [...site.sections, ...variants.map((v) => ({ ...buildSection(v), pageId }))],
    };
  };

  it('warns of sample text and of buttons with no link, naming a few and counting the rest', () => {
    const site = withSections('hero.statement', 'cta.band', 'stats.band', 'text.statement');
    const [sample, buttons] = samplePublishWarnings(site);
    expect(sample).toMatchObject({ code: 'sample_text', blocking: false });
    expect(sample!.message).toContain('in 4 sections: the Hero section ');
    expect(sample!.message).toContain(' and 1 more.');
    expect(buttons).toMatchObject({ code: 'button_no_link', blocking: false });
    expect(buttons!.message).toMatch(
      /^5 buttons have no link.*"See Our Work" in the Hero section /,
    );
    expect(buttons!.message).toContain(' and 2 more.');
  });

  it('counts one section and one button as one, and names a footer with no route', () => {
    const site = blank();
    const footer = { ...buildSection('footer.big'), pageId: SITE_FOOTER };
    const big: Site = {
      ...site,
      sections: [...site.sections.filter((s) => s.pageId !== SITE_FOOTER), footer],
    };
    const [sample] = samplePublishWarnings(big);
    expect(sample!.message).toContain(`in 1 section: the Footer section ${footer.id} (`);
    expect(sample!.message).not.toMatch(/ and \d+ more/);
    const one = add('cta.band', { heading: 'Come in', body: null, buttons: [{ text: 'Visit' }] });
    const button = samplePublishWarnings(one.site).find((w) => w.code === 'button_no_link')!;
    expect(button.message).toMatch(
      /^1 button has no link, so pressing it does nothing: "Visit" in [^,]+ \(node \S+\)\.$/,
    );
  });

  it('says nothing of a finished site, nor of a form’s own button', () => {
    expect(samplePublishWarnings(blank())).toEqual([]);
    const content = { heading: 'Write to us', body: null, items: null };
    const { site } = add('contact.form', {
      ...content,
      fields: [{ title: 'Name' }, { title: 'Email', meta: 'email' }],
    });
    expect(samplePublishWarnings(site)).toEqual([]);
  });

  it('finds few false samples in the site templates’ own words', () => {
    const words = SITE_TEMPLATES.flatMap((t) => {
      const { site } = run([{ op: 'start', template: t.id }]);
      return siteChecks(site).filter((c) => c.startsWith('sample text') && c.includes('"'));
    });
    expect(words.length).toBeLessThan(20);
  });
});
