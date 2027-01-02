# One AI connection: blueprint

Derived from [mcp.md](../mcp.md). The spec decides; this file adds engineering precision, read from the code.

## Files

| File                                           | Role                                                                                                                                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/mcp/src/index.ts`                        | The Worker entry: per request, the token's allowed apps and `?tools=all`, then mcp-kit's app; a refused token becomes the 401 challenge                                                        |
| `apps/mcp/src/apps.ts`                         | The six apps: kind, binding, item word and noun, id argument, the tools the core verbs map to, hand-made names                                                                                 |
| `apps/mcp/src/catalogue.ts`                    | Renaming (`renameTool`), the rewrite of old names in texts (`nameRewriter`, `rewriteJson`, `rewriteGuidance`), `namingProblems`                                                                |
| `apps/mcp/src/core.ts`                         | The core verbs run: `runCore`, `coreToolsWith`; re-exports `CORE_TOOLS` and `CORE_NAMES`                                                                                                       |
| `apps/mcp/src/core-tools.ts`                   | How the fourteen core verbs are listed: descriptions, input schemas, annotations (`CORE_TOOLS`, `CORE_NAMES`)                                                                                  |
| `apps/mcp/src/view-image.ts`                   | `view_image`: its schema, the picture read through the app's api (`ctx.picture`), the size rules, the answer                                                                                   |
| `apps/mcp/src/folder-tools.ts`                 | `list_folders` and `move_item`: their schemas, over the app's api (`ctx.api`)                                                                                                                  |
| `apps/mcp/src/item-links.ts`                   | An item named by its address: `appOfAddress`, and `openAddress` for `view_image`                                                                                                               |
| `packages/mcp-kit/src/item-link.ts`            | `createItemLinks`: an address in an app tool's id argument, opened and turned into the id                                                                                                      |
| `packages/mcp-kit/src/share-scope.ts`          | The running tool call's share code, sent with each of its api calls                                                                                                                            |
| `packages/agent-verbs/src/places.ts`           | `placeAsked`: a folder and a space in words to one place, or the refusal that lists the choices; `spaceFolders`; `placeRefused`                                                                |
| `packages/agent-verbs/src/mcp/place-schema.ts` | `placeShape`: how every create tool describes `folder` and `space`                                                                                                                             |
| `packages/mcp-kit/src/created-folder.ts`       | `filingFor`: a create tool's place, sent, refused and said                                                                                                                                     |
| `packages/index-app/src/move-doors.ts`         | `throughMoveDoor`: every app api's `GET` and `POST /api/<collection>/:id/move`                                                                                                                 |
| `packages/render-png/src/picture.ts`           | `pictureSvg`: a raster picture as an SVG of its size, which `renderPng` draws down to a PNG                                                                                                    |
| `packages/mcp-kit/src/gallery-tools.ts`        | `createGalleryHandlers`: `list_images`, `upload_image` and `delete_image` for every app; `svgDrawer`, and the fonts an SVG may use                                                             |
| `packages/agent-pictures/src/contact-sheet.ts` | The contact sheet: `contactSheet` reads and shrinks each picture in turn, `contactSheetSvg` lays them out                                                                                      |
| `packages/agent-pictures/src/shrink/`          | `shrinkPicture`: PNG, GIF and JPEG (`jpeg-scan.ts`) decoded small in TypeScript, WebP by libwebp                                                                                               |
| `packages/agent-pictures/src/svg/`             | `drawSvg`: `xml.ts` reads, `css.ts` applies styles, `allow.ts` makes the drawing, `cost.ts` prices it, `limits.ts`                                                                             |
| `packages/agent-pictures/src/worker.ts`        | Both over the Worker’s resvg and libwebp modules; imported when a picture is to be drawn                                                                                                       |
| `packages/media/src/picture-address.ts`        | `parsePictureAddress` (an id, or a picture link and its item), `pictureItemParam`, `picturePath`                                                                                               |
| `apps/mcp/src/app-client.ts`                   | JSON-RPC to an app's MCP package in process; the per-isolate tool lists; `TokenRefused`                                                                                                        |
| `apps/mcp/src/app-workers.ts`                  | Each app's MCP package bound to its env (api binding, base URL, telemetry key) as an in-process `Fetcher`                                                                                      |
| `apps/mcp/src/old-hosts.ts`                    | `mcp.<app>.app` on this Worker: `/mcp` passed through to that app's own package, the sign-in refusals that point here                                                                          |
| `apps/mcp/src/server.ts`                       | The per-request `McpServer`: low-level `tools/list` and `tools/call` handlers, the instructions                                                                                                |
| `apps/mcp/src/bearer.ts`                       | The Bearer a request carries, resolved to the account token behind it: this server's `lwm_` (audience, chain), an account token in the move-over window, liveworkspace's check; `refusedToken` |
| `apps/mcp/src/app-refusal.ts`                  | Who a request calls the apps as, and the one judge of an app's 401: `TokenRefused` or `AppUnavailable`, and their words                                                                        |
| `apps/mcp/src/grants.ts`                       | Per-app consent: `keepGrant` on `/oauth/complete`, `grantOf` per request: the allowed apps and those never offered (a failed read throws; the entry answers 503); `refusalWords`               |
| `apps/mcp/src/oauth.ts`, `listing.ts`          | The authorization server's configuration (consent on liveworkspace.app, the one CLI and each app's as built-in clients); serverInfo                                                            |
| `<app>/apps/mcp/src/index.ts`                  | Each app's MCP package: `createMcpApp` with no authorization server of its own, imported by `apps/mcp/src/app-workers.ts`                                                                      |
| `apps/mcp/eval/`                               | The tool-pick eval: `requests.ts`, `score.ts`, `run.ts`, `snapshot.mjs`, the recorded `tools/`                                                                                                 |
| `claude-plugin/`                               | The Claude plugin bundle: `.claude-plugin/plugin.json`, `.mcp.json` (this server's URL), `skills/<name>/SKILL.md`, `evals/`, README, LICENSE ([claude-plugin.md](../claude-plugin.md))         |
| `apps/site/app/oauth/consent/page.tsx`         | The consent page (`components/account/McpConsent.tsx`, `lib/mcp-connect.ts`)                                                                                                                   |
| `packages/mcp-kit/src/oauth.ts`                | `OauthServer.onGrant`: told of each grant with the consent page's body; the token endpoint's code and refresh grants                                                                           |
| `packages/mcp-kit/src/oauth-tokens.ts`         | This server's tokens: `issueTokens`, `refreshTokens`, `resolveAccessToken`, `revokeSignIn`, the sealed account token                                                                           |
| `packages/mcp-kit/src/oauth-cimd.ts`           | Client ID Metadata Documents: `cimdUrl`, `cimdClient` (fetch, limits, cache)                                                                                                                   |
| `packages/api-kit/src/oauth.ts`                | `appSchemeRedirectUrl`: an app's own redirect scheme, the web and system ones refused                                                                                                          |

## Bindings

| Binding               | Production                                                         | Staging                     |
| --------------------- | ------------------------------------------------------------------ | --------------------------- |
| `LIVEDIAGRAM_API`     | `livediagram-api`                                                  | `livediagram-api-staging`   |
| `LIVEDOCUMENTS_API`   | `livedocuments-api`                                                | `livedocuments-api-staging` |
| `LIVEPLANNER_API`     | `liveplanner-api`                                                  | `liveplanner-api-staging`   |
| `LIVEDESIGN_API`      | `livedesign-api`                                                   | `livedesign-api-staging`    |
| `LIVEKNOWLEDGE_API`   | `liveknowledge-api`                                                | `liveknowledge-api-staging` |
| `LIVESITES_API`       | `livesites-api`                                                    | `livesites-api-staging`     |
| `LIVEMANAGE_API`      | `livemanage-api`                                                   | `livemanage-api-staging`    |
| `OAUTH_KV`            | provisioned by the first deploy (no `id` in `wrangler.toml`)       | the same, its own           |
| `<APP>_TELEMETRY_KEY` | a secret per app, the same value as that app's api `TELEMETRY_KEY` | the staging values          |

Vars: `CONSENT_BASE_URL` (`https://www.liveworkspace.app`, staging `https://staging.liveworkspace.app`, local
`http://localhost:3000`); `<APP>_BASE_URL`, each app's editor origin (`https://www.<app>.app`, staging
`https://staging.<app>.app`, local its product block's first port); staging also `TELEMETRY_URL`. The font files
the picture tools draw with load as `Data` modules (`[[rules]]`). Hosts: `mcp.liveworkspace.app` and the five
`mcp.<app>.app` from before the fold (livesites and livemanage, which came after, have none), staging `mcp-staging.liveworkspace.app` and `mcp-staging.<app>.app` (custom domains, no
`workers.dev`). Local: `wrangler dev` on 3013 (inspector 9139), which serves every app's tools in one process.
Deploys in tier 1 (`TIER_OF` in `.github/scripts/ci-plan.mjs`), after the apis it binds.

## Transport

mcp-kit's `createMcpApp`: `POST /mcp` through the SDK's `WebStandardStreamableHTTPServerTransport` with no session id
and JSON answers; `GET /mcp` with a token is `405` with `Allow: POST, DELETE` before the transport is built (without
a token, the 401 challenge first).

## CORS

mcp-kit's app allows any origin and exposes `Mcp-Session-Id` and `WWW-Authenticate`. The answers `one-mcp.ts` makes
itself (a refused token's 401, an old address's challenge and sign-in refusals) carry the same headers
(`withCors`), and a preflight (`OPTIONS`) on an old address goes to mcp-kit's CORS rather than its refusals.

## Calling an app

`POST https://<app>.internal/mcp` to the app's package (`app-workers.ts`: its Hono app's `fetch` with the app's env and
this request's `ExecutionContext`), `Authorization: Bearer <the account token the connection holds>` (never the
client's `lwm_`; the request handed to mcp-kit's app carries the same, so a handshake's client name is kept by the
account token and found by every app),
`Accept: application/json, text/event-stream`, a bare JSON-RPC `tools/list` or `tools/call` (each app's MCP is
stateless, so no `initialize` first). A 401 is judged in one place, `caller.refusedBy(app)` (`app-refusal.ts`, one per
request), for `appRpc` and for `view_image`'s picture read: `liveNow` (`bearer.ts`) asks liveworkspace once a request,
and the answer is `AppUnavailable` (live: that app's failure, `unreachableWords`) or `TokenRefused` (anything else),
which marks the request refused; the entry then answers `401 invalid_token` with `bearerChallenge(origin, true)`. A tool
error that is mcp-kit's `SIGN_IN_NOT_CONFIGURED_WORDS` (the api's `503 sign_in_not_configured`) is `AppUnavailable` too,
with no recheck. Any other failure is a tool error in words, or, in
`find_items`, that app's entry in `failed`.

## Tokens

| Constant / record     | Value                                                                                                                                                                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ACCESS_TOKEN_TTL_S`  | 3,600                                                                                                                                                                                                                                                                  |
| `REFRESH_TOKEN_TTL_S` | 90 days, from each refresh token's issue; both capped at the account token's `expiresAt` (180 days from the grant when unsent)                                                                                                                                         |
| Access token          | `lwm_` + 32 random bytes, base64url                                                                                                                                                                                                                                    |
| Refresh token         | `lwr_` + the sign-in's id (32 hex) + 32 random bytes, base64url                                                                                                                                                                                                        |
| `mcp-fam:<id>`        | `{ aud, clientId, refresh, access, sealed, upstreamEndsAt, refreshEndsAt, previous, rotatedAt }`: hashes of the current pair (and the refresh token it replaced, for `REUSE_GRACE_MS`, 30 s), the account token sealed under the refresh token; TTL to `refreshEndsAt` |
| `mcp-at:<sha256 hex>` | `{ aud, clientId, family, sealed, endsAt }`: the account token sealed under the access token; TTL an hour                                                                                                                                                              |
| Seal                  | AES-256-GCM, key `SHA-256("lw-seal:" + token)`, a random 12-byte IV, stored base64url(IV + ciphertext)                                                                                                                                                                 |
| `LEGACY_TOKENS_UNTIL` | `2026-12-27T00:00:00Z`; a legacy warning at most once per token per isolate every 10 minutes (500 kept, then cleared)                                                                                                                                                  |
| Account token check   | `GET https://livediagram-api/api/tokens/current` on `TOKEN_API` (the `LIVEDIAGRAM_API` binding); 401 refuses, anything else passes; kept a minute per isolate, 500 at most                                                                                             |

Order on `/mcp` (`one-mcp.ts`): the URL-token refusal and no-token challenge stay mcp-kit's; with a token,
`resolveBearer` runs before mcp-kit's app (so before `initialize`), and a refusal is `401 invalid_token` with
`bearerChallenge(origin, true)` (on an old address, `movedChallenge`). `TokenRefused` later in the request ends the
sign-in (`revokeSignIn`) as well as answering 401; `AppUnavailable` does neither.

The recheck (`liveNow`) is the account token check with `Cache-Control: no-cache`, past this isolate's kept answer, and
a 5 second limit. livediagram's api reads that header on `GET /api/tokens/current` alone (`asksAfresh`,
`@liveworkspace/api-kit/bearer-credentials`) and asks accounts past its own minute. Only a 200 is live; a 200 or a 401
replaces the kept answer.

Token endpoint: `authorization_code` for a built-in client answers the account token (unchanged); for any other
client `issueTokens` (an optional `resource` must be `<origin>/mcp`, query ignored, else `invalid_target`).
`refresh_token` needs `refresh_token` and `client_id`; a spent one deletes the sign-in's record and its current
access token (`invalid_grant`); a client id that isn't the sign-in's is `invalid_grant` with nothing revoked.

## Client ID Metadata Documents

| Constant             | Value                                                                    |
| -------------------- | ------------------------------------------------------------------------ |
| `CIMD_MAX_BYTES`     | 5,120                                                                    |
| `CIMD_TIMEOUT_MS`    | 3,000, the whole fetch and read                                          |
| `CIMD_CACHE_S`       | 86,400 (`cimd:<sha256 hex of the URL>`); a refusal 300                   |
| `CIMD_URL_MAX`       | 255                                                                      |
| Fetch limit          | `cimd-rate`, 30 an hour per address, 2,000 from Anthropic's egress range |
| Refetch on a new URI | once, when the kept copy is over 5 minutes old                           |

`/oauth/authorize` reads an `https://` client id through `cimdClient`; a refusal answers the page (400) in words.
`cimdUrl` holds the host to `classifyHost` (no address, no internal name); `fetchDocument` runs `checkPublicHop` (DNS
over HTTPS, `@liveworkspace/api-kit/public-fetch`) before its one request.
Such a client is never renewed in KV and never built in; `/oauth/token` binds its code to the URL as to any id.

## Catalogue

| Constant                 | Value                                                                                                                                                                                                                                                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CATALOGUE_TTL_MS`       | 10 minutes, per isolate                                                                                                                                                                                                                                                                                               |
| Allowed apps kept        | 1 minute per isolate, at most 500 tokens, then cleared                                                                                                                                                                                                                                                                |
| `list_app_tools` `tools` | at most 10 names                                                                                                                                                                                                                                                                                                      |
| Grant record             | `apps:<sha256 hex of the token>` → the ticked app ids, and `!<app id>` for each offered and cleared, `expirationTtl` = `CLIENT_TTL` (200 days); none kept when every app is ticked. A record from before the marks names only the ticked: one of the first five apps missing was cleared, any other was never offered |

Renaming, in order: a hand-made name (`overrides`); in liveknowledge, `page(s)` → `knowledge_page(s)`; the app's item
word (`document`, `project`, `design`) → its noun (`diagram`, `doc`, `plan`, `design`, `knowledgebase`, `site`); a name still
without a subject word gets the insert noun after its verb. An answer's old names are rewritten in its refusal text
(`isError`) and in the `next`, `note`, `notes` and `hint` strings of its JSON (`rewriteGuidance`, on the
`structuredContent` and on a text part that is that JSON), never inside double quotes, where an app quotes a name a
person gave; a plain text part of a success (a tab's view) and every other string are left as the app sent them, since
they hold what a person wrote. Subject words: diagram, doc, plan, design, knowledge, knowledgebase, site, card,
sheet, board, form, article, item (and plurals). A tool whose title ends "(deprecated)" or whose description starts
"Deprecated:" is left out. Descriptions open `For <noun phrase> (<app>).`

Default listing: `coreToolsWith(catalogues)`, the core verbs with each reachable app's tool names in
`list_app_tools`' description (`<kind>: reads …; changes ….`), so a cold isolate's first `tools/list` reads each
app's tool list once (in parallel, then cached); an app that can't be reached is left out of the names. A
`list_app_tools` call with an unknown name answers `available` (every name and `readOnly`). `withAppId`: for a tool
whose schema has the app's id argument, a ref (`ref` on the verb, or `ref`, the kind's name or `id` in the
arguments, when the schema has no such property) becomes that argument, and a ref given as the id loses its prefix.

Prompts, resources and guidance (mcp.md "Nothing an app's MCP offers is lost"): `prompts/list`, `prompts/get`,
`resources/list`, `resources/templates/list` and `resources/read` go to each allowed app over the same JSON-RPC
(`appRpc`), an app without them left out; `promptName` swaps the item word for the noun; a resource goes to the app
whose name its URI's scheme or `ui://` host is. An app's JSON-RPC refusal of `prompts/get` or `resources/read`
(`AppRpcError`) is passed on with its own code (a missing prompt argument stays `-32602`), a refused token there
answers 401 as a listing does, and an `AppUnavailable` is `-32603` in its words. `appGuide` sends `initialize` and keeps the instructions per isolate 10 minutes.

`create_item` defaults: deck `blank-slide-deck`, article `blank-article`, infographic `blank-infographic`, plan
`kanban`; any other kind with no template gets one blank tab (`tabs: [{ elements: [] }]`); a knowledgebase takes
`template` itself, never `tabs`.

## Seeing a picture

`view_image` (mcp.md "Seeing a picture"). `routerEnv` hands the router each app's api binding (`Env.APIS`, by app
binding name); `server.ts`'s context gives the core verbs `picture(spec, path)`, a `GET https://<app>-api/api<path>`
on it with `Authorization: Bearer <account token>` and the MCP's door headers, and `shrink(svg, maxSide)`, the Worker
renderer (`@liveworkspace/render-png/worker`, loaded on the first shrink only).

| Constant                       | Value        | Why                                                                                                                |
| ------------------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------ |
| `VIEW_IMAGE_LONG_EDGE_PX`      | 1600         | Claude reads pictures at about 1568 px on the long edge; safe range 1024 to 2048                                   |
| `VIEW_IMAGE_STEP_EDGES_PX`     | 1200, 800    | Each tried in turn while the PNG is past the byte cap                                                              |
| `VIEW_IMAGE_RESULT_MAX_BYTES`  | 3.5 MB       | Claude's API takes 5 MB a picture as base64 (4/3 larger); safe range 1 to 3.75 MB                                  |
| `VIEW_IMAGE_READ_MAX_BYTES`    | 25 MB + 1 KB | The largest upload any tier takes (`IMAGE_MAX_BYTES_ANY_TIER`); a longer body is refused                           |
| `VIEW_IMAGE_SHRINK_MAX_PIXELS` | 8 million    | Measured: resvg grew 64 MB for 1.6 MP, 88 MB for 8 MP, 104 MB for 12 MP; a Worker has 128 MB; safe range 4 to 10 M |
| `VIEW_IMAGE_SHRINK_MAX_BYTES`  | 8 MB         | The file goes into the SVG as base64 and into resvg's memory again; safe range 4 to 10                             |

Order: arguments (unknown keys, `picture` parsed by `parsePictureAddress`, the app from `ref`, else `kind`, else the
link's host naming an app; the item from `ref`, else the link's `d`/`p`); the app allowed; the read. 401 is judged as
any app's is (`caller.refusedBy`); 404 (and 400, 403) is refused in words; 503 is "pictures aren't available"; any other status, or a
body past the read cap, is "couldn't read". The type is sniffed from the bytes (`sniffImageType`; a PDF is refused),
the size read from its header (`imageDimensions`). A picture the renderer can't draw (resvg returns no pixels) falls
to the as-stored rule. Logs: `[mcp] view_image` with `{ app, outcome, bytes, width, height, sent }`, never the id's
item or the token.

## Items shared with the person

mcp.md "Items shared with the person".

| Step                        | Where                                                                                                                                                                                                                                          |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The list                    | `GET /api/<collection>?shared=1&q=&limit=` on the app's api (`@liveworkspace/api-core/routes/index-routes`), which asks the index's `GET /shared` as the person (`listSharedAsked`), the read behind the Explorer's page                       |
| A row                       | the app's summary with `folderId` and `teamId` null, `role` (the link's level) and `ownerName` (the app's profiles, one batched read, asked only for an item in no team)                                                                       |
| The verb                    | `searchFiles(api, query, limit, { shared: true })` (`@liveworkspace/agent-verbs/find`): `library: "shared"`, `shared`, `role`, `owner`. A row with no `role` is dropped, so an api from before `shared` never passes the library off as shared |
| `find_items`                | `{ shared: true }` to each app's find tool                                                                                                                                                                                                     |
| An address at the one MCP   | `appOfAddress` (`item-links.ts`): the app by its configured origin (`APP_ORIGINS`, from each `<APP>_BASE_URL`) or its own hosts, the address passed on as the tool's id argument                                                               |
| An address at an app's tool | `withItemLink` (`@liveworkspace/mcp-kit/item-link`) in `registerTool`: `GET /share/<code>`, the id put in place, and the code sent as `X-Share-Code` with every api call that tool makes (AsyncLocalStorage, `share-scope.ts`)                 |
| `view_image`                | the same share door through the context's `api`, then the picture route with `X-Share-Code`                                                                                                                                                    |

**One tab** (`packages/mcp-kit/src/one-tab.ts`), in the client every app's tools call their api with:

- An item read whose tabs carry `outOfScope` loses those tabs before a tool sees it, so each tool lists, finds and
  refuses tabs over the shared one alone. The tab left is then known for the rest of the call.
- liveplanner's `/projects/<id>/items`, `/sheets`, `/threads` and `/plan` routes (its `tabRoutes`) ask a one-tab grant for
  `?tabId=`. When one answers its bare 404 `not_found`, the tool finds the tab, from the share link it opened or by one
  read of the item, and makes that call again with it; once the tab is known, it goes with each later call. The api
  refuses before it writes, so a change is never made twice. A call that names a tab, in its path or its query, is sent
  as it is.
- What is known is kept for one tool call (AsyncLocalStorage, from `withItemLink`), and the calls a tool makes at once
  share one read. Nobody with the whole item is refused that way, so their calls are as they were.
- liveknowledge lists pages (`GET .../pages`) to whoever holds the whole knowledgebase alone. On its 403, `list_pages`
  makes the one page's row from the document and that page (`apps/mcp/src/one-page-tree.ts`), so `read_item` opens a link
  to one page.

**A cut list**: `findItems` asks each app's find tool for `limit + 1` (the tools take 51 for it), shows `limit`, and
names the kinds that answered more in `more`. The Trash is cut here, from the whole list its tool answers.

A share's own 401 (`password_required`) is the link's refusal, never the token's: `isTokenRefusal`
(`@liveworkspace/mcp-kit/token-refusal`) reads the body's code, for `watchTokenRefusal` and for the one MCP's own
api calls. The words are `shareRefusalWords` (`@liveworkspace/agent-verbs/api-refusal`), the CLI's too.

## Folders and moving

| Call                  | Requests, all to one app's api as the person                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `list_folders`        | `GET /teams` and `GET /folders?team=all` at once; with `space`, `GET /teams` then `GET /folders?team=<id or personal>`. Any allowed app, the next when one is down |
| A create with a place | the same two before the create, which carries `folderId` and `teamId`; `space` alone needs only `/teams`, and `personal` one read for the space's name             |
| `move_item`           | the same two on the item's app, then `GET /<collection>/:id/move?team=`, then `POST /<collection>/:id/move` when it moves                                          |

- **The plan** (`ItemMovePlan`): `{ id, name, from, to, changesSpace, gains, loses, linked, posted, version }`. `gains` and
  `loses` count the joined people of each space (`readSpacePeople`), the mover aside, and name nobody, as `GET /teams/:id/members` is closed to API tokens. `linked` and `posted` are the
  item's live links, private and public. `version` is 12 hex digits of a SHA-256 over the item, both spaces, the ids who
  gain and lose, and the two flags: it is the `confirm`. Someone outside the space it would go to gets `403
not_team_member` and nothing of who is in it.
- **The move** is the index's `PATCH /items/:id`. `teamId` is sent only for a confirmed move to another space; without it
  the index answers 404 `folder_not_found` for any other space's folder. `409 archived` and `409 trashed` come before it,
  since the index reads a move of an archived item as bringing it back. A body with neither key is `400 invalid_body`.
- **Limits.** `FOLDERS_LISTED_MAX` 300 an answer; `?team=all` reads 20 pages of 200; a refusal lists 10 folders.

## The own space's name

- **The api.** `GET /api/teams` in each app with an MCP answers `own: { id, name } | null` beside `teams`, which leaves
  it out; `null` is an account not converted, and an api without the field reads the same. It is `ownSpaceOf` over the
  caller's teams claim, so it costs no read. `GET` and `POST /api/images` carry the same `own` when the gallery
  answered is the person's own (left out when not converted), and `GET /api/page-designs` names it as `team` on a
  `personal` design.
- **The clients.** `readSpaces` (`packages/agent-verbs/src/spaces.ts`) is the one reader of `/teams`. It remembers
  `own` for the api client that read it, so a verb that has listed the teams asks nothing more; `ownSpaceName` reads it
  when nothing has, and says "My Work" when it can't.
- **Older clients** read `teams` alone and go on saying "My Work".

## The eval

- `snapshot.mjs` builds each app's server in a vitest run of its own (its `./image-result` stubbed) and writes
  `eval/tools/<app>.json` (name, title, description, input schema, compacted as the Worker sends them) and
  `<app>.instructions.txt`.
- `run.ts` (bundled by esbuild into `.wrangler/eval/run.mjs`): models `claude-opus-5-5` and `claude-haiku-5-5`,
  effort `medium`, `tool_choice` auto, one cache breakpoint at the end of the system prompt (tools and system
  cached), four calls at most per request, four requests at once after a first that writes the cache. The five
  servers' tools are named `<app>__<tool>`, as clients namespace them. Tool-list tokens: `count_tokens` with the
  setup's tools and system, less a bare count. Results: `eval/results/<time>.json` (not committed).
- Judging (`score.ts` `judge`): a call becomes the app tools it runs (the one MCP's through `runCore` and the
  catalogue); a read (`find`, `read`, `list`, `search`, `get`, `view_tab`, `view_live`) costs a step; the request is
  right when an expected app tool runs before any other change, with right arguments when its matchers hold.

## Testing

| Test                                                  | Pins                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/mcp/src/catalogue.test.ts`                      | No clash, no bare "document", every name has a subject, openings, no old name left, the rename table; every listed tool's hints (core verbs and `?tools=all`) fit its name: a delete, trash, archive, overwrite or share tool destructive, a find, read, list, search or get tool read-only                                 |
| `apps/mcp/src/grants.test.ts`                         | The apps served are the list the consent page offers; a grant's record, the older kind too, never widens; cleared told from never offered                                                                                                                                                                                   |
| `apps/site/components/account/McpConsent.test.tsx`    | The page offers every app served, ticked, in production's build too; the CLIs get no list                                                                                                                                                                                                                                   |
| `apps/mcp/src/router.test.ts`                         | Listing both ways, routing as the person, rewritten answers, every core verb's mapping, an app down, an app's JSON-RPC refusal as a tool error, 401s, per-app consent; each app's old address passes its own tool names, texts and instructions through                                                                     |
| `apps/mcp/src/app-refusal.test.ts`                    | One app refusing a live token, and a token really revoked, on every path; one recheck a request; no clear yes; livediagram refusing; livesites's own package over an api with no accounts client                                                                                                                            |
| `apps/mcp/src/view-image.test.ts`                     | `view_image` end to end through the Worker entry: owner, shared Viewer, no access and a trashed item's 404 from the route, a link with its item, a ref and link that disagree, an app not allowed, a big PNG drawn to 1600 px, steps under the cap, a WebP sent as stored or refused past the cap, `original`, a PDF, a 401 |
| `apps/mcp/src/folder-tools.test.ts`                   | `list_folders` and `move_item` end to end: My Work, a team, every kind, two of one name, a move between spaces before and after its confirm, every refusal in words                                                                                                                                                         |
| `apps/mcp/src/one-tab-links.test.ts`                  | A link to one tab, through every app's own tools over its real api routes: each role reads and changes the tab, by ref and by address; a second tab stays hidden and is refused as an unknown one; what the whole item's readers ask for                                                                                    |
| `apps/mcp/src/shared-items.test.ts`                   | Shared items end to end: the Worker entry, liveplanner's real MCP package, api routes and plan storage, and the real index. A sheet found by name and read; the same rows as the Explorer's page; each role; a share removed or lowered; links by address; a connection's own limits                                        |
| `packages/mcp-kit/src/item-link.test.ts`              | An address turned into an id, its code on every call and no other's, the refusals                                                                                                                                                                                                                                           |
| `packages/mcp-kit/src/testing/archive-tools-suite.ts` | `shared` and a share link's address, through every app's own tools                                                                                                                                                                                                                                                          |
| `packages/agent-verbs/src/places.test.ts`             | Words to a place: names, paths, ids, spaces, several of one name, another space's, unknown                                                                                                                                                                                                                                  |
| `packages/index-app/src/move-doors.test.ts`           | The plan's people, links and version; what a move sends; what it refuses                                                                                                                                                                                                                                                    |
| `packages/mcp-kit/src/testing/create-place-suite.ts`  | Each app's create tool with a place, and with none                                                                                                                                                                                                                                                                          |
| `packages/agent-pictures/src/contact-sheet.test.ts`   | Twelve pictures of mixed sizes and types each whole in its cell; a Worker’s memory and time                                                                                                                                                                                                                                 |
| `packages/agent-pictures/src/shrink/shrink.test.ts`   | Every type, orientation and interlacing; cut and damaged files; the pixel limits                                                                                                                                                                                                                                            |
| `packages/agent-pictures/src/svg/svg.test.ts`         | What an SVG draws, every attack left out or refused, bombs refused unstarted, one pass over long input, memory                                                                                                                                                                                                              |
| `packages/mcp-kit/src/gallery-tools.test.ts`          | The sheet’s reads one at a time, what it says it left out, an SVG’s fonts and refusals                                                                                                                                                                                                                                      |
| `packages/media/src/picture-address.test.ts`          | Ids, links, paths, the item parameter, refusals of other paths and bad escapes                                                                                                                                                                                                                                              |
| `apps/mcp/src/claude-plugin.test.ts`                  | The Claude plugin folder (`liveworkspace/claude-plugin`, [claude-plugin.md](../claude-plugin.md)): its manifest, its one MCP entry at the listing's URL, each skill's front matter, every tool name and resource it mentions still served, README and LICENSE, and nothing private or unsafe in the folder                  |
| `apps/mcp/src/eval.test.ts`                           | Every request's expected tool exists; the eval's mapping and judging                                                                                                                                                                                                                                                        |
| `apps/site/lib/mcp-connect.test.ts`                   | The consent hand-over: mint, complete with the ticked apps, retire, refusals; Cancel’s `access_denied`                                                                                                                                                                                                                      |
| `apps/mcp/src/old-hosts.test.ts`                      | Which hosts are old addresses; each refuses sign-in with the pointer, with CORS                                                                                                                                                                                                                                             |
| `apps/mcp/src/app-workers.test.ts`                    | Each app's env: its api binding, base URL and telemetry key, and no key when unset; the token check's binding                                                                                                                                                                                                               |
| `apps/mcp/src/bearer.test.ts`                         | Audience, chain, legacy window either side of its date, made-up and revoked tokens, the account-token check and its cache                                                                                                                                                                                                   |
| `apps/mcp/src/compat.test.ts`                         | An existing client replayed from its side: an account token from today's main through `initialize`, `tools/list` and `tools/call`, an existing registered `client_id` signing in again, both after the window                                                                                                               |
| `packages/mcp-kit/src/oauth-tokens.test.ts`           | Issue, rotate, reuse, expiry, audience, the seal                                                                                                                                                                                                                                                                            |
| `packages/mcp-kit/src/oauth-cimd.test.ts`             | Accepted and refused URLs, non-https, redirects, oversized, slow, bad documents, the cache and refetch, the rate limit, CPU time                                                                                                                                                                                            |
