// add_section with its page left out (docs/specs/024-agents/site-for-agents.md "change_site"): the only page of a
// site of one, a refusal listing the pages of a site of several.
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { sectionsOf } from '@livesites/design/site';
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges } from './index';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const blankTab: Tab = { id: 't1', name: 'Harbour', elements: [] };
const START: SiteChange = { op: 'start', blank: true };

const run = (changes: unknown[]) => applySiteChanges(blankTab, changes as SiteChange[], { links });

describe('add_section without a page', () => {
  it.each([
    ['absent', {}],
    ['empty', { page: '' }],
    ['null', { page: null }],
  ])('lands on the only page when page is %s', (_what, named) => {
    const out = run([START, { op: 'add_section', variant: 'faq.list', ...named }]);
    if ('refusal' in out) throw new Error(out.refusal.message);
    const site = out.tab.site!;
    expect(sectionsOf(site, site.pages[0]!.id).at(-1)!.variant).toBe('faq.list');
    expect(out.lines.at(-1)).toMatch(/ faq\.list on \/$/);
  });

  it('places it among the only page’s sections with at', () => {
    const out = run([START, { op: 'add_section', variant: 'faq.list', at: 1 }]);
    if ('refusal' in out) throw new Error(out.refusal.message);
    const site = out.tab.site!;
    expect(sectionsOf(site, site.pages[0]!.id)[0]!.variant).toBe('faq.list');
  });

  it('is refused on a site of several pages, listing them', () => {
    const out = run([
      START,
      { op: 'add_page', title: 'Menu' },
      { op: 'add_section', variant: 'faq.list' },
    ]);
    if (!('refusal' in out)) throw new Error('not refused');
    expect(out.refusal).toMatchObject({ code: 'invalid_change', change: 2 });
    expect(out.refusal.message).toMatch(
      /^Name the page: its id, route, place or title\. Pages: 1 \/ "Home" \(.+\), 2 \/menu "Menu" \(.+\)\.$/,
    );
  });

  it('still takes the page named on a site of several', () => {
    const out = run([
      START,
      { op: 'add_page', title: 'Menu' },
      { op: 'add_section', page: '/menu', variant: 'faq.list' },
    ]);
    expect('refusal' in out).toBe(false);
  });

  it('needs no page for a header or footer on a site of several', () => {
    const out = run([
      START,
      { op: 'add_page', title: 'Menu' },
      { op: 'add_section', variant: 'footer.simple' },
    ]);
    expect('refusal' in out).toBe(false);
  });

  it('never guesses a page for another change', () => {
    const out = run([START, { op: 'duplicate_page' }]);
    if (!('refusal' in out)) throw new Error('not refused');
    expect(out.refusal.message).toMatch(/^Name the page: .* Pages: 1 \/ "Home"/);
  });
});
