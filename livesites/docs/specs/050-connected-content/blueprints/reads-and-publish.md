# Blueprint: reading sources, and publishing them

Derived from [Connected content](../connected-content.md) "Reading a source" and "Publishing".

## The reader (`@liveworkspace/connected-content`)

`packages/connected-content`, pure TypeScript over an injected `fetch`, no product's code.

| File             | Exports                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| `types.ts`       | `ConnectedContent` and its parts, `SourceRef`, `ListedSource`, `ReadFailure`                    |
| `reader.ts`      | `connectedReader(deps)`: `list`, `forms`, `designPages`, `read`, `pictureIds`                   |
| `figures.ts`     | A writing's zones of pictures as figures (`zoneFiguresOf`, `figureHtml`)                        |
| `grant.ts`       | `grantFor(deps, itemId)`: the person's grant from the index, by item                            |
| `articles.ts`    | A document tab to `ConnectedArticle` (first article page's writing, `articleHtml`, cover, slug) |
| `docs.ts`        | A knowledgebase's tree and tabs to `ConnectedDocsPage[]`                                        |
| `forms.ts`       | liveplanner's `PublicForm` to fields, with the types the site can't draw in `skipped`           |
| `site.ts`        | A site's pages to pictures (the SVG export, stored by the caller)                               |
| `pictures.ts`    | Diagram tabs, slides and infographic pages to pictures (each app's `render.svg`)                |
| `cards.ts`       | A plan's outline and items to `ConnectedCards`                                                  |
| `cards-slots.ts` | The slot rules (`autoSlots`, `resolveSlots`, `pinnedSlots`)                                     |
| `sheet-rows.ts`  | liveplanner's sheet reads to `ConnectedCards`, each value checked again                         |
| `slug.ts`        | `slugOf(title, taken)`                                                                          |
| `version.ts`     | `contentVersion(content)`                                                                       |
| `fixtures.ts`    | `fixtureReader()`: the same answers from fixed sources, for tests and local runs only           |

`deps`: `{ index: (path, init) => Promise<Response> /* the index, with the person's token */, app: (app, path,
init) => Promise<Response> /* an app's api */, names: (ownerIds) => Promise<Record<string, string>> }`.

### The calls

| Read                        | Calls                                                                                                                                                                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list(kind, { q, folder })` | `GET /api/index/items?app=<app>&view=search&limit=60[&q=]` (all the person can open, items they were only sent a link to included; `view=all` with `&folder=`), less archived ones, kept to the kind (items whose `summary.pageKind` is `article`, and folders) |
| `forms(planId)`             | grant; `GET /api/projects/:id/tabs`, the Form tabs; for each, `GET .../tabs/:tabId/form-link` (read with the grant alone; an Editor sees the code)                                                                                                              |
| `designPages(siteId)`       | grant; `GET /api/sites/:id/tabs/:tabId` (the first tab's pages: id, name, size)                                                                                                                                                                                 |
| `read(source)` articles     | `POST /api/index/items/lookup` (one article) or the folder's list; per article: grant, `GET /api/<items>/:id/tabs`, `GET .../tabs/:first`                                                                                                                       |
| `read(source)` docs         | grant; `GET /api/<items>/:id/pages` (the tree); `GET /api/<items>/:id/tabs/:tab` per page, six at a time                                                                                                                                                        |
| `read(source)` form         | `GET /api/forms/:code` (public, no grant)                                                                                                                                                                                                                       |
| `read(source)` design       | grant; `GET /api/sites/:id/tabs/:tabId/render.svg?page=<id>` per chosen page                                                                                                                                                                                    |
| `diagramTabs(diagramId)`    | grant; `GET /api/<items>/:id/tabs` (livediagram)                                                                                                                                                                                                                |
| `read(source)` diagram      | grant; `GET /api/<items>/:id/tabs`; `GET /api/<items>/:id/tabs/:tabId/render.svg` per chosen tab still there                                                                                                                                                    |
| `read(source)` deck         | grant; `GET /api/<items>/:id` (its deck: slides' order, notes, hidden), the first tab; `render.svg?page=<n>` per slide page                                                                                                                                     |
| `read(source)` infographic  | grant; the first tab; `GET /api/<items>/:id/tabs/:tabId/render.svg?page=<n>` per infographic page                                                                                                                                                               |
| `cardsOutline(planId)`      | grant; `GET /api/projects/:id/plan` and `GET /api/projects/:id/sheet-columns`: `{ boards, types, fields, sheets }`                                                                                                                                              |
| `read(source)` cards        | grant; `GET /api/projects/:id/plan`, then `GET /api/projects/:id/items?fields=<mapped, status, sort>&limit=500[&after=]` until no `next`                                                                                                                        |
| `read(source)` a sheet      | grant; `GET /api/projects/:id/sheet-columns?sheet=`, then `GET /api/projects/:id/sheet-rows?sheet=&cols=<mapped>&limit=[&group=&where=&is=&sort=&reverse=]`                                                                                                     |
| `cardPictureIds(planId)`    | grant; the plan, then its items as above with only the Image fields and attachments asked for                                                                                                                                                                   |

A grant is asked once per item a read, kept for its lifetime less a minute. A refusal maps to `ReadFailure`:
`signed_out` (401), `no_access` (the index's 403 or 404), `gone` (the item in the Trash or deleted), `not_published`
(a form with no live link), `unavailable` (the app did not answer, a 5xx, or 15 s passed), each with its sentence.

## The api's doors (`apps/api/src/connected/`)

Answered in the Worker before any site's Durable Object, with the person's own bearer (`ctx.bearer`); an API
token, a workbench session, a guest and a link visitor are `401 signed_out` ("Sign in to connect content.").

| Method and path                                           | Answers                                                                                                                                                     |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET  /api/connected/items?kind=&q=&folder=`              | `{ items: ListedSource[] }`                                                                                                                                 |
| `GET  /api/connected/forms?planId=`                       | `{ forms: { tabId, name, code, open }[] }`                                                                                                                  |
| `GET  /api/connected/design-pages?designId=`              | `{ tabId, pages: { id, name, kind }[] }`                                                                                                                    |
| `GET  /api/connected/diagram-tabs?diagramId=`             | `{ tabs: { id, name }[] }`                                                                                                                                  |
| `GET  /api/connected/plan-cards?planId=`                  | `{ boards: { id, name, columns, types }[], types: { id, label }[], fields: { id, label, kind }[], sheets: { id, name, columns: { id, label, kind }[] }[] }` |
| `GET  /api/connected/card-targets?planId=`                | `{ types: { id, label, columns: { status, name }[] }[] }`: where a Contact form's cards may go (030-site/section-library.md "Contact")                      |
| `POST /api/connected/contact-plan` `{ siteName, fields }` | 201 `{ plan: { itemId, name }, cardTypeId, status }`: a plan made for a Contact form's answers (below)                                                      |
| `GET  /api/connected/wireframe?siteId=&pageId=`           | `{ elements }`: Start a Site's wireframe page (030-site/site-ai.md)                                                                                         |
| `GET  /api/connected/picture?item=&image=[&tab=]`         | A picture's bytes for the editor: only one the article (or the knowledgebase's page `tab`) places, its cover or its writing's (`pictureIds`)                |
| `GET  /api/connected/picture?plan=&image=`                | A card's picture for the editor: only one of the plan's cards shows (`cardPictureIds`)                                                                      |
| `POST /api/connected/read` `{ source }`                   | `{ content: ConnectedContent }`, or `{ error, message }` with its status                                                                                    |

- The index is reached through the `INDEX` binding, the apps through their bindings when present
  (`LIVEDOCUMENTS_API`, `LIVEKNOWLEDGE_API`, `LIVEPLANNER_API`, `LIVEDESIGN_API`, `LIVEDIAGRAM_API`), else their public origins
  (`*_API_ORIGIN` vars, production's by default).
- `CONNECTED_FIXTURES = "true"` (local only, never in a deployed toml) answers every door from `fixtureReader()`
  without a bearer, so the editor's sheet and canvas can be driven with no other app running.
- `POST contact-plan` ([Section library](../../030-site/section-library.md) "A plan made for the answers") is the one
  door that makes something, and it makes it as the person: a signed-in account only (`ctx.accountUserId`; a guest
  is `401 signed_out`, "Sign in to make a plan."). Its body is `{ siteName, fields: [{ label, kind }] }` (the name
  trimmed, at most 200 characters, "Website" when blank; at most 50 fields, each label trimmed and at most 200, its kind
  `text`, `email`, `textarea` or `select`, anything else `400 invalid`). The api asks liveplanner's internal
  `POST /api/internal/site-contact-plan` with livesites's key (`LIVEPLANNER_KEY`, over `LIVEPLANNER_API`, the binding
  the published form's cards already use) and the verified account id as `owner`; liveplanner makes the index's item
  as that person and the plan in its room. No key or binding is `503 unavailable`; liveplanner's refusal, or no
  answer, is `502 unavailable` ("Couldn't make the plan. Try again."). `CONNECTED_FIXTURES` answers a fixed plan
  without asking. Logged as `[connected] contact-plan made|refused|unreached`.
- Limited by `WRITE_RATE_LIMITER`: `POST read` on the person's write key, the GETs on `connected:<person>` (each
  fans out to another app).

## Publishing

`publishSite` gains one step after the snapshot, **Reading connected content** (`connected` in `PublishEvent`'s
steps): for each connected section, `read(source)` with the publisher's bearer (the publish door runs in the
Worker's request, so the bearer is passed into the Durable Object as `X-Publish-Bearer`, never stored).

- A failure stops the publish: `422 checks_failed` with one `connected_unreadable` problem per kind, source and reason
  (`nodeId` its first section; `places`, a section on each page, when on several), naming its
  page and source; nothing is uploaded.
- A Cards section's `missing` and `lost` become `connected_field_missing` warnings (never blocking), one a section.
- A sheet row's picture is a web address (`webPictures`): fetched and kept as the site's own linked pictures are, and
  never added to `placed`, so an address in a cell opens no picture of the media service.
- Covers, the pictures in an article's or docs page's writing (`pictures`), a card's pictures (its `image` and
  `attachments` values) and design pages become the build's pictures: a cover or a writing's picture is `/api/images/<id>` with its id added to the publish's `placed` set (the
  read proved the publisher may see it), fetched through the media service and rewritten as every site picture is; a site page's SVG is stored once by its hash
  (`sites/<siteId>/media/<sha>`) and named `connected:design/<itemId>/<pageId>`.
- A publish a rule makes reads as the rule's author (`reader-env.ts` `authorReaderFor`): the index mints a read-only
  grant at View for each item, made for that run and never kept. `readOnce` shares one read between the check for
  anything new and the publish.
- **The source check** (connected-content.md "What a rule may publish"), `connected/source-check.ts` `checkedReader`,
  stands between that reader and everything a rule reads, inside `readOnce`: the publish, what waits, the checks'
  problems, Test Rule and the values. For each source:
  - `sourceKey(source)` is its identity: the parsed link as JSON with its keys sorted, without `name` and `submit`.
  - The live build's manifest has `shown: Record<sourceKey, articleIds>`, written by every publish (a build from before
    it has none, so nothing in it counts as live). A key in it reads as the author, with no second read.
  - Otherwise `source_people` says who put it there. None, `''`, or an id that is no account (`user_`) refuses it
    before any read. Each person but the author reads it first with an `authorReaderFor` of their own, then the author
    does, and the two `version`s must be equal (both read once more when not, as an edit can land between them). A
    form's own read asks nothing of the index, so each person's grant on its plan is asked for.
  - A folder: every article the author reads that is not among its live ids must be among those each person reads.
  - `SourceRefused` (`why: 'new' | 'unchecked'`) is a `ReadFailure`; `readConnected` words it without the source's name,
    as `connected_not_by_hand`, grouped by kind alone.
  - Connected Content Changed names its source only when the source is live, or the index says everyone who put it there
    can open it (`mayName`); else it reads "Connected content changed".
- **Who put it there** (`connected/source-people.ts`), in the site's own SQLite (`site-schema.ts` step 24):
  `source_people (source, person, here, at)`, a row for each person a source is held to, `''` for nobody known; and
  `source_traces (source, person, at)`, sources a live op carried that no save had stored, by the sender's reaction
  person (a hash; the room holds no id).
  - A save compares the site's keys before and after. The same: nothing is written. Else one statement, in the save's own
    batch: each key added gets the writer's row, and `''` too when someone else's trace holds it; each key gone is marked
    not `here`, and its people kept 30 days, so putting it back is held to them as well.
  - The writers: the editor's whole and delta saves (`tab-put-route.ts`), an agent's site and style changes and a rule's
    Show or Hide a Section (`tab-fields.ts`, `write.ts`), comments (`comment-routes.ts`), a create's tabs (`sites.ts`), a
    copy, an import and a template (`site-content.ts` `importSiteCopy`), a snapshot put back (`site-snapshots.ts`; a
    rule's is nobody's), a tab shared from another site (`tab-shares.ts`; nobody's) and a live op (`site-room-frames.ts`).
    A Participant's writes change elements only.
  - The daily upkeep drops what has been gone, and traces, for 30 days. Past 1,000 traces one row, `*`, stands for every
    source. A closed account's rows become `''`.
- `BuildInput.connected` carries the content by section id; the build never reads.
- The live build's manifest records `connected: Record<sectionId, version>`; `publishStatus` counts a source whose
  current version differs as one change. The current versions are read the same way, as the person asking, at most
  once a minute per design (kept in memory), and a source that can't be read is not counted.

## The build (`@livesites/site-build`)

- `publishablePages` fills collection routes: an Articles section's `postPageId` page becomes one page per article at
  `<route>/<slug>`; a Docs section's page adds one page per docs page at `docsBase/<slug>` (its first page is the
  section's own page). A generated route that clashes with a page of the site is left out with a warning
  (`route_clash`).
- `SiteRenderer` becomes `(site, pageId, options?: { connected, item })`.
- A diagram tab's, slide's and infographic page's SVG moves out of its `data:` address into
  `/_assets/<diagram|slide|infographic>.<hash>.svg`, as a design page's does.
- Extra files: `<route>/feed.xml` per Articles section with posts, `/_assets/diagram-zoom.<hash>.js` on pages with
  a Zoomable diagram, `/_assets/deck.<hash>.js` on pages with a Slideshow or a Split deck, `<docs base>/search.json` per Docs section, and
  `/_assets/docs-search.<hash>.js` and `/_assets/form.<hash>.js` (from `scripts.ts`), linked with `defer` only on
  the pages that need them. `/_host/forms.json` lists the form codes the build posts to (the host reads it; it is
  never served).
- Checks: `form_password` and `form_card` read connected form fields' labels as they read the site's own fields.
- Budgets: `connected-build.test.ts` holds a long post and a docs page of a 64-page knowledgebase under 60 KB of
  HTML and CSS, and each script under 2 KB gzipped.

## The host

- `POST /_form/<code>` (`apps/host/src/forms.ts`): the code must be in the live build's `/_host/forms.json`, else
  `404`. Reads the form post (`application/x-www-form-urlencoded`, 64 KB at most), refuses a filled honeypot with a
  success answer (as liveplanner does), refuses a stamp under 3 s, maps fields to `{ answers, website }` and posts to
  `/api/forms/<code>/responses` through the `PLANNER_API` binding (or `FORMS_API_ORIGIN`, which wins when set and is set only locally) with the visitor's
  `CF-Connecting-IP` as `X-Forwarded-For`.
- With `Accept: application/json` (the script) it answers liveplanner's status and body; else `303` to
  `<referring page>#form-sent-<sectionId>` or `#form-error-<sectionId>`.
- `resolvePath` refuses every `/_host/` path but `host.css`.

## Tests

`packages/connected-content`: `reader.test.ts` (every call over a fake fetch: grants, refusals, bounds, timeouts),
`pictures-read.test.ts` and `cards.test.ts` (tabs, slides and pages read and bounded, notes only for Featured, cards
filtered, ordered and written, people left out, the slot rules), `figures.test.ts`, `normalise.test.ts`. `apps/api`:
`routes/connected.test.ts` and `routes/connected-tabs.test.ts` (who may, fixtures mode), `publish-connected.test.ts` (read failures stop a publish, content reaches the build, the changes
count). `site-build`: `connected-build.test.ts` (posts, feed, docs pages, search index, scripts only where used,
`forms.json`, clash warnings, the budgets, snapshot), `connected-pictures-build.test.ts`. `apps/host`: `forms.test.ts`.
