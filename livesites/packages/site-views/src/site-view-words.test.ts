// Proofreading a site through the site view (docs/specs/024-agents/site-for-agents.md "The site view", Budget): every
// word when it fits, the longest shortened first when it doesn't, always said, and never past the budget.
import { describe, expect, it } from 'vitest';
import type { Site, SiteSection } from '@livesites/design/site';
import { blankSite, buildSection, type SectionContent } from '@livesites/templates/site';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { estimateTokens } from './budget';
import { siteView } from './site-view';

const PICTURE =
  '/api/images/00000000-1111-2222-3333-444444444444?d=55555555-6666-7777-8888-999999999999';
const sentence = (k: number, n: number) =>
  Array.from({ length: n }, (_, i) => `word${k}x${i}`).join(' ');
const jobs = (n: number): SectionContent => ({
  heading: 'Work with us',
  body: `${sentence(0, 120)}\n\nThe last line of the body.`,
  items: [1, 2, 3, 4].map((k) => ({
    title: `Job ${k}`,
    text: `${sentence(k, n)}, and a big part in bringing several of them home ${k}.`,
    image: {
      src: PICTURE,
      alt: `The team at the long table in the workshop, on a wet Tuesday in March ${k}`,
    },
  })),
});

function siteOf(...contents: SectionContent[]): { site: Site; sections: SiteSection[] } {
  const site = blankSite('Ours');
  const pageId = site.pages[0]!.id;
  const sections = contents.map((c) => ({
    ...buildSection('features.alternating', c, { sample: false }),
    pageId,
  }));
  return { site: { ...site, sections: [...site.sections, ...sections] }, sections };
}
const read = (site: Site, ref: string | undefined, budget: number) => {
  const out = siteView(site, { budget, ...(ref ? { ref } : {}) });
  if (!('text' in out)) throw new Error('no view');
  return out.text;
};

describe('one section by its ref', () => {
  it('prints every word of a long body and long items, and whole picture addresses', () => {
    const { site, sections } = siteOf(jobs(80));
    const content = jobs(80);
    const text = read(site, sections[0]!.id, 8000);
    expect(text).toContain(JSON.stringify(content.body));
    for (const item of content.items!) {
      expect(text).toContain(JSON.stringify(item.text));
      expect(text).toContain(`src ${PICTURE};`);
      expect(text).toContain(`alt ${item.image!.alt}`);
    }
    expect(text).not.toContain('…');
  });

  it('shortens the longest first past the budget, says so, and the budget it names shows it all', () => {
    const { site, sections } = siteOf(jobs(80));
    const { id } = sections[0]!;
    const text = read(site, id, 1500);
    expect(estimateTokens(text)).toBeLessThanOrEqual(1500);
    expect(text).toContain('"Work with us"');
    expect(text).toContain('"Job 4"');
    expect(text.split(PICTURE)).toHaveLength(5);
    const said = /… 5 texts shortened: for every word read ref (\S+) with budget (\d+)\.$/.exec(
      text,
    )!;
    expect(said[1]).toBe(id);
    expect(read(site, id, Number(said[2]))).not.toContain('…');
  });

  it('keeps to a budget too small for its nodes, saying what is left out', () => {
    const { site, sections } = siteOf(jobs(80));
    for (const budget of [200, 400, 700]) {
      const text = read(site, sections[0]!.id, budget);
      expect(estimateTokens(text)).toBeLessThanOrEqual(budget);
      expect(text).toMatch(/… \d+ more nodes: read ref \S+ with budget \d+\./);
    }
  });

  it('prints a form’s hints, a picture behind the words, and no picture’s own data', () => {
    const site = blankSite('Ours');
    const pageId = site.pages[0]!.id;
    const data = `data:image/png;base64,${'A'.repeat(5000)}`;
    const contact = { ...buildSection('contact.photo', { image: { src: PICTURE } }), pageId };
    const kept = { ...buildSection('hero.split', { image: { src: data } }), pageId };
    const both: Site = { ...site, sections: [...site.sections, contact, kept] };
    const text = read(both, contact.id, 8000);
    expect(text).toContain(`bgSrc ${PICTURE}`);
    expect(text).toContain('placeholder Where, what and roughly when');
    expect(read(both, kept.id, 8000)).toContain(`(picture data, ${data.length} characters)`);
  });
});

describe('a page', () => {
  it('prints every word when it fits, and shortens only when it does not, saying how to read the rest', () => {
    const { site } = siteOf(jobs(40), jobs(80));
    const full = read(site, '/', 50_000);
    expect(full).not.toContain('…');
    expect(full).toContain(JSON.stringify(jobs(80).items![3]!.text));
    const cut = read(site, '/', 2500);
    expect(estimateTokens(cut)).toBeLessThanOrEqual(2500);
    expect(cut).toMatch(
      /… \d+ texts shortened: read one section with ref <section id> for every word, or this page with budget \d+\.$/,
    );
  });
});

describe('the whole site', () => {
  it('says when a key text is shortened or left out', () => {
    const { site } = siteOf({ ...jobs(4), heading: sentence(9, 20) });
    expect(read(site, undefined, 8000)).toMatch(
      /… 1 text shortened: read a page or section with ref for every word\.$/,
    );
    const small = read(site, undefined, 500);
    expect(small).toContain('key words left out to fit budget 500');
    expect(estimateTokens(small)).toBeLessThanOrEqual(500);
  });

  it('marks sample text on its section’s line and on each node, and counts the sections', () => {
    const site = blankSite('Ours');
    const pageId = site.pages[0]!.id;
    const band = {
      ...buildSection('stats.band', { items: [{ title: '12', text: 'Shops' }] }),
      pageId,
    };
    const mixed: Site = { ...site, sections: [...site.sections, band] };
    const text = read(mixed, undefined, 8000);
    expect(text).toContain('sample text: 1 section still holds');
    expect(text).toMatch(new RegExp(`${band.id} stats\\.band [^\\n]*, SAMPLE heading`));
    const detail = read(mixed, band.id, 8000);
    expect(detail).toMatch(/"Heading" "Twelve years in numbers" SAMPLE/);
    expect(detail).toContain('"12" [');
    expect(read(site, undefined, 8000)).not.toContain('SAMPLE');
  });

  it('reads a very large site quickly', () => {
    const { site } = siteOf(...Array.from({ length: 300 }, () => jobs(60)));
    read(site, undefined, 8000);
    const ms = cpuMsOf(() => {
      read(site, undefined, 8000);
      read(site, '/', 20_000);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(1500));
  });
});
