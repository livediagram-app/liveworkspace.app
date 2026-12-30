import { describe, expect, it } from 'vitest';
import { sectionsOf, walkNodes } from '@livesites/design/site';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { siteWords } from './site-words';

describe('siteWords', () => {
  const site = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);
  const words = siteWords(site);

  it('gives every page its title and its sections’ text, in order', () => {
    const pages = words.split('\n\n');
    expect(pages).toHaveLength(site.pages.length);
    pages.forEach((page, i) => expect(page.split('\n')[0]).toBe(site.pages[i]!.title));
    const first = sectionsOf(site, site.pages[0]!.id)[0]!;
    const text = [...walkNodes(first.root)].find((n) => n.props.text)!.props.text!;
    expect(pages[0]).toContain(text);
  });

  it('carries no ids', () => {
    for (const s of site.sections) expect(words).not.toContain(s.id);
  });
});
