// What an agent's words, links, props and names are read as (docs/specs/024-agents/site-for-agents.md "Content",
// "Props", "Naming"): each value checked, and a refusal that names the field and what it takes.
import { describe, expect, it } from 'vitest';
import { SITE_FOOTER, SITE_HEADER, SITE_LIMITS, type Site } from '@livesites/design/site';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { contentOf, linkOf, propsOf } from './content';
import { nodeOf, pageOf, sectionOf, type Added } from './refs';
import { SiteRefused } from './refused';
import { parseSiteRequest } from './parse';
import { siteChecks } from './checks';

const site = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);
const none: Added = { page: null, section: null };

/** What a reader refuses with: its code and words. */
function refusal(read: () => unknown) {
  try {
    read();
  } catch (err) {
    if (err instanceof SiteRefused) return { code: err.code, message: err.message };
    throw err;
  }
  throw new Error('not refused');
}

describe('contentOf', () => {
  it('reads every kind of words and keeps a picture, a button, an item and a field', () => {
    const content = contentOf(
      site,
      {
        eyebrow: 'Since 1994',
        heading: 'Baked before dawn',
        body: 'Bread.',
        note: 'Open daily',
        brand: 'Harbour',
        image: { src: 'https://example.com/loaf.jpg', alt: 'A loaf' },
        buttons: [{ text: 'Menu', page: '/menu' }, { text: 'Call', url: '/contact' }, {}],
        items: [
          {
            title: 'Rye',
            text: 'Dark.',
            meta: '£4',
            image: { src: 'https://example.com/rye.jpg' },
            icon: 'wheat',
            points: ['Slow', null],
            button: { text: 'Order', email: 'hi@example.com' },
          },
          {},
        ],
        fields: [{ title: 'Name', meta: 'text' }, {}],
      },
      none,
    );
    expect(content.heading).toBe('Baked before dawn');
    expect(content.image).toEqual({ src: 'https://example.com/loaf.jpg', alt: 'A loaf' });
    expect(content.buttons).toHaveLength(3);
    expect(content.buttons![0]!.link).toMatchObject({ kind: 'page' });
    expect(content.buttons![2]).toEqual({ text: '' });
    expect(content.items![0]).toMatchObject({
      title: 'Rye',
      icon: 'wheat',
      points: ['Slow', ''],
      button: { text: 'Order', link: { kind: 'email', email: 'hi@example.com' } },
    });
    expect(content.items![1]).toEqual({});
    expect(content.fields).toEqual([{ title: 'Name', meta: 'text' }, {}]);
  });

  it('reads a point that links (a footer column’s line) with its link at its place', () => {
    const content = contentOf(
      site,
      {
        items: [
          {
            title: 'Follow',
            points: [{ text: 'Instagram', url: 'https://instagram.com/harbour' }, 'Newsletter'],
          },
          { points: ['Plain'] },
        ],
      },
      none,
    );
    expect(content.items![0]).toEqual({
      title: 'Follow',
      points: ['Instagram', 'Newsletter'],
      pointLinks: [{ kind: 'url', url: 'https://instagram.com/harbour' }, null],
    });
    expect(content.items![1]).toEqual({ points: ['Plain'] });
  });

  it('leaves out what is not given, null included, and a picture with no address', () => {
    expect(contentOf(site, { heading: null, image: null, buttons: null }, none)).toEqual({});
    expect(contentOf(site, { image: { src: '', alt: '' } }, none)).toEqual({ image: {} });
  });

  it('refuses content that is not an object, or names a key it has no place for', () => {
    expect(refusal(() => contentOf(site, 'hello', none)).code).toBe('invalid_change');
    expect(refusal(() => contentOf(site, [], none)).code).toBe('invalid_change');
    expect(refusal(() => contentOf(site, { title: 'x', size: 1 }, none)).message).toMatch(
      /not title, size\.$/,
    );
  });

  it('refuses words that are not words, or are too long, naming the field', () => {
    expect(refusal(() => contentOf(site, { heading: 5 }, none))).toEqual({
      code: 'invalid_change',
      message: 'content.heading is words (a string).',
    });
    expect(refusal(() => contentOf(site, { heading: 'x'.repeat(301) }, none)).code).toBe(
      'too_long',
    );
    expect(
      refusal(() => contentOf(site, { body: 'x'.repeat(SITE_LIMITS.textLength + 1) }, none)).code,
    ).toBe('too_long');
    expect(contentOf(site, { note: 'x'.repeat(SITE_LIMITS.textLength) }, none).note).toHaveLength(
      SITE_LIMITS.textLength,
    );
  });

  it('refuses a picture that is not { src, alt } or whose address is not safe', () => {
    expect(refusal(() => contentOf(site, { image: 'loaf.jpg' }, none)).code).toBe('invalid_change');
    expect(
      refusal(() => contentOf(site, { image: { src: 'javascript:alert(1)' } }, none)).message,
    ).toBe('content.image.src is an https address of a picture.');
    expect(refusal(() => contentOf(site, { image: { alt: 'x'.repeat(301) } }, none)).code).toBe(
      'too_long',
    );
  });

  it('keeps a built-in picture named by its id, and a gallery picture address, refusing an unknown id', () => {
    expect(
      contentOf(site, { image: { src: '/api/images/img1?d=site1', art: 'peaks' } }, none),
    ).toEqual({ image: { src: '/api/images/img1?d=site1', art: 'peaks' } });
    expect(refusal(() => contentOf(site, { image: { art: 'meadow' } }, none)).message).toMatch(
      /^content\.image\.art is a built-in picture: arches, /,
    );
  });

  it('keeps a built-in logo mark named by its id, refusing an unknown one', () => {
    expect(contentOf(site, { image: { mark: 'orbit' } }, none)).toEqual({
      image: { mark: 'orbit' },
    });
    expect(contentOf(site, { image: { mark: null } }, none)).toEqual({ image: {} });
    expect(refusal(() => contentOf(site, { image: { mark: 'swoosh' } }, none)).message).toMatch(
      /^content\.image\.mark is a built-in logo mark: orbit, /,
    );
  });

  it('refuses a list that is not a list or is too long, and an entry that is not an object', () => {
    expect(refusal(() => contentOf(site, { buttons: 'Menu' }, none)).code).toBe('invalid_change');
    expect(
      refusal(() => contentOf(site, { buttons: Array.from({ length: 5 }, () => ({})) }, none)).code,
    ).toBe('limit');
    expect(
      refusal(() => contentOf(site, { items: Array.from({ length: 25 }, () => ({})) }, none)).code,
    ).toBe('limit');
    expect(refusal(() => contentOf(site, { buttons: ['Menu'] }, none)).message).toBe(
      'content.buttons[0] is { text, page | url | email }.',
    );
    expect(refusal(() => contentOf(site, { items: ['Rye'] }, none)).message).toMatch(
      /^content\.items\[0\] is \{ title/,
    );
    expect(refusal(() => contentOf(site, { fields: ['Name'] }, none)).message).toBe(
      'content.fields[0] is { title, meta }.',
    );
    expect(
      refusal(() =>
        contentOf(site, { items: [{ points: Array.from({ length: 13 }, () => 'x') }] }, none),
      ).code,
    ).toBe('limit');
    expect(refusal(() => contentOf(site, { buttons: [{ text: 5 }] }, none)).code).toBe(
      'invalid_change',
    );
  });
});

describe('linkOf', () => {
  it('names a page, a url, an email or a section, or the model’s own shape', () => {
    const page = site.pages[1]!;
    const section = site.sections[0]!;
    expect(linkOf(site, { page: page.route }, 'link', none)).toEqual({
      kind: 'page',
      pageId: page.id,
    });
    expect(linkOf(site, { kind: 'page', pageId: page.id }, 'link', none)).toEqual({
      kind: 'page',
      pageId: page.id,
    });
    expect(linkOf(site, { url: ' https://example.com ' }, 'link', none)).toEqual({
      kind: 'url',
      url: 'https://example.com',
    });
    expect(linkOf(site, { url: '#menu' }, 'link', none)).toEqual({ kind: 'url', url: '#menu' });
    expect(linkOf(site, { email: ' hi@example.com ' }, 'link', none)).toEqual({
      kind: 'email',
      email: 'hi@example.com',
    });
    expect(linkOf(site, { section: section.id }, 'link', none)).toEqual({
      kind: 'section',
      sectionId: section.id,
    });
    expect(linkOf(site, { sectionId: section.id }, 'link', none)).toEqual({
      kind: 'section',
      sectionId: section.id,
    });
  });

  it('refuses a link that is not an object, has no way to say where, or says it badly', () => {
    expect(refusal(() => linkOf(site, 'x', 'link', none)).code).toBe('invalid_change');
    expect(refusal(() => linkOf(site, {}, 'link', none)).message).toBe(
      'link is { page }, { url }, { email } or { section }.',
    );
    expect(refusal(() => linkOf(site, { url: 'ftp://x' }, 'link', none)).message).toMatch(
      /\.url is an http/,
    );
    expect(refusal(() => linkOf(site, { url: `/${'a'.repeat(2000)}` }, 'link', none)).code).toBe(
      'invalid_change',
    );
    expect(refusal(() => linkOf(site, { email: 'nope' }, 'link', none)).message).toBe(
      'link.email is an email address.',
    );
    expect(refusal(() => linkOf(site, { page: '/nowhere' }, 'link', none)).code).toBe(
      'page_unknown',
    );
    expect(refusal(() => linkOf(site, { section: 'nowhere' }, 'link', none)).code).toBe(
      'section_unknown',
    );
  });
});

describe('propsOf', () => {
  it('reads each prop through the model’s reader, null clearing one', () => {
    const patch = propsOf(
      site,
      {
        text: 'Hello',
        columns: 3,
        hidden: true,
        textStyle: 'h2',
        src: 'https://example.com/a.jpg',
        link: { url: '/menu' },
        grow: null,
      },
      none,
    );
    expect(patch).toMatchObject({
      text: 'Hello',
      columns: 3,
      hidden: true,
      textStyle: 'h2',
      src: 'https://example.com/a.jpg',
      link: { kind: 'url', url: '/menu' },
    });
    expect('grow' in patch && patch.grow).toBeUndefined();
    expect(propsOf(site, { src: '' }, none)).toEqual({ src: '' });
    expect(propsOf(site, { opacity: 50, bgOpacity: null }, none)).toEqual({
      opacity: 50,
      bgOpacity: undefined,
    });
    expect(propsOf(site, { background: { token: 'accent' } }, none)).toEqual({
      background: { token: 'accent' },
    });
  });

  it('refuses props that are not an object or have nothing in them', () => {
    for (const bad of [undefined, 'text', [], {}])
      expect(refusal(() => propsOf(site, bad, none)).code).toBe('invalid_change');
  });

  it('refuses a prop it has no name for, listing the props', () => {
    expect(refusal(() => propsOf(site, { colour: 'red' }, none)).message).toMatch(
      /^A node has no prop "colour"\. Props: direction, columns/,
    );
  });

  it('refuses words too long, a picture address that is unsafe, and a value its reader drops', () => {
    expect(
      refusal(() => propsOf(site, { text: 'x'.repeat(SITE_LIMITS.textLength + 1) }, none)).code,
    ).toBe('too_long');
    expect(refusal(() => propsOf(site, { src: 'javascript:alert(1)' }, none))).toEqual({
      code: 'prop_invalid',
      message:
        'src takes an https address of a picture, or a gallery picture /api/images/<id>?d=<site>.',
    });
    expect(refusal(() => propsOf(site, { src: 5 }, none)).code).toBe('prop_invalid');
    expect(refusal(() => propsOf(site, { columns: 9 }, none)).message).toBe(
      'columns takes a whole number 1 to 6.',
    );
    expect(refusal(() => propsOf(site, { direction: 'diagonal' }, none)).code).toBe('prop_invalid');
    expect(refusal(() => propsOf(site, { hidden: 'yes' }, none)).code).toBe('prop_invalid');
    expect(refusal(() => propsOf(site, { opacity: 140 }, none)).message).toMatch(
      /^opacity takes a whole per cent, 0 to 100/,
    );
    expect(refusal(() => propsOf(site, { bgOpacity: 'half' }, none)).code).toBe('prop_invalid');
    expect(refusal(() => propsOf(site, { link: { page: '/nowhere' } }, none)).code).toBe(
      'page_unknown',
    );
  });
});

describe('naming a page, a section or a node', () => {
  const pages = (n: number): Site => ({
    ...site,
    pages: Array.from({ length: n }, (_, i) => ({
      ...site.pages[0]!,
      id: `p${i}`,
      route: `/r${i}`,
      title: `T${i}`,
    })),
  });

  it('finds a page by id, route, place or title, and @new by the one just added', () => {
    const [home, second] = site.pages as [Site['pages'][number], Site['pages'][number]];
    expect(pageOf(site, home.id, none)).toBe(home);
    expect(pageOf(site, second.route, none)).toBe(second);
    expect(pageOf(site, 2, none)).toBe(second);
    expect(pageOf(site, ` ${second.title.toUpperCase()} `, none)).toBe(second);
    expect(pageOf(site, '@new', { page: second.id, section: null })).toBe(second);
  });

  it('refuses a page it cannot find, naming up to twelve, and @new with none added', () => {
    expect(refusal(() => pageOf(site, undefined, none)).code).toBe('invalid_change');
    expect(refusal(() => pageOf(site, '', none)).code).toBe('invalid_change');
    expect(refusal(() => pageOf(site, '@new', none))).toEqual({
      code: 'page_unknown',
      message: 'No page was added before this change.',
    });
    const long = refusal(() => pageOf(pages(14), 'nope', none));
    expect(long.message).toMatch(/12 \/r11 "T11" \(p11\), and 2 more\.$/);
    expect(refusal(() => pageOf(pages(3), 'nope', none)).message).not.toMatch(/more/);
  });

  it('finds a section by id, header, footer or @new', () => {
    const header = site.sections.find((s) => s.pageId === SITE_HEADER)!;
    const footer = site.sections.find((s) => s.pageId === SITE_FOOTER)!;
    expect(sectionOf(site, header.id, none)).toBe(header);
    expect(sectionOf(site, ' Header ', none)).toBe(header);
    expect(sectionOf(site, 'footer', none)).toBe(footer);
    expect(sectionOf(site, '@new', { page: null, section: footer.id })).toBe(footer);
  });

  it('refuses a section it cannot find, listing sixteen with each one’s place', () => {
    expect(refusal(() => sectionOf(site, undefined, none)).code).toBe('invalid_change');
    expect(refusal(() => sectionOf(site, '@new', none))).toEqual({
      code: 'section_unknown',
      message: 'No section was added before this change.',
    });
    const some = refusal(() => sectionOf(site, 'nope', none)).message;
    expect(some).toMatch(/Sections: \S+ \S+ on (header|\/)/);
    expect(some).toMatch(/and \d+ more \(read the site view\)\.$/);
    const orphaned: Site = {
      ...site,
      sections: site.sections.slice(0, 3).map((s, i) => (i === 0 ? { ...s, pageId: 'gone' } : s)),
    };
    expect(refusal(() => sectionOf(orphaned, 'nope', none)).message).toContain(' on ?');
    const kinds: Site = {
      ...site,
      sections: site.sections.slice(0, 2).map((s, i) => {
        const { variant: _variant, ...rest } = s;
        return i === 0 ? { ...rest, pageId: SITE_FOOTER } : rest;
      }),
    };
    expect(refusal(() => sectionOf(kinds, 'nope', none)).message).toMatch(/ on footer/);
  });

  it('finds a node in a section by id, and refuses one that is not there', () => {
    const section = site.sections.find((s) => s.pageId !== SITE_HEADER)!;
    expect(nodeOf(site, section, ` ${section.root.id} `)).toBe(section.root);
    expect(refusal(() => nodeOf(site, section, 'nope')).message).toMatch(
      /^No node "nope" in section/,
    );
    expect(refusal(() => nodeOf(site, section, undefined)).message).toMatch(
      /^No node "" in section/,
    );
  });
});

describe('parseSiteRequest', () => {
  it('reads { changes } of 1 to 50 changes, each an object with a known op', () => {
    const changes = [{ op: 'theme', shape: 'round' }];
    expect(parseSiteRequest({ changes })).toEqual({ changes });
    for (const body of [null, 'x', [], {}, { changes: 'x' }])
      expect(parseSiteRequest(body)).toMatchObject({ refusal: { code: 'invalid_request' } });
    expect(
      parseSiteRequest({ changes: Array.from({ length: 51 }, () => changes[0]) }),
    ).toMatchObject({
      refusal: { code: 'invalid_request' },
    });
    expect(parseSiteRequest({ changes: [changes[0], 'x'] })).toMatchObject({
      refusal: { code: 'invalid_change', change: 1 },
    });
  });
});

describe('siteChecks', () => {
  it('names a page whose route breaks a rule', () => {
    const bad: Site = {
      ...site,
      pages: site.pages.map((p, i) => (i === 1 ? { ...p, route: '/Bad Route' } : p)),
    };
    expect(siteChecks(bad).some((c) => c.startsWith('route /Bad Route:'))).toBe(true);
    // Nothing the call left as it was is checked for sample text.
    expect(siteChecks(site, site)).toEqual([]);
  });
});
