import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES } from '@livesites/templates/site';
import { itemNameAfterStart, makeStartSite, pageCount, siteNameFrom } from './start-site';

describe('Start a Site choices', () => {
  it('names a blank site from the item, unless it is still untitled', () => {
    expect(siteNameFrom('Harbour Bakery')).toBe('Harbour Bakery');
    expect(siteNameFrom('Untitled site')).toBe('Untitled Site');
    expect(siteNameFrom('  ')).toBe('Untitled Site');
    expect(siteNameFrom(undefined)).toBe('Untitled Site');
  });

  it('makes the chosen template, fresh each time', () => {
    const t = SITE_TEMPLATES[1]!;
    const a = makeStartSite('template', t.id, 'Mine');
    const b = makeStartSite('template', t.id, 'Mine');
    expect(a.settings).toMatchObject({ name: t.name, template: t.id });
    expect(a.pages[0]!.id).not.toBe(b.pages[0]!.id);
  });

  it('makes a blank site named for the item, and for an unknown template', () => {
    expect(makeStartSite('blank', SITE_TEMPLATES[0]!.id, 'Harbour').settings.name).toBe('Harbour');
    expect(makeStartSite('template', 'nope', 'Harbour').pages).toHaveLength(1);
  });

  it('counts pages in words', () => {
    expect(pageCount({ pages: [{}] as never })).toBe('1 page');
    expect(pageCount({ pages: [{}, {}] as never })).toBe('2 pages');
  });
});

// The Publish sheet read "Publish Untitled site" for a site made from Harbour & Hearth.
describe('itemNameAfterStart', () => {
  const template = SITE_TEMPLATES[0]!;
  const made = makeStartSite('template', template.id, 'Untitled site');

  it('names a still-untitled item after its template site', () => {
    expect(itemNameAfterStart('Untitled site', made)).toBe(made.settings.name);
    expect(itemNameAfterStart(undefined, made)).toBe(made.settings.name);
  });

  it('keeps a name someone gave the item', () => {
    expect(itemNameAfterStart('Our Bakery', made)).toBeNull();
  });

  it('leaves the item untitled when the site has no name of its own', () => {
    expect(
      itemNameAfterStart('Untitled site', makeStartSite('blank', null, 'Untitled site')),
    ).toBeNull();
  });
});
