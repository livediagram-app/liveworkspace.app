# Hosting

Where a published site is served from: the **host**, one Cloudflare Worker (`apps/host`, `livesites-host`) that
answers every site's every address from the files a publish made ([Publishing](publishing.md)). The host holds no
business logic beyond finding the site and serving its files; publishing, addresses and moderation are the api's.

## Addresses

- Every published site has a **free address**, a path on the app's own host: `https://www.livesites.app/live/<name>`
  ([Publishing](publishing.md) "The address"). Free addresses are paths, not subdomains, for now (Thomas, 2026-12-29:
  "can we not use subdomains for now and use /live/_sitename_ (unique)"). A name is still unique, one name per site,
  with the same rules. The app's host is one setting, `APP_HOST` ("Environments" below).
- Inside, a free address keeps the key it had as a subdomain, `<name>.<SITES_DOMAIN>`: the sites KV's `host:` key, the
  registry's hostname and a site record's `primary` (`packages/api-schema/src/free-address.ts`). The key is never shown
  and never a URL, so no stored data moved when free addresses became paths, and moving them back to subdomains is a
  change to that one module and the host's routing.
- A Pro site may add a **custom domain** ([Custom domains](custom-domains.md)); it serves the same build as the free
  address, at the root of its own domain.
- An old name after Change Address redirects (`301`) to the new one, path and query kept, for 30 days:
  `/live/<old>/menu` to `/live/<new>/menu`.

### Reserved names

These names are never a site's, because the platform uses them or they would mislead: `www`, `staging`, `mcp`,
`mcp-staging`, `api`, `app`, `apps`, `admin`, `administrator`, `sites`, `site`, `static`, `assets`, `cdn`, `media`,
`img`, `images`, `fonts`, `mail`, `email`, `smtp`, `imap`, `pop`, `ftp`, `ns1`, `ns2`, `dns`, `help`, `support`,
`docs`, `status`, `blog`, `news`, `about`, `pricing`, `login`, `signin`, `sign-in`, `signup`, `sign-up`, `account`,
`accounts`, `auth`, `oauth`, `sso`, `billing`, `pay`, `payments`, `security`, `abuse`, `report`, `legal`,
`privacy`, `terms`, `community`, `explorer`, `design`, `editor`, `preview`, `dev`, `test`, `localhost`, `livesites`,
`liveworkspace`, `livediagram`, `liveplanner`, `livedocuments`, `livedesign`, `livehuddle`, `liveknowledge`.
`sites` is the custom domains' target ([Custom domains](custom-domains.md) "The record"). The list stays as it was
when names were subdomains, so a name stays valid if they become subdomains again. `/live/_next/` is the editor's own
assets, which no name can reach: a name starts with a letter or a digit.

### Environments

| Environment | Free addresses                              | `APP_HOST`               | Custom domains' target        |
| ----------- | ------------------------------------------- | ------------------------ | ----------------------------- |
| Production  | `https://www.livesites.app/live/<name>`     | `www.livesites.app`      | `sites.livesites.app`         |
| Staging     | `https://staging.livesites.app/live/<name>` | `staging.livesites.app`  | `sites-staging.livesites.app` |
| Local       | `http://localhost:3700/live/<name>`         | any host (`LOCAL_HOSTS`) | none                          |

- The router answers the app's host and forwards `/live/<name>` and everything under it to the host over its `HOST`
  binding, path kept ([Router app](../016-platform/router-app.md) "Published sites"). The host has no route of its
  own on the app's host, and none at all on staging, which it is reached on only through the staging router.
- In production the host keeps the zone route `*/*`, for custom domains through Cloudflare for SaaS. The platform's own
  hostnames (www, staging, mcp) are Worker custom domains, which Cloudflare answers before any route.

## Finding a site

A request is answered in this order:

1. **Host to site.** A request on the app's host (`APP_HOST`) whose path is `/live/<name>` or under it is that
   name's free address: it is looked up as `host:<name>.<SITES_DOMAIN>`, and the `/live/<name>` prefix is taken off
   before step 3 (`/live/<name>` alone redirects (`301`) to `/live/<name>/`, so the site's relative paths resolve).
   Any other request is a custom domain at its root: its hostname (lower-cased, port dropped) is looked up as
   `host:<hostname>`. Either lookup gives the site's id, or a redirect to another name. No entry: the **No Site Here**
   page (`404`).
2. **Site to build.** `site:<siteId>` in the same namespace: the live build's id and the site's state. The states:
   - `live`: serve the build.
   - `unpublished`: **This Site Isn't Published** (`410`).
   - `suspended` (held after reports, [Abuse](abuse.md)) and `taken-down`: **This Site Isn't Available** (`451` for a
     takedown, `503` with `Retry-After` for a hold under review).
3. **Path to file.** `/` is `index.html`; `/menu` is `menu/index.html`; `/menu/` redirects (`301`) to `/menu`;
   `/index.html` and `/menu/index.html` redirect to `/` and `/menu`; a path with a file extension is that file.
   A path with `..`, a backslash, a NUL or an encoded slash is a `400`. A redirect's target is always one root path:
   leading slashes fold to one, so `//evil.example/` is never sent on as a protocol-relative address to another host.
4. **File to response.** The file is read from the sites bucket at `sites/<siteId>/<buildId>/<path>` (pictures from
   `sites/<siteId>/media/`, fonts from the shared `fonts/`). No file: the build's own `404.html` with status `404`.

Both KV reads are cached in the Worker's memory for 30 seconds and at the edge, so a busy site costs no KV read per
request. A publish or a takedown is therefore seen everywhere within about a minute (KV's own propagation), and at
once at the edge location that made it.

### Serving under `/live/<name>`

A build is the same files whichever address serves it, so a site moves between its free address and a custom domain
without a rebuild. Its pages name their own files and pages by root paths (`/menu`, `/_assets/site.<hash>.css`,
`/_media/<sha>/768`), which are right at a custom domain's root. On a free address the host puts `/live/<name>` in
front of every root path it answers (a path that starts with `/` but not `//`):

- **HTML** (the build's pages, its `404.html` and the host's own pages), through `HTMLRewriter`: `href`, `src`,
  `action`, `formaction`, `poster`, `data` and `xlink:href`; each candidate of `srcset` and `imagesrcset`; `url(...)`
  in a `style` attribute and in a `<style>` element; and the docs search's `data-docs-search` and `data-docs-root`
  (the search script puts `data-docs-root` in front of each result's path, so the search index itself stays as built).
- **CSS files**: every `url(/...)`, quoted or not.
- **Redirects**: a `Location` that is a root path. The name-moved redirect goes to `/live/<new>/...` itself.
- The **Report** page's links and its form, as any HTML.

Absolute URLs (the canonical link, `og:` tags, the sitemap and the feed) are never rewritten: the build's origin is
already the address they name ([Publishing](publishing.md) "SEO and social"). A rewritten answer loses its
`Content-Length`; its `ETag` is the build's, which is safe because the free address's URLs are its own.

## Caching

| What                                             | `Cache-Control`                                   | Edge                                |
| ------------------------------------------------ | ------------------------------------------------- | ----------------------------------- |
| `/_assets/`, `/_media/`, `/_fonts/`, `/_social/` | `public, max-age=31536000, immutable`             | cached by its build-independent key |
| HTML, `sitemap.xml`, `robots.txt`, favicon       | `public, max-age=0, must-revalidate`, with `ETag` | cached under the build's id         |
| The No Site, Unpublished and Not Available pages | `no-store`                                        | never                               |

- HTML is cached at the edge **by build**: the cache key names the build id, so a publish never waits for a purge and
  a visitor can never get the previous build's page after the switch reached their location.
- A request with `If-None-Match` equal to the file's `ETag` (its content hash) gets `304`.
- `HEAD` answers the same headers as `GET`, without a body. Other methods get `405` with `Allow: GET, HEAD`.

## Headers

Every answer carries:

- `Content-Security-Policy: default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'self'; font-src 'self'; script-src
'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none';
upgrade-insecure-requests`. No `unsafe-inline` and no third-party origin: a published page carries no inline style
  or script ([Publishing](publishing.md) "Pages"). A section that embeds another app's content (connected content)
  widens `frame-src` to that app's origin only, from the build's manifest. A page with a form (a Form or Contact
  section) widens `script-src` and `frame-src` to `https://challenges.cloudflare.com` alone, for its Turnstile check
  ("The person check" below): the build marks that page's file (`challenge` in its R2 metadata) and the host widens
  that page's policy only, so every other page keeps no third party.
- On a free address the policy also starts with `sandbox allow-scripts allow-forms allow-popups
allow-popups-to-escape-sandbox allow-downloads allow-top-navigation-to-custom-protocols` (no `allow-same-origin`).
  A free address shares the editor's origin, so the sandbox gives everything it answers (the site's pages, the host's own
  pages, a picture opened on its own) an opaque origin: nothing there can read the app's cookies or storage, reach the
  editor's windows, register a service worker, or call the app's api with the visitor's sign-in, even if a page ever
  carried script it shouldn't. `'self'` still names the address's URL, so the site's own files load as before; its
  requests are cross-site, so the browser sends them no cookies. The site's own scripts read JSON (a Docs section's
  `search.json`, a form's answer) across that opaque origin, so on a free address every JSON and web manifest answer
  carries `Access-Control-Allow-Origin: *` (fonts already do). Nothing there is private: the host reads no cookie and
  answers every visitor alike. A plain form post from a sandboxed page sends no `Referer`, so without script it comes
  back to the site's home page; the form script, which every form page carries, shows the message in place.
- `Strict-Transport-Security: max-age=31536000` (no `includeSubDomains`, no `preload`) on custom domains, whose other
  subdomains are not ours to bind. A free address sets none of its own: its host is the app's, and HSTS names a whole
  host, so a site's path may not set the editor's policy. The app's host has the one policy the platform gives it.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`,
  `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` (no `interest-cohort`: that feature
  was retired, and Chrome logs a console warning for it on every page).
- The content type from the file's extension, `charset=utf-8` for text.
- No cookie is ever set, and the host reads none. On a free address the visitor's browser sends the app's own cookies
  with every request (the site shares the editor's origin); the host never reads, forwards or echoes them, and it
  passes on to liveplanner and the api only what each form names.

## Pictures

A picture is stored once per site at its original size (`sites/<siteId>/media/<sha>.<ext>`, `sha` its content's
SHA-256). The build names its widths as `/_media/<sha>/<width>` and the original as `/_media/<sha>`.

- With the Cloudflare Images binding (`IMAGES`), the host resizes the original to the width asked (never wider than
  the original) and encodes AVIF or WebP by the request's `Accept`, else the original's format, quality 80; the
  answer is cached at the edge with `Vary: Accept`, so each size is made once per location.
- Without it (a fork without Images, and local development) the host serves the original for every width: the site
  still works, only heavier.
- A width that is not one of the build's (480, 768, 1080, 1440, 1920) is a `404`, so nobody can make the host resize
  to arbitrary sizes.

## Videos

A section's background video ([The site model](../030-site/site-model.md) "Sections and nodes") is stored like a
picture, once per site at `sites/<siteId>/media/<sha>`, and served as `/_media/<sha>` at its original size with its
own type (`video/mp4` or `video/webm`), never resized. The host answers a `Range` request with `206` and that byte
range (`Accept-Ranges: bytes`, `Content-Range`), since a browser asks for a video in parts and Safari plays none
without; a range it cannot serve is `416`. The policy's `media-src 'self'` lets only the site's own copy play.

## Fonts

Font files live once for every site, at `fonts/<sha>.woff2`, named by content, and are served at `/_fonts/<sha>.woff2`
on every address. They are the open-licensed faces of the editor's font list ([Fonts](../004-interface-design/fonts.md));
nothing else is ever written under `fonts/`.

## The pages the host itself answers

The host has three pages of its own, all small, all in livesites's neutral style (never the site's theme), each with
`<meta name="robots" content="noindex">` and no script:

| Page                      | Status  | Says                                                                              |
| ------------------------- | ------- | --------------------------------------------------------------------------------- |
| No Site Here              | 404     | "There's no site at this address." and a link to livesites.app                    |
| This Site Isn't Published | 410     | "This site isn't published at the moment."                                        |
| This Site Isn't Available | 451/503 | "This site isn't available." Nothing about why, and nothing of the site's content |

## The Report path

Every address answers `/.well-known/report` (on a free address, `/live/<name>/.well-known/report`) with livesites's
**Report This Site** page ([Abuse](abuse.md) "Reporting
a site"), served by the host, whatever the site's build holds at that path. The page posts to the api.

## Form answers

A connected form posts to its own site's address, `POST /_form/<code>` ([Connected content](../050-connected-content/connected-content.md)
"Forms"). The host takes it only for a code the live build lists (`/_host/forms.json`, which it never serves), checks
the honeypot, the time trap and the person check ("The person check"), and passes the answers on to liveplanner's public response route with the visitor's
address, so the site stays static and its Content Security Policy keeps `form-action 'self'` and `connect-src 'self'`.
A script's post gets liveplanner's answer as JSON; a plain post is sent back to the page at the form's success or
error message. Answers go through the `PLANNER_API` binding; `FORMS_API_ORIGIN`, set only in local development, names liveplanner's api instead and wins when set.

## The person check

Every post to `/_form/<code>` and `/_contact/<section id>` must carry a Cloudflare Turnstile token
(`cf-turnstile-response`) that the livesites api checks with Siteverify (`TURNSTILE_SECRET_KEY`, a secret) before
anything is passed on (Thomas, 2026-12-29, security review decision A). The honeypot, the time trap and the per-network
and per-site limits stay, in front of it. The check passes only when Siteverify says `success`, the token's `action`
is the form's (`contact` for a Contact form, `form` for a Form section), its `cdata` is the site's id, and its
`hostname` is one of the site's own addresses (the app's host for a free address, the site's custom domain while it is
its primary address), so a token made anywhere else, or for another site, is refused. With no secret set the check
fails closed: nothing is passed on. A token is redeemed once: a second post needs a new one.

- **The widget.** The build writes the site key (`TURNSTILE_SITE_KEY`, a var of the api's, public) and the site's id
  into the one form script, and `/_host/challenge.json` (never served) for the host. On a custom domain the form
  script loads `https://challenges.cloudflare.com/turnstile/v0/api.js` and renders one widget in each form, in
  `interaction-only` appearance (it shows only when Cloudflare asks the visitor to do something), puts its token on
  the post, and resets it after every answer so a retry gets a fresh one.
- **On a free address Turnstile can't run in the page.** The page's sandbox (no `allow-same-origin`, "Headers") is
  inherited by every frame in it, and Turnstile's challenge frame does not complete inside it (checked in Chromium:
  the widget renders no frame and never answers a token, while the same page unsandboxed does). Dropping the sandbox
  would hand the editor's origin to every site's pages, so instead the form script posts the form plainly there (no
  fetch), with the page it is on (`_back`), and the host answers a post with no token with its own **check page**:
  "One More Step", the livesites mark, the Turnstile widget and a Send button, the visitor's answers carried as
  hidden fields (escaped, never drawn). The page is the host's alone (no site content, no inline script or style:
  `/_host/challenge.js` and `/_host/host.css`), so it is served without the sandbox, under `default-src 'none';
  script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'self';
  img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`. When the widget answers, the
  page posts the answers again with the token, and the visitor is sent back to their page at the form's sent or
  failed message. A plain post from a custom domain with no token (script off) gets the same page.
- **What the visitor reads** when the check fails: "We couldn't check this was sent by a person. Try again." (a
  script's post gets it as `{ ok: false, message }`, status 403).
- **Who checks.** A Contact form's token goes to the api with the answers (`POST /api/site-contact`, `challenge`),
  which checks it itself, since that door is public. A Form section's token is checked by the host through the api's
  `POST /api/site-challenge` (`{ siteId, token, action }`, over the `API` binding, with the visitor's address, limited
  per network as contact posts are) before the answers go to liveplanner; only the api holds the secret.
- **Locally**, `.dev.vars.example` sets Cloudflare's documented test keys (`1x00000000000000000000AA`, whose widget
  always passes, and the secret `1x0000000000000000000000000000000AA`): their Siteverify answers carry
  `metadata.result_with_testing_key`, a fixed hostname and no action, so with a testing key only `success` is read.
  A deployed api with no secret refuses every post.

## Contact answers

A Contact section's form ([Section library](../030-site/section-library.md) "Where the answers go") posts to its
site's address, `POST /_contact/<section id>`. The build writes `/_host/contact.json` (never served): each form's
fields (id, label, kind) and where its answers go, so a post can choose nothing itself. The host takes a post only for
a section that file names, at most 64 KB, with the honeypot and the time trap a Form section's has, and passes
`{ siteId, sectionId, answers, challenge }` (each field's first value by field id, trimmed, at most 10,000 characters,
at most 50 fields, the form's own `_`-prefixed parts and the Turnstile token never among them; `challenge` the token)
to the livesites api's `POST /api/site-contact` over the `API` binding with the visitor's network. The api checks the
token ("The person check"), reads the live build's `contact.json` again, keeps only the answers to the fields it names, limits posts per network
and per site (`CONTACT_RATE_LIMITER`, 5 a minute each), and either emails the site owner's verified account email
(`EMAIL`, Reply-To the visitor) or asks liveplanner's internal `POST /api/internal/site-contact` for one card with
livesites's key (`LIVEPLANNER_KEY`, liveplanner's `LIVEPLANNER_KEY_LIVESITES`), with each answer by its field's label
(`answers: [{ label, value }]`) so the card fills the fields its type has of the same names. Nothing is kept by livesites. A script's
post gets `{ ok }` or `{ ok: false, message }` as JSON; a plain post is sent back to the page at the form's sent or
failed message (its `Referer`'s path on the same host, and never one that starts `//`, else the home page) (`#form-sent-<section id>`, `#form-error-<section id>`). A page with a Contact form carries the one form
script a Form section's does.

## Local development

`corepack pnpm --filter @livesites/host dev` runs the host on **3820**, with the local R2 bucket and KV namespace
shared with the api's `wrangler dev` (the host persists to the api's own local state, `apps/api/.wrangler/state`), so
a publish from a local editor is served at once.

- A site is browsed through the local router as everywhere else: `http://localhost:3700/live/<name>`. The router's
  local env forwards `/live/<name>` to `HOST_ORIGIN` (`http://127.0.0.1:3820`).
- `wrangler dev` rewrites every request's `Host` to the routes' zone, so locally the host can't tell its app's host by
  name: with `LOCAL_HOSTS` on (it is in `.dev.vars.example`, never in a deployed Worker) any host's `/live/<name>` is
  that name's free address, and a free address never redirects to a custom domain.
- `node --import ../../../scripts/ts-source-hooks.mjs scripts/publish-local.ts [template] [name]` in `apps/api`
  publishes a site template into this local state through the real publish (fonts from Google Fonts), for checking
  the host and the built pages without the editor.
- A request's `Host` header (curl's `-H 'Host: www.example.com'`) is read as any hostname is, so a custom domain can
  be tried with curl straight at 3820.

## Logs

Each answer outside the 2xx and 3xx ranges logs one line, `[host] <status> <reason>` with the site id (never the
visitor's address or path query), so a takedown or a broken build is seen in the Worker's logs.
