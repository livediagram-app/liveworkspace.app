import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES, extractContent, pageLink } from '../index';
import { SITE_FOOTER, SITE_HEADER, type Site, type SiteNode } from '@livesites/design/site';
import {
  CONTACT_PLACEHOLDERS,
  contentOf,
  describeSiteSystem,
  describedTemplate,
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

  it('never offers or keeps testimonials, logos or stats: their words would be made up', () => {
    const proof = SITE_TEMPLATES.flatMap((t) => t.pages.flatMap((p) => p.sections))
      .map((s) => s.variant)
      .filter((v) => /^(testimonials|logos|stats)\./.test(v));
    expect(proof.length).toBeGreaterThan(0);
    const system = describeSiteSystem();
    for (const v of proof) expect(system).not.toContain(v);
    expect(system).toContain('Your opening hours');
    const read = parseDescribedSite(
      reply({
        template: 'bakery',
        pages: [
          {
            key: home.key,
            sections: [
              {
                variant: proof[0],
                content: { heading: 'Loved by all', items: [{ text: 'Best ever' }] },
              },
              { variant: home.sections[0]!.variant, content: { heading: 'Fresh bread' } },
            ],
          },
        ],
      }),
    );
    expect(read?.pages[0]?.sections.map((s) => s.variant)).toEqual([home.sections[0]!.variant]);
  });

  it('reads a reply in a fenced block or with words around it', () => {
    const body = reply({ template: 'bakery', theme: 'soft', pages: [] });
    expect(parseDescribedSite('```json\n' + body + '\n```')?.template).toBe('bakery');
    expect(parseDescribedSite(`Here it is: ${body} Enjoy.`)?.theme).toBe('soft');
  });

  it('reads the first fenced block, with or without its json label', () => {
    const body = reply({ template: 'bakery', theme: 'soft', pages: [] });
    expect(parseDescribedSite('```JSON \t\n' + body + '```')?.template).toBe('bakery');
    expect(parseDescribedSite('Here:\n```' + body + '```\nand ```{"x":1}```')?.template).toBe(
      'bakery',
    );
    expect(parseDescribedSite('```json\n' + body)?.template).toBe('bakery');
    expect(parseDescribedSite('```json```')).toBeNull();
  });

  it('stays linear on an unclosed fence of spaces', () => {
    const replyText = '```' + '\t'.repeat(50_000);
    let parsed: unknown;
    expect(cpuMsOf(() => (parsed = parseDescribedSite(replyText)))).toBeLessThan(cpuBudgetMs(50));
    expect(parsed).toBeNull();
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
  const NOW = new Date('2027-03-01T12:00:00Z');
  const variants = (key: string) =>
    bakery.pages.find((p) => p.key === key)!.sections.map((s) => s.variant);

  /** Every word a visitor or a search engine reads, with where it sits. */
  function visible(site: Site): string[] {
    const out: string[] = [site.settings.name, site.settings.description ?? ''];
    for (const p of site.pages) out.push(p.title, p.route, p.seo?.description ?? '');
    const walk = (n: SiteNode) => {
      for (const k of ['text', 'alt', 'placeholder'] as const) {
        const v = (n.props as Record<string, unknown>)[k];
        if (typeof v === 'string') out.push(v);
      }
      const link = n.props.link;
      if (link?.kind === 'email') out.push(link.email);
      if (link?.kind === 'url') out.push(link.url);
      for (const c of n.children ?? []) walk(c);
    };
    for (const s of site.sections) walk(s.root);
    return out.filter(Boolean);
  }

  /** Words only the bakery uses: none may reach a site about something else. */
  const BAKERY =
    /harbour|hearth|whitstable|sourdough|bakehouse|\bbak(e|ed|ing|ery)\b|loaf|bread|croissant|cardamom|focaccia|01632|ct5|menu|journal/i;

  // A model's whole reply for a bike repair shop, written as the prompt asks.
  const bikeShop = {
    template: 'bakery',
    theme: 'night',
    name: 'Spoke & Chain',
    description: 'Bike repairs and servicing in Leeds, booked online.',
    header: { buttons: [{ text: 'Book a Repair' }] },
    footer: {
      body: 'Bike repairs and servicing in Leeds.',
      items: [
        { title: 'Find Us', text: 'Your street address\nLeeds' },
        { title: 'Open', text: 'Monday to Saturday\n9am to 6pm' },
        { title: 'Get in Touch', text: 'hello@spokeandchain.co.uk\n0113 496 0999' },
      ],
    },
    pages: [
      {
        key: 'home',
        title: 'Home',
        description: 'Bike repairs and servicing in Leeds.',
        sections: [
          {
            variant: variants('home')[0],
            content: {
              eyebrow: 'Bike repairs, Leeds',
              heading: 'Back on the road by Friday.',
              body: 'Punctures, brakes, gears and full services.',
              alt: 'A road bike on a workshop stand',
              buttons: [{ text: 'Book a Repair' }, { text: 'See Our Services' }],
            },
          },
          {
            variant: variants('home')[2],
            content: {
              heading: 'In the workshop',
              items: [
                { title: 'Wheel truing', alt: 'A wheel in a truing stand' },
                { title: 'Brake bleed', alt: 'Hydraulic brakes being bled' },
              ],
            },
          },
        ],
      },
      {
        key: 'order',
        title: 'Book a Repair',
        description: 'Book a repair or service online.',
        sections: [
          { variant: variants('order')[0], content: { heading: 'Book your bike in' } },
          {
            variant: 'contact.form',
            content: {
              heading: 'Tell us about your bike',
              fields: [
                { title: 'Your name', kind: 'text' },
                { title: 'What needs fixing?', kind: 'textarea' },
              ],
            },
          },
        ],
      },
      {
        key: 'visit',
        title: 'Find Us',
        sections: [{ variant: variants('visit')[0], content: { heading: 'Find the workshop' } }],
      },
    ],
  };

  it('writes the whole site for the business: pages, words, header, footer and search', () => {
    const site = siteFromDescription(reply(bikeShop), 'saas', { now: NOW });
    expect(site.settings.name).toBe('Spoke & Chain');
    expect(site.settings.description).toBe('Bike repairs and servicing in Leeds, booked online.');
    expect(site.theme.preset).toBe('night');
    expect(site.pages.map((p) => [p.title, p.route])).toEqual([
      ['Home', '/'],
      ['Book a Repair', '/book-a-repair'],
      ['Find Us', '/find-us'],
    ]);
    expect(site.pages[1]!.seo?.description).toBe('Book a repair or service online.');
    for (const s of visible(site)) expect(s).not.toMatch(BAKERY);

    const header = extractContent(site.sections.find((s) => s.pageId === SITE_HEADER)!.root);
    expect(header.brand).toBe('Spoke & Chain');
    // The Centred header draws no button; the content keeps it for a layout that does, on the page it named.
    const t = describedTemplate(parseDescribedSite(reply(bikeShop))!, bakery);
    expect(t.header.content.buttons).toEqual([{ text: 'Book a Repair', link: pageLink('order') }]);
    const footer = extractContent(site.sections.find((s) => s.pageId === SITE_FOOTER)!.root);
    expect(footer.note).toBe('\u00a9 2027 Spoke & Chain');
    expect(footer.body).toBe('Bike repairs and servicing in Leeds.');

    const hero = extractContent(site.sections.find((s) => s.pageId === site.pages[0]!.id)!.root);
    expect(hero.image?.alt).toBe('A road bike on a workshop stand');
    expect(hero.image?.art).toBe(home.sections[0]!.content.image?.art);
  });

  it('makes contact details placeholders unless the description gives them', () => {
    const words = visible(siteFromDescription(reply(bikeShop), 'saas')).join('\n');
    expect(words).not.toContain('spokeandchain');
    expect(words).not.toContain('0113 496 0999');
    expect(words).toContain(CONTACT_PLACEHOLDERS.email);
    expect(words).toContain(CONTACT_PLACEHOLDERS.phone);
    expect(words).not.toContain('openstreetmap.org/search');

    const given = visible(
      siteFromDescription(reply(bikeShop), 'saas', {
        description: 'A bike shop in Leeds. Email hello@spokeandchain.co.uk or call 0113 496 0999.',
      }),
    ).join('\n');
    expect(given).toContain('hello@spokeandchain.co.uk');
    expect(given).toContain('0113 496 0999');
    expect(given).not.toContain(CONTACT_PLACEHOLDERS.email);
  });

  it('gives a form its fields, the reply’s or the plain ones', () => {
    const site = siteFromDescription(reply(bikeShop), 'saas');
    const form = site.sections.find((s) => s.variant === 'contact.form')!;
    expect(extractContent(form.root).fields?.map((f) => [f.title, f.meta])).toEqual([
      ['Your name', 'text'],
      ['What needs fixing?', 'textarea'],
    ]);
    const bare = structuredClone(bikeShop);
    bare.pages[1]!.sections[1]!.content = { heading: 'Tell us about your bike' };
    const plain = siteFromDescription(reply(bare), 'saas');
    const fields = extractContent(
      plain.sections.find((s) => s.variant === 'contact.form')!.root,
    ).fields;
    expect(fields?.map((f) => f.title)).toEqual(['Your name', 'Email', 'Message']);
  });

  it('never publishes the template’s business from a partial reply', () => {
    // A model that names the template and little else: one heading, no pages beyond home, no footer, no name.
    const site = siteFromDescription(
      reply({
        template: 'bakery',
        pages: [
          {
            key: 'home',
            sections: [{ variant: variants('home')[1], content: { heading: 'Bikes fixed fast' } }],
          },
          {
            key: 'menu',
            sections: [{ variant: variants('menu')[0], content: { heading: 'Services' } }],
          },
          { key: 'journal', title: 'News', sections: [] },
        ],
      }),
      'saas',
      { now: NOW },
    );
    expect(site.pages.map((p) => p.title)).toEqual(['Home']);
    expect(site.settings.name).toBe('Untitled Site');
    const words = visible(site);
    for (const s of words) expect(s).not.toMatch(BAKERY);
    expect(words).toContain('Bikes fixed fast');
    expect(words).toContain('\u00a9 2027 Untitled Site');
    // Every section on the site has words; none took the kind's sample.
    expect(words.join(' ')).not.toMatch(/fieldwork/i);
    const sections = site.sections.filter((s) => s.pageId === site.pages[0]!.id);
    expect(sections).toHaveLength(1);
  });

  it('opens a home page the reply left empty on the site’s name', () => {
    const site = siteFromDescription(
      reply({
        template: 'bakery',
        name: 'Spoke & Chain',
        description: 'Bike repairs in Leeds.',
        pages: [],
      }),
      'saas',
    );
    expect(site.pages).toHaveLength(1);
    const hero = extractContent(site.sections.find((s) => s.pageId === site.pages[0]!.id)!.root);
    expect(hero.heading).toBe('Spoke & Chain');
    expect(hero.body).toBe('Bike repairs in Leeds.');
    expect(hero.buttons).toBeUndefined();
  });

  it('clears the template’s own sentences and identity when a reply echoes them', () => {
    const hero = home.sections[0]!.content;
    const site = siteFromDescription(
      reply({
        template: 'bakery',
        name: 'Harbour & Hearth',
        pages: [
          {
            key: 'home',
            sections: [
              {
                variant: variants('home')[0],
                content: {
                  eyebrow: hero.eyebrow,
                  heading: 'Ride with Harbour & Hearth',
                  body: 'Find us at 22 Harbour Street or email hello@harbourandhearth.co.uk, 01632 960 418.',
                },
              },
            ],
          },
        ],
      }),
      'saas',
    );
    const words = visible(site);
    for (const s of words) expect(s).not.toMatch(BAKERY);
    expect(words).toContain('Ride with Untitled Site');
    expect(words).toContain(
      `Find us at ${CONTACT_PLACEHOLDERS.address} or email ${CONTACT_PLACEHOLDERS.email}, ${CONTACT_PLACEHOLDERS.phone}.`,
    );
  });

  it('writes nothing of any template into a site about something else', () => {
    for (const t of SITE_TEMPLATES) {
      const site = siteFromDescription(
        reply({
          template: t.id,
          name: 'Spoke & Chain',
          pages: t.pages.map((p) => ({
            key: p.key,
            title: `Bikes ${p.key}`,
            sections: p.sections.map((s) => ({
              variant: s.variant,
              content: { heading: 'Bikes' },
            })),
          })),
        }),
        'saas',
      );
      const own = new Set(
        [t.name, t.description, ...t.pages.flatMap((p) => [p.title, p.description ?? ''])].filter(
          (s) => s.split(' ').length >= 2,
        ),
      );
      for (const s of visible(site)) expect(own.has(s), `${t.id}: ${s}`).toBe(false);
      expect(visible(site).join(' ')).not.toContain(t.name);
    }
  });

  it('falls back to the chosen template when the reply does not read', () => {
    const site = siteFromDescription('Sorry, I cannot help with that.', 'bakery');
    expect(site.settings.template).toBe('bakery');
    expect(site.settings.name).toBe(bakery.name);
  });
});
