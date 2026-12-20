// The site view (docs/specs/024-agents/site-for-agents.md "The site view"): what an agent reads a site as, within its
// budget, and one page or section in detail with the node ids set_node takes.
import { describe, expect, it } from 'vitest';
import { sectionsOf } from '@livesite/design/site';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesite/templates/site';
import { estimateTokens } from './budget';
import { noSiteView, siteView } from './site-view';

const bakery = () => buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);

describe('siteView', () => {
  it('prints every page with its route and sections, the theme, the header and publishing', () => {
    const site = bakery();
    const answer = siteView(site, {
      budget: 8000,
      publish: {
        state: 'live',
        url: 'https://harbour.livesite.app',
        changes: 2,
        canPublish: true,
        canManage: false,
      },
    });
    if (!('text' in answer)) throw new Error('no text');
    const { text } = answer;
    expect(text).toMatch(/^site "/);
    expect(text).toContain('page 1 ');
    expect(text).toMatch(/ \/ ".+" \(home\)/);
    for (const s of sectionsOf(site, site.pages[0]!.id)) expect(text).toContain(s.id);
    expect(text).toContain('contrast: every pair passes');
    expect(text).toContain(
      'publishing: live at https://harbour.livesite.app, 2 changes not yet live; you may publish',
    );
    expect(text).toMatch(/^header \S+ header\./m);
    expect(text).toContain('section variants');
    // The item is a site: the view's own words never call it a design or a document (the Designs kind aside).
    expect(text.split('\n').slice(0, 5).join('\n')).not.toMatch(/design|document/i);
  });

  it('fits a small budget, saying how to read the rest', () => {
    const answer = siteView(bakery(), { budget: 300 });
    if (!('text' in answer)) throw new Error('no text');
    expect(estimateTokens(answer.text)).toBeLessThanOrEqual(340);
    expect(answer.text).toMatch(/more lines: read one page or section with ref/);
  });

  it('prints a page or a section with its node tree, and names a ref that is not there', () => {
    const site = bakery();
    const first = sectionsOf(site, site.pages[0]!.id)[0]!;
    const page = siteView(site, { budget: 8000, ref: '/' });
    if (!('text' in page)) throw new Error('no text');
    expect(page.text).toContain(first.root.id);
    const section = siteView(site, { budget: 8000, ref: first.id });
    if (!('text' in section)) throw new Error('no text');
    expect(section.text.split('\n')[1]).toMatch(new RegExp(`^  ${first.root.id} section`));
    expect(siteView(site, { budget: 8000, ref: '/nowhere' })).toEqual({ unknownRef: '/nowhere' });
  });

  it('says how to start a site on a tab with none', () => {
    expect(noSiteView([{ id: 'bakery', name: 'Harbour & Hearth' }])).toMatch(/"op": "start"/);
  });
});
