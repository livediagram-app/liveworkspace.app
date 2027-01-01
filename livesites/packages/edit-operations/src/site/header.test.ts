// set_header (docs/specs/024-agents/site-for-agents.md): the header's When Scrolling, kept by every way a header changes.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { SITE_HEADER, sectionRoot, type Site } from '@livesites/design/site';
import { variantsOf } from '@livesites/templates/site';
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges } from './index';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const tab = (site?: Site): Tab => ({
  id: 't1',
  name: 'Shop',
  elements: [],
  ...(site ? { site } : {}),
});
const apply = (changes: SiteChange[], site?: Site) =>
  applySiteChanges(tab(site), changes, { links });
function run(changes: SiteChange[], site?: Site) {
  const out = apply(changes, site);
  if ('refusal' in out) throw new Error(out.refusal.message);
  return { site: out.tab.site!, lines: out.lines };
}
const sticky = (site: Site) =>
  sectionRoot(
    site,
    site.sections.find((s) => s.pageId === SITE_HEADER)!,
  ).props.sticky;

describe('set_header', () => {
  it('starts on for a new site, and turns off and on', () => {
    const start = run([{ op: 'start', template: 'bakery' }]).site;
    expect(sticky(start)).toBe(true);
    expect(sticky(run([{ op: 'start', blank: true }]).site)).toBe(true);
    const off = run([{ op: 'set_header', sticky: false }], start);
    expect(sticky(off.site)).toBeUndefined();
    expect(off.lines).toEqual(['~ header: scrolls away with the page']);
    const on = run([{ op: 'set_header', sticky: true }], off.site);
    expect(sticky(on.site)).toBe(true);
    expect(on.lines).toEqual(['~ header: stays in view on every page, 65 px tall once scrolled']);
  });

  it('is kept by every layout, a new header in its place and new words', () => {
    let { site } = run([{ op: 'start', template: 'bakery' }]);
    for (const v of variantsOf('header')) {
      site = run([{ op: 'swap_section', section: 'header', variant: v.id }], site).site;
      expect(sticky(site), v.id).toBe(true);
    }
    site = run(
      [{ op: 'fill_section', section: 'header', content: { brand: 'Hearth' } }],
      site,
    ).site;
    expect(sticky(site)).toBe(true);
    site = run([{ op: 'add_section', variant: 'header.pill' }], site).site;
    expect(sticky(site)).toBe(true);
    // One that scrolls away keeps doing so.
    site = run(
      [
        { op: 'set_header', sticky: false },
        { op: 'swap_section', section: 'header' },
      ],
      site,
    ).site;
    expect(sticky(site)).toBeUndefined();
  });

  it('refuses anything but true or false, and a site with no header', () => {
    const { site } = run([{ op: 'start', template: 'bakery' }]);
    const bad = apply([{ op: 'set_header', sticky: 'yes' as unknown as boolean }], site);
    expect('refusal' in bad && bad.refusal.message).toMatch(/^set_header takes sticky: true/);
    const none = { ...site, sections: site.sections.filter((s) => s.pageId !== SITE_HEADER) };
    const gone = apply([{ op: 'set_header', sticky: true }], none);
    expect('refusal' in gone && gone.refusal.message).toMatch(/^This site has no header/);
  });
});
