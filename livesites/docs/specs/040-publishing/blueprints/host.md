# Blueprint: the host Worker (`apps/host`)

Derived from [Hosting](../hosting.md) and [Abuse](../abuse.md) "Reporting a site". `livesites/apps/host`,
`@livesites/host`, Worker `livesites-host` (staging `livesites-host-staging`).

## Modules

| File                   | Does                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts`         | The fetch handler: method gate, hostname, lookup, dispatch                                                                |
| `src/hostname.ts`      | `siteHostOf(request, env)`: lower-cased hostname, the `.localhost`, `?site=` and remembered-cookie forms; `devSiteCookie` |
| `src/lookup.ts`        | `lookupHost`, `lookupSite`: KV reads behind a 30 s in-memory cache                                                        |
| `src/paths.ts`         | `resolvePath(pathname)`: a build file, a picture, a font, the report path, a redirect or `bad`                            |
| `src/serve.ts`         | R2 to response: content type, ETag, 304, HEAD, cache headers, edge cache                                                  |
| `src/media.ts`         | `/_media/<sha>[/<width>]` (the Images binding when bound) and `/_fonts/<sha>.woff2`                                       |
| `src/headers.ts`       | `securityHeaders(site)`: CSP, HSTS and the rest                                                                           |
| `src/pages.ts`         | No Site Here, Not Published, Not Available, Report This Site, Thanks, and their `/_host/host.css`                         |
| `src/report.ts`        | Reads the report form's `POST` and forwards it to the api                                                                 |
| `src/content-types.ts` | Extension to content type                                                                                                 |

## Bindings

`SITES_BUCKET` (R2, read), `SITES_KV` (KV, read), `IMAGES` (Images, optional), `API` (service binding to
`livesites-api`, optional; `API_ORIGIN` the fallback URL), vars `SITES_DOMAIN`, `LOCAL_HOSTS` (dev only).
Routes: `*.livesites.app/*` (free addresses) and `*/*` (custom hostnames through Cloudflare for SaaS), on the
`livesites.app` zone; `workers_dev = false`.

## Rules

- Only `GET` and `HEAD`, and `POST` on `/.well-known/report`; otherwise `405`.
- Edge cache key: `https://cache.livesites.invalid/<siteId>/<buildId>/<path>` for build files (a build's files never
  change), `https://cache.livesites.invalid/<siteId>/media/<sha>/<width>.<format>` for pictures; `caches.default`, written with
  `waitUntil`. The visitor's response keeps the HTML's `max-age=0, must-revalidate`; the cached copy is stored with
  `s-maxage=31536000`.
- `ETag` is the file's build hash for HTML (from R2 `customMetadata.hash`), the R2 `etag` otherwise; a picture's is its sha and variant.
- A KV miss for `host:` is cached as a miss for 30 s too, so a scan of random names costs one read per name per isolate
  per 30 s.
- A picture is served only at the widths a build names (480, 768, 1080, 1440, 1920) or its own; any other is a 404,
  so nobody can make the host resize to arbitrary sizes. AVIF, else WebP, by `Accept` (`Vary: Accept`); SVG and GIF
  as they are; a picture Images can't read is served as uploaded.
- The report path answers on every address whatever the site's state, so a taken-down site can still be reported.
- The report form posts `reason`, `note`, `email` and a hidden `host`; the host adds nothing else and forwards it as
  JSON to `POST /api/site-reports` with the visitor's `CF-Connecting-IP`, then answers the Thanks page (`303` to
  `/.well-known/report?sent=1`).

## Local development

Port **3820**, inspector 9839; `wrangler dev --persist-to ../../.wrangler-sites` in both the api and the host, so they
share the local bucket and namespace. `.dev.vars.example` sets `LOCAL_HOSTS=true` and `API_ORIGIN=http://localhost:9387`.

## Tests

`index.test.ts` drives the handler end to end with in-memory R2 and KV fakes (`src/testing.ts`): paths, types, 304,
HEAD, cache headers, the 404 page, every state, redirects, pictures and the Images binding, fonts, the report form and
its forwarding, and the local hostnames.
