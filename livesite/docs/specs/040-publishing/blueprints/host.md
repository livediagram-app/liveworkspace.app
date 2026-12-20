# Blueprint: the host Worker (`apps/host`)

Derived from [Hosting](../hosting.md) and [Abuse](../abuse.md) "Reporting a site". `livesite/apps/host`,
`@livesite/host`, Worker `livesite-host` (staging `livesite-host-staging`).

## Modules

| File                   | Does                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `src/index.ts`         | The fetch handler: method gate, hostname, lookup, dispatch                                        |
| `src/hostname.ts`      | `siteHostOf(request, env)`: lower-cased hostname, the `.localhost` and `?site=` forms             |
| `src/lookup.ts`        | `lookupHost`, `lookupSite`: KV reads behind a 30 s in-memory cache                                |
| `src/paths.ts`         | `resolvePath(pathname)`: `{ kind: 'file', key }`, `{ kind: 'redirect', to }` or `{ kind: 'bad' }` |
| `src/serve.ts`         | R2 to response: content type, ETag, 304, HEAD, cache headers, edge cache                          |
| `src/media.ts`         | `/_media/<sha>[/<width>]`, the Images binding when bound                                          |
| `src/headers.ts`       | `securityHeaders(site)`: CSP, HSTS and the rest                                                   |
| `src/pages.ts`         | No Site Here, Not Published, Not Available, Report This Site, Thanks                              |
| `src/report.ts`        | `GET`/`POST /.well-known/report`, forwarding to the api                                           |
| `src/content-types.ts` | Extension to content type                                                                         |

## Bindings

`SITES_BUCKET` (R2, read), `SITES_KV` (KV, read), `IMAGES` (Images, optional), `API` (service binding to
`livesite-api`, optional; `API_ORIGIN` the fallback URL), vars `SITES_DOMAIN`, `LOCAL_HOSTS` (dev only).
Routes: `*.livesite.app/*` (free addresses) and `*/*` (custom hostnames through Cloudflare for SaaS), on the
`livesite.app` zone; `workers_dev = false`.

## Rules

- Only `GET` and `HEAD`, and `POST` on `/.well-known/report`; otherwise `405`.
- Edge cache key: `https://cache.livesite/<siteId>/<buildId><path>` for build files (a build's files never change),
  `https://cache.livesite/<siteId>/media/<sha>/<w>?<format>` for pictures; `caches.default`, written with
  `waitUntil`. The visitor's response keeps the HTML's `max-age=0, must-revalidate`; the cached copy is stored with
  `s-maxage=31536000`.
- `ETag` is the file's build hash for HTML (from R2 `customMetadata.hash`), the R2 `httpEtag` otherwise.
- A KV miss for `host:` is cached as a miss for 30 s too, so a scan of random names costs one read per name per isolate
  per 30 s.
- The report form posts `reason`, `note`, `email` and a hidden `host`; the host adds nothing else and forwards it as
  JSON to `POST /api/site-reports` with the visitor's `CF-Connecting-IP`, then answers the Thanks page (`303` to
  `/.well-known/report?sent=1`).

## Local development

Port **3820**, inspector 9839; `wrangler dev --persist-to ../../.wrangler-sites` in both the api and the host, so they
share the local bucket and namespace. `.dev.vars.example` sets `LOCAL_HOSTS=true` and `API_ORIGIN=http://localhost:9387`.

## Tests

`hostname.test.ts`, `paths.test.ts`, `serve.test.ts` (types, 304, HEAD, cache headers, 404 page, states),
`headers.test.ts`, `media.test.ts`, `report.test.ts`, with in-memory R2 and KV fakes.
