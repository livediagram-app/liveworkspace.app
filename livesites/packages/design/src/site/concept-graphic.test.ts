// A Concept Graphic section (docs/specs/030-site/section-library.md "Concept graphics"): its rows read and bounded, its
// picture drawn by the canvas's own renderer in the theme, light and dark, with no style attribute, and its place kept
// while the drawer is not in.
import { afterEach, describe, expect, it } from 'vitest';
import {
  CONCEPT_GRAPHICS,
  conceptAfterSwap,
  conceptAlt,
  conceptOf,
  detachComponent,
  duplicatePage,
  placeComponent,
  saveAsComponent,
  setSectionConcept,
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
import { drawConcept, pyramidBeside } from './concept-draw';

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

/** Each inline drawing in a page's HTML. */
const drawings = (html: string) => [...html.matchAll(/<svg\b[\s\S]*?<\/svg>/g)].map((m) => m[0]);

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

  it('draws its graphic inline after its words, its rows in its label, with no style attribute or element', () => {
    setConceptDrawer(drawConcept);
    const page = renderSitePage(site(), 'home');
    const section = page.html.slice(page.html.indexOf('<section'));
    expect(section.indexOf('How we work')).toBeLessThan(section.indexOf('<figure class="ls-gx'));
    expect(section).toMatch(
      /<svg class="ls-gx-l ls-gx-w" role="img" aria-label="Pyramid: Purpose, Values, Goals" xmlns="http:\/\/www.w3.org\/2000\/svg" width="648" height="488" viewBox="-4 -4 648 488">/,
    );
    const figure = section.slice(section.indexOf('<figure'));
    expect(figure).not.toMatch(/style=|<style|<img|data:image|\sid="|>\s+</);
    const [svg] = drawings(section);
    expect(svg).toContain('>Purpose<');
    // Filled in the theme's accent, and laid on the section's own ground (no paper of its own).
    expect(svg!.toLowerCase()).toContain(defaultSiteTheme().palette.accent.toLowerCase());
    expect(svg).not.toMatch(/^<svg[^>]*>\s*<rect/);
    expect(page.css).toContain('.ls-gx-pyramid{max-width:640px}');
  });

  it('sets its words in the site’s body face, which a data: picture could not load', () => {
    setConceptDrawer(drawConcept);
    const page = renderSitePage(site(), 'home');
    expect(page.css).toContain('.ls-site .ls-gx text{font-family:var(--ls-body-font)}');
    // The drawing carries no face of its own.
    expect(drawings(page.html)[0]).toMatch(/<text /);
    expect(drawings(page.html)[0]).not.toContain('font-family');
  });

  it('draws a dark picture beside the light one where the theme has a dark palette, shown under its scope', () => {
    setConceptDrawer(drawConcept);
    const off = renderSitePage(site(), 'home');
    expect(off.html).not.toContain('ls-gx-d');
    const theme = { ...defaultSiteTheme(), darkMode: 'system' as const };
    const page = renderSitePage(site(theme), 'home');
    expect(page.html).toContain(
      '<svg class="ls-gx-d ls-gx-w" aria-hidden="true" focusable="false" xmlns=',
    );
    // Light and dark, each at its own size and a phone's; only one is read.
    expect(drawings(page.html)).toHaveLength(4);
    expect(page.html.match(/role="img"/g)).toHaveLength(1);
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
      `<svg class="ls-gx-l ls-gx-n" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="${phone.width + 8}" height="${phone.height + 8}"`,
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
    expect(strip).toMatch(/<div class="ls-gx-swipe"><svg class="ls-gx-l ls-gx-n"/);
  });

  it('keeps the picture’s room at its shape until a drawer is in', () => {
    const html = conceptHtml(
      { variant: 'concept.chevrons' },
      { light: defaultSiteTheme().palette, dark: null },
    );
    expect(html).toContain('ls-gx-wait');
    expect(html).not.toContain('<svg');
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

  it('keeps a saved component’s graphic and rows, places them back, and edits them on every use', () => {
    setConceptDrawer(drawConcept);
    const saved = saveAsComponent(site(), 'sx', 'Our Pyramid');
    const component = saved.site.components![0]!;
    expect(component.variant).toBe('concept.pyramid');
    expect(component.concept!.rows.map((r) => r.label)).toEqual(['Purpose', 'Values', 'Goals']);
    // Through a save and a load.
    const back = parseSite(JSON.parse(JSON.stringify(saved.site)), defaultSiteTheme())!;
    expect(back.components![0]!.concept).toEqual(component.concept);
    expect(back.components![0]!.variant).toBe('concept.pyramid');
    // Placed on a page: the same graphic, drawing the same rows.
    const placed = placeComponent(back, component.id, 'home', undefined, 'sy');
    const use = placed.sections.find((x) => x.id === 'sy')!;
    expect(use.variant).toBe('concept.pyramid');
    expect(conceptOf(placed, use)).toEqual(component.concept);
    expect(
      renderSitePage(placed, 'home').html.match(/aria-label="Pyramid: Purpose, Values, Goals"/g),
    ).toHaveLength(2);
    // An edit on one use is the component's, so both draw it.
    const edited = setSectionConcept(placed, 'sy', { rows: [{ label: 'One' }, { label: 'Two' }] });
    expect(edited.components![0]!.concept!.rows).toHaveLength(2);
    expect(
      renderSitePage(edited, 'home').html.match(/aria-label="Pyramid: One, Two"/g),
    ).toHaveLength(2);
    // Detached, a use keeps a copy of them as its own.
    const detached = detachComponent(edited, 'sy');
    expect(detached.sections.find((x) => x.id === 'sy')!.concept!.rows).toHaveLength(2);
  });

  it('sets a plain section’s rows on the section, and nothing on another kind or a missing section', () => {
    const rows = { rows: [{ label: 'A' }, { label: 'B' }] };
    expect(setSectionConcept(site(), 'sx', rows).sections[0]!.concept).toEqual(rows);
    const plain = site();
    expect(setSectionConcept(plain, 'nope', rows)).toBe(plain);
    const hero = { ...plain, sections: [{ ...plain.sections[0]!, kind: 'hero' as const }] };
    expect(setSectionConcept(hero, 'sx', rows)).toBe(hero);
    // A use whose component has gone keeps its own.
    const orphan = { ...plain, sections: [{ ...plain.sections[0]!, componentId: 'gone' }] };
    expect(setSectionConcept(orphan, 'sx', rows).sections[0]!.concept).toEqual(rows);
    expect(conceptOf(orphan, orphan.sections[0]!)).toEqual(plain.sections[0]!.concept);
  });

  it('copies its rows with a duplicated page', () => {
    const copy = duplicatePage(site(), 'home', 'p2');
    const s = copy.site.sections.find((x) => x.pageId === 'p2')!;
    expect(s.concept!.rows.map((r) => r.label)).toEqual(['Purpose', 'Values', 'Goals']);
    expect(s.concept).not.toBe(site().sections[0]!.concept);
  });

  it('never leaves a swapped-to Cycle or Hub without a centre', () => {
    const rows = [{ label: 'Plan' }, { label: 'Make' }, { label: 'Ship' }];
    // The centre it had goes with it.
    expect(conceptAfterSwap('concept.cycle', 'concept.hub', { rows, label: 'Us' }).label).toBe(
      'Us',
    );
    // Else a short heading.
    expect(
      conceptAfterSwap('concept.pyramid', 'concept.cycle', { rows }, '  How   we work ').label,
    ).toBe('How we work');
    // Else the graphic's own sample centre.
    const long = 'Everything we do for every client, every day';
    expect(conceptAfterSwap('concept.pyramid', 'concept.hub', { rows }, long).label).toBe('You');
    expect(conceptAfterSwap('concept.pyramid', 'concept.cycle', { rows }).label).toBe(
      'Every season',
    );
    // A graphic with no centre takes none; a section that held no rows takes the ones it showed.
    expect(
      conceptAfterSwap('concept.cycle', 'concept.pyramid', { rows }, 'Heading').label,
    ).toBeUndefined();
    const shown = conceptAfterSwap('concept.funnel', 'concept.chevrons', undefined);
    expect(shown).toEqual(conceptGraphicOf('concept.funnel').sample);
    expect(shown).not.toBe(conceptGraphicOf('concept.funnel').sample);
  });

  it('draws a Pyramid’s labels beside its tiers when one cannot sit in its tier, wrapped, never cut short', () => {
    const pyramid = conceptGraphicOf('concept.pyramid');
    const long = 'Why we started and who we serve';
    const concept = { rows: [{ label: long }, ...pyramid.sample.rows] };
    const phone = conceptPhoneSize(pyramid);
    const palette = defaultSiteTheme().palette;
    const at = (size: { width: number; height: number }, c = concept) =>
      ({ graphic: pyramid, concept: c, palette, size }) as const;
    // Its sample fits its tiers at its own size; on a phone its apex is too narrow for a readable word.
    const wide = { width: pyramid.width, height: pyramid.height };
    expect(pyramidBeside(at(wide, pyramid.sample))).toBe(false);
    expect(pyramidBeside(at(phone, pyramid.sample))).toBe(true);
    expect(pyramidBeside(at(wide))).toBe(true);
    const svg = drawConcept(at(phone));
    // The drawing keeps its size; every word of the long label is drawn, over lines, at a readable size.
    expect(svg).toMatch(
      /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="348" height="263" viewBox="-4 -4 348 263">/,
    );
    const texts = [...svg.matchAll(/<text[^>]*font-size="(\d+)"[^>]*>([^<]*)<\/text>/g)];
    expect(texts.map((t) => t[2]).join(' ')).toContain(long);
    expect(texts.every((t) => Number(t[1]) >= 12)).toBe(true);
    expect(svg).not.toContain('…');
    // A hairline joins each label to its tier.
    expect(svg.match(/<line /g)).toHaveLength(5);
    // A label too long for any room is cut at a readable size, never drawn smaller.
    const huge = { rows: [{ label: 'x'.repeat(60) }, { label: `${'word '.repeat(12)}end` }] };
    const cut = drawConcept(at(phone, huge));
    expect(cut).toContain('…');
    expect([...cut.matchAll(/font-size="(\d+)"/g)].every((m) => Number(m[1]) >= 12)).toBe(true);
    // A Funnel keeps its labels in its wide tiers.
    expect(pyramidBeside({ ...at(phone), graphic: conceptGraphicOf('concept.funnel') })).toBe(
      false,
    );
    // A row with no label draws no hairline.
    const blank = drawConcept(at(phone, { rows: [{ label: long }, { label: '' }] }));
    expect(blank.match(/<line /g)).toHaveLength(1);
  });
});
