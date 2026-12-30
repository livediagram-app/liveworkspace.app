import { describe, expect, it } from 'vitest';
import { sectionsOf, walkNodes } from '@livesites/design/site';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { siteWords } from './site-words';

describe('siteWords', () => {
  const site = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);
  const words = siteWords(site);

  it('gives every page its title and its sections’ text, in order', () => {
    let at = -1;
    for (const { title } of site.pages) {
      const next = words.indexOf(`${title}\n`, at + 1);
      expect(next, title).toBeGreaterThan(at);
      at = next;
    }
    const first = sectionsOf(site, site.pages[0]!.id)[0]!;
    const text = [...walkNodes(first.root)].find((n) => n.props.text)!.props.text!;
    expect(words.indexOf(text)).toBeGreaterThan(0);
  });

  it('carries no ids', () => {
    for (const s of site.sections) expect(words).not.toContain(s.id);
  });
});
