# Knowledgebase for agents: blueprint

Derived from [Knowledgebase for agents](../knowledgebase-for-agents.md), with
[Insights](../../030-knowledgebase/insights.md) for suggestions and
[Verification](../../030-knowledgebase/verification.md) for trust. Built in step 13.

## Domain and naming

| Term           | Identifier                                                       | Meaning                                                                           |
| -------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Knowledgebase  | `document` in routes, tool names and `documentId`                | The api's and the index's word; every sentence a model reads says knowledgebase   |
| Page           | `tab` in the api's answers, `page` in tools and CLI              | One tab holding one article                                                       |
| Page reference | `pageNamed` (api), `pageRowNamed` (MCP)                          | A page's id, or its title when one page alone has it (case and spacing aside)     |
| Scope          | `AgentScope`: `read`, `suggest`, `write`                         | What a token may do in one knowledgebase                                          |
| Suggestion     | `KnowledgeSuggestion`, table `suggestions`, id `sg_` + 10 base32 | A passage replaced or removed, or Markdown appended, waiting for an Editor        |
| Trust fields   | `KnowledgePageTrust` (api), `TrustFields` (tools)                | `verified`, `verified_at`, `verified_by`, `review_due`, `stale`, `conflicts_with` |
| Review Period  | `KnowledgeReviewEvery` (api), `ReviewPeriod` (tools)             | `review_period`: `30 days`, `90 days`, `180 days`, `365 days`, `never`            |
| Agent name     | `X-Liveknowledge-Agent`                                          | The MCP client's name, as reads are counted under it                              |

## Modules

| Where                                                                                | What                                                                                      |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `packages/api-schema/src/knowledge.ts`                                               | The wire types of every route below                                                       |
| `packages/api-schema/src/agent-scopes.ts`                                            | `AGENT_SCOPES`, `isAgentScope`, `agentScopesFor`                                          |
| `packages/knowledge/src/page-markdown.ts`                                            | `markdownHeadings`, `markdownSection`, `cutMarkdown`, `replacePassage` (pure)             |
| `packages/edit-operations/src/pages/new-page.ts`                                     | `newPageFromMarkdown`: a page's tab from Markdown, for the api and the MCP                |
| `apps/api/src/knowledge/agent-access.ts`                                             | `withAgentAccess`, `tokenRoomRole`, `scopeRefusalOf`                                      |
| `apps/api/src/knowledge/agent-seen.ts`, `connected-agents.ts`                        | `agent_seen`, `noteAgentSeen`, `seenAgents`; `connectedAgents` (pure)                     |
| `apps/editor/components/insights/AgentCard.tsx`, `AiEditingLine.tsx`                 | The card's chips under AI Editing; the level and Change                                   |
| `apps/api/src/knowledge/suggestions.ts`                                              | The `suggestions` table's reads, the capped insert, the prune                             |
| `apps/api/src/knowledge/page-read.ts`                                                | `pageMarkdownOf`, `pageNamed`, `pageTrustOf`, `openConflictPages`                         |
| `apps/api/src/routes/knowledge-suggestion-routes.ts`                                 | Suggest, list, accept, dismiss                                                            |
| `apps/api/src/routes/knowledge-agent-routes.ts`                                      | The page tree, a page, the context, create, write, move                                   |
| `packages/agent-verbs/src/mcp/knowledge-schema.ts`                                   | The nine tools' input and output shapes                                                   |
| `packages/agent-verbs/src/mcp/server-instructions.ts`                                | `SERVER_INSTRUCTIONS`                                                                     |
| `packages/agent-verbs/src/knowledge/`                                                | `knowledgePath`, `trustFieldsOf`, `resultTrustOf`, `trustLine`: both doors'               |
| `packages/agent-verbs/src/verbs/knowledge.ts`                                        | The nine CLI commands as verbs                                                            |
| `apps/mcp/src/knowledge-read-tools.ts`, `knowledge-write-tools.ts`, `create-tool.ts` | The tools' handlers                                                                       |
| `apps/mcp/src/agent-name.ts`, `knowledge-client.ts`                                  | The client's name, remembered and sent                                                    |
| `apps/cli/src/commands/knowledge-export.ts`                                          | `export <knowledgebase> <dir>` (the file: `@liveknowledge/document`'s `pageFileMarkdown`) |
| `apps/cli/src/commands/knowledge-import.ts`, `zip-reader.ts`                         | `import <folder                                                                           | zip>` |

## Scopes

- `agentScopesFor({ readOnly, role })` (pure, no grant): a read-only token or a Viewer's role answers `['read']`;
  `participate` `['read', 'suggest']`; `edit` `['read', 'suggest', 'write']`. Nothing is granted per token (Work
  Tracker 1542): how far `write` reaches is AI Editing's (`agent-write-gate.ts`), the one control.
- **Retired storage**: `agent_grants (token_id PRIMARY KEY, scopes, updated_at)` is still made by the knowledge
  schema step (`knowledge-schema.ts`, so the step list is unchanged) and is never read or written. No migration:
  a room's SQLite keeps whatever rows it had, unread. Dropping it later is a schema step of its own.
- **Settled once a request**: `handleDocumentRequest` calls `withAgentAccess` (`knowledge/agent-access.ts`) before any
  route: for a token on a document path it sets `ctx.agent = { readOnly }`, with no read.
- **Narrowing**: `grantOn` (routes/context.ts) answers `role` (the narrowed one every gate reads), `personRole`
  (the person's own) and `scopes`. `roleUnderScopes`: with `write` the person's role; with `suggest` a
  Participant's at most; else a Viewer's. With scopes from the role alone, only a read-only token's `role` differs
  from its `personRole`. No route checks a scope of its own, but `POST pages`, which asks for
  `personRole === 'edit'` and `suggest`, and `move`, which lets a Participant's token move drafts.
- **A refusal that teaches**: `scopeRefusalOf` rewrites a bare `403 { error: 'forbidden' }` (or the rules'
  `read_only_token`) to `403 { error: 'scope_needed', needs: 'write' | 'suggest', scopes, message }` when the
  scopes held the token below its person's role, which is a read-only token alone: "This connection's token is
  read-only, so it reads the knowledgebase and changes nothing here. Connect again without Read-only access to
  suggest or change pages." Any other answer passes as it is. The code stays `scope_needed` for the clients that
  key on it; no message names a scope or a per-agent permission.
- **No grant route**: `PUT /api/documents/<id>/agents/<token>/scopes` is gone (404 as any unknown path), with its
  wire types and the OpenAPI entry.
- **Connections seen**: `agent_seen (token_id PRIMARY KEY, name, door, read_only, person_role, last_seen)`, schema
  step 13 (`agentSeenSchemaStep`), index on `last_seen`. `handleKnowledgeRoutes` notes a token after its gate
  (`noteAgentSeen`): one upsert whose `WHERE` lets it write only when the row is new, an hour old
  (`AGENT_SEEN_WRITE_GAP_MS`) or says something else, so a busy agent costs a statement a request and a write an
  hour. `name` is the reader's (`readerOf`), `door` `mcp`, `cli` or `token` (`doorOf` over `frontDoorOf`). Written
  through `knowledgeDb`: no edit. Pruned daily with the reads (90 days, `pruneAgentSeen`).
- **Connected Agents in `GET knowledge`**: `seenAgents` reads the rows of the last 30 days (`AGENT_SEEN_DAYS`), the
  latest first, 50 at most (`AGENTS_LISTED`); each row's `scopes` is `agentScopesFor({ readOnly, role:
person_role })`. `connectedAgents` joins the reads counted under the row's name and appends any agent known only
  by its reads (no `door` or `scopes`). `id` is `stableHash('agent', token id)`; the token's id is never in the
  answer. Two tokens counted under one name show the same reads: reads are kept by name alone.
- **The editor's card** (`AgentCard`): no menu. Its chips are `agentAbilityChips(agent, level)`
  (`overview-words.ts`) over the live AI Editing level (`knowledgeSettingsStore.aiEditingOf`): **Reads**, then
  **Suggests Edits** with `suggest`, then with `write` **Edits Unverified Pages** (`unverified`) or **Edits Any
  Page** (`any`), none under `suggest`. `agentsUnderAiEditing(agents, level)` drops `write` from each row under
  `suggest`, so the Agents tile's "may write" counts the same. Under the cards `AiEditingLine` says the level and,
  for `askRights.manageAgents`, **Change** (`openAiEditing()`).
- **Tests' harness**: `makeTestRouteContext` gives a token `ctx.agent = { readOnly }` (its role then gives its
  scopes); `agent: 'stored'` leaves it to `withAgentAccess`, as a real request does.

## Suggestions

- **Table**: `suggestions (id, tab, agent, reason, kind, before, after, created_at)`, index on `tab`. Written
  through `knowledgeDb` (no write note: a suggestion is no edit).
- **Create** `POST pages/<page>/suggestions { reason, after, before? }`: role at least `participate` and an account
  behind the request. `reason` 1 to 500 characters; `after` not empty unless `before` is given (an empty `after`
  with `before` is a removal, `kind: 'remove'`, Work Tracker 1680; with neither, `400 no_change`); the three together at most 20,000
  (`SUGGESTION_MAX_CHARS`). With `before`, the page's Markdown (`pageMarkdownOf`) must hold it in exactly one place
  (`replacePassage`: as written, else with any run of spaces and line breaks matching any other): `400
passage_not_found` or `passage_ambiguous`; a removal that leaves the page's Markdown with nothing but blank lines and headings is
  `400 would_empty_page`. The insert counts and inserts in one statement: at 50 pending
  (`SUGGESTIONS_MAX_PENDING`) it writes nothing and the route answers `409 suggestions_full`. Answers `201
{ suggestion, pending }`.
- **List** `GET suggestions`, and `suggestions` in `GET knowledge`: newest first, only those under 90 days old
  (`SUGGESTION_KEPT_DAYS`) and of pages the knowledgebase still holds.
- **Accept** `POST suggestions/<id>/accept`: role `edit`. Reads the page, applies `replacePassage` (or takes
  `after` for an append), and submits `{ article: { article: <flow>, markdown, mode } }` through `submitPages` with
  the acceptor as author: one write, relayed to open editors, the knowledge fields untouched. `409
suggestion_stale` when the passage is no longer in exactly one place, the page is gone, or a removal would now leave
  the page with no writing; the row stays. The editor sends an accept once a press and never sends a refused one
  again by itself (Work Tracker 2022); the route's own `ACCEPT_ATTEMPTS` (3) is the only retry, server-side, for a
  page saved between its read and its write. On `200`
  the row is deleted and the answer is `{ tab: { id, rev } }`.
- **Dismiss** `POST suggestions/<id>/dismiss`: role `edit`; deletes the row; `204`.
- **Prune**, daily (`pruneKnowledge`): rows past 90 days, and rows whose page is gone.

## Pictures

The spec's [Pictures in a page's Markdown](../knowledgebase-for-agents.md#pictures-in-a-pages-markdown).

- **The Markdown's pictures** (`@liveworkspace/article` `article-markdown-pictures.ts`): `![alt](src)` outside a code
  fence, scanned left to right (each `![` looked at once, each scan stopping at the next `]`, `(`, `)` or white
  space; `\![` is words). `pictureOfLine` (a line that is one picture alone), `markdownPictures` (every one, in
  order), `withPicturesOnOwnLines` (one inside other writing moved after its block: the next blank line, fence or the
  end), `withPictureSources` (sources renamed, the alt as written), `pictureMarkdown` (the alt's `[`, `]` and `\`
  escaped, its line breaks spaces). Which sources count is the caller's `takes`.
- **Read**: `articleFromMarkdown(text, current, { picture: { takes, block } })`. With a reader, the lines go through
  `withPicturesOnOwnLines`, and a picture line asks `block(picture, fresh)`: a zone of `current` is kept as a
  `[zone <id>]` line keeps one (once), any other block is placed, null leaves the line as words. Without one
  (the editor's paste and import) nothing changes. livedocuments' `write_article` takes the same reader
  (its pages-for-agents blueprint, "Pictures in an article's Markdown").
- **Shared with livedocuments** (`@liveworkspace/article` `article-pictures.ts`): `newPictureIds(markdown,
elements)`, `zonePicturesOf(flow, elements, membersOf)`, `articleMarkdownWithZonePictures`, `parkedPictureZone`,
  `pictureZoneSize`, `articlePictureReader`, `withPictureAlts`, `pictureNotInGalleryMessage`; each app supplies its
  layout (which elements a zone holds, where a page stands).
- **Write**: `articleToMarkdown(flow, { zone })` words a zone as `zone(block)` says, else `[zone <id>]`.
  `articleMarkdownWithPictures(tab, flow)` (`@liveknowledge/document` `page-pictures.ts`) words each zone that holds
  one image element and nothing else (`zonePictures`: the shared `zonePicturesOf` over `zoneCanvasRect` and
  `zoneMemberIds`), whose `imageId` is a
  gallery id (`isGalleryPictureSrc`, a UUID), as `![<alt>](<imageId>)`. `pageMarkdownOf` (read, context, a
  suggestion's passage) writes it.
- **Placed** (`@liveknowledge/edit-operations` `picture-reader.ts`): `applyArticleWrite(tab, write, ids, links,
pictures)`, `pictures` a map of gallery id to `{ width, height }`. Given it, `pictureReader` (the shared `articlePictureReader`) reads gallery ids
  (`takes: isGalleryPictureSrc`): in a rewrite, an id a zone of the page shows alone (`zonePictures`) keeps that zone,
  in the Markdown's order, its element's `alt` set from the line (`withPictureAlts`, an empty alt removing it); an
  append's pictures are always new. A new one is `pictureZone` (the shared `parkedPictureZone`: an object zone aligned left, sized by
  `pictureZoneSize`, its image element with `naturalWidth`, `naturalHeight` and `alt`), parked in a slot after the
  article's zones (an append's `picture` takes the next), its size from `pictures` or from an image element of the
  page showing that id. After the write, `withPictureZonePlaced(tab, flow, ids)` settles every new zone from one
  layout estimate. An id with no size refuses the write, `picture_not_in_gallery`. The answer's lines say "Placed
  <n> pictures from the gallery".
- **The api's check** (`apps/api/src/knowledge/page-pictures.ts`, over `@liveworkspace/media`'s `pictureLookup` and
  `callerGallery`, `placeable-pictures.ts`, which livedocuments' api shares): `newPictureIds(markdown, tab?)` is the
  gallery ids outside code that no image element of the page shows, each once. `galleryPictures(ctx, caller)` reads
  each from the media service (`media.get`, in parallel; at most `PAGE_NEW_PICTURES_MAX`, 100, else `400 invalid_value`):
  one it does not hold, or whose owner is neither `mediaOwner(caller)` nor a team gallery the caller reads
  (`readsTeamPicture`, the verified account's teams, a token's included), is `400 picture_not_in_gallery` naming the id and `list_images`; no media
  service, or a read that throws, is `503 images_unavailable`. `storedPictures(env)` asks only that the store holds
  each. `POST pages` checks before `newPageFromMarkdown`; `submitPages` checks inside its read (after the stored
  tab, so a picture the page shows is never asked about) with the lookup its caller gives: the Pages route
  (`PUT pages/<page>`, `POST tabs/<tab>/pages`) the caller's gallery, an accept the store. `POST
pages/<page>/suggestions` checks `after`'s new ids against the suggesting caller's gallery, reading the page when
  `after` names any, and once the suggestion is stored claims them as the suggesting person's (`grantOwnImages`,
  `db/image-grants.ts`, the kit's `grantOwn`), so the page serves them to its readers once accepted.
- **URLs** (`@liveworkspace/agent-verbs` `images/picture-urls.ts`, shared with livedocuments' `write_article`,
  re-exported by `@liveknowledge/agent-verbs`): `withPictureUrlsUploaded(api, markdown,
{ source, words, fetch? })` takes `https://` sources (`isPictureUrlSrc`) outside code, each once, at most
  `PICTURE_URLS_MAX` (20, `PAGE_PICTURE_URLS_MAX` here; else `too_many_picture_urls`), one at a time through `addImage` (upload_image's
  `fetchImageUrl` and `POST /images`), and renames them to the ids. A refusal that does not name the URL (the bytes'
  own: `unsupported_type`, `file_too_large`, `unreadable_image`) is worded `The picture at "<url>" was not placed:
...`. The MCP's `create_page`, `write_page` and `suggest_edit` (source `mcp`) and the CLI's `new`, `write` and
  `suggest` (source `cli`) run it before their one request.

## Agent routes

Each is one request for one tool. `<page>`, `parent` and `before` take a page reference; an unknown one answers
`404` (`409` in a body) `page_unknown` naming up to twelve pages, or `page_ambiguous` naming the ids. A link
confined to one page names it by id and reads any other as a plain `404`.

| Route                       | Reads and writes                                                                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET pages`                 | The tab summaries (parent, knowledge fields and `updatedAt` are in them) and the open conflicts: no page body; `?names=1` adds one accounts read for the owners' names (`getParticipants`) |
| `GET pages/<page>`          | One tab, its backlink rows, the open conflicts, the verifier's profile; counts a read; `?heading=`, `?maxChars=`                                                                           |
| `GET context`               | The summaries, then one tab a context page (the budget bounds them), and the open conflicts; counts a read each; answers `role`, `scopes`                                                  |
| `POST pages`                | `newPageFromMarkdown`, `tabParentRefusal`, one tab insert, a `document-meta` relay; `id` and `pageIds` for an import                                                                       |
| `PUT pages/<page>`          | The article write (`handleTabPages`): its gate, `page_verified`, held paragraphs, its relay                                                                                                |
| `POST pages/<page>/move`    | `moveRefusal` (a `suggest` token: `verifiedInSubtree` over the summaries, no read), `pageMoveRefusal`, `withPageMoved`, `reorderTabs`, `writeTabParents`, a `document-meta` relay          |
| `GET search` (for an agent) | Adds `text`, `reviewAt` and `conflictsWith` to each result: one more statement, when there are results                                                                                     |

- `depth` is 1 at the top level (`pageTreeRows`).
- A new page's writing opens with its title as front matter (`withTitleFrontMatter`) unless the Markdown brings its
  own.
- **Conflicts** (`openConflictPages`, `knowledge/page-read.ts`): one `listConflicts` read (at most 50, newest first)
  gives every page's `conflictsWith`, `{ tab, title, question, foundAt }`, one entry a conflict (two passages of a
  pair asking the same question are one). A conflict either of whose pages the caller cannot read (`outOfScope`,
  or not the scoped page of a search) is skipped whole. The tools' `conflicts_with` is `{ page, title, question,
found_at }` (`trustFieldsOf`); the CLI's trust line adds ` on "<question>"` (`trustLine`).
- **A move with `suggest`** (`moveRefusal`): a Participant's full token (`suggest` without `write`) moves the page
  when `verifiedInSubtree` finds no page in it (pre-order over `pageTreeRows`) whose stored state is not
  `never-verified` (`trustState`, so a page verified before a Review Period of Never stays verified). Otherwise
  `403` `scope_needed`, `needs: "write"`, `page: { tab, title, state }`, message "This connection acts for a
  Participant here, so it moves only never-verified pages. <which>. Ask an Editor of the knowledgebase to move it."
  A Viewer's or read-only token gets the bare `403` that `scopeRefusalOf` words. A new parent notes a Moved update for watchers with `writerActor(writerOf(...))`,
  the agent's name.
- `page_verified`: an article write by a token on a page whose state is `verified`, `409`. `page_review_due`: the
  same on a page whose state is `review-due`. `never-verified` alone is written.

## MCP tools

- **Catalogue**: `MCP_TOOL_VERBS` (packages/agent-verbs `verbs/mcp-tools.ts`), the page tools first:
  `get_context`, `list_pages`, `search_pages`, `read_page`, `report_gap`, `create_page`, `suggest_edit`,
  `write_page`, `move_page`, the labels (`list_labels`, `change_labels`, `label_page`, apps/mcp `label-tools.ts`:
  [page-labels.md](../../030-knowledgebase/blueprints/page-labels.md) "Interfaces and contracts"), the page Trash (`trash_page`, `list_page_trash`, `restore_page`, apps/mcp
  `page-trash-tools.ts`), then approval and a page's comments (`request_approval`, `list_page_comments`,
  `change_page_comments`, apps/mcp `page-feedback-tools.ts`); then `find_documents`, `create_document`, `rename_document`, `share_document`,
  `archive_document`, `unarchive_document`, `delete_document`, `restore_document`, `list_trash`,
  `list_templates`, `list_images`, `upload_image`, `delete_image`, `list_threads`, `change_threads`.
- **Removed**: `read_document`, `update_document`, `add_tab`, `write_article`, `search_icons`, `list_versions`,
  `restore_version`, `view_tab`, `view_live`, and the element schema resource.
- **Calls to the api, measured in `knowledge-tools.test.ts`**: one for each of the nine. `rename_document` and
  `delete_document` with `page` make two (the page tree, then the write). `create_document` makes one for the
  knowledgebase and its pages together.
- **The page Trash** (Work Tracker 1626): `trash_page` is one `POST trash/<page>` (the page by id or title, resolved
  by the api's `pageNamed`; `409 page_ambiguous` names each id) answering the ids that moved and the subpage count;
  `list_page_trash` one `GET trash`; `restore_page` reads `GET trash` and resolves the page among the rows and their
  subpages (`pageRowNamed` with the Trash as its place), then `POST trash/<page>/restore`. `delete_document` with a
  page goes through `POST trash/<page>` too, and answers `pages`. No tool sends `DELETE trash...`.
- **Answers follow AI Editing** (Work Tracker 1625): the api's `aiWrite` (`aiWriteFor` in
  `apps/api/src/routes/agent-write-gate.ts`: `writesPages`, then a token's `write` scope and `agentMayRewrite`, the
  write gate's own rule without its log line) rides `GET pages/<tab>` and `POST pages`; `read_page` and
  `create_page` answer it as `direct_write`, and `change-next.ts` (`createdNext`, `changeNext`) names
  `write_page` where it is true and `suggest_edit` where it is false or absent. `create_page`'s `next` calls the page
  live and its `never-verified` a verification status.
- **Defaults**: `read_page` asks for 6,000 characters (`READ_PAGE_DEFAULT_CHARS`); `search_pages` answers 8
  results of the api's 20 (`SEARCH_DEFAULT_LIMIT`); `list_pages` 100 rows (`LIST_PAGES_DEFAULT_LIMIT`), with
  `under`, `limit`, `offset`. What is left out is counted (`left_out`, `more`) and every answer's `next` names the
  tool to call for it.
- **Errors**: a refusal the api worded is answered in its words (`apiRefusalOf`, packages/agent-verbs
  `api-refusal.ts`); a suggestion over 20,000 characters is refused before the api is asked.
- **The agent's name** (shared by every product's MCP, `@liveworkspace/mcp-kit/agent-name`, re-exported by
  `apps/mcp/src/agent-name.ts`; Work Tracker 1381): `agentNameOf` keeps printable ASCII, single spaces, 60 characters.
  `rememberClientName` (the kit's `/mcp` handler, beside the request under `waitUntil`) reads a copy of a POST `/mcp`
  body of at most 8,192 bytes, and for an `initialize` writes `agent-name:<sha256 of the token>` to `OAUTH_KV`
  for 200 days, unless it already holds that name. `clientNameFor` answers the handshake's name when this server
  saw it, else one KV read, asked once a request and only when a tool calls the api (`runWithClientName`); every
  api call carries it with `X-Liveknowledge-Client: mcp` (`withAgentHeaders` in `api.ts`). No name: the header is
  not sent and the api counts the read under "MCP".

## CLI

- Nine verbs in `VERBS` and `TOP_LEVEL` (`context`, `pages`, `search`, `read`, `new`, `suggest`, `write`, `move`,
  `gap`), each its tool's route and output without `next`; a knowledgebase is addressed as every command addresses
  one (one read to resolve an id, the library's list for a name).
- **`export <knowledgebase> <dir>`**: `GET pages?names=1`, `pageFilePaths` (a page's subpages in a folder of its
  name), then a page at a time: `GET tabs/<id>`, its pictures and cover (`pageFilePictures`, `GET /images/<id>`,
  each once an export), its file (`pageFileMarkdown` in `@liveknowledge/document`, the app's Markdown Folder's
  writer: front matter with the title, owner, last saved, verified and labels, the title as a `#` heading, then
  the writing; page links, `[[Title]]` and page addresses as relative links, `relativePagePath`; a zone's line
  gives way to the pictures in it, `zoneMemberIds`). A picture the api does not hand over as a picture is written
  as its address.
- **`import <folder|zip>`**: the files walked (or `openZip`, at most 200 MB and the engine's entry limit),
  `planImport`, the plan printed. Unless `--dry-run`: a new knowledgebase with no page (`POST /documents`) or
  `--to`, every page's id minted, then `POST pages` a page in plan order with `id`, `parent` and `pageIds`,
  twenty a batch (`IMPORT_BATCH_PAGES`), a line of progress a batch. A page the api refuses is left out with the
  pages under it; a `401`, `403` or `5xx` stops the import. A link between planned pages is written
  `[[Title]]`; a picture as its caption in italics.
- **The engine** (`@liveknowledge/knowledge-import` `markdown-folder.ts`): a file beside a folder of its own name
  is that folder's page when the folder has no `README.md` or `index.md`.

## Security and trust

- A token's scopes come from its kind and its person's role, settled by the api on every request; nothing a request
  sends can raise them, and no route grants them.
- The scopes and AI Editing are enforced in the api, where the token's holder cannot step round them; the MCP adds
  none. A Viewer's or read-only token never writes at any AI Editing level (`agent-writes.test.ts`, role tests).
- The agent's name is display only: it never gates anything, is cut to what a header carries, and the token it is
  remembered against is stored as its hash.
- A suggestion's Markdown is read when accepted by the same reader as any article write: no markup of its own.
- What a page says reaches a model as data: the server instructions and `read_page`'s description say so.

## Performance and limits

| What                            | Cost                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------ |
| A token's request on a document | No read: the scopes come from the token and the grant already held             |
| A token's knowledge request     | One guarded upsert of `agent_seen`: a row written an hour at most              |
| `GET pages`                     | The summaries (already read for the gate) and one read of at most 50 conflicts |
| `GET context`                   | One tab a context page: bounded by the 8,000 token budget; one conflicts read  |
| Accept                          | One page read, one article write                                               |
| A tool call                     | One api request; one KV read for the client's name                             |
| `export`                        | One page held at a time; a picture fetched once                                |
| `import`                        | One request a page; the engine reads a page's source when its turn comes       |

| Constant                      | Value    |
| ----------------------------- | -------- |
| `SUGGESTIONS_MAX_PENDING`     | 50       |
| `SUGGESTION_MAX_CHARS`        | 20,000   |
| `SUGGESTION_MAX_REASON_CHARS` | 500      |
| `SUGGESTION_KEPT_DAYS`        | 90       |
| `AGENT_NAME_MAX_CHARS`        | 60       |
| `AGENT_SEEN_WRITE_GAP_MS`     | 1 hour   |
| `AGENTS_LISTED`               | 50       |
| `HANDSHAKE_MAX_BYTES`         | 8,192    |
| `AGENT_NAME_TTL_SECONDS`      | 200 days |
| `READ_PAGE_DEFAULT_CHARS`     | 6,000    |
| `IMPORT_BATCH_PAGES`          | 20       |
| `PAGE_PICTURE_URLS_MAX`       | 20       |
| `PAGE_NEW_PICTURES_MAX`       | 100      |

## Observability

`[knowledge] suggested`, `suggestion accepted`, `suggestion stale`, `suggestion dismissed`, `page created`,
`page moved`, `scope needed`, `agent not noted`, `picture refused` (the image id), `pictures not read` (a count); `[pages-agent] refused` with `page_verified` or
`page_review_due`; `[mcp] client name
not remembered`, `client name not read`. Ids and counts, never a page's words. Each tool reports `Mcp·Used` as
every tool does.

## Testing

| Rule                                                                                                                                                        | Test                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Scopes by token kind and role alone                                                                                                                         | `packages/api-schema/src/agent-scopes.test.ts`                                                    |
| An Editor's agent under each AI Editing level; Viewer, read-only                                                                                            | `apps/api/src/routes/agent-writes.test.ts`                                                        |
| Suggest, accept, dismiss by role; stale; the cap; the prune                                                                                                 | `apps/api/src/routes/knowledge-suggestion-routes.test.ts`                                         |
| A removal: suggested, shown, accepted, the last passage, never empty                                                                                        | `knowledge-suggestion-routes.test.ts`, `knowledge-tools.test.ts`, `SuggestionRow.test.tsx`        |
| The agent routes by role and scope; a page by title; `page_verified`                                                                                        | `apps/api/src/routes/knowledge-agent-routes.test.ts`                                              |
| `page_review_due`; Connected Agents per role; the hourly write                                                                                              | `apps/api/src/routes/knowledge-agent-routes.test.ts`                                              |
| The card's chips under each level, no menu, the AI Editing line                                                                                             | `apps/editor/components/insights/InsightsView.test.tsx`, `overview-words.test.ts`                 |
| Sections, cuts and passages                                                                                                                                 | `packages/knowledge/src/page-markdown.test.ts`                                                    |
| One request a tool, the name sent, trust fields, sizes, refusals                                                                                            | `apps/mcp/src/knowledge-tools.test.ts`                                                            |
| `review_period` said once; no tool takes a review interval                                                                                                  | `apps/mcp/src/knowledge-tools.test.ts`, `packages/agent-verbs/src/verbs/knowledge.test.ts`        |
| The client's name                                                                                                                                           | `packages/mcp-kit/src/agent-name.test.ts`                                                         |
| `aiWrite` under each AI Editing level and role; agrees with the write                                                                                       | `apps/api/src/routes/ai-write-answer.test.ts`                                                     |
| Answers and next steps under each AI Editing level                                                                                                          | `apps/mcp/src/ai-editing-answers.test.ts`                                                         |
| The page Trash tools; no delete forever                                                                                                                     | `apps/mcp/src/page-trash-tools.test.ts`, `apps/api/src/routes/page-trash-routes.test.ts`          |
| The tools' words and shapes                                                                                                                                 | `packages/agent-verbs/src/verbs/mcp-tools.test.ts`, `mcp/schema.test.ts`                          |
| The CLI's commands                                                                                                                                          | `packages/agent-verbs/src/verbs/knowledge.test.ts`                                                |
| Export, import, the zip reader                                                                                                                              | `apps/cli/src/commands/knowledge-files.test.ts`, `zip-reader.test.ts`                             |
| Pictures read, moved after their block, renamed; linear scans                                                                                               | `packages/article/src/article-markdown-pictures.test.ts` (the monorepo's)                         |
| A picture zone written `![alt](<id>)`, any other zone as its line                                                                                           | `packages/document/src/page-pictures.test.ts`, `../packages/article/src/article-pictures.test.ts` |
| Placed, kept on a rewrite, alt set, removed, appended; no size refused                                                                                      | `packages/edit-operations/src/pages/picture-reader.test.ts`                                       |
| A gallery id placed, read back and kept; a teammate's through the team; unknown or another's refused; suggest then accept, served to every reader; no store | `apps/api/src/routes/knowledge-page-pictures.test.ts`                                             |
| URLs uploaded once each, code left alone; a refused URL named; the cap                                                                                      | `../packages/agent-verbs/src/images/picture-urls.test.ts`                                         |
