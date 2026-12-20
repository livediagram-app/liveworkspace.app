import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES, extractContent } from '../index';
import { SITE_HEADER } from '@livesite/design/site';
import {
  contentOf,
  describeSiteSystem,
  mergeContent,
  parseDescribedSite,
  siteFromDescription,
} from './describe-site';

const bakery = SITE_TEMPLATES.find((t) => t.id === 'bakery')!;
const home = bakery.pages[0]!;

const reply = (o: unknown) => JSON.stringify(o);

describe('Describe It: reading the reply', () => {
  it('names every template, theme and variant it may use', () => {
    const system = describeSiteSystem();
    for (const t of SITE_TEMPLATES) expect(system).toContain(`- ${t.id}:`);
    expect(system).toContain(home.sections[0]!.variant);
  });

  it('reads a reply in a fenced block or with words around it', () => {
    const body = reply({ template: 'bakery', theme: 'soft', pages: [] });
    expect(parseDescribedSite('```json\n' + body + '\n```')?.template).toBe('bakery');
    expect(parseDescribedSite(`Here it is: ${body} Enjoy.`)?.theme).toBe('soft');
  });

  it('refuses a reply with no known template, and drops an unknown theme and variant', () => {
    expect(parseDescribedSite('not json')).toBeNull();
    expect(parseDescribedSite(reply({ template: 'castle' }))).toBeNull();
    const d = parseDescribedSite(
      reply({
        template: 'bakery',
        theme: 'neon',
        pages: [
          {
            key: 'home',
            sections: [
              { variant: 'hero.nope' },
              { variant: home.sections[0]!.variant, content: { heading: 'Hi' } },
            ],
          },
        ],
      }),
    )!;
    expect(d.theme).toBeUndefined();
    expect(d.pages[0]!.sections).toHaveLength(1);
  });

  it('keeps only words from a section, never links or pictures', () => {
    const c = contentOf({
      heading: '  Bread  ',
      image: { src: 'https://evil.example/x.png' },
      buttons: [{ text: 'Order', link: { kind: 'url', url: 'javascript:alert(1)' } }],
      items: [{ title: 'Loaf', image: { src: 'x' } }, 'junk'],
    });
    expect(c).toEqual({
      heading: 'Bread',
      buttons: [{ text: 'Order' }],
      items: [{ title: 'Loaf' }],
    });
  });

  it('lays words over the template, keeping its links and pictures', () => {
    const base = home.sections[0]!.content;
    const merged = mergeContent(base, { heading: 'New', buttons: [{ text: 'Go' }] });
    expect(merged.heading).toBe('New');
    expect(merged.image).toEqual(base.image);
    expect(merged.buttons?.[0]).toEqual({ ...base.buttons?.[0], text: 'Go' });
  });
});

describe('Describe It: the site it makes', () => {
  it('makes the named template with the new words, name and theme', () => {
    const site = siteFromDescription(
      reply({
        template: 'bakery',
        theme: 'night',
        name: 'Crumb',
        pages: [
          {
            key: 'home',
            title: 'Welcome',
            sections: [{ variant: home.sections[0]!.variant, content: { heading: 'Leeds bread' } }],
          },
        ],
      }),
      'saas',
    );
    expect(site.settings.name).toBe('Crumb');
    expect(site.theme.preset).toBe('night');
    expect(site.pages[0]!.title).toBe('Welcome');
    const first = site.sections.find((s) => s.pageId === site.pages[0]!.id)!;
    expect(extractContent(first.root).heading).toBe('Leeds bread');
    const header = site.sections.find((s) => s.pageId === SITE_HEADER)!;
    expect(extractContent(header.root).brand).toBe('Crumb');
    expect(site.pages).toHaveLength(bakery.pages.length);
  });

  it('falls back to the chosen template when the reply does not read', () => {
    const site = siteFromDescription('Sorry, I cannot help with that.', 'bakery');
    expect(site.settings.template).toBe('bakery');
    expect(site.settings.name).toBe(bakery.name);
  });
});
