// "Built with livesites" (docs/specs/030-site/section-library.md "Built with livesites"; docs/specs/040-publishing/
// abuse.md "Reporting a site"): one quiet line at the very end of every page, after the site's footer (or alone,
// where the page has none): the livesites logo (its prism mark and the "livesites" wordmark, as liveplanner ends a
// public form with its own) after "Built with", linking to livesites, then Report. The same markup and styles in
// the published build, the Preview and the editor's frame, so what the editor shows is what visitors get. CSP-safe
// (the host sends `style-src 'self'`): the mark is a file of the build (`/_assets/built-with.svg`) drawn with
// attributes only, and the line's look is the build stylesheet's, never a style attribute. Pure.

/** Where the logo links: the marketing site, with no tracking parameters. */
export const BUILT_WITH_HOME = 'https://www.livesites.app/';
export const REPORT_PATH = '/.well-known/report';

/** The livesites prism as @liveworkspace/brand draws it (`brandMarkSvg({ app: 'livesites', variant: 'compact',
 *  scheme: 'light', idPrefix: 'ls-bw-' })`), kept here so the build needs no brand package; the editor's
 *  built-with-mark.test.ts holds it to the brand's own. */
export const BUILT_WITH_MARK_SOURCE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-135 -160 270 270" style="isolation:isolate"><defs><linearGradient id="ls-bw-frontLeft" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#22d3ee" stop-opacity="0.9"/><stop offset="50%" stop-color="#0891b2" stop-opacity="0.85"/><stop offset="100%" stop-color="#0e7490" stop-opacity="0.95"/></linearGradient><linearGradient id="ls-bw-frontBottom" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0891b2" stop-opacity="0.8"/><stop offset="100%" stop-color="#155e75" stop-opacity="0.95"/></linearGradient><linearGradient id="ls-bw-backTop" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#22d3ee" stop-opacity="0.75"/><stop offset="100%" stop-color="#cffafe" stop-opacity="0.85"/></linearGradient><linearGradient id="ls-bw-backRight" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0e7490" stop-opacity="0.7"/><stop offset="100%" stop-color="#083344" stop-opacity="0.85"/></linearGradient></defs><path d="M-130 -75L0 -150L130 -75L0 0Z" fill="url(#ls-bw-backTop)"/><path d="M130 -75L130 25L0 100L0 0Z" fill="url(#ls-bw-backRight)" style="mix-blend-mode:multiply"/><path d="M-130 -75L-130 25L0 100L0 0Z" fill="url(#ls-bw-frontLeft)"/><path d="M-130 25L0 100L130 25L0 -50Z" fill="url(#ls-bw-frontBottom)" style="mix-blend-mode:multiply"/></svg>';

/** Where the build writes the mark, once per build (a file, so a page carries a few bytes, not the drawing). */
export const BUILT_WITH_MARK_PATH = '/_assets/built-with.svg';

/** The mark as a file: the brand's drawing without its two style attributes (the host's `style-src 'self'` reaches
 *  an SVG file too), so its faces keep their gradients and lose only the multiply blend, unseen at this size. */
export function builtWithMarkFile(source: string = BUILT_WITH_MARK_SOURCE): string {
  return source
    .replace(' style="isolation:isolate"', '')
    .replaceAll(' style="mix-blend-mode:multiply"', '');
}

/** The mark as a `data:` address, for the editor's frame and its Preview, which have no build files to point at:
 *  a rule to put after BUILT_WITH_CSS there. */
export function builtWithMarkDataCss(): string {
  return `.ls-bw-m{background-image:url("data:image/svg+xml,${encodeURIComponent(builtWithMarkFile())}")}`;
}

/** The line's markup: the mark is the stylesheet's picture (`.ls-bw-m`), so the page carries no drawing and no
 *  picture of its own. */
export function builtWithHtml(): string {
  return (
    `<p class="ls-badge"><a class="ls-bw" href="${BUILT_WITH_HOME}" rel="noopener">Built with` +
    `<span class="ls-bw-m"></span><b class="ls-bw-w"><span>live</span>sites</b></a> · ` +
    `<a href="${REPORT_PATH}" rel="nofollow">Report</a></p>`
  );
}

/** The line's styles, in the build's stylesheet beside the mark's file (so `url(built-with.svg)` finds it under any
 *  address): small and centred in the theme's muted colour on its background, the wordmark in the theme's ink with
 *  "live" in the livesites cyan (a logotype), as liveplanner's form footer draws its own. */
export const BUILT_WITH_CSS = [
  '.ls-badge{margin:0;padding:16px 16px 24px;text-align:center;font:13px/1.4 system-ui;color:var(--ls-muted,#666);background:var(--ls-background,#fff)}',
  '.ls-badge a{color:inherit;text-decoration:none}.ls-badge a:hover{color:var(--ls-text)}',
  '.ls-bw{display:inline-flex;align-items:center;gap:6px}',
  '.ls-bw-m{width:18px;height:18px;background:url(built-with.svg)}',
  '.ls-bw-w{font-size:15px;color:var(--ls-text)}.ls-bw-w span{color:#0891b2}',
].join('');
