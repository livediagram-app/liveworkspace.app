# Blueprint: the static build (`@livesites/site-build`)

Derived from [Publishing](../publishing.md) "The static build", "Speed checks" and [Abuse](../abuse.md) "Checks
before a publish". `livesites/packages/site-build`, pure TypeScript, no DOM, no Node API, no dependency on the
editor: it runs in the api's Durable Object and in Vitest alike.

## Modules

| File                          | Exports                                                                                                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/types.ts`                | `BuildInput`, `BuildAssets`, `ImageAsset`, `FontFile`, `BuildFile`, `BuildManifest`, `BuildProblem`, `SiteRenderer`                                        |
| `src/build.ts`                | `buildSite(input): Promise<BuildResult>`: each page as its HTML file, the site files, each page measured                                                   |
| `src/draw.ts`                 | Pages: each drawn by the renderer, pictures rewritten, unsafe links dropped, styles hoisted, and its checks                                                |
| `src/assets.ts`               | Assets: the site sheet and each page's own, the favicon, the heading face's preload, the social card                                                       |
| `src/checks/site-pictures.ts` | The favicon's and social pictures' warnings: not fetched, or too small                                                                                     |
| `src/files.ts`                | A build file's types and cache classes                                                                                                                     |
| `src/manifest.ts`             | The manifest: routes, weights, fingerprints, pictures, fonts, connected versions                                                                           |
| `src/not-found.ts`            | The 404 page's message and rules                                                                                                                           |
| `src/connected/`              | `plan.ts` (posts, docs pages, feeds, search indexes, forms), `files.ts` (those files and the two scripts)                                                  |
| `src/media/`                  | `media.ts` (a site's videos and embeds, their stills and files, each page's frames, their checks), `script.ts` (the media script and each frame's sandbox) |
| `src/site-of.ts`              | `siteOfTabs(tabs)`: the site's site tab's `Site`, and `publishablePages(site)`                                                                             |
| `src/page-shell.ts`           | The document around a rendered page: head, landmarks, skip link, badge                                                                                     |
| `src/head.ts`                 | Title, description, canonical, Open Graph, Twitter, theme colour, favicon, preloads, JSON-LD                                                               |
| `src/pictures.ts`             | `pictureAddresses(site)`, and rewriting the renderer's `<img>` into sized, responsive pictures                                                             |
| `src/fonts.ts`                | `fontFaceCss(files)`, and the families a site uses                                                                                                         |
| `src/css.ts`                  | Splitting every page's CSS into the site sheet (rules every page holds) and each page's own, rule by rule, once                                            |
| `src/seo.ts`                  | `sitemap.xml`, `robots.txt`, `favicon.svg`                                                                                                                 |
| `src/checks/*.ts`             | `checkPages` (links, headings, alt text, forms, unsafe links), `brand-names.ts`                                                                            |
| `src/speed.ts`                | `measurePage`, `estimateVitals`, ratings and the fix sentences                                                                                             |
| `src/fingerprint.ts`          | `fingerprints(site)`: per page (its sections and SEO), header, footer, Theme and settings                                                                  |
| `src/address.ts`              | `validateName`, `nameFrom`, `RESERVED_NAMES`                                                                                                               |
| `src/domain.ts`               | `normaliseHostname`, `validateCustomDomain`                                                                                                                |

## The input

The build reads the site model ([The site model](../../030-site/site-model.md)) and nothing else of the editor's.

- `BuildInput`: `site` (`Site`), `siteId`, `builtAt` (ISO), `origin` (the primary address, `https://<host>`),
  `free` (no Live custom domain), `badge` (show "Made with livesites"), `assets` (`BuildAssets`), `render`
  (`SiteRenderer`, the model's `renderSitePage`, injected so the build has one renderer and tests may pass a stub).
- `BuildAssets`: `images` (by the address a node's `src` names: `{ sha, width, height, contentType }`) and `fonts`
  (`FontFile[]`: `{ family, weight, style, sha, unicodeRange }`, empty when the font source was out of reach).
- Pages with a collection route (`[slug]`) are left out until connected content fills them, with a note.
- `connected` (by section id) is the connected sections' content the api read; posts, docs pages, feeds, the search
  index and the two scripts are built from it ([Connected content blueprint](../../050-connected-content/blueprints/reads-and-publish.md)).

## The output

`BuildResult`: `files` (`{ path, contentType, body: string, cache: 'immutable' | 'revalidate', hash }`, sorted by
path), `manifest` (`BuildManifest`), `problems` (`BuildProblem[]`; non-empty means do not upload).

`BuildManifest`: `buildVersion` (1), `routes`, `pages` (per route: `htmlBytes`, `cssBytes`, `jsBytes`,
`fontBytes`, `imageCount`, `imageBytesPhone`, `lcp` (`{ kind: 'image' | 'text', ref }`), `vitals`), `fingerprints`,
`images` (the `sha`s used), `fonts` (the `sha`s used), `frameOrigins` (every page's frames together), `totalBytes`.
A page's own frames are on its file (`BuildFile.frames`).
Nothing of one of our own files is in any built file: its words are the typed title or `fileWords(app)`, its still an `<img
data-still>` of `/_file/<code>/still` (`fileStillPath`), kept as written by `rewritePictures` and never in `images`, and
its `data-ask` (`fileAskPath`) is what the script reads. `media/own-files.test.ts` builds every layout, Loads and Opens and
looks for the name, tab name and picture in every file.

`hash` is the first 10 hex characters of the body's SHA-256 (`crypto.subtle`, so `buildSite` is `async`). The
stylesheets' names carry it (`site.<hash>.css`, `page.<hash>.css`; two pages with the same own rules share one).

## Determinism

No clock, no randomness: `builtAt` is the only time, used for `lastmod`. Pages are emitted in the site's order and
CSS rules in the order above. The snapshot tests assert byte-identical output for the same input.

## CSS

- The renderer's CSS for each page is split into top-level rules (an `@media`, `@container` or `@supports` block is
  one rule). `splitSiteCss` puts the build's own base (`@font-face`s, the landmarks, the skip link, the badge, the
  visually hidden class), then the rules every page holds (in the first page's order), then the 404's into
  `site.<hash>.css`; each page's remaining rules, in its order, each once, go in `page.<hash>.css`, linked after the
  site sheet. A page with no rules of its own links only the site sheet; the 404 page links only the site sheet.
- The budget test builds every site template with the real renderer and holds each home page's HTML with the CSS it
  links under 60 KB (`templates.test.ts`); in the 2026-12-20 templates they weigh 35 to 51 KB.
- Inline `style` attributes the renderer leaves are moved into the stylesheet as `[data-node="<id>"]` rules, so
  the page needs no `unsafe-inline`.
- The renderer's `data-node` and `data-section` (the editor's handles for selecting, site-model.md "Rendering") are
  read by the checks, the pictures and the move above, then left out of the published HTML (`editor-ids.ts`), but
  for a node a moved rule names: a page carries nothing only the editor reads (about 5 KB on a long home page).
- A Design background's pictures (`--ls-dz-<hash>:url("data:image/svg+xml,…")`, site-model.md "Rendering") are
  moved out of each page's CSS before the split (`withDesignPictureFiles`, `design-pictures.ts`): each distinct
  picture becomes `_assets/design.<hash>.svg` (`image/svg+xml`, cached for good), the rule naming it by the address
  beside the sheets (`url("design.<hash>.svg")`), so the sheets keep to their rules and the budget.

## Pictures

The renderer draws a picture as `<img src="<address>" alt="…">`. The build rewrites each one whose address is in
`assets.images` into `/_media/<sha>/<width>` with `srcset` at `PICTURE_WIDTHS = [480, 768, 1080, 1440, 1920]`
(never wider than the original; the original's own width when it is smaller than 480), `sizes="(max-width: 639px)
100vw, (max-width: 1023px) 100vw, 50vw"` for the first section's and `(max-width: 639px) 100vw, 33vw` elsewhere,
`width` and `height`, and loading: the first picture of the first section after the header is eager with
`fetchpriority="high"` and preloaded (`<link rel="preload" as="image" imagesrcset imagesizes>`), every other
`loading="lazy" decoding="async"`. The favicon is `/_media/<sha>/icon` and a social picture `<origin>/_media/<sha>/card`
([Hosting](../hosting.md) "Pictures"), its `og:image` size 1200 by 630. Generated art (inline SVG) is left as it is. An address not in `assets.images`
is a problem (`picture_missing`).

A link's share picture (`data-share`, left out of the published HTML; [Section
library](../../030-site/section-library.md#a-links-share-picture)) differs in two ways. Its `sizes` are never wider than the
picture (`min(…, <width>px)`), since a browser takes `sizes` for the width of a picture with a `srcset` and would blow a
small one up. And one that could not be fetched is left out with its frame, as a warning.

## Checks (`checkBuild`)

Before any check, the renderer writes a link or picture address only as `safeHref` and `safeSrc`
(`@livesites/design` render-html.ts) allow: http(s), `mailto:`, `tel:`, a site path or an anchor for a link; https,
a site path or a raster `data:` picture for a picture. Never a path a browser reads as another host (`//host`,
`/\host`) and never an address holding a control character (a tab or newline a browser would drop).

| Code              | When                                                    | Blocks free  | Blocks custom |
| ----------------- | ------------------------------------------------------- | ------------ | ------------- |
| `link_broken`     | An internal link names no route of the build            | yes          | yes           |
| `link_unsafe`     | `javascript:`, `data:`, `vbscript:` href (dropped)      | no (warning) | no (warning)  |
| `alt_missing`     | A picture with no alt and not decorative                | yes          | yes           |
| `form_password`   | A form field for a password, passcode or PIN            | yes          | no            |
| `form_card`       | A form field for card details                           | yes          | no            |
| `head_snippet`    | Custom Code's head has anything but meta and preconnect | yes          | yes           |
| `page_too_large`  | A page's HTML over 512 KB                               | yes          | yes           |
| `too_many_pages`  | Over 60 pages (`SITE_LIMITS.pages`)                     | yes          | yes           |
| `h1_count`        | More than one `<h1>` on a page                          | no (warning) | no (warning)  |
| `picture_missing` | A picture the build could not fetch                     | yes          | yes           |
| `picture_missing` | A favicon or social picture it could not fetch          | no (warning) | no (warning)  |
| `picture_missing` | A link’s share picture it could not fetch, left out     | no (warning) | no (warning)  |
| `picture_small`   | A favicon or social picture smaller than it needs       | no (warning) | no (warning)  |

Each problem is `{ code, route, sectionId?, message }`, `message` the panel's sentence.

## Speed (`estimateVitals`)

A mid-range phone on 4G: `RTT_MS = 150`, `THROUGHPUT_BPS = 1_600_000 / 8` bytes a second, `EDGE_TTFB_MS = 100`,
`CPU_SLOWDOWN = 4`. LCP = TTFB + RTT (TLS reuse assumed) + (HTML + CSS + preloaded font + LCP picture at 768 px
wide, estimated at 0.12 bytes a pixel for AVIF/WebP) / throughput + 50 ms render; CLS = 0 when every picture has a
size and fonts swap with matching fallbacks, else 0.05 per unsized picture above the fold; INP = 40 ms +
(script bytes / 1000) ms x `CPU_SLOWDOWN` (40 ms, with no script). Thresholds as the spec's. The numbers are labelled estimates in every
answer (`estimated: true`).

## Tests

`build.test.ts` (shape, one h1, landmarks, srcset and sizes, eager hero, lazy rest, canonical and OG),
`real-renderer.test.ts` (the build over `renderSitePage`, as the api runs it), `budgets.test.ts` (home under 60 KB
HTML + CSS, nothing of the editor in any file), `templates.test.ts` (every site template: no blocking problem, home
under the budget), `checks.test.ts`, `address.test.ts`, `domain.test.ts`, `fingerprint.test.ts`, `css.test.ts`,
`fonts.test.ts`, `motion.test.ts`, `videos.test.ts`, `design-pictures.test.ts`, `footer-links.test.ts`,
`free-origin.test.ts`, `preview.test.ts`, `site-of.test.ts`, `linear-scans.test.ts`, `determinism.test.ts` and
`connected/connected-build.test.ts` with its snapshot.
