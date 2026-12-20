// The site's own 404 page (publishing.md "The static build"): the home page's header and footer around a short
// message, in the site's theme (its palette and faces through the renderer's variables).

/** The 404 page's message. */
export const NOT_FOUND_HTML =
  '<section class="ls-404" aria-labelledby="ls-404-title"><h1 id="ls-404-title">Page not found</h1><p>This page isn’t here. It may have moved, or the link may be mistyped.</p><p><a href="/">Go to the home page</a></p></section>';

export const NOT_FOUND_CSS =
  '.ls-404{padding:clamp(64px,12vw,160px) 5%;max-width:720px;margin:0 auto;text-align:center}' +
  '.ls-404 h1{margin:0 0 16px;font-size:clamp(36px,6vw,64px);line-height:1.05}' +
  '.ls-404 p{margin:0 0 12px;color:var(--ls-muted,#555)}' +
  '.ls-404 a{color:var(--ls-accent,#0e7490);font-weight:600}';
