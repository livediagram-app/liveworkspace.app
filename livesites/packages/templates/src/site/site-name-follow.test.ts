import { describe, expect, it } from 'vitest';
import {
  SITE_FOOTER,
  SITE_HEADER,
  sectionRoot,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { blankSite } from './site-template';
import { followSiteName } from './site-name-follow';

function chromeWords(site: Site): string[] {
  const out: string[] = [];
  const walk = (n: SiteNode) => {
    if (typeof n.props.text === 'string') out.push(n.props.text);
    n.children?.forEach(walk);
  };
  for (const s of site.sections)
    if (s.pageId === SITE_HEADER || s.pageId === SITE_FOOTER) walk(sectionRoot(site, s));
  return out;
}

describe('the site name follows a rename into the header and footer', () => {
  it('renames the brand and the copyright of an untitled site', () => {
    const site = blankSite();
    const next = followSiteName(site, 'Untitled site', 'Fern Bakery')!;
    const words = chromeWords(next);
    expect(words).toContain('Fern Bakery');
    expect(words).toContain('\u00a9 Fern Bakery');
    expect(words.some((w) => /Untitled Site/.test(w))).toBe(false);
    expect(next.settings.name).toBe('Fern Bakery');
  });

  it('follows again from a name it took before', () => {
    const once = followSiteName(blankSite(), 'Untitled site', 'Fern Bakery')!;
    const twice = followSiteName(once, 'Fern Bakery', 'Fern & Field')!;
    expect(chromeWords(twice)).toContain('Fern & Field');
  });

  it('keeps words the person wrote otherwise, and changes nothing twice', () => {
    const site = blankSite('Studio North');
    expect(followSiteName(site, 'Untitled site', 'Fern Bakery')).toBeNull();
    const once = followSiteName(blankSite(), 'Untitled', 'Fern Bakery')!;
    expect(followSiteName(once, 'Untitled', 'Fern Bakery')).toBeNull();
    expect(followSiteName(once, 'Fern Bakery', 'fern bakery')).toBeNull();
  });
});
