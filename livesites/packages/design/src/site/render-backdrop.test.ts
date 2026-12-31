// Background pictures and videos (docs/specs/030-site/site-model.md "Sections and nodes", "Rendering"): the model's
// props read defensively, and the one renderer drawing them the same for the editor and the published page.
import { describe, expect, it } from 'vitest';
import {
  BG_VIDEO_MEDIA,
  contrastRatio,
  mix,
  backdropInkDecls,
  defaultSiteTheme,
  nodeDecls,
  overlayInk,
  parseProps,
  renderSectionHtml,
  renderSitePage,
  sectionCss,
  type NodeProps,
  type Site,
  type SiteNode,
} from './index';

const words = (id: string, props: NodeProps = {}): SiteNode => ({
  id,
  type: 'text',
  props: { text: 'Bread at dawn', textStyle: 'h1', ...props },
});

function siteWith(root: SiteNode): Site {
  return {
    v: 1,
    settings: { name: 'Harbour', language: 'en-GB' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [{ id: 's1', pageId: 'home', kind: 'hero', root }],
  };
}

const sectionOf = (props: NodeProps, children: SiteNode[] = [words('t1')]): SiteNode => ({
  id: 'r1',
  type: 'section',
  props,
  children,
});

describe('background props', () => {
  it('keeps what is valid and drops the rest', () => {
    expect(
      parseProps({
        bgMedia: 'video',
        bgSrc: '/api/images/a1?d=s',
        bgArt: 'peaks',
        bgVideo: ' https://cdn.example.com/loop.mp4 ',
        bgFit: 'contain',
        bgFocus: 'top-left',
        bgOverlay: { token: 'text' },
        bgOverlayOpacity: 64.6,
      }),
    ).toEqual({
      bgMedia: 'video',
      bgSrc: '/api/images/a1?d=s',
      bgArt: 'peaks',
      bgVideo: 'https://cdn.example.com/loop.mp4',
      bgFit: 'contain',
      bgFocus: 'top-left',
      bgOverlay: { token: 'text' },
      bgOverlayOpacity: 65,
    });
    expect(
      parseProps({
        bgMedia: 'gif',
        bgArt: 'nope',
        bgVideo: 'javascript:alert(1)',
        bgFocus: 'middle',
        bgOverlay: { token: 'ink' },
        bgOverlayOpacity: 400,
      }),
    ).toEqual({ bgOverlayOpacity: 90 });
    expect(parseProps({ bgVideo: 'http://example.com/a.mp4' })).toEqual({});
  });
});

describe('drawing a background', () => {
  it('draws nothing extra without one, and keeps its other props unshown', () => {
    const site = siteWith(sectionOf({ bgSrc: 'https://example.com/a.jpg' }));
    const html = renderSectionHtml(site, site.sections[0]!);
    expect(html).not.toContain('ls-bg');
    expect(html).not.toContain('example.com');
  });

  it('draws a picture first in its section, decorative, behind the content', () => {
    const site = siteWith(
      sectionOf({
        bgMedia: 'picture',
        bgSrc: 'https://example.com/a.jpg',
        bgOverlay: { token: 'text' },
      }),
    );
    const html = renderSectionHtml(site, site.sections[0]!);
    expect(html).toMatch(
      /^<section [^>]*><div class="ls-bg" aria-hidden="true"><img src="https:\/\/example\.com\/a\.jpg" alt="" aria-hidden="true" sizes="100vw"[^>]*><span class="ls-bg-tint"><\/span><\/div><div class="ls-in">/,
    );
  });

  it('draws the built-in picture while it has none, and refuses an unsafe address', () => {
    const site = siteWith(sectionOf({ bgMedia: 'picture', bgSrc: 'javascript:x', bgArt: 'waves' }));
    const html = renderSectionHtml(site, site.sections[0]!);
    expect(html).toContain('<div class="ls-bg" aria-hidden="true"><svg');
    expect(html).not.toContain('javascript');
  });

  it('draws a video over its poster, muted and looping, only for a wide page that allows motion', () => {
    const site = siteWith(
      sectionOf({
        bgMedia: 'video',
        bgSrc: 'https://example.com/poster.jpg',
        bgVideo: 'https://example.com/loop.webm',
      }),
    );
    const html = renderSectionHtml(site, site.sections[0]!);
    expect(html).toContain(
      `<img src="https://example.com/poster.jpg" alt="" aria-hidden="true" sizes="100vw" loading="lazy" decoding="async"><video autoplay muted loop playsinline disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true"><source src="https://example.com/loop.webm" type="video/webm" media="${BG_VIDEO_MEDIA}"></video>`,
    );
    expect(BG_VIDEO_MEDIA).toBe('(min-width: 640px) and (prefers-reduced-motion: no-preference)');
    // A video set but switched to Picture is kept, not drawn.
    const still = siteWith(
      sectionOf({ bgMedia: 'picture', bgVideo: 'https://example.com/loop.webm' }),
    );
    expect(renderSectionHtml(still, still.sections[0]!)).not.toContain('<video');
  });

  it('hides the video at Phone and under reduced motion in the shared rules', () => {
    const { css } = renderSitePage(siteWith(sectionOf({ bgMedia: 'video' })), 'home');
    expect(css).toContain(
      '@container ls-page (max-width: 639px){.ls-site .ls-bg>video{display:none}}',
    );
    expect(css).toContain(
      '@media (prefers-reduced-motion: reduce){.ls-site .ls-bg>video{display:none}}',
    );
  });

  it('draws a background on a group too, out of its layout', () => {
    const group: SiteNode = {
      id: 'g1',
      type: 'stack',
      props: { direction: 'row', bgMedia: 'picture', bgArt: 'sun', radius: 'theme' },
      children: [words('t1')],
    };
    const site = siteWith(sectionOf({}, [group]));
    expect(renderSectionHtml(site, site.sections[0]!)).toContain(
      'data-node="g1"><div class="ls-bg" aria-hidden="true"><svg',
    );
    const d = nodeDecls(group, 'desktop');
    expect(d.position).toBe('relative');
    expect(d.isolation).toBe('isolate');
  });
});

describe("a background's look", () => {
  it('sets its tint, fit and position, each at its own breakpoint', () => {
    const root = sectionOf(
      {
        bgMedia: 'picture',
        bgOverlay: { token: 'text' },
        bgOverlayOpacity: 60,
        bgFit: 'contain',
        bgFocus: 'top',
      },
      [words('t1')],
    );
    root.overrides = { phone: { bgFocus: 'bottom-right', bgOverlayOpacity: 80 } };
    const d = nodeDecls(root, 'desktop');
    expect(d['--ls-ov']).toBe('var(--ls-text)');
    expect(d['--ls-ov-o']).toBe('0.6');
    expect(d['--ls-bg-fit']).toBe('contain');
    expect(d['--ls-bg-pos']).toBe('50% 0%');
    const css = sectionCss(root);
    expect(css).toMatch(/@container ls-page \(max-width: 639px\)\{\.n-r1\{[^}]*--ls-ov-o:0\.8/);
    expect(css).toMatch(/--ls-bg-pos:100% 100%/);
  });

  it('turns the words over on a dark tint, unless the section sets its own Text colour', () => {
    const css = sectionCss(sectionOf({ bgMedia: 'picture', bgOverlay: { token: 'text' } }));
    expect(css).toContain(
      '.n-r1>:where(:not(.ls-bg)){--ls-text:var(--ls-background);--ls-muted:color-mix(in srgb,var(--ls-background) 82%,transparent)',
    );
    expect(css).toContain('--ls-accent:var(--ls-band-accent)');
    // Accent words (an eyebrow, a link) are set where the ink is: `--ls-at` is computed where it is set, so the
    // root's copy of the theme accent would otherwise reach them unchanged. They take the words' own ink.
    expect(css).toContain('--ls-at:var(--ls-background)');
    expect(css).toContain('color:var(--ls-btn-ink,var(--ls-text))}');
    const own = backdropInkDecls({
      bgMedia: 'picture',
      bgOverlay: { token: 'text' },
      color: { token: 'accent' },
    });
    expect(own?.color).toBeUndefined();
  });

  it('keeps an eyebrow readable on a Text overlay under full strength over a light picture', () => {
    // The tester's: a green accent's eyebrow over a 65% Text overlay on a pale mauve photo.
    const [accent, text, background, picture] = ['#008f48', '#1c1917', '#ffffff', '#d9c6d6'];
    const ground = mix(picture, text, 0.65);
    // The accent alone, as it was, melts into the mix.
    expect(contrastRatio(accent, ground)).toBeLessThan(3);
    // Now the words' own ink.
    const eyebrow = backdropInkDecls({ bgMedia: 'picture', bgOverlay: { token: 'text' } })?.[
      '--ls-at'
    ];
    expect(eyebrow).toBe('var(--ls-background)');
    expect(contrastRatio(background, ground)).toBeGreaterThanOrEqual(4.5);
    // On a dark custom tint they are white, as the words are.
    expect(
      backdropInkDecls({ bgMedia: 'picture', bgOverlay: { hex: '#101418' } })?.['--ls-at'],
    ).toBe('#fff');
  });

  it('follows the overlay: as it is on a light one, the accent ink on the accent, white on a dark colour', () => {
    expect(overlayInk({ token: 'background' })).toBe('as-is');
    expect(overlayInk({ token: 'surface' })).toBe('as-is');
    expect(overlayInk({ token: 'text' })).toBe('inverse');
    expect(overlayInk({ token: 'muted' })).toBe('inverse');
    expect(overlayInk({ token: 'accent' })).toBe('accent');
    expect(overlayInk({ hex: '#101418' })).toBe('white');
    expect(overlayInk({ hex: '#f5f1ea' })).toBe('as-is');
    expect(backdropInkDecls({ bgMedia: 'picture', bgOverlay: { token: 'background' } })).toBeNull();
    // No tint, or none of it: the words stay as they are.
    expect(backdropInkDecls({ bgMedia: 'picture' })).toBeNull();
    expect(
      backdropInkDecls({ bgMedia: 'picture', bgOverlay: { token: 'text' }, bgOverlayOpacity: 0 }),
    ).toBeNull();
    expect(
      backdropInkDecls({ bgMedia: 'picture', bgOverlay: { token: 'accent' } })?.['--ls-accent-ink'],
    ).toBe('var(--ls-tint-accent)');
    expect(
      backdropInkDecls({ bgMedia: 'picture', bgOverlay: { token: 'accent' } })?.['--ls-at'],
    ).toBe('var(--ls-tint-ink)');
    expect(
      backdropInkDecls({ bgMedia: 'picture', bgOverlay: { hex: '#101418' } })?.['--ls-at'],
    ).toBe('#fff');
  });

  it('gives a card with its own ground inside the theme palette back', () => {
    const card: SiteNode = {
      id: 'c1',
      type: 'stack',
      props: { background: { token: 'background' } },
      children: [words('t2', { color: { token: 'muted' } })],
    };
    const css = sectionCss(
      sectionOf({ bgMedia: 'picture', bgOverlay: { token: 'text' } }, [words('t1'), card]),
    );
    expect(css).toMatch(/\.n-r1\{[^}]*--ls-o-text:var\(--ls-text\)/);
    expect(css).toMatch(/\.n-c1\{[^}]*--ls-text:var\(--ls-o-text\)/);
    expect(css).toMatch(/\.n-c1\{[^}]*--ls-muted:var\(--ls-o-muted\)/);
    expect(css).toMatch(/\.n-c1\{[^}]*--ls-at:var\(--ls-o-at\)/);
    // The card's rule comes after the section's ink, so it wins.
    expect(css.indexOf('.n-c1{')).toBeGreaterThan(css.indexOf('.n-r1>:where'));
  });

  it('keeps the theme palette for a card inside an overlaid group inside an overlaid section', () => {
    const card: SiteNode = {
      id: 'c1',
      type: 'stack',
      props: { background: { token: 'background' } },
      children: [words('t2')],
    };
    const group: SiteNode = {
      id: 'g1',
      type: 'stack',
      props: { bgMedia: 'picture', bgOverlay: { token: 'text' } },
      children: [card],
    };
    const css = sectionCss(
      sectionOf({ bgMedia: 'picture', bgOverlay: { token: 'text' } }, [group]),
    );
    // Only the outermost overlaid box saves the palette: the group's copy would be the section's ink, the very
    // colour the card is painted in.
    expect(css).toMatch(/\.n-r1\{[^}]*--ls-o-text:var\(--ls-text\)/);
    expect(css).not.toMatch(/\.n-g1\{[^}]*--ls-o-text/);
    expect(css).toMatch(/\.n-c1\{[^}]*--ls-text:var\(--ls-o-text\)/);
  });

  it('draws the same page for the editor as for the published site', () => {
    const site = siteWith(
      sectionOf({ bgMedia: 'picture', bgArt: 'peaks', bgOverlay: { token: 'text' } }),
    );
    const editor = renderSitePage(site, 'home', { editor: true });
    const published = renderSitePage(site, 'home');
    const bgOf = (html: string) => /<div class="ls-bg".*?<\/div>/.exec(html)?.[0];
    expect(bgOf(editor.html)).toBe(bgOf(published.html));
    expect(published.css).toContain('.n-r1>:where(:not(.ls-bg))');
  });
});
