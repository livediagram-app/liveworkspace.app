# Hosting

Where a published site is served from: the **host**, one Cloudflare Worker (`apps/host`, `livesites-host`) that
answers every site's every address from the files a publish made ([Publishing](publishing.md)). The host holds no
business logic beyond finding the site and serving its files; publishing, addresses and moderation are the api's.

## Addresses

- Every published site has a **free address**, `<name>.livesites.app` ([Publishing](publishing.md) "The address").
  The domain is one setting, `SITES_DOMAIN` ("Environments" below), so a fork serves its sites from its own domain.
- A Pro site may add a **custom domain** ([Custom domains](custom-domains.md)); it serves the same build as the free
  address.
- An old name after Change Address redirects (`301`) to the new one, path and query kept, for 30 days.

### Reserved names

These names are never a site's, because the platform uses them or they would mislead: `www`, `staging`, `mcp`,
`mcp-staging`, `api`, `app`, `apps`, `admin`, `administrator`, `sites`, `site`, `static`, `assets`, `cdn`, `media`,
`img`, `images`, `fonts`, `mail`, `email`, `smtp`, `imap`, `pop`, `ftp`, `ns1`, `ns2`, `dns`, `help`, `support`,
`docs`, `status`, `blog`, `news`, `about`, `pricing`, `login`, `signin`, `sign-in`, `signup`, `sign-up`, `account`,
`accounts`, `auth`, `oauth`, `sso`, `billing`, `pay`, `payments`, `security`, `abuse`, `report`, `legal`,
`privacy`, `terms`, `community`, `explorer`, `design`, `editor`, `preview`, `dev`, `test`, `localhost`, `livesites`,
`liveworkspace`, `livediagram`, `liveplanner`, `livedocuments`, `livedesign`, `livehuddle`, `liveknowledge`.
`sites` is the custom domains' target ([Custom domains](custom-domains.md) "The record").

### Environments

| Environment | Free addresses                       | Custom domains' target        |
| ----------- | ------------------------------------ | ----------------------------- |
| Production  | `<name>.livesites.app`               | `sites.livesites.app`         |
| Staging     | `<name>.staging.livesites.app`       | `sites-staging.livesites.app` |
| Local       | `http://localhost:3820/?site=<name>` | none                          |

- `www`, `staging` and `mcp` under `livesites.app` are the platform's own Worker custom domains, which Cloudflare
  answers before any route, so the host's `*.livesites.app/*` route never sees them.
- Staging's wildcard is a second-level one (`*.staging.livesites.app`), which Cloudflare's free certificate does not
  cover: it needs an Advanced Certificate on the zone (an owner step, [Platform registration](../016-platform/platform-registration.md)).

## Finding a site

A request is answered in this order:

1. **Host to site.** The request's hostname (lower-cased, port dropped) is looked up as `host:<hostname>` in the
   sites KV namespace: the site's id, or a redirect to another name. No entry: the **No Site Here** page (`404`).
2. **Site to build.** `site:<siteId>` in the same namespace: the live build's id and the site's state. The states:
   - `live`: serve the build.
   - `unpublished`: **This Site Isn't Published** (`410`).
   - `suspended` (held after reports, [Abuse](abuse.md)) and `taken-down`: **This Site Isn't Available** (`451` for a
     takedown, `503` with `Retry-After` for a hold under review).
3. **Path to file.** `/` is `index.html`; `/menu` is `menu/index.html`; `/menu/` redirects (`301`) to `/menu`;
   `/index.html` and `/menu/index.html` redirect to `/` and `/menu`; a path with a file extension is that file.
   A path with `..`, a backslash, a NUL or an encoded slash is a `400`.
4. **File to response.** The file is read from the sites bucket at `sites/<siteId>/<buildId>/<path>` (pictures from
   `sites/<siteId>/media/`, fonts from the shared `fonts/`). No file: the build's own `404.html` with status `404`.

Both KV reads are cached in the Worker's memory for 30 seconds and at the edge, so a busy site costs no KV read per
request. A publish or a takedown is therefore seen everywhere within about a minute (KV's own propagation), and at
once at the edge location that made it.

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

- `Content-Security-Policy: default-src 'none'; img-src 'self' data:; style-src 'self'; font-src 'self'; script-src
'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none';
upgrade-insecure-requests`. No `unsafe-inline` and no third-party origin: a published page carries no inline style
  or script ([Publishing](publishing.md) "Pages"). A section that embeds another app's content (connected content)
  widens `frame-src` to that app's origin only, from the build's manifest.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` on free addresses, and `max-age=31536000`
  (no `includeSubDomains`, no `preload`) on custom domains, whose other subdomains are not ours to bind.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`,
  `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` (no `interest-cohort`: that feature
  was retired, and Chrome logs a console warning for it on every page).
- The content type from the file's extension, `charset=utf-8` for text.
- No cookie is ever set, and the host reads none.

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

Every address answers `/.well-known/report` with livesites's **Report This Site** page ([Abuse](abuse.md) "Reporting
a site"), served by the host, whatever the site's build holds at that path. The page posts to the api.

## Form answers

A connected form posts to its own site's address, `POST /_form/<code>` ([Connected content](../050-connected-content/connected-content.md)
"Forms"). The host takes it only for a code the live build lists (`/_host/forms.json`, which it never serves), checks
the honeypot and the time trap, and passes the answers on to liveplanner's public response route with the visitor's
address, so the site stays static and its Content Security Policy keeps `form-action 'self'` and `connect-src 'self'`.
A script's post gets liveplanner's answer as JSON; a plain post is sent back to the page at the form's success or
error message. Answers go through the `PLANNER_API` binding; `FORMS_API_ORIGIN`, set only in local development, names liveplanner's api instead and wins when set.

## Contact answers

A Contact section's form ([Section library](../030-site/section-library.md) "Where the answers go") posts to its
site's address, `POST /_contact/<section id>`. The build writes `/_host/contact.json` (never served): each form's
fields (id, label, kind) and where its answers go, so a post can choose nothing itself. The host takes a post only for
a section that file names, at most 64 KB, with the honeypot and the time trap a Form section's has, and passes
`{ siteId, sectionId, answers }` (each field's first value by field id, trimmed, at most 10,000 characters, at most 50
fields) to the livesites api's `POST /api/site-contact` over the `API` binding with the visitor's network. The api
reads the live build's `contact.json` again, keeps only the answers to the fields it names, limits posts per network
and per site (`CONTACT_RATE_LIMITER`, 5 a minute each), and either emails the site owner's verified account email
(`EMAIL`, Reply-To the visitor) or asks liveplanner's internal `POST /api/internal/site-contact` for one card with
livesites's key (`LIVEPLANNER_KEY`, liveplanner's `LIVEPLANNER_KEY_LIVESITES`). Nothing is kept by livesites. A script's
post gets `{ ok }` or `{ ok: false, message }` as JSON; a plain post is sent back to the page at the form's sent or
failed message (`#form-sent-<section id>`, `#form-error-<section id>`). A page with a Contact form carries the one form
script a Form section's does.

## Local development

`corepack pnpm --filter @livesites/host dev` runs the host on **3820**, with the local R2 bucket and KV namespace
shared with the api's `wrangler dev` (the same `--persist-to` folder, `livesites/.wrangler-sites`), so a publish from
a local editor is served at once.

- `http://localhost:3820/?site=<name>` serves the site named `<name>` and remembers the pick in a local-only cookie
  (`livesites_dev_site`, `HttpOnly`, `SameSite=Lax`), so the site's own links keep serving it. This is the form to
  browse with: `wrangler dev` rewrites every request's `Host` to the routes' zone, so the hostname the browser sent
  never reaches the Worker. Only when `LOCAL_HOSTS` is on (it is in `.dev.vars.example`, never in a deployed
  Worker).
- `http://<name>.localhost:3820` is read as `<name>.<SITES_DOMAIN>` where the Host arrives as sent (the tests, a
  plain `workerd`), with `LOCAL_HOSTS` on too.
- `node --import ../../../scripts/ts-source-hooks.mjs scripts/publish-local.ts [template] [name]` in `apps/api`
  publishes a site template into this local state through the real publish (fonts from Google Fonts), for checking
  the host and the built pages without the editor.
- A request's `Host` header (curl's `-H 'Host: harbour.livesites.app'`) is read as any hostname is.

## Logs

Each answer outside the 2xx and 3xx ranges logs one line, `[host] <status> <reason>` with the site id (never the
visitor's address or path query), so a takedown or a broken build is seen in the Worker's logs.
