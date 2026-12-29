// Layouts over a picture and the background through Swap Layout (docs/specs/030-site/section-library.md "Over a
// picture"; docs/specs/030-site/site-model.md "Sections and nodes").
import { describe, expect, it } from 'vitest';
import {
  backdropInkDecls,
  contrastRatio,
  darkPalette,
  hasBackdrop,
  hexToRgb,
  overlayStrength,
  renderSectionHtml,
  rgbToHex,
  sectionCss,
  THEME_PRESETS,
  walkNodes,
  type NodeProps,
  type SiteSection,
  type ThemePalette,
} from '@livesites/design/site';
import { backdropHost } from './section-backdrop';
import { extractContent } from './section-content';
import { KEPT_GROUP } from './section-keep';
import { itemLimits } from './section-items';
import { buildSection, SECTION_VARIANTS, swapLayout, variantsOf } from './section-library';
import { blankSite } from './site-template';

const BACKDROPS = SECTION_VARIANTS.filter((v) => v.backdrop);
const PHOTO = '/api/images/photo1?d=site1';

const onPage = (s: Omit<SiteSection, 'pageId'>): SiteSection => ({ ...s, pageId: 'p' });

/** A colour laid over another at `alpha` (sRGB, as a browser composites the tint). */
function over(top: string, bottom: string, alpha: number): string {
  const a = hexToRgb(top);
  const b = hexToRgb(bottom);
  const c = (x: number, y: number) => Math.round(x * alpha + y * (1 - alpha));
  return rgbToHex({ r: c(a.r, b.r), g: c(a.g, b.g), b: c(a.b, b.b) });
}

describe('layouts over a picture', () => {
  it('adds two or three to the galleries where a picture behind reads well', () => {
    const per = (kind: string) => BACKDROPS.filter((v) => v.kind === kind).length;
    expect(per('hero')).toBe(3);
    expect(per('features') + per('text')).toBeGreaterThanOrEqual(2);
    expect(per('testimonials') + per('stats')).toBeGreaterThanOrEqual(3);
    expect(per('cta') + per('contact')).toBeGreaterThanOrEqual(3);
    for (const v of BACKDROPS) {
      // Each after its kind's others.
      const kind = variantsOf(v.kind);
      expect(kind.indexOf(v), v.id).toBeGreaterThanOrEqual(6);
    }
    expect(itemLimits({ kind: 'testimonials', variant: 'testimonials.photo' })).toEqual({
      min: 1,
      max: 1,
    });
  });

  it('builds each over a built-in picture with a Text overlay, and draws it', () => {
    const site = blankSite('Harbour');
    for (const v of BACKDROPS) {
      const section = onPage(buildSection(v.id));
      const host = backdropHost(section.root);
      expect(host, v.id).not.toBeNull();
      expect(host!.props.bgArt, v.id).toBeTruthy();
      expect(host!.props.bgOverlay, v.id).toEqual({ token: 'text' });
      const html = renderSectionHtml(site, section);
      expect(html, v.id).toContain('<div class="ls-bg" aria-hidden="true"><svg');
      if (v.id === 'hero.video') expect(host!.props.bgMedia).toBe('video');
    }
    // Features over a picture: Waves, open behind its intro. Grid's hard tiles cut through the eyebrow's first letter.
    expect(backdropHost(buildSection('features.photo').root)!.props.bgArt).toBe('waves');
  });

  it('keeps the words at 4.5:1 over the worst picture, in every preset, light and dark', () => {
    for (const preset of THEME_PRESETS) {
      for (const [mode, palette] of [
        ['light', preset.theme.palette],
        ['dark', darkPalette(preset.theme)],
      ] as [string, ThemePalette][]) {
        for (const v of BACKDROPS) {
          const host = backdropHost(buildSection(v.id).root)!;
          const ink = backdropInkDecls(host.props);
          const tint = palette.text;
          const words = ink ? palette.background : palette.text;
          // Where the words sit straight on the picture, the worst picture is the words' own colour: the tint alone
          // keeps them apart. Photo Card's words are on its card.
          if (v.id === 'hero.photo-card') continue;
          const ground = over(tint, words, overlayStrength(host.props) / 100);
          expect(
            contrastRatio(words, ground),
            `${preset.id} ${mode} ${v.id}`,
          ).toBeGreaterThanOrEqual(4.5);
          // Accent words (an eyebrow, a link) read in the words' own ink there, never the band accent, which melted
          // into the tint and the picture under it.
          if (ink) expect(ink['--ls-at'], v.id).toBe(ink['--ls-text']);
        }
      }
    }
  });

  it("gives a card of the page's colour on a picture the theme's own words", () => {
    for (const id of ['hero.photo-card', 'testimonials.photo-cards', 'contact.photo']) {
      const root = buildSection(id).root;
      const card = [...walkNodes(root)].find(
        (n) => n.type === 'stack' && n.props.background && 'token' in n.props.background,
      )!;
      expect(sectionCss(root), id).toContain(`.n-${card.id}{`);
      expect(sectionCss(root), id).toMatch(
        new RegExp(`\\.n-${card.id}\\{[^}]*--ls-text:var\\(--ls-o-text\\)`),
      );
    }
  });
});

describe('the background through Swap Layout', () => {
  const withPicture = (variant: string) =>
    onPage(
      buildSection(variant, {
        heading: 'Bread at dawn',
        image: { src: PHOTO, alt: 'Loaves cooling' },
      }),
    );

  it('moves the picture to the background and back, keeping its description and nothing hidden', () => {
    const photo = swapLayout(withPicture('hero.split'), 'hero.photo')!;
    expect(photo.root.props).toMatchObject({
      bgMedia: 'picture',
      bgSrc: PHOTO,
      alt: 'Loaves cooling',
    });
    expect(photo.root.children?.some((c) => c.name === KEPT_GROUP)).toBe(false);
    const back = swapLayout(photo, 'hero.split')!;
    expect(extractContent(back.root).image).toMatchObject({ src: PHOTO, alt: 'Loaves cooling' });
    expect(hasBackdrop(back.root.props)).toBe(false);
  });

  it("takes a panel's picture out too", () => {
    const panel = swapLayout(
      onPage(buildSection('cta.split', { image: { src: PHOTO } })),
      'cta.photo-panel',
    )!;
    expect(backdropHost(panel.root)?.props.bgSrc).toBe(PHOTO);
    const back = swapLayout(panel, 'cta.split')!;
    expect(extractContent(back.root).image?.src).toBe(PHOTO);
  });

  it("carries the person's video and overlay to another layout over a picture, and keeps them unshown in one with none", () => {
    const photo = swapLayout(withPicture('hero.split'), 'hero.video')!;
    const tuned: SiteSection = {
      ...photo,
      root: {
        ...photo.root,
        props: {
          ...photo.root.props,
          bgVideo: 'https://cdn.example.com/oven.mp4',
          bgOverlayOpacity: 40,
          bgFocus: 'bottom',
        },
        overrides: { phone: { bgFocus: 'top' } },
      },
    };
    const full = swapLayout(tuned, 'hero.photo')!;
    expect(full.root.props).toMatchObject({
      bgMedia: 'picture',
      bgSrc: PHOTO,
      bgVideo: 'https://cdn.example.com/oven.mp4',
      bgOverlayOpacity: 40,
      bgFocus: 'bottom',
    });
    expect(full.root.overrides?.phone?.bgFocus).toBe('top');
    const split = swapLayout(full, 'hero.split')!;
    expect(split.root.props.bgMedia).toBeUndefined();
    expect(split.root.props.bgVideo).toBe('https://cdn.example.com/oven.mp4');
    expect(renderSectionHtml(blankSite('H'), split)).not.toContain('ls-bg');
    const video = swapLayout(split, 'hero.video')!;
    expect(video.root.props).toMatchObject({
      bgMedia: 'video',
      bgSrc: PHOTO,
      bgVideo: 'https://cdn.example.com/oven.mp4',
      bgOverlayOpacity: 40,
    });
  });

  it('keeps a background the person set on a layout that has none, through any swap', () => {
    const centred = onPage(buildSection('hero.centred'));
    const own: NodeProps = {
      bgMedia: 'picture',
      bgSrc: PHOTO,
      bgOverlay: { token: 'accent' },
      bgOverlayOpacity: 30,
    };
    const set: SiteSection = {
      ...centred,
      root: { ...centred.root, props: { ...centred.root.props, ...own } },
    };
    for (const v of variantsOf('hero').filter((x) => x.id !== 'hero.centred')) {
      const out = swapLayout(set, v.id)!;
      expect(out.root.props, v.id).toMatchObject(own);
    }
  });

  it('keeps the picture through every layout of a kind, shown again over a picture at the end', () => {
    for (const kind of [
      'hero',
      'cta',
      'testimonials',
      'stats',
      'contact',
      'features',
      'text',
    ] as const) {
      const first = BACKDROPS.find((v) => v.kind === kind)!;
      let s = withPicture(first.id);
      expect(backdropHost(s.root)?.props.bgSrc, kind).toBe(PHOTO);
      for (const v of variantsOf(kind)) s = swapLayout(s, v.id)!;
      s = swapLayout(s, first.id)!;
      expect(backdropHost(s.root)?.props.bgSrc, kind).toBe(PHOTO);
      const kept = s.root.children?.find((c) => c.name === KEPT_GROUP);
      const keptPhoto = kept
        ? [...walkNodes(kept)].some((n) => n.type === 'image' && n.props.src === PHOTO)
        : false;
      expect(keptPhoto, kind).toBe(false);
    }
  });
});

describe('a fill through Swap Layout', () => {
  it("keeps a person's gradient, pattern or design on the section", () => {
    const s = onPage(buildSection('cta.centred'));
    const fill = { kind: 'design' as const, design: 'aurora' as const, moving: true };
    const set: SiteSection = {
      ...s,
      root: { ...s.root, props: { ...s.root.props, background: fill } },
    };
    for (const v of variantsOf('cta').filter((x) => x.id !== 'cta.centred'))
      expect(swapLayout(set, v.id)!.root.props.background, v.id).toEqual(fill);
  });
});
