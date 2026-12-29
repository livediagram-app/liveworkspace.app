// A Concept Graphic section (docs/specs/030-site/section-library.md "Concept graphics"): its rows read and bounded, its
// picture drawn by the canvas's own renderer in the theme, light and dark, with no style attribute, and its place kept
// while the drawer is not in.
import { afterEach, describe, expect, it } from 'vitest';
import {
  CONCEPT_GRAPHICS,
  conceptAlt,
  conceptPhoneSize,
  CONCEPT_PHONE_WIDTH,
  conceptGraphicOf,
  conceptHtml,
  defaultSiteTheme,
  parseConcept,
  parseSite,
  renderSitePage,
  setConceptDrawer,
  type Site,
  type SiteTheme,
} from './index';
import { drawConcept } from './concept-draw';

afterEach(() => setConceptDrawer(null));

function site(theme: SiteTheme = defaultSiteTheme(), variant = 'concept.pyramid'): Site {
  return {
    v: 1,
    settings: { name: 'Studio' },
    theme,
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [
      {
        id: 'sx',
        pageId: 'home',
        kind: 'concept',
        variant,
        concept: { rows: [{ label: 'Purpose' }, { label: 'Values' }, { label: 'Goals' }] },
        root: {
          id: 'r',
          type: 'section',
          props: {},
          children: [{ id: 'h', type: 'text', props: { text: 'How we work', textStyle: 'h2' } }],
        },
      },
    ],
  };
}

const decode = (html: string) =>
  [...html.matchAll(/src="data:image\/svg\+xml,([^"]+)"/g)].map((m) =>
    decodeURIComponent(m[1]!.replace(/&amp;/g, '&')),
  );

describe('Concept Graphic sections', () => {
  it('reads stored rows bounded as the canvas bounds them', () => {
    expect(parseConcept(null)).toBeUndefined();
    const parsed = parseConcept({
      label: '  The   hub ',
      rows: [
        { label: 'x'.repeat(90), note: 'n'.repeat(50) },
        'junk',
        { label: 'Two' },
        ...Array(12).fill({ label: 'R' }),
      ],
    })!;
    expect(parsed.label).toBe('The hub');
    expect(parsed.rows).toHaveLength(7);
    expect(parsed.rows[0]!.label).toHaveLength(60);
    expect(parsed.rows[0]!.note).toHaveLength(40);
    expect(parsed.rows[1]).toEqual({ label: 'Two' });
  });

  it('keeps its rows through a save and a load', () => {
    const back = parseSite(JSON.parse(JSON.stringify(site())), defaultSiteTheme())!;
    expect(back.sections[0]!.kind).toBe('concept');
    expect(back.sections[0]!.concept!.rows.map((r) => r.label)).toEqual([
      'Purpose',
      'Values',
      'Goals',
    ]);
  });

  it('draws its graphic after its words as a picture, its rows in its alt text, with no style attribute', () => {
    setConceptDrawer(drawConcept);
    const page = renderSitePage(site(), 'home');
    const section = page.html.slice(page.html.indexOf('<section'));
    expect(section.indexOf('How we work')).toBeLessThan(section.indexOf('<figure class="ls-gx'));
    expect(section).toContain('alt="Pyramid: Purpose, Values, Goals"');
    expect(section).toContain('width="640" height="480"');
    expect(section).not.toMatch(/style=/);
    const [svg] = decode(section);
    expect(svg).toContain('>Purpose<');
    // Filled in the theme's accent, and laid on the section's own ground (no paper of its own).
    expect(svg!.toLowerCase()).toContain(defaultSiteTheme().palette.accent.toLowerCase());
    expect(svg).not.toMatch(/^<svg[^>]*>\s*<rect/);
    expect(page.css).toContain('.ls-gx-pyramid{max-width:640px}');
  });

  it('draws a dark picture beside the light one where the theme has a dark palette, shown under its scope', () => {
    setConceptDrawer(drawConcept);
    const off = renderSitePage(site(), 'home');
    expect(off.html).not.toContain('ls-gx-d');
    const theme = { ...defaultSiteTheme(), darkMode: 'system' as const };
    const page = renderSitePage(site(theme), 'home');
    expect(page.html).toMatch(/<img[^>]*alt=""[^>]*aria-hidden="true"[^>]*class="ls-gx-d ls-gx-w"/);
    // Light and dark, each at its own size and a phone's.
    expect(decode(page.html)).toHaveLength(4);
    expect(page.css).toContain(
      '@media (prefers-color-scheme: dark){html .ls-site .ls-gx .ls-gx-d.ls-gx-w{display:block}}',
    );
  });

  it('draws it again at a phone’s width, its words at their own size, shown by the Phone container query', () => {
    setConceptDrawer(drawConcept);
    const page = renderSitePage(site(), 'home');
    const pyramid = conceptGraphicOf('concept.pyramid');
    const phone = conceptPhoneSize(pyramid);
    expect(phone).toEqual({ width: CONCEPT_PHONE_WIDTH, height: 255 });
    expect(page.html).toContain(
      `width="${phone.width}" height="${phone.height}" alt="" aria-hidden="true" class="ls-gx-l ls-gx-n"`,
    );
    expect(page.css).toContain(
      '@container ls-page (max-width: 639px){.ls-site .ls-gx .ls-gx-l.ls-gx-w{display:none}.ls-site .ls-gx .ls-gx-l.ls-gx-n{display:block}}',
    );
    // A strip keeps a width its stages fit and swipes sideways.
    const chevrons = conceptGraphicOf('concept.chevrons');
    expect(conceptPhoneSize(chevrons).width).toBeGreaterThan(CONCEPT_PHONE_WIDTH);
    const strip = conceptHtml(
      { variant: 'concept.chevrons' },
      { light: defaultSiteTheme().palette, dark: null },
    );
    expect(strip).toMatch(/<div class="ls-gx-swipe"><img[^>]*class="ls-gx-l ls-gx-n"/);
  });

  it('keeps the picture’s room at its shape until a drawer is in', () => {
    const html = conceptHtml(
      { variant: 'concept.chevrons' },
      { light: defaultSiteTheme().palette, dark: null },
    );
    expect(html).toContain('ls-gx-wait');
    expect(html).not.toContain('<img');
    expect(renderSitePage(site(), 'home').css).toContain(
      '.ls-gx-chevrons .ls-gx-room{aspect-ratio:1120/220}',
    );
  });

  it('only carries its rules on a page that shows one', () => {
    const plain = { ...site(), sections: [] };
    expect(renderSitePage(plain, 'home').css).not.toContain('.ls-gx');
  });

  it('draws every graphic, from its sample rows when it has none', () => {
    for (const g of CONCEPT_GRAPHICS) {
      const svg = drawConcept({
        graphic: g,
        concept: g.sample,
        palette: defaultSiteTheme().palette,
        size: { width: g.width, height: g.height },
      });
      expect(svg, g.id).toContain(`>${g.sample.rows[0]!.label}<`);
    }
    expect(conceptGraphicOf('concept.nope').id).toBe('concept.layer-stack');
  });

  it('names a centre and notes in its alt text where the graphic draws them', () => {
    const hub = conceptGraphicOf('concept.hub');
    expect(conceptAlt(hub, { label: 'You', rows: [{ label: 'Design' }] })).toBe(
      'Hub and Spoke around You: Design',
    );
    const funnel = conceptGraphicOf('concept.funnel');
    expect(conceptAlt(funnel, { rows: [{ label: 'Visitors', note: '120' }] })).toBe(
      'Funnel: Visitors (120)',
    );
  });
});
