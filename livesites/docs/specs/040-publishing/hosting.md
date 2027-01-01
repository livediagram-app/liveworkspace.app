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
`liveworkspace`, `livediagram`, `liveplanner`, `livedocuments`, `livedesign`, `livehuddle`, `liveknowledge`, and the
[example sites](#example-sites)' `harbourandhearth`, `northwind` and `okaforlowe`.
`sites` is the custom domains' target ([Custom domains](custom-domains.md) "The record"). The list stays as it was
when names were subdomains, so a name stays valid if they become subdomains again. `/live/_next/` is the editor's own
assets, which no name can reach: a name starts with a letter or a digit.

### Example sites

The three sites the landing page shows ([Marketing site](../019-marketing/marketing-site.md) "Example sites") are real
sites at `/live/harbourandhearth`, `/live/northwind` and `/live/okaforlowe`, on every environment.

- They are **site documents kept in the repo** (`packages/example-sites`), built by the same static build as everyone's
  sites each time the host is built, so they show what the product publishes and can't fall behind it.
- They belong to no account and have no registry entry. Their names are reserved, so nobody can claim, edit, unpublish
  or lose one, and a deploy is all production needs.
- The host answers them **before it looks an address up**, from files shipped inside its own deploy. Each site is a
  module of its own, read the first time its name is asked for, so any other site's request does no more than compare a
  name, and the host starts no slower. No bucket, namespace or binding is read.
- Everything they answer carries `X-Robots-Tag: noindex`, each page says `noindex` too, and they have no `sitemap.xml`
  or `robots.txt`.
- They take nothing: no form, and any method but `GET` and `HEAD` is a `405`. They have no Report page and link to none,
  and their visits are not counted.
- Paths, redirects, caching, the sandbox and the rest of the headers are any free address's. Their pictures are
  drawings (SVG), served at their own address whatever width is asked for.

### Environments

| Environment | Free addresses                              | `APP_HOST`               | Custom domains' target        |
| ----------- | ------------------------------------------- | ------------------------ | ----------------------------- |
| Production  | `https://www.livesites.app/live/<name>`     | `www.livesites.app`      | `sites.livesites.app`         |
| Staging     | `https://staging.livesites.app/live/<name>` | `staging.livesites.app`  | `sites-staging.livesites.app` |
| Local       | `http://localhost:3700/live/<name>`         | any host (`LOCAL_HOSTS`) | none                          |

- The router answers the app's host and forwards `/live/<name>` and everything under it to the host over its `HOST`
  binding, path kept ([Router app](../016-platform/router-app.md) "Published sites"). The host has no route of its
  own on the app's host, and none at all on staging, which it is reached on only through the staging router.
- In production the host takes the zone route `*/*` when custom domains are switched on, and has no route until then
  ([Custom domains](custom-domains.md) "Setting it up"). The platform's own hostnames (www, staging, mcp)
  are Worker custom domains, which Cloudflare answers before any route.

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
  and an embedded file's `data-ask` (the search script puts `data-docs-root` in front of each result's path, so the search index itself stays as built).
- **CSS files**: every `url(/...)`, quoted or not.
- **Redirects**: a `Location` that is a root path. The name-moved redirect goes to `/live/<new>/...` itself.
- The **Report** page's links and its form, as any HTML.

Absolute URLs (the canonical link, `og:` tags, the sitemap and the feed) are never rewritten: the build's origin is
already the address they name ([Publishing](publishing.md) "SEO and social"). A rewritten answer loses its
`Content-Length`; its `ETag` is the build's, which is safe because the free address's URLs are its own.

## Caching

| What                                                 | `Cache-Control`                                   | Edge                                |
| ---------------------------------------------------- | ------------------------------------------------- | ----------------------------------- |
| `/_assets/`, `/_media/`, `/_fonts/`, `/_social/`     | `public, max-age=31536000, immutable`             | cached by its build-independent key |
| HTML, `sitemap.xml`, `robots.txt`, favicon           | `public, max-age=0, must-revalidate`, with `ETag` | cached under the build's id         |
| `/_file/<code>/still`, one of our own files' picture | `public, max-age=30`                              | never                               |
| `/_file/<code>`, its name                            | `no-store`                                        | never                               |
| The No Site, Unpublished and Not Available pages     | `no-store`                                        | never                               |

- HTML is cached at the edge **by build**: the cache key names the build id, so a publish never waits for a purge and
  a visitor can never get the previous build's page after the switch reached their location.
- A request with `If-None-Match` equal to the file's `ETag` (its content hash) gets `304`.
- `HEAD` answers the same headers as `GET`, without a body. Other methods get `405` with `Allow: GET, HEAD`.

## Headers

Every answer carries:

- `Content-Security-Policy: default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'self'; font-src 'self'; script-src
'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none';
upgrade-insecure-requests`. No `unsafe-inline` and no third-party origin: a published page carries no inline style
  or script ([Publishing](publishing.md) "Pages"). A page with a
  video or an embed ([Video and embeds](../030-site/video-and-embeds.md) "Containment") also has a `frame-src` of the
  origins that very page uses: kept with its file (`frames` in the object's metadata), and let through only where the
  site's record (`frameOrigins`) lists it too. No other page has one, and no page on a free address. On a custom domain `form-action` also
  names the app's own origin (`https://www.livesites.app`, staging `https://staging.livesites.app`), since a form's
  post is sent on there for the person check ("The person check" below) and the browser holds a form's redirect to
  `form-action` too. No site page loads anything from Cloudflare.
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
- No site's address ever sets or reads a cookie. The check page on the app's host has one of its own ("When it can't
  be sent" below), sent to that page's address alone, and the host reads no other. On a free address the visitor's browser sends the app's own cookies
  with every request (the site shares the editor's origin); the host never reads, forwards or echoes them, and it
  passes on to liveplanner and the api only what each form names.

## Counting visits

The host counts each page it serves to a person, as daily totals: no cookie, no script, and nothing about the visitor
kept or logged. What counts, what is kept and for how long is in
[Site dashboard](site-dashboard.md#what-is-counted). It reads the request's `Referer`, `Sec-Fetch-*` and `User-Agent` to
decide and keeps only the referring website's name. The count is sent after the answer, over the `COUNTS` binding; with no
binding nothing is counted, and a failed count never changes an answer.

## Pictures

A picture is stored once per site at its original size (`sites/<siteId>/media/<sha>.<ext>`, `sha` its content's
SHA-256). The build names its widths as `/_media/<sha>/<width>` and the original as `/_media/<sha>`.

- With the Cloudflare Images binding (`IMAGES`), the host resizes the original to the width asked (never wider than
  the original) and encodes AVIF or WebP by the request's `Accept`, else the original's format, quality 80; the
  answer is cached at the edge with `Vary: Accept`, so each size is made once per location.
- Without it (a fork without Images, and local development) the host serves the original for every width: the site
  still works, only heavier.
- When Images refuses a resize (a picture it can't read, or the account past its month's free transformations: the
  launch runs on Images' free allowance, owner 2026-12-29), the host serves the original with an `-original` ETag and
  does not cache it, so the next request asks Images again and a refusal never stands in for the resized picture.
- Two more names are shapes rather than widths: `/_media/<sha>/icon` is the picture cut to a 180 by 180 PNG (a
  favicon) and `/_media/<sha>/card` to a 1200 by 630 JPEG on white (a shared link's picture; every crawler reads
  JPEG). Both are cut from the middle, never stretched, and fall back to the original as a width does.
- A width that is not one of the build's (480, 768, 1080, 1440, 1920) is a `404`, so nobody can make the host resize
  to arbitrary sizes.

## Our own files' names and pictures

An embed of one of our own files ([Video and embeds](../030-site/video-and-embeds.md) "What the page carries of a file")
asks its name at `/_file/<code>` and its picture at `/_file/<code>/still`, on the site's own address, so the policy
names no new origin. The host answers only on a live site, and passes the code, the tab and **its own site's id** to the
api's `GET /api/site-file/<siteId>/<code>[/still]` over the `API` binding, with the visitor's address to limit by.
`/_file/<code>` is JSON, `no-store`. The still is an image alone (SVG, PNG, JPEG or WebP; any other type is a `404`, and every `404` and `503` of it has an empty picture for its body, so no
browser draws a broken one), sent
under `default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox`, so a drawing opened on its own runs nothing,
with `public, max-age=30`; every other answer is `no-store`. Neither is kept at the edge. When the api can't be reached
both are `503`, which the page reads as "not known", never as gone.

## Videos

A section's background video ([The site model](../030-site/site-model.md) "Sections and nodes") is stored like a
picture, once per site at `sites/<siteId>/media/<sha>`, and served as `/_media/<sha>` at its original size with its
own type (`video/mp4` or `video/webm`), never resized. The host answers a `Range` request with `206` and that byte
range (`Accept-Ranges: bytes`, `Content-Range`), since a browser asks for a video in parts and Safari plays none
without; a range it cannot serve is `416`. The policy's `media-src 'self'` lets only the site's own copy play.
A video a visitor plays from a file link is the same copy, and its captions are kept and served the same way
(`text/vtt`), readable from a free address's sandboxed page as its fonts are.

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
address, so the site stays static and its Content Security Policy keeps `connect-src 'self'` and a `form-action` of
its own address and the app's (the check page). The visitor is sent back to the page at the form's success message, or
gets their answers back ("When it can't be sent"). A response that gets no answer in 20 seconds counts as failed, and
each try carries the same `sendId`, so liveplanner takes it once. Answers go through the `PLANNER_API` binding; `FORMS_API_ORIGIN`, set only in local development, names liveplanner's api instead and wins when set.

A **Date and Time** answer is the day and time the visitor chose, on their own clock: the check page's script sends the
browser's time zone with the token, and the host passes the answer on as its UTC instant with that zone
(`2027-01-05T13:00:00Z[Europe/Paris]`), as liveplanner's own form does. A post with no script is never sent ("The
person check"), so no zone is guessed for one. A line break in a written answer counts as one character.

## The person check

Every Form and Contact answer must pass a Cloudflare Turnstile check that the livesites api makes with Siteverify
(`TURNSTILE_SECRET_KEY`, a secret) before anything is passed on (Thomas, 2026-12-29, security review decision A). The
honeypot, the time trap and the per-network and per-site limits stay, in front of it. The check happens in one place
only, livesites's own **check page** on the app's host, never on a site's address (Thomas, 2026-12-29, option A: "send
every custom-domain form through the 'One More Step' page on www.livesites.app, so only our own two hostnames are
needed"). So the widget needs only `www.livesites.app` and `staging.livesites.app`, however many custom domains there are.
It is the platform's one widget, shared with liveworkspace accounts (site key `0x4AAAAAAFlfZFYIdJsaQor8`, Thomas,
2026-12-30), with those two hostnames added.

The check passes only when Siteverify says `success`, the token's `action` is the form's (`contact` for a Contact
form, `form` for a Form section), its `cdata` is the site's id, and its `hostname` is the app's own host (the host of
the api's `APP_BASE_URL`: `www.livesites.app`, staging `staging.livesites.app`), so a token made anywhere else, or for
another site, is refused. With no secret set the check fails closed: nothing is passed on. A token is redeemed once.

- **One path, every address.** The form script, which every form page carries, posts the form plainly (no fetch),
  with the page it is on (`_back`), on a free address and a custom domain alike; with no script the browser posts it
  the same way. (A free address's page couldn't run Turnstile anyway: its sandbox, "Headers", is inherited by every
  frame in it, and Turnstile's challenge frame does not complete inside it.) The host checks the post as before (a
  form the live build names, the honeypot, the time trap, some answers), then keeps the answers for the check: it
  stores them in `SITES_KV` under `check:<id>` (a random 128-bit id, base64url), for 10 minutes, with the site, its
  build, the form, the site's address as the visitor knows it, the page to come back to, the post's own id (`send`) and
  a key, and answers `303` to `<app origin>/live/_check/<id>?k=<key>`, which swaps the key for a cookie and redirects
  to the address without it ("When it can't be sent"). No answer ever rides in a URL. At most 5 checks a minute are kept per network
  (`CHECK_RATE_LIMITER` on the host); past that the answers are given back ("When it can't be sent"). A script's post
  (`Accept: application/json`) can't be checked and gets the refusal as JSON, status 403. A post that already carries
  a token (`cf-turnstile-response`, only ever made on the check page) is checked and passed on at once.
- **The check page**, `GET /live/_check/<id>` on the app's host (the router forwards `/live/_check/*` to the host,
  [Router](../016-platform/router-app.md) "Published sites"): the livesites mark, "One More Step", one line naming the
  site's address ("Confirm you're a person to send your message to harbour.example.", "your answers" for a Form
  section), the widget and a Send button, in light and dark, fitting a phone. No site content: the address is the
  only thing of the site's on it, escaped. Its files are the host's own (`/live/_check/host.css`,
  `/live/_check/check.js`), so it is served without the sandbox, `no-store` and `noindex`, under `default-src 'none';
img-src 'self' data:; style-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src
https://challenges.cloudflare.com; connect-src 'self'; base-uri 'none'; form-action 'self' <the site's origin>;
frame-ancestors 'none'`. An id that is unknown, used or out of time gets "This Step Has Expired" and "Go back to
  the page and send it again." (410). Send opens once the widget answers, or when it fails or takes over 10 seconds,
  and sends once however often it is pressed.
- **Send.** When the widget answers, the page posts its token to its own address. The host checks the site is still live and that the page to come back to is still
  the site's own: an `http(s)` address whose host's `host:` record names the same site, a custom domain at its root
  or the free address `/live/<name>/...` on the app's host. Anything else is never redirected to. Then
  the token is checked and the answers passed on (below). Once they are sent the host drops them, keeping only the way
  back for the rest of their 10 minutes, and sends the visitor back (`303`) to their page at the form's sent message
  (`#form-sent-<section id>`); a second press or a refresh goes there too. KV is not atomic, so two posts racing could
  both read them: each needs its own token, and both carry the same `send` id, which each receiving end takes once. When
  they can't be sent they stay kept ("When it can't be sent").
- **What the visitor reads** when the check fails: "We couldn't check this was sent by a person. Try again." (a
  script's post gets it as `{ ok: false, message }`, status 403), on the page that gives the answers back.
- **Who checks.** A Contact form's token goes to the api with the answers (`POST /api/site-contact`, `challenge`),
  which checks it itself, since that door is public. A Form section's token is checked by the host through the api's
  `POST /api/site-challenge` (`{ siteId, token, action }`, over the `API` binding, with the visitor's address, limited
  per network as contact posts are) before the answers go to liveplanner; only the api holds the secret.
- **The site key.** The build writes the site key (`TURNSTILE_SITE_KEY`, a var of the api's, public) to
  `/_host/challenge.json` (never served) for the check page, and tells the form script a check is on. A build with
  no key sends in place, and its posts are refused.
- **Locally**, `.dev.vars.example` sets Cloudflare's documented test keys (`1x00000000000000000000AA`, whose widget
  always passes on any hostname, and the secret `1x0000000000000000000000000000000AA`): their Siteverify answers
  carry `metadata.result_with_testing_key`, a fixed hostname and no action, so with a testing key only `success` is
  read. The host's `APP_ORIGIN` (`http://localhost:3700`, the router, in `.dev.vars.example`) names where the check
  page is; deployed, it is `https://<APP_HOST>`. A deployed api with no secret refuses every post.

## When it can't be sent

A visitor whose form can't be sent never has to write it again. They get the host's **failed page**: "Your Message
Wasn't Sent" ("Your Answers Weren't Sent" for a Form section), what went wrong in plain words, Try Again where trying
can help, Back to the page, and **What You Wrote**, every answer under its question's words, as text to copy, a date in
words (`Fri, 5 Mar 2027, 14:30`). The site's own page is never refilled: it is one cached copy for everyone, and a free address's can store nothing.

**Where it is answered.**

- _Before the answers are kept_ (sent too quickly, too many from the network, KV out of reach, too long, empty, a form
  gone from the site): in the answer to the post itself, at the site's own address. Nothing is stored. Try Again posts
  the same answers there again.
- _After the check page_: on the check page's own address. The kept answers stay for what is left of their 10 minutes,
  never longer. Try Again goes back to the check page, since a token works once, and sends from there.

**What each failure offers.**

| Failure                                                                                     | Offers                                         |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| A service down or silent, the check refused, unfinished or unavailable, too many, too quick | Try Again                                      |
| Still being sent (an earlier try has the message)                                           | Try Again in a minute, never sent twice        |
| An answer refused or too long                                                               | That answer to change there, then Try Again    |
| The same, when one is a choice, a date or a mark                                            | Back to the page, and the answers to copy      |
| The form closed, full or gone, its plan gone, the site offline, nothing written             | The answers to copy                            |
| It may have arrived and nobody can say (an email the service never answered for)            | The answers to copy, and that it may have gone |

A message is never cut short unsaid: a Contact answer over 10,000 characters, or a whole over 64 KB, is refused with
the long answer named. Up to 512 KB is read so that it can be given back.

**Who can read it.** The answers are personal, and the check page's address is not enough to see them. The host makes a
second random key with each kept post and hands it over once, in the redirect to the check page, which keeps it in a
cookie (`ls_check`: HttpOnly, `SameSite=Lax`, Secure, 10 minutes, its `Path` that one address) and drops it from the
address. Only a browser with the cookie is shown the answers or may change them; another that has the address, or one
that blocks cookies, can still send them but reads only that they are kept. Opening the address shows the check page,
never the answers. Both pages are `no-store`, with `Referrer-Policy: strict-origin`, so the address is told to no other
page. The failed page runs no script, Turnstile's included. Nothing of an answer is logged.

**A failed page left open** past the 10 minutes still gives the answers back: Try Again carries what the page showed,
and the host shows it once more to copy. It does so only for a post from its own page (`Origin`).

**Sent once.** Every try of one post carries its `send` id. liveplanner takes a response once per id
([liveplanner's forms](../../../../liveplanner/docs/specs/030-forms/forms.md)), and the api a Contact message
("Contact answers").

It works with no script: the heading takes the focus as the page opens (`autofocus`), so a screen reader starts at what
happened, and the page's title says it too. A changed answer's error is its field's description.

## Contact answers

A Contact section's form ([Section library](../030-site/section-library.md) "Where the answers go") posts to its
site's address, `POST /_contact/<section id>`. The build writes `/_host/contact.json` (never served): each form's
fields (id, label, kind) and where its answers go, so a post can choose nothing itself. The host takes a post only for
a section that file names, at most 64 KB, with the honeypot and the time trap a Form section's has, and passes
`{ siteId, sectionId, answers, challenge }` (each field's first value by field id, trimmed, at most 10,000 characters,
at most 50 fields, the form's own `_`-prefixed parts and the Turnstile token never among them; `challenge` the token,
once the check page has one, and `sendId` the post's own id) to the livesites api's `POST /api/site-contact` over the `API` binding with the visitor's network. The api checks the
token ("The person check"), reads the live build's `contact.json` again, keeps only the answers to the fields it names, limits posts per network
and per site (`CONTACT_RATE_LIMITER`, 5 a minute each), and either emails the site owner's verified account email
(`EMAIL`, Reply-To the visitor) or asks liveplanner's internal `POST /api/internal/site-contact` for one card with
livesites's key (`LIVEPLANNER_KEY`, liveplanner's `LIVEPLANNER_KEY_LIVESITES`), with each answer by its field's label
(`answers: [{ label, value }]`) so the card fills the fields its type has of the same names. Nothing is kept by livesites beyond
the 10 minutes the check page holds the answers. A card refused (403), or one liveplanner says it never made because
it couldn't tell whether it may (503 `not_checked`), is emailed instead ([Section library](../030-site/section-library.md)
"Who chose the plan"); the api sends a Contact email before it answers, and one that fails is refused (503). The visitor
is sent back to the page at the form's sent message (its `Referer`'s path on the same host, and never one that starts `//`, else the home page) (`#form-sent-<section id>`), or gets
their message back ("When it can't be sent").

**A message sent twice is delivered once.** The api notes each message's `sendId` in the site registry: that it is being
sent, and then that it was. A try that finds it sent is answered as sent, and one that finds another try still sending
it is told so (409 `sending`). A card is made by the same id, so a plan may be asked again after a silence. An email
can't be: when the email service gives no answer the message counts as still being sent until it does, and if it never
does the message is not sent again (409 `unsure`). A message whose card may have been made is never emailed as well. The
note is the id and a time, nothing of the message or its writer, and is cleared by the next message after 15 minutes.
The host waits at most 40 seconds for the api. A page with a Contact form carries the one form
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
visitor's address or path query; a count that could not be sent logs `[host] counts not sent` with no site, page or
visitor), so a takedown or a broken build is seen in the Worker's logs.
