// The site view (docs/specs/024-agents/site-for-agents.md "The site view"): what an agent reads a site as, within its
// budget, and one page or section in detail with the node ids set_node takes.
import { describe, expect, it } from 'vitest';
import {
  SITE_FOOTER,
  SITE_HEADER,
  sectionsOf,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import {
  SITE_TEMPLATES,
  buildSection,
  buildSiteFromTemplate,
  type SectionContent,
} from '@livesites/templates/site';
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
        url: 'https://harbour.livesites.app',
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
      'publishing: live at https://harbour.livesites.app, 2 changes not yet live; you may publish',
    );
    expect(text).toMatch(/^header \S+ header\./m);
    expect(text).toContain('section variants');
    // The item is a site: the view's own words never call it a site or a document (the Sites kind aside).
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
    const older = noSiteView([], 3);
    expect(older).toContain('still stores 3 drawn elements');
    expect(older).toContain('format "json"');
  });
});

const viewText = (site: Site, options: Parameters<typeof siteView>[1] = { budget: 8000 }) => {
  const answer = siteView(site, options);
  if (!('text' in answer)) throw new Error('no text');
  return answer.text;
};

const withPages = (
  site: Site,
  change: (p: Site['pages'][number], i: number) => Site['pages'][number],
) => ({
  ...site,
  pages: site.pages.map(change),
});

describe('siteView theme and head', () => {
  it('names a custom theme with its capitals, locks, unknown face and failing contrast', () => {
    const site = bakery();
    const { preset: _preset, ...theme } = site.theme;
    const custom: Site = {
      ...site,
      settings: { ...site.settings, name: '', language: 'en-GB' },
      theme: {
        ...theme,
        type: { ...theme.type, heading: 'no-such-face', headingUpper: true, posterHeadings: true },
        locks: ['muted'],
        palette: { ...theme.palette, muted: theme.palette.surface },
      },
    };
    const text = viewText(custom);
    expect(text).toMatch(/^site "Untitled Site": \d+ pages, \d+ sections, language en-GB/);
    expect(text).toContain('theme: custom; headings no-such-face');
    expect(text).toContain(' capitals, poster headings, body');
    expect(text).toContain('; locked muted');
    expect(text).toMatch(/contrast: .*\(needs [\d.]+:1\)/);
  });

  it('names the section and words a failing pair is drawn in, and says how to fix it', () => {
    const site = bakery();
    const hero = sectionsOf(site, site.pages[0]!.id)[0]!;
    const faint: Site = {
      ...site,
      sections: site.sections.map((s) =>
        s.id === hero.id
          ? { ...s, root: { ...s.root, props: { ...s.root.props, background: { token: 'text' } } } }
          : s,
      ),
    };
    const text = viewText(faint);
    expect(text).toMatch(/contrast: “[^”]+” in the Hero on Home is [\d.]+:1 \(needs [\d.]+:1\)/);
    expect(text).toContain(`section ${hero.id} node `);
    expect(text).toContain("change_site's theme fixContrast fixes what it can");
  });

  it('names the page transition and its speed, and none for a site without one', () => {
    const site = bakery();
    const { transition: _t, transitionSpeed: _s, ...still } = site.theme;
    expect(viewText({ ...site, theme: still })).toContain('; page transition none\n');
    const slow: Site = {
      ...site,
      theme: { ...still, transition: 'wipe', transitionSpeed: 'slow' },
    };
    expect(viewText(slow)).toContain('; page transition wipe slow');
  });

  it('says singular for one page and one section, and none for a missing header or footer', () => {
    const site = bakery();
    const page = site.pages[0]!;
    const one = sectionsOf(site, page.id)[0]!;
    const small: Site = { ...site, pages: [page], sections: [one] };
    const text = viewText(small);
    expect(text).toContain(': 1 page, 1 section');
    expect(text).toContain('header: none');
    expect(text).toContain('footer: none');
  });

  it('prints each way publishing can stand', () => {
    const site = bakery();
    const base = { state: 'draft', url: null, changes: null, canPublish: false, canManage: false };
    expect(viewText(site, { budget: 8000, publish: { off: 'publishing_off' } })).toContain(
      'publishing: not set up here',
    );
    expect(viewText(site, { budget: 8000, publish: { off: 'not_shown' } })).toContain(
      'publishing: shown to the site’s Editors and Participants',
    );
    expect(viewText(site, { budget: 8000, publish: base })).toContain(
      'publishing: draft; you may not publish',
    );
    expect(
      viewText(site, {
        budget: 8000,
        publish: { ...base, changes: 1, canPublish: true, canManage: true },
      }),
    ).toContain('publishing: draft, 1 change not yet live; you may publish and unpublish');
  });
});

describe('siteView pages and sections', () => {
  it('flags a page left out of the navigation, kept from search, or with a route problem', () => {
    const site = withPages(bakery(), (p, i) =>
      i === 1
        ? { ...p, nav: false, seo: { noIndex: true } }
        : i === 2
          ? { ...p, route: '/Bad Route' }
          : p,
    );
    const text = viewText(site);
    expect(text).toMatch(/\(nav off, noindex\)/);
    expect(text).toMatch(/\(route problem: /);
  });

  it('names the favicon and social pictures once there is one, and a page with its own', () => {
    const site = bakery();
    const { favicon: _f, socialImage: _s, ...settings } = site.settings;
    expect(viewText({ ...site, settings })).not.toContain('site pictures');
    const icon = { ...site, settings: { ...settings, favicon: '/api/images/i?d=s' } };
    expect(viewText(icon)).toContain(
      'site pictures: favicon /api/images/i?d=s, social picture none\n',
    );
    const social = { ...site, settings: { ...settings, socialImage: 'https://x.example/c.jpg' } };
    expect(viewText(social)).toContain(
      'site pictures: favicon automatic, social picture https://x.example/c.jpg\n',
    );
    const own = withPages(site, (p, i) =>
      i === 1 ? { ...p, seo: { image: '/api/images/o' } } : p,
    );
    expect(viewText(own)).toContain('(own social picture /api/images/o)');
  });

  it('names a section’s items, component, connection and overrides', () => {
    const site = bakery();
    const home = sectionsOf(site, site.pages[0]!.id);
    const [a, b, c] = home as [(typeof home)[number], (typeof home)[number], (typeof home)[number]];
    const phoneNode = (root: SiteNode): SiteNode => ({
      ...root,
      overrides: { phone: { textStyle: 'h3' } },
    });
    const edited: Site = {
      ...site,
      sections: site.sections.map((s) =>
        s.id === a.id
          ? { ...s, root: phoneNode(s.root) }
          : s.id === b.id
            ? { ...s, componentId: 'comp_1', variant: undefined }
            : s.id === c.id
              ? {
                  ...s,
                  source: {
                    app: 'livedocuments',
                    kind: 'articles',
                    itemId: 'doc_1',
                    name: 'Journal',
                    show: 'latest',
                    count: 3,
                    pages: [],
                  },
                }
              : s,
      ) as Site['sections'],
    };
    const text = viewText(edited);
    expect(text).toContain(`${a.id} ${a.variant}`);
    expect(text).toMatch(/overrides/);
    expect(text).toContain(`${b.id} ${b.kind}`);
    expect(text).toContain('component comp_1');
    expect(text).toContain('connected livedocuments "Journal" (doc_1)');
    expect(text).toMatch(/\d+ items/);
  });

  it('prints a Concept Graphic’s rows, its notes and centre where its graphic draws them, and its graphics', () => {
    const site = bakery();
    const page = site.pages[0]!.id;
    const add = (variant: string, id: string, concept?: Site['sections'][number]['concept']) => ({
      ...buildSection(variant),
      id,
      pageId: page,
      ...(concept ? { concept } : {}),
    });
    const funnel = add('concept.funnel', 'sf', {
      rows: [{ label: 'Visitors', note: '120' }, { label: 'Bookings' }],
    });
    const pyramid = add('concept.pyramid', 'sp', {
      rows: [{ label: 'Purpose', note: 'unseen' }],
      label: 'unseen',
    });
    const hub = { ...add('concept.hub', 'sh'), concept: undefined };
    const empty = add('concept.cycle', 'sc', { rows: [] });
    const text = viewText({ ...site, sections: [...site.sections, funnel, pyramid, hub, empty] });
    expect(text).toContain('rows "Visitors" (120), "Bookings"');
    expect(text).toContain('rows "Purpose"');
    expect(text).not.toContain('unseen');
    // A section with no rows of its own draws its graphic's sample, centre and all.
    expect(text).toMatch(/sh concept\.hub[^\n]*rows "Design"[^\n]*centre "You"/);
    expect(text).toMatch(/sc concept\.cycle[^\n]*rows none/);
    expect(text).toContain('concept layer-stack|pyramid|onion|funnel|chevrons|timeline|cycle|hub');
  });

  it('takes a section’s key text from its brand, else its first words, else none', () => {
    const site = bakery();
    const header = site.sections.find((s) => s.pageId === SITE_HEADER)!;
    expect(viewText(site)).toMatch(/^header \S+ header\.\S+ "/m);
    const bare = (text: string | undefined): Site => ({
      ...site,
      sections: site.sections.map((s) =>
        s.id === header.id
          ? {
              ...s,
              root: {
                ...s.root,
                children: [{ id: 'n_x', type: 'text', props: text ? { text } : {} }],
              },
            }
          : s,
      ),
    });
    expect(viewText(bare('First words here'))).toMatch(/^header \S+ \S+ "First words here"/m);
    expect(viewText(bare(undefined))).toMatch(/^header \S+ \S+, stays in view$/m);
  });

  it('prints a section’s own look, and a picture’s own choice in its section', () => {
    const site = bakery();
    const page = site.pages[0]!.id;
    const add = (variant: string, content: SectionContent) => ({
      ...buildSection(variant, content, { sample: false }),
      pageId: page,
    });
    const src = 'https://pictures.example/ferry.png';
    const work = add('work.showcase', {
      items: [{ title: 'Ferry', image: { src, show: 'fill', focus: 'left', shape: '1/1' } }],
      look: { pictures: { show: 'whole', shape: '4/3', size: 960 } },
    });
    const plain = add('work.grid', { items: [{ title: 'Ferry', image: { src } }] });
    const jobs = add('features.list', {
      items: [{ title: 'Designer', subtitle: 'Fernway', meta: '2018 to 2022' }],
      look: { details: 'column' },
    });
    const text = viewText({ ...site, sections: [...site.sections, work, plain, jobs] });
    expect(text).toContain(', pictures whole shape 4/3 size 960');
    expect(text).toMatch(new RegExp(`${plain.id} .*, pictures whole(?:,|$)`, 'm'));
    expect(text).toContain(', details column');
    const one = siteView(
      { ...site, sections: [...site.sections, work] },
      { budget: 8000, ref: work.id },
    );
    expect('text' in one && one.text).toMatch(/show fill.*shape 1\/1.*focus left/);
  });
});

describe('siteView refs', () => {
  it('reads the header, the footer, a page by place or title, and a section with every node line', () => {
    const site = bakery();
    const header = site.sections.find((s) => s.pageId === SITE_HEADER)!;
    const footer = site.sections.find((s) => s.pageId === SITE_FOOTER)!;
    expect(viewText(site, { budget: 8000, ref: 'Header' })).toContain(header.id);
    expect(viewText(site, { budget: 8000, ref: ' footer ' })).toContain(footer.id);
    const second = site.pages[1]!;
    expect(viewText(site, { budget: 8000, ref: '2' })).toContain(second.route);
    expect(viewText(site, { budget: 8000, ref: second.title.toUpperCase() })).toContain(
      second.route,
    );
    expect(siteView(site, { budget: 8000, ref: '99' })).toEqual({ unknownRef: '99' });
  });

  it('prints each node’s name, props and links, and its tablet and phone overrides', () => {
    const site = bakery();
    const section = sectionsOf(site, site.pages[0]!.id)[0]!;
    const link = (l: object): SiteNode => ({
      id: `n_${Object.keys(l)[0]}`,
      type: 'button',
      name: 'Go',
      props: { text: 'Go', link: l as never, hidden: true, columns: 2, variant: 'primary' },
      overrides: { tablet: { columns: 1 }, phone: { hidden: true } },
    });
    const links = [
      { kind: 'page', pageId: 'p1' },
      { kind: 'url', url: 'https://example.com' },
      { kind: 'email', email: 'a@b.co' },
      { kind: 'section', sectionId: 's1' },
    ];
    const edited: Site = {
      ...site,
      sections: site.sections.map((s) =>
        s.id === section.id ? { ...s, root: { ...s.root, children: links.map(link) } } : s,
      ),
    };
    const text = viewText(edited, { budget: 8000, ref: section.id });
    expect(text).toContain('link page p1');
    expect(text).toContain('link https://example.com');
    expect(text).toContain('link a@b.co');
    expect(text).toContain('link section s1');
    expect(text).toContain('"Go"');
    expect(text).toContain('hidden true');
    expect(text).toContain('tablet {"columns":1}');
    expect(text).toContain('phone {"hidden":true}');
  });

  it('cuts a page’s node lines to the budget, saying how to read one section', () => {
    const site = bakery();
    const text = viewText(site, { budget: 60, ref: '/' });
    expect(text).toMatch(/… \d+ more nodes: read one section with ref <section id>\./);
  });

  it('gives a connected file’s whole name in its section’s own view, cut in the whole one', () => {
    const site = bakery();
    const [s] = sectionsOf(site, site.pages[0]!.id);
    const name = `Journal ${'of the harbour '.repeat(12)}bakery`;
    const source = { app: 'livedocuments', kind: 'articles', itemId: 'doc_1', name };
    const edited = {
      ...site,
      sections: site.sections.map((x) => (x.id === s!.id ? { ...x, source } : x)),
    } as Site;
    expect(viewText(edited, { budget: 8000, ref: s!.id })).toContain(`"${name}" (doc_1)`);
    const whole = viewText(edited);
    expect(whole).not.toContain(name);
    expect(whole).toContain('connected livedocuments "Journal of the harbour');
  });

  it('says no text was shortened when only nodes were cut', () => {
    const site = bakery();
    const [s] = sectionsOf(site, site.pages[0]!.id);
    const children = Array.from({ length: 60 }, (_, i) => ({
      id: `n${i}`,
      type: 'stack',
      props: {},
    }));
    const edited = {
      ...site,
      sections: site.sections.map((x) =>
        x.id === s!.id ? { ...x, root: { ...x.root, children } } : x,
      ),
    } as unknown as Site;
    const text = viewText(edited, { budget: 200, ref: s!.id });
    expect(text).toMatch(new RegExp(`… \\d+ more nodes: read ref ${s!.id} with budget \\d+\\.$`));
    expect(text).not.toContain('shortened');
  });

  it('cuts long words in the key text and the page title', () => {
    const site = bakery();
    const long = 'word '.repeat(60);
    const text = viewText(
      withPages(site, (p, i) => (i === 0 ? { ...p, title: long } : p)),
      { budget: 8000 },
    );
    expect(text).toContain('…');
  });

  it('names a section’s video or embed, and never an embedded file’s link', () => {
    const site = bakery();
    const section = sectionsOf(site, site.pages[0]!.id)[0]!;
    const picture = (id: string, props: SiteNode['props']): SiteNode => ({
      id,
      type: 'image',
      props,
    });
    const children = [
      picture('m1', {
        media: 'video',
        video: { url: 'https://vimeo.com/76979871', title: 'Tour' },
      }),
      picture('m2', { media: 'video' }),
      picture('m3', { media: 'embed', embed: { kind: 'web', url: 'https://tablebell.example/' } }),
      picture('m4', {
        media: 'embed',
        embed: {
          kind: 'file',
          app: 'liveplanner',
          itemId: 'p1',
          code: 'SECRETCODE',
          title: 'Launch',
          tab: { id: 't', name: 'Board' },
        },
      }),
      picture('m5', { media: 'embed', embed: { kind: 'card', url: 'https://bank.example/' } }),
      picture('m6', { media: 'embed' }),
      picture('m7', {
        media: 'embed',
        embed: { kind: 'file', app: 'livedesign', itemId: 'd1', code: '', name: 'Home Page' },
      }),
    ];
    const text = viewText(
      {
        ...site,
        sections: site.sections.map((s) =>
          s.id === section.id ? { ...s, root: { ...s.root, children } } : s,
        ),
      },
      { budget: 8000, ref: section.id },
    );
    expect(text).toContain('video https://vimeo.com/76979871 "Tour"');
    expect(text).toContain('video, none yet');
    expect(text).toContain('embed https://tablebell.example/');
    expect(text).toContain('embed liveplanner p1 "Launch" tab "Board"');
    expect(text).toContain('link card https://bank.example/');
    expect(text).toContain('embed, none yet');
    expect(text).toContain('embed livedesign d1 "Home Page" (choose it again)');
    expect(text).not.toContain('SECRETCODE');
  });
});
