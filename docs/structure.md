# How the monorepo is laid out

## The layout

```
liveworkspace/                 git root, one pnpm workspace, one lockfile, one turbo.json
├─ packages/                   shared by every product (@liveworkspace/*)
│  ├─ account-menu             the signed-in account menu, for liveworkspace.app and every app
│  ├─ agent-markdown           Markdown for agents (liveworkspace/docs/specs/010-site/markdown-for-agents.md): the Accept negotiation the site's, the help centre's and the routers' Workers run, and the build step that writes each page's Markdown and /llms.txt
│  ├─ agent-verbs              the parts of every product's CLI and MCP verbs that read no element union: addressing, refusals, argv lines
│  ├─ ai                       the one model call every app's server makes (liveworkspace/docs/specs/003-accounts/ai-keys.md): the providers and their models, the provider-neutral request, `callModel` over built-in Workers AI, Anthropic and OpenAI (streamed), their failures in words, the key check and the fixed provider hosts
│  ├─ api-client               a product's api as its MCP and CLI call it (fetch, timeouts, ApiError)
│  ├─ ask                      Ask AI in every app but liveknowledge (liveworkspace/docs/specs/020-ask/ask.md): the passages, the request and the answer's reader (shared with liveknowledge's Ask), the `/api/ask` route, built-in AI's daily count and its AI credits with Pro on, the tool in the footer's Tools
│  ├─ attribution              where sign-ups come from (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"): the first-touch cookie, its boot script for the marketing sites, editors and the site, and the closed list of sign-up channels
│  ├─ api-kit                  the api Workers' plumbing and the protocol helpers their MCPs and CLIs share: responses and CORS, a write body's byte cap, rate-limit keys, link unfurls, refusal logs, the realtime room's element-op gate, a Durable Object alarm's one-second floor, the server renders' image embedder (`embedImages`), preview fonts and picture limits, the answer to a request that threw (a storage outage 503, else a 500) for every Worker that owns storage, bearer and loopback reads, base64, the API-token shape, OAuth device codes and PKCE, and D1's compound-SELECT limit (`unionAll`, and the test databases' guard)
│  ├─ api-core                 what every product's api Worker does with its own item, over `api-kit` and `index-app`: factories a product binds once with its nouns, store and gates, and the test suites each api runs over its own routes, store and room (`testing/*-suite`)
│  ├─ api-schema               the wire shapes every product's api, MCP and CLI agree on: access levels, presence, API tokens, build ids, what a product whose item is a document shares (its page path, its Trash's noun), and livedocuments' and liveknowledge's article caret, calls to action, Jump back in's use window and their lint codes (`pages-lint`)
│  ├─ article                  an article's writing, for livedocuments and liveknowledge: blocks and runs, footnotes (and the editors' ProseMirror footnotes, `article-footnote-editor`), tables, headers and footers, the table of contents, and Markdown read (paste) and written (agents, the Markdown export), the readability check, a paragraph hold's wire shape, and the safe HTML an article publishes as (`article-html`: liveknowledge's Publish to the Web and livesites's posts)
│  ├─ connected-content        another app's item read for display, as the person (their grant from the index, the app's own reads): articles, a knowledgebase's pages, a form's questions and a design's pages, shaped for drawing; livesites's connected sections
│  ├─ auth-client              sign-in redirect, code swap, refresh, token check, the one return-path check
│  ├─ automations              the rules engine every app's items run (liveworkspace/docs/specs/018-automations): the rule and run shapes, the check, values, the schedule's sums; and, under `/room`, the Durable Object's half: the tables, the store, the queue's wake, the Audit Trail, Waits, Incoming Webhook secrets, sends, typed-in addresses, AI asks
│  ├─ automations-ui           the Automations screen and builder every app mounts (liveworkspace/docs/specs/018-automations): Rules, Templates, Audit Trail and Connections, the pickers, Insert a Value, Describe a Rule and Test Rule, drawn from an app's kit (its kinds, panels, pictures and words)
│  ├─ brand                    every app's logo drawn once: the Living Prism and wordmark, as React and as SVG strings
│  ├─ capture                  a browser's microphone and camera: the constraints, the device list and picker, the level meter, for livehuddle's calls and the walkthroughs
│  ├─ cli-kit                  a product CLI's shared modules, and the one CLI's identity (suite.ts): the io shape, exit codes and errors, config.toml, XDG paths, debug lines, credentials and the keychain, OAuth sign-in, the api transport, PNG pictures, and the run from argv to an exit code (`app/`); each product binds its names, verbs and handlers
│  ├─ feedback                 Send Feedback in every footer and landing page (liveworkspace/docs/specs/007-community/feedback.md): the report's contract and webhook body, the window, the capture overlay and the redacted capture
│  ├─ github-app               what every product's own GitHub App shares: its settings, the App's JWT and installation tokens, the OAuth exchange, a delivery's signature and refused networks, GitHub's hook ranges, the connect state's halves; liveplanner's App reads, livediagram's opens pull requests as the person
│  ├─ file-viewer              the full-screen viewer every Explorer opens a file in (liveworkspace/docs/specs/006-media/file-viewer.md): images on `ui`'s viewer parts, PDFs by PDF.js, video, sound, text and code, all lazy; and, under `/describe`, a file's measures and thumbnail made in the browser that uploads it
│  ├─ files                    what an uploaded file is, for the browser, the media service and the index alike (liveworkspace/docs/specs/006-media/files.md): its kind and icon family, its name and the (1), (2) a taken one gets, its type told from its first bytes, the wire shapes, the upload client and what a dragged file carries
│  ├─ help-registry            the one help centre's catalogue (every app's articles, with the apps each applies to), its scopes, links, search and telemetry ids; each product's @<product>/help-registry is its app's slice
│  ├─ explorer                 the One Explorer UI over the index, rendered at every app's /explorer
│  ├─ icons                    the line-art, Technology and sticker catalogues, the vendored Lucide glyphs, and their SVG markup
│  ├─ index-client             the One Explorer index contract: types, a client, the grant check
│  ├─ index-app                the server side of an app on the index: grants, internal doors, purge, outbox, an item's tab store (the reads and writes each app's `db/tabs.ts` binds)
│  ├─ community                the Community contract: apps, vocabulary, limits, wire shapes
│  ├─ community-ui             the Community's pieces in every app: the post tile, the Share dialog's Community tab, the landing section
│  ├─ community-site           the routers' Community step: the app's head on liveworkspace.app's Community page, the sitemap
│  ├─ comparisons              every app's comparison pages, built once; each app's marketing hosts its own
│  ├─ data-export              Download Your Data's contract: limits, export keys and states, the link's message, the doors' paths
│  ├─ diagram-lint             the numbers, line formats and ring test livediagram's and livedocuments' diagram lint judge by, and the fixes livedocuments' and liveknowledge's findings end with (`pages-fixes`); and, whole, the lint of the shared document elements (`document`)
│  ├─ design-model             the model livedesign and livesites share: the element union (generic over the product's item link), its factories, components, layers, validation, stored-data repairs, realtime ops, wireframe devices, page backgrounds and SVG export; each product's design package re-exports it with its pages and its own fields
│  ├─ document-editor          the editor code livedocuments and liveknowledge share over that model: canvas components, hooks, palette sections, Word import and export, and the writing editor's helpers; each editor imports a module by its path, and binds nothing but its telemetry
│  ├─ editor-suites            the tests the editors ran word for word over their own modules, each one suite an editor calls with those modules (`describeThemes({ … })`); a package apart from `workbench`, so no stylesheet or telemetry scan reads a test
│  ├─ document-model           the model livedocuments and liveknowledge share: the element union, its factories, themes, layers, validation, stored-data repairs, realtime ops and SVG export; each product's document package re-exports it with its pages and its own fields
│  ├─ document-views           the agent views of a document that read no element union (budgets, elision, fields), for livediagram and livedocuments; the views' names and JSON forms (`tab-views`); and, whole, the views of the shared document elements (`document`)
│  ├─ drive                    the Drive mirror's contract: cadence, formats, the plan, wire shapes, backoff, and the in-memory Google (Drive v3 and OAuth) its tests and the mirror's run against (`fake-google`)
│  ├─ e2e-kit                  the editors' Playwright measuring sticks: the contrast audit, the optical audit and its snap, the canvas probe's runner (`canvas-probe`, its gestures) and calibration, interactive reading, trace tasks and budget, and the api's answers the specs read back (`stored`)
│  ├─ edit-operations          the edit engine's parts that read no element union: element text, equality, result lines; its wire shapes (`wire`); and, whole, the engine over the shared document elements (`document`)
│  ├─ element-model            the element code products share over any product's union (structural types, generic where it hands elements back): grid, guides, layer order, anchors, auto-layout, finishes, strokes, web components, element defaults, themes, tables, charts, Sankey, entity and sequence rules, wordmarks, arrows and icons in the export, comment threads, fingerprints, stored-data repairs, the white under a picture, element ops and factories, mind maps, the authoring normaliser, element refs, page locks, tab builders, the collaboration index rows, a page's ground under a chart, a tab as seen in one appearance, an image's alt text
│  ├─ email                    the one caller of Cloudflare Email Service's `send_email` binding, for accounts and every app
│  ├─ model-core               what every product's model shares and needs nothing of its element union (the Reaction Pad's five bursts and a tab's Details stats among it); each re-exports it
│  ├─ licences                 the /licences generator, its contract and the one pool of licence texts; each product binds its tables
│  ├─ marketing-site           the marketing pages every product shares (hero, Build with AI, FAQ, licences)
│  ├─ agent-pictures           what an app's MCP draws for an assistant: list_images' contact sheet (every picture shrunk within a Worker's memory), and an uploaded SVG made safe and drawn as a PNG
│  ├─ mcp-kit                  the app MCPs' shared parts and liveworkspace's one MCP's app: the Streamable-HTTP transport and CORS, the OAuth 2.1 server with the device grant, request and tool scopes, tool results and fixable errors; each product hands in its server and OAuth config; and the MCP benchmark's client, report and shared diagram tasks
│  ├─ media                    the media contract: apps, upload limits, wire shapes, a client, the Library
│  ├─ migration                the move from the historical livediagram.app: the payload contract and the splitter
│  ├─ next-config              the Next.js settings every Next app spreads (liveworkspaceNextConfig), and the dev entry every app's dev script runs (scripts/next-dev.mjs, which refuses a busy port)
│  ├─ office-files             Word and PowerPoint files read and written, for livedocuments and liveknowledge: the zip and XML readers, the opened package, and the package both writers share
│  ├─ oxlint-config            the lint rules every workspace runs, with the liveworkspace plugin
│  ├─ page-background          a colour background (fill, gradient, pattern, motion) and its parser, and an animated background's moving parts, and a page's background edit: pages and form covers, and a page painted with a picture (`page-image`)
│  ├─ page-designs             the page designs livedocuments' pages and livesites' section backgrounds draw (liveworkspace/docs/specs/011-workbench/page-designs.md): the catalogue, the stored design and its tuning, every family's drawing, the still frame, and a design as an SVG picture of its own (still, or moving by SMIL)
│  ├─ prettier-config          the formatting settings, for the root and every product
│  ├─ render-png               SVG to PNG with resvg and the Inter fonts, for every api, mcp and cli
│  ├─ settings                 the settings scopes, shared keys, and each app's catalogue as plain data
│  ├─ settings-ui              the one Settings panel (this app or All) every app's Settings and liveworkspace.app open
│  ├─ subscription             the subscription contract: tiers, limits, prices, wire shapes, the apps' client and the pages' client
│  ├─ subscription-ui          the Pro badge, meters, upgrade dialog and Subscription settings every app shows
│  ├─ snapshots                manual save points in every app: the store in each item's object, the five kept, revert and its fence, the footer button and dialog, and the named versions' rows beside it
│  ├─ sites                    liveworkspace's sites, for every logo's site switcher, each app's items and their addresses (`APP_ITEMS`, in a module of its own that `index.ts` only hands on, as every page loads the sites), and the one profile picture URL rule (`/picture`), and the browser extension's store listing and the messages a site may send it (`/extension`)
│  ├─ source-ast               parses the repo's own TypeScript, for the static guards that read code
│  ├─ style-guards             the motion tokens and the motion, optical, touch-target and source-scan guards
│  ├─ tailwind-config          the Tailwind theme every app paints with, sky by default; each other product re-declares its ramps
│  ├─ template-previews        the template previews' hover motion, fan, story parts and written-page parts, the template search and catalogue, and the analysis templates' data, for every editor
│  ├─ telemetry                the telemetry contract: apps, batch format, dashboard summary
│  ├─ telemetry-client         the browser side of telemetry, which each product binds to its app
│  ├─ trusted-types            the Trusted Types policies, boot script, header and HTML sanitiser every app's pages share
│  ├─ ui                       the design system: buttons, fields, dialogs, the image viewer, menus, the back bar, hints, optical primitives, hooks,
│  │                           chrome icons, appearance, browser repair, voice input on AI prompt fields and the site chrome a product binds
│  ├─ vector-export            the PDF writer every product's export loads on demand: SVG drawn as vectors, letters outlined, a text layer, tags
│  ├─ walkthrough              recorded narrations in the four canvas apps: the recorder, the event timeline, the player, the Tools row and its panel, the dock and the bubble
│  ├─ vitest-config            the Vitest defaults and test helpers every workspace extends
│  └─ workbench                the editor code all four editors share and that names no product: lib, hooks, primitives, menus, dialogs, tour shell, the label editor, and the writing editor's pieces livedocuments and liveknowledge share (carets and peers, the table schema, holds, PDF tags, find)
├─ scripts/                    the root's own scripts: git-hooks, ts-source-hooks.mjs (Node type stripping for every product's repo scripts), and e2e-stack (the e2e stack every product boots, stack.mjs, and its parts: the accounts stand-in, processes, proxies, static serving)
├─ liveworkspace/              the platform's own apps, and the packages only they use
│  ├─ apps/site                www.liveworkspace.app, one static site: the front door, /explorer, /community, /telemetry, /status, /sign-in
│  ├─ apps/help                www.liveworkspace.app/help and every app's /help: the one help centre, six static builds behind one Worker
│  ├─ apps/accounts            liveworkspace.app/api/auth and /api/account: sign-in, teams and tokens for every product
│  ├─ apps/community           liveworkspace.app/api/community: every app's listings, own D1
│  ├─ apps/subscription        liveworkspace.app/api/subscription: tiers, entitlements, meters and billing for every app, own D1
│  ├─ apps/media               liveworkspace.app/api/media and /api/previews: every app's images and previews, own D1 and R2
│  ├─ apps/index               liveworkspace.app/api/index: every app's items for the One Explorer, own D1
│  ├─ apps/telemetry           liveworkspace.app/api/telemetry: every product's events, own D1
│  ├─ apps/status              liveworkspace.app/api/status: hourly checks of every service, 90 days kept, own D1
│  ├─ apps/cli                 the one CLI, `liveworkspace` on npm: every app's commands (each app's `apps/cli`) in one package, `liveworkspace <app> …` and each app's own command
│  ├─ apps/extension           liveworkspace for Chrome and Brave: popup, command bar, side panel, Capture, live links, calls and new tab, by the workspace token
│  ├─ apps/mcp                 mcp.liveworkspace.app: the one MCP server: it runs every app's `apps/mcp` package in process, serves the old `mcp.<app>.app` hosts and holds the one consent
│  ├─ apps/drive               liveworkspace.app/api/drive: the Google Drive mirror for every app, one Durable Object per space
│  ├─ apps/export              Download Your Data's service, behind accounts only: one Durable Object per export, the zip in R2
│  ├─ apps/redirect            the bare liveworkspace.app: a page load's one 301 to www., everything else to the site
│  ├─ apps/migrate             the one-off move from the historical livediagram.app, run from a laptop, never deployed
│  ├─ claude-plugin            the Claude plugin bundle for Claude's directory: the one MCP's address and a skill per app (liveworkspace/docs/specs/021-mcp/claude-plugin.md)
│  ├─ docs/specs               the platform's specs and blueprints, one category per service
│  ├─ packages/app-doors       the platform's calls on each app's internal doors (export, import, link), for the Drive mirror and the data export
│  ├─ packages/help-site       the one help centre's pages, components, styles, SEO and catalogue checks (liveworkspace/apps/help binds it per scope)
│  ├─ packages/local-workers   local dev only: runs liveworkspace's eight services in one wrangler dev for dev:workspace, each on its own port
│  ├─ packages/platform-kit    @liveworkspace/platform-kit, what two or more of the platform's apps share and no product needs: the services' Worker HTTP pieces, CSV, the onboarding setting, the services' D1 stand-ins for tests
│  └─ packages/status          @liveworkspace/status, which only the site and the status Worker use: the one list of services, how an answer is judged, the history's wire shapes
├─ livediagram/                imported with full history; Diagram, Draw, Workshop
│  ├─ apps/                    editor, api, mcp and cli (packages the one MCP and the one CLI run, not Workers or published packages), marketing, router (its help is liveworkspace/apps/help's livediagram scope)
│  └─ packages/                @livediagram/*
├─ liveplanner/                imported with full history; Plan
│  ├─ apps/                    the same set
│  └─ packages/                @liveplanner/*
├─ livedocuments/              forked from livediagram in-tree (Pages mode only)
│  ├─ apps/                    the same set as livediagram's
│  └─ packages/                @livedocuments/*
├─ livedesign/                 forked from livedocuments in-tree (logo, wireframe, photo and 3D model pages)
│  ├─ apps/                    live (its editor), api, mcp (a package), cli, marketing, router
│  └─ packages/                @livedesign/*, with photo-engine and model-engine of its own
├─ livehuddle/                 forked from livediagram in-tree (meeting in Spaces: avatars, rooms, calls)
│  ├─ apps/                    livediagram's set without mcp and cli: editor, api, marketing, router
│  ├─ packages/                @livehuddle/*, with avatar of its own (Avatar mode, the walk, the furniture and its turning, the wire shapes)
│  └─ docs/specs               its specs, folded back to the code (build plan step 9)
├─ liveknowledge/              forked from livedocuments in-tree (a team knowledgebase, for people and for AI)
│  ├─ apps/                    the same set as livedocuments': editor, api, mcp, cli, marketing, router
│  ├─ packages/                @liveknowledge/*
│  └─ docs/specs               its specs (005-project-roadmap/build-plan.md has the steps)
├─ livesites/                   forked from livedesign in-tree (a website builder: sites built from wireframe pages, published)
│  ├─ apps/                    the same set as livedesign's: live (its editor), api, mcp (a package), cli, marketing, router
│  ├─ packages/                @livesites/*, wireframe pages only (no photo-engine or model-engine)
│  └─ docs/specs               its specs (005-project-roadmap/build-plan.md has the steps)
└─ livemanage/                 written new on the shared packages, not forked (a private file for each person you manage)
   ├─ apps/                    editor, api, mcp and cli (packages the one MCP and the one CLI run), marketing, router
   ├─ packages/                @livemanage/*: people (the model and its rules), person-file (what may be asked of a file, on SQLite in the API and in memory in the browser), agent-verbs, templates, ui
   └─ docs/specs               its specs (005-project-roadmap/places.md lists everywhere it appears)
```

livehuddle was forked from livediagram at monorepo `main` `fd73b2c921` on 2026-11-01 (livehuddle/.forked-from), with
every name renamed, and cut down to Workshop by the steps in
livehuddle/docs/specs/005-project-roadmap/build-plan.md. It was held until its launch (Work Tracker #189): since
then its Workers deploy, the platform's lists name it, and CI runs its suites like any product's (docs/ci.md).
Workshop mode is in both products: a fix to a shared Workshop feature lands in both in the same PR or moves to
`packages/` first (both AGENTS.md list the features), and CI's drift report (docs/ci.md "Drift report") counts
the files the two copies share, change and hold alone.

livesites was forked from livedesign at monorepo `main` `528fc4101d` on 2026-12-19 (livesites/.forked-from), with every
name renamed and its ports moved to the 37xx block, and cut down to wireframe pages: a site is a set of routes, each a
wireframe page drawn at Desktop, Tablet and Phone (livesites/docs/specs/005-project-roadmap/build-plan.md). Logo, photo
and 3D model pages stay in livedesign (livesites/docs/specs/002-project-scope/not-in-livesites.md).

livemanage is the first product that is not a fork. Its item is a person, with records inside it, not a canvas, so it
binds none of the workbench's canvas: a page over the shared UI, Explorer, share, settings, automations, snapshots,
offline and Drive pieces, and one Durable Object for each person.

livedocuments (first called livepages) was forked from livediagram `main` at `82e6ed79a` on 2026-10-22
and cut down to Pages mode (livedocuments/plans/0001-livedocuments-fork.md); Phase 8 took Pages out of livediagram.

livediagram is now Diagram, Draw and Workshop. Plan (boards of cards, Sheets, dashboards and forms) lives in
liveplanner, and livediagram has no `items`, `sheets`, `forms`, `plan-art` or `page-background` packages any more
(livediagram/plans/0001-remove-plan-mode.md). A stored Plan tab opens in livediagram as an ordinary Diagram tab.

livedesign was forked from livepages (`livepages-phase-2` at `1eb2877a5`) on 2026-10-22 and cut down to
logo and wireframe pages, plus the photo pages ported from livediagram. What it makes is a design, never
a document. Logos and wireframes then left livedocuments, which keeps articles, slides and infographics.

liveplanner was forked from livediagram on 2026-10-21. At the fork, comparing each file with the product name
ignored gave these counts (taken before Plan left livediagram, so `packages/items` and `packages/sheets` are
liveplanner's alone now). They are why the sharing below was done:

|                                                                                                  | identical | changed | only in one |
| ------------------------------------------------------------------------------------------------ | --------- | ------- | ----------- |
| `apps/editor` (the editor)                                                                       | 2,718     | 1,248   | ~1,080      |
| `packages/document`                                                                              | 474       | 169     | 110         |
| `packages/ui`                                                                                    | 168       | 42      | 23          |
| `packages/templates`                                                                             | 142       | 95      | 21          |
| `packages/items`                                                                                 | 100       | 6       | 6           |
| `packages/sheets`                                                                                | 108       | 20      | 5           |
| `api-client`, `oxlint-config`, `prettier-config`, `render-png`, `source-ast`, `telemetry-client` | all       | 0       | 0           |

Copies drift as each product changes on its own, which is the case for sharing early. The last row moved to
`packages/` in step 1, below.

## The design

One platform with thin products. Everything two or more products use lives once, in `packages/`. A
product folder holds only what makes that product different.

```
liveworkspace/
├─ packages/                       @liveworkspace/*, used by every product
│  ├─ config-*                     tsconfig, oxlint, prettier, vitest, tailwind, next
│  ├─ auth-client, ai
│  ├─ api-client, telemetry-client, render-png, source-ast, icons
│  ├─ document, document-views, edit-operations, agent-verbs, api-schema
│  ├─ templates, template-previews
│  ├─ marketing-site               the marketing pages every product shares (hero, Build with AI, FAQ, licences)
│  ├─ ui                           design system: buttons, menus, dialogs, tokens, the one toast
│  ├─ workbench                    NEW: the editor shell lifted out of apps/editor:
│  │                               tabs, explorer, panels, chrome, split view, start
│  │                               screen, toasts, providers. A product hands it the tab
│  │                               kinds it offers.
│  └─ api-core                     what each product's API Worker does with its item (its routes, room and
│                                  store), as factories it binds once and the suites it runs over them
├─ liveworkspace/apps/
│  ├─ accounts                     sign-in, teams, tokens, settings
│  ├─ telemetry                    every product's anonymous events; the dashboard is the site's /telemetry
│  ├─ community                    every product's Community listings (liveworkspace/docs/specs/007-community)
│  ├─ media                        every product's uploaded images and previews (liveworkspace/docs/specs/006-media)
│  ├─ subscription                 every product's tiers, limits and billing (liveworkspace/docs/specs/019-subscription)
│  ├─ status                       hourly checks of every service and 90 days of history (liveworkspace/docs/specs/009-status)
│  ├─ index                        the One Explorer's index: every product's items, folders and sharing in one place
│  ├─ drive                        the Google Drive mirror, for every product
│  ├─ export                       Download Your Data: every product's items, comments and images as one zip
│  ├─ site                         liveworkspace.app: the front door, the Explorer, the Community, Settings, the telemetry dashboard
│  ├─ help                         the one help centre: every app's /help and All Apps' on liveworkspace.app
│  └─ cli                          the one CLI: every app's commands in one npm package, `liveworkspace`
├─ livediagram/
│  ├─ apps/editor                  thin: workbench + mode-draw (Diagram, Draw and Workshop)
│  ├─ apps/api                     api-core + the diagram-only routes
│  ├─ apps/…                       marketing, mcp (a package the one MCP runs), cli (a package the one CLI runs): product-specific
│  └─ packages/                    mode-draw (canvas tabs), diagram, diagram-lint, sticky-*
└─ liveplanner/
   ├─ apps/editor                  thin: workbench + mode-plan
   ├─ apps/api                     api-core + the planner-only routes
   ├─ apps/…                       marketing, mcp, cli
   └─ packages/                    mode-plan (Board, Sheet, Dashboard and Form tab kinds), items,
                                   sheets, forms, plan-art
```

Tabs are the example you gave. The tab strip, tab state, opening, reordering and splitting all
live in `workbench`. What's _inside_ a tab is a tab kind that a mode registers: a canvas from
`mode-draw`, a board or sheet from `mode-plan`. livediagram registers only `mode-draw`, and liveplanner
only Plan's.

Each product keeps its own deployables, databases and branding, on the one liveworkspace Cloudflare account. Shared
packages take the product's name, URLs and feature flags as configuration rather than
hard-coding them.

## Getting there, safest first

Each step is its own PR, and both products build and pass their tests after every one.

1. **Move the identical packages** (`api-client`, `telemetry-client`, `render-png`, `source-ast`,
   the style guards and the config packages) to `packages/` as `@liveworkspace/*`, then repoint
   imports in every product. This is mechanical and checked by typecheck. **Done**:
   - `prettier-config`, `vitest-config`, `oxlint-config`, `next-config`, `api-client`, `render-png`,
     `source-ast` and `style-guards` are one copy each. The platform packages and liveworkspace's site no longer borrow livediagram's
     configs. The lint plugin is `liveworkspace` (`liveworkspace/no-native-title`,
     `liveworkspace/no-raw-icon-svg`), the coverage variable `LIVEWORKSPACE_COVERAGE`, and every
     Next app spreads `liveworkspaceNextConfig()`.
   - `telemetry-client` is one copy of the code. Each product keeps a binding of about 60 lines
     as `@<product>/telemetry-client`: its app on the telemetry service, its preferences key
     (unchanged, so nobody's saved preferences or opt-out reset), its vocabulary's types and its
     error and timing tokens from its own `api-schema`. Those are product vocabulary, so they stay per
     product (the shared part of `api-schema` moved in step 3).
   - `tailwind-config` differed per product, so it moved in step 2.
2. **Small-drift packages** (`diagram-lint`, `document-views`, `icons`; `items`, `forms`, `plan-art` and
   `sheets` are liveplanner's alone now, so they stay in liveplanner): settle each diff. For each one, decide whether it's real product
   behaviour, which becomes config, or just one side being behind, where the newer side wins.
   Then move. **Done** for `diagram-lint`, `document-views`, `page-background`, `help-registry`, `tailwind-config`, `icons` and `licences`:
   - `page-background` and `icons` were one side behind (livedesign's and livediagram's copies were the
     supersets), so each is one copy with no product binding. The Lucide manifest is the union of the
     four products' glyphs; each glyph is a named export, so no bundle grows.
   - `help-registry` is one copy of the shapes, hrefs, grouping, search and telemetry ids. Each
     product's `@<product>/help-registry` keeps only its catalogue (categories and articles) and its
     telemetry-id overrides, bound with `createHelpRegistry` and `createHelpTelemetryIds`.
   - `tailwind-config` is one theme, sky by default, which livediagram and liveworkspace.app import
     as it is. liveplanner, livedocuments, livedesign and livehuddle keep `@<product>/tailwind-config` as their
     palette only: the shared theme, then their brand ramps; a test in the shared package keeps those
     palettes to brand tokens. Motion only one app drew moved into that app's stylesheet.
   - `licences` is one engine, one contract for the /licences page and one pool of committed texts.
     Each product's `@<product>/licences` keeps its tables (apps, overrides, embedded works) and a
     generate script that hands them to `generateLicences`.
   - `help-site` is one copy of the help centre around each product's articles: the layouts, pages and
     components, the MDX styles, the SEO helpers (metadata, social cards, JSON-LD, sitemap), the styles
     and the catalogue checks. Each help app binds it with `createHelpSite` on the server and a small
     client provider. It keeps its articles and illustrations, catalogue, card art, header and footer,
     home layout and page copy. The help pages' tints now follow each product's brand (livedocuments and
     livedesign had kept livediagram's sky).
   - `diagram-lint` and `document-views` were mostly typed on each product's element union, so only what reads no
     product's elements moved. `@liveworkspace/document-views` holds the view text helpers (`text`, with livediagram's
     newer `cellText`), field reads, view attributes, budgets and elision (with the `ViewDoor` and `Elision` shapes they
     read, the same as each `api-schema`'s), reading order and freehand runs over any element, and the shared view
     constants. `@liveworkspace/diagram-lint` holds the report text over a product's own codes, label quoting, the
     logger, the shared `LINT_*` numbers and `createSortFindings` (since joined by `node-isolated`'s ring test over any
     box, `createRingTest`): 22 files, about 1,200 lines with their tests, about
     1,100 lines fewer in each product. Each product's package keeps its name and surface, binds `Placed` and
     `FreehandRun` to its `Element` and `sortFindings` to its `LINT_CODES` and `LINT_SEVERITY`. Still in each product:
     the views, the lint context and checks, typed on its `Element` and `Tab`, and the wire types in its `api-schema`,
     whose lint codes and view names really differ (livediagram's group, aspect and colour checks, livedocuments'
     `pages` view).
     Since the document model's union is shared, livedocuments' and liveknowledge's lint and views moved whole, into
     `@liveworkspace/diagram-lint/document` and `@liveworkspace/document-views/document`. The lint needs nothing from a
     product. The views take a few rules once, through `createDocumentViews`: how a tab's pages are read, the `pages`
     view, the attributes only one product's elements have (livedocuments' `container` and `backdrop`) and the product's
     name. Each product's package keeps its name, that binding, and the tests over its own pages, templates and fields.
   - `help-site` and `marketing-site`, second slice: what the help and marketing apps still had in two or more
     copies. Thirteen in-article illustration modules (troubleshooting, the settings dialog, account settings, the
     CLI, account, canvas links and notes, collaboration, explorer imports, palette rows, the drawing tools, privacy,
     tips, the title bar) are one copy in `@liveworkspace/help-site/art/illustrations`, the union of the copies; where
     a figure named the product or its work, the article now passes it (`product`, `noun`, with `art/noun` for
     plurals and capitals), and liveplanner's two real differences became props (its Session strip has no Poll, its
     R2 holds Snapshots). The retired help URLs' stubs bind `lib/moved`. `@liveworkspace/marketing-site` gains the
     Privacy band and its art (each app keeps its promises), the Try It flourish, the feature-art kit (`shared`,
     `canvas-marks`, `page-kit`, `versatility-parts`) and `lib/legal-moved` behind `/privacy`, `/terms` and
     `/security`: 24 files, about 4,900 lines, and about 13,400 fewer in the products. Every moved piece rendered
     byte-identical to main. Still in each app: the tool configs, the category-art bindings, liveplanner's help terms
     stub (its wording differs), livediagram's and liveplanner's title bar (an older header layout), livedocuments'
     palette rows and each `privacy-art.css` palette. Each help app's CSS grows by at most 90 B gzipped; liveplanner's
     marketing stylesheet leaves out the card art it never draws (`@source not`).
     `marketing-site` later gained the breadcrumb, `OtherCategories`, `FeatureCategoryHero`, `StoryBeat` and
     `PromisePrism` (each app keeps its words, its scenes and its mark), and the cards and card-art stylesheets
     livedesign and livesites drew alike, their words passed in (`components/feature-art`, `css/feature-art`).
3. **The big ones** (`document`, `templates`, `ui`, `api-schema`, `edit-operations`,
   `agent-verbs`), in the same way, one per PR.
   - `ui`, first slice: `@liveworkspace/ui` (`packages/ui`) holds everything the four products' `ui`
     packages had in common that needs nothing of a product's: `Button`, `TextInput`, `DateInput`,
     `CountBadge`, `EmptyState`, `LoadingSweep`, `Portal`, `SheetHandle`, `JsonLd`, `Tooltip` and
     `HoverCard` with the `hint/` machinery under them, `Dialog` and `DialogHeader`, the `menu/` hooks,
     the `optical/` primitives, the brand-fill classes, the build loaders' kit, the footer's
     contributors and the hooks (`useClickOutside`, `useEscape`, `useFocusTrap`, `useMediaQuery`,
     `useCopiedFlash`, `useSheetDrag`, `useVisualViewportBand`, `safe-area`, `popover`, `relative-time`,
     `random-uuid-boot`). Every difference between the copies was a comment, or one product behind
     the others (liveplanner's `openDatePicker`, livediagram's hover-card `preview` look, which
     livedocuments had dropped as unused); the newer side won. Each product's `@<product>/ui`
     re-exports it (`export * from '@liveworkspace/ui'`), so callers did not change, and keeps only
     what is its own or still waits on a shared dependency. Apps scan it with
     `@source '../../../../packages/ui/src'`.
   - `document`, first slice: `@liveworkspace/model-core` (`packages/model-core`) holds what the four
     model packages (`@livediagram/document`, `@liveplanner/project`, `@livedocuments/document`,
     `@livedesign/design`) share and that needs nothing of a product's element union: the plain vocabulary
     that was in each `index.ts` (ids, text size, padding, alignment, icon position, arrow flows, background
     patterns), geometry primitives, the stroke points codec with its cache and debug decoder, rich-text runs,
     title captions, fonts, border, label, icon and table-cell sizing, canvas colours, code themes, names,
     plurals, hashing, seeded random, the SVG markup helpers, the arrow label wrap and avoidance, the tidy-up
     route grid, and embeds' URL rules: 65 files, about 4,950 lines, 21 of them tests. A few are used by only
     two or three products (the adder key, page fit, the person card, shape recognition). Every difference
     between copies was a comment, or one product having dropped an export it no longer used
     (`MIND_NODE_RADIUS_PX`, `isDefaultTabName`, `BOLD_EM`); the shared copy keeps it. A product that
     re-exported the whole module with `export *` now exports the kept name too (livedocuments and
     livedesign: `MIND_NODE_RADIUS_PX` and `isDefaultTabName`), unused there and tree-shaken. The one real setting is the `embed_host` Figma is told, so
     `createEmbedTargetFor` takes it and each product binds `embedTargetFor` in its own `youtube.ts`.
     Each module is a subpath (`@liveworkspace/model-core/<module>`), so a product's
     `export * from './x'` became `export * from '@liveworkspace/model-core/x'` and no caller changed.
   - `document`, second slice: `@liveworkspace/element-model` (`packages/element-model`) holds the element code that read
     the same in two or more model packages and imported only each other, model-core and the product's element types:
     28 modules and 8 tests (the element grid, alignment and distribution guides, layer order, anchors, the label
     body, shadows, tag colours, hierarchy branches, the tidy layout's graph, routes, ranks, trees and mind maps,
     reciprocal bows, free-arrow scaling, display labels, folders, the Sankey model, path geometry, the nearest box,
     and the stored-data repairs for bends, chart rows, ids, legacy groups and stroke points), and `entity-geometry`
     went to model-core, as it reads no element. The modules are written against a structural model
     (`element-model/element`) that every product's union is assignable to; functions that hand elements back are
     generic over the caller's own type, so no caller changed ([architecture.md](../liveworkspace/docs/specs/002-architecture/architecture.md#the-shared-element-model)).
     Each product keeps a one-line binding at the old path, and its index binds `ElementGrid` to its own `Element`.
     Where livedocuments' and livedesign's copies differed only by entries for shape kinds they do not have (`actor`,
     `final-state`, the Action and Comment panels) they took the entries; nothing drawn or stored changed.
   - `document`, article slice: `@liveworkspace/article` (`packages/article`) holds livedocuments' and liveknowledge's
     article writing, which neither copy could change alone: the blocks and runs (`article-flow`), footnotes, tables,
     headers and footers, the table of contents, and Markdown read and written (`article-markdown`,
     `article-markdown-io`), 7 modules and their tests, joined later by the block ops two people's writing merges with
     (`article-flow-ops`, the linear one livedocuments had). The copies differed only where one side was ahead: liveknowledge's
     page links (a run's `page`, written `[[Title]]`) and its cache of a flow read under a draft's id, livedocuments'
     footnotes numbered on through a multi-article file; the shared copy has all three, and liveknowledge's Markdown export
     now numbers its footnotes on too. livedocuments' `newFlashcardFlow` stayed behind, in its `article-pages.ts`. Each
     product's index re-exports the modules, so no caller changed; the tests that reach a product's ops, style or
     Participant rules stayed in the product (`article-table-ops`, `article-bands-room`).
     The editors' ProseMirror side of the footnotes (numbering, the breaks above the notes, putting one in and taking
     one out, the reference's node view) is one copy too, `@liveworkspace/article/article-footnote-editor`, imported
     by path so the document packages that re-export the index carry no ProseMirror; it reads the `footnote` and
     `table_row` nodes by name, as each product's writing schema differs in its other marks.
     So is how a drawing or an object travels on the clipboard with the writing, `@liveworkspace/article/article-zone-clipboard`;
     what it takes off the tab and puts back is `@liveworkspace/document-editor`'s `useZonePaste` and `zone-paste`, since
     that reads elements.
   - `document`, the union slice: `@liveworkspace/document-model` (`packages/document-model`) holds what livedocuments'
     and liveknowledge's document packages share, the element union itself included, about 75 modules and 128 tests.
     Their unions held the same kinds, and differed only by optional fields: livedocuments' `container`,
     `progressHidePercent`, `chartAxisFromData`, `backdrop` and `tableRules`, liveknowledge's `due` on an assigned
     action. So the shared types hold the common fields (generic over the action), each product's `element-types` and
     `element-union` add its own, and the two are assignable to each other both ways
     ([architecture.md](../liveworkspace/docs/specs/002-architecture/architecture.md#the-shared-document-model)).
     The differences became bindings: `createDocumentValidation` (a text's Backdrop, a page's parent),
     `createStoredTabMigration` (a knowledgebase page's own steps), `tabToJsonTextAs` (the product's file kind). Where
     liveknowledge was behind it took livedocuments' side: a copied container goes in before what it holds, and a
     picture's kept original is mapped with it into an offline copy. Still in each product: `page.ts` and what calls
     `pagesOf`, because the two products read a stored page differently (flashcards and page designs against the
     continuous page), and with it the article layout, page edits, decks and page inks; the stored field lists; and
     automations.
   - `design`, the union slice: `@liveworkspace/design-model` (`packages/design-model`) holds what livedesign's and
     livesites' design packages share, the element union itself included: about 70 modules and 133 tests, each once.
     Their unions differed in one field, the link to another item (`designId` or `siteId`, stored and published), so
     the shared types take that link as a parameter and shared code that hands elements back is generic over them
     ([architecture.md](../liveworkspace/docs/specs/002-architecture/architecture.md#the-shared-design-model)). Page
     code takes the product's parser, sizes and frame (`pagesReader`, `layOutPagesBy`, `pageExportFrame`). Still in
     each product: which pages it has and how a stored one is read, its file format, its automations; in livedesign
     what only it uses (logo, photo and 3D model pages, Bulk Create, Inspect, what the toolbar offers), in livesites
     its site model.
   - Still in each product's model package: everything typed on its element union (`Element`, `ShapeElement`,
     `ArrowElement`, `BoxedElement`, `Tab`), which differs per product. That is most of the identical code
     (about 130 more files that read the same in all four, from arrow paths to the SVG renderer), because they
     import those types. They move only once the union is shared or the files become generic over it, which is
     a change to the element model rather than a move. The parsers and migrations of stored data stay per
     product too, so no stored document changes shape.
   - `ui`, second slice: the chrome that only waited on `@liveworkspace/icons`, and the site pieces that take
     their product as a parameter. `@liveworkspace/ui` now also holds the chrome icons (`icons/`: actions,
     navigation, status, badges, editor chrome, the drawing kinds' glyphs and the Community heart, the union
     of the four copies; each is a named export marked pure, so an app bundles only the glyphs it draws),
     `Select`, `DialogCloseButton`, `CompactEmptyState`, `PageNotFound`, `SnapCarousel`, `BuildWithAiLink`,
     the appearance machinery (`AppearanceIcon`, the cycle, `createAppearanceStore`, `appearanceBootScript`,
     `useAppearanceStore` and the toggle), `browser-repair`'s checks, its repair walk and its panel (each
     bound to a product's probe name, kept keys and words), and the site chrome drawn from a product's facts: `SiteSwitcher` (the app), `ShareRail` (the URL, pitch and
     Appearance card), `SiteFooter` (the tagline, the first link, the Community and GitHub links),
     `ProductNavLinks` (the Community link, when there is one) and `ExplorerLink` (its Explorer Home, and whether
     the hint cookie says signed in). Where copies differed it was a comment, or one side behind: livediagram's
     `SiteAppearanceToggle` `labelFrom`, livediagram's and livedesign's extra glyphs, livediagram's
     `SnapCarousel` `itemNoun`; the newer side won. The real differences became parameters, so every product
     renders what it did: liveplanner's footer still has no GitHub link, only livediagram's
     has the Community link, and each footer keeps its own tagline and first link. `ProductNavLinks` lost
     its unused `desc` lines. Each `@<product>/ui` keeps a thin binding of the same name for each of these
     (`export *` would otherwise hand callers the parameterised one), so callers did not change.
   - Still in each product's `ui`: the bindings above and the brand ones (`Brand.tsx`, `brand-app.ts`, over
     `@liveworkspace/brand`); the social card, whose colours and copy are the product's own; what is a
     product's own data: `site.ts` and `seo.ts` (its name, URLs and pitch), `trusted-types` (its CSP), the
     appearance key, `browser-repair`'s kept keys and its identity report (livediagram's reads the guest
     token's expiry through `@liveworkspace/index-client`, the others flag a guest whose work has not moved
     to the account: a real difference left for its own change); `EDITOR_MODE_ICONS`, typed on the product's
     modes; `identity-fill`, which needs its model package's `shade`; and the pieces bound to its `api-schema`
     and `telemetry-client`: `SiteHeader`, `ExplorerLink` and `StartBlankLink` (its CTA surfaces and
     `ctaHref`), `SiteAccount` and `SiteAccountMenu` (its hint cookie), `PageViewTracker` and `PageViewBoot`,
     and the web-vitals reporter. They follow as those packages move.
   - `edit-operations`, first slice (livesites's `edit-operations` holds only its site changes and `tab style`, and binds none of this): `@liveworkspace/edit-operations` (`packages/edit-operations`) holds the
     engine code the four copies had in common that reads no product's element union: the bounds every
     vocabulary had (`limits`: cuts, caps, distances, `PROTOTYPE_KEYS`), `equality`, the line form's
     `tokenise` (liveplanner's was behind and gains `arrowParts`), `nearest` (generic over `{ id }`),
     `graph-walk` (over arrow ends), `element-text`'s `labelOf`, `quoteCut` and `endRef`, the result lines'
     printer, and the line walk of `parse`. The real differences became bindings: each product's `parse.ts`
     binds `createParseEditOperations` to its operations, word parser and refusals, and livediagram,
     livedocuments and livedesign bind `createFormatResultFooter` with their CLI's revert command
     (liveplanner keeps its own printer: it quotes only labels and its footer has no lint). Each module is
     a subpath, so a product's file became `export * from '@liveworkspace/edit-operations/x'` (or a binding)
     and no caller changed; the shared package is at full coverage. About 600 lines fewer in each product.
   - `edit-operations`, the document engine: livedocuments and liveknowledge share it whole, as
     `@liveworkspace/edit-operations/document`. Each binds its rules once in its `engine.ts` (`createEditOperations`):
     its stored fields, validators and templates, where a text may widen, and the name its hints and revert command
     say. What only livedocuments does is a rule liveknowledge leaves out: an `rm` of a container takes what it holds,
     a text's Backdrop, and the refusal of an element on a flashcard. The refusals and result lines are
     `@liveworkspace/edit-operations/wire`, which liveknowledge's api-schema narrows. Still in each of the two: the
     page changes and article writes (`pages/`), on their page models.
   - A test of shared code lives once, beside that code. A product's model package keeps only the tests that run code
     of its own: its factories, renderer, validators and bindings, or a shared function over a kind only it has.
   - Still in each other product's `edit-operations`: everything on its element union and `EditState`
     (`state`, `selectors`, `placement`, `fields`, `colours`, `labels`, `locks`, `ids`, every operation,
     `finalise`, `replace`, `results`, `apply`), which reads the same in livediagram and
     livedesign but moves only once the union is shared; and what is its own vocabulary or refusals
     (`vocabulary`, `types`, `parse-line`, `parse-json`, `rejections`, `format-operation`), its `pages` slice
     and liveplanner's Plan bodies. No stored document or wire shape changed.
   - `api-schema`: `@liveworkspace/api-schema` (`packages/api-schema`) holds the wire shapes and validators the
     four `api-schema` packages had in common and that name no product: access levels, agent presence, API tokens,
     the build id and document format parsers, the template and icon catalogues, comment threads, creation use, the
     Offline Mode conversion, document dates and sources, folders, reading an api error, the image limits, sniffing
     and size, the gallery row, the MCP origin resolver, participants, placement, ref errors, share-link levels and
     lifetimes, the signed-in hint reader, the snapshot SVG helpers, the tab size cap, teams, title case, the Trash
     clock and within reach: 30 modules and 21 tests, about 1,900 lines. Every difference between copies was a
     comment or one side behind (livediagram's `importMarksUse`, the room ticket's `adderKey`, `IconSearchResponse`);
     the newer side won. What carries a product's name became a binding it keeps: its build, format and conversion
     headers, its MCP origin (`createMcpOriginResolver`), its hint cookie (`createSignedInHintReader`) and its Trash
     tokens; liveplanner and livedesign re-export under their nouns (`projectDates`, `DesignPlacement`). Types the
     api's OpenAPI document names (`TrashedProject`, `ProjectSource`, `DesignCommentThread`, …) keep a local
     declaration, so `/api/openapi.json` did not change. The SHA-256 digest four packages each held is one copy in
     `@liveworkspace/model-core/sha256`. Each module is a subpath and each product's `api-schema` re-exports it, so
     no caller changed. Still per product: what is typed on its element model (`embed-images`' ids, over `@liveworkspace/api-kit/embed-images`), its
     vocabularies (telemetry, lint, room ops, changesets, views, CTA surfaces, page views), the workbench messages
     (their types carry the product's prefix) and its envelopes, which name its noun.
   - `ui`, third slice, with `template-previews` and the licences bindings: the palette icons and the diagram build
     animation moved to `@liveworkspace/ui` as they were. The social card, page metadata, site header (its CTA,
     start-blank link and signed-in hint), page-view tracker, web-vitals report and reporter, and identity fill
     became `createX(config)` factories that take each product's brand, data and telemetry. The account slot is
     `createSiteAccount` in `@liveworkspace/account-menu`, so ui needn't depend on it. The previews' motion kit, story
     parts, both stylesheets, a generic `PreviewFan` and one shared check suite are `@liveworkspace/template-previews`;
     each product keeps only its drawings, and every app's `@source` names the shared fan. Licences have one
     `generate-product.ts` that reads a product's `src/product.ts`, and one `describeLicenceTables` suite in place of
     four copies each of the generate script and the apps, dependencies and texts tests. Each product package keeps
     its name and re-exports, so callers didn't change, and every product renders exactly as before (each moved piece
     rendered byte-identical). livedocuments now ships the whole shared `preview-motion.css`, about 0.5 KB gzipped of
     rules it never matches. help-registry had nothing left to share beyond product data.
   - `agent-verbs`, first slice: `@liveworkspace/agent-verbs` (`packages/agent-verbs`) holds what the four products'
     agent-verbs packages shared once the product's name, noun and collection were set aside: 16 modules and their
     tests, about 2,750 lines, and about 1,600 to 2,000 fewer lines in each product. The verb shape (`define`), short
     refs, the element-command line (`argv-line`), the list helpers and the MCP tool helper were the same in all four;
     where they differed, one side was behind (livediagram's `connect` arrow and `telemetryType`), and the newer side
     won. Read copies, the library sweep (`find`), folders, addressing, the changeset write and the folder verbs
     differed only in the product's CLI name, noun and collection, so each is a `createX(binding)` and each product's
     `agent-product.ts` holds those facts (liveplanner's messages say "plan" where its api says "project"). The api
     refusals, the image gallery and `image ls` are shared by the three products that keep images. The shared code
     never imports a product's api-schema: it declares the fields it reads, and each product hands in `revOfEtag`,
     `CHANGESET_SUMMARY_MAX` and its element fingerprint. Every product's verb catalogue and MCP tools dump
     byte-identical before and after; the shared suites run against a made-up product, so a word left unbound fails.
   - Still in each product's agent-verbs: the catalogue, the MCP schemas, guides and skill, and the verbs typed on its
     elements or its api-schema (lifecycle, edit, tab, changeset, the pages and plan verbs). Presence, comment and
     workbench sit on its api-schema's rules and its model's ref functions; the `find-*` and `verbs/shared` bindings
     stay because the apps read their product-named keys (`Libraries.personal.documents`, `tabOf`'s
     `{ document, tab }`).
   - Byte-identical copies, first sweep: of the 486 groups of non-test `.ts`/`.tsx` files that read the same in
     two or more products, 101 imported no element union, no `@<product>/*` package and no `@/` alias. 22 of
     them moved, each a subpath at its old path, with their tests: 22 modules and 14 tests, about 1,920 lines in
     `packages/`, and about 5,500 fewer in the products. To `@liveworkspace/workbench`: the editor surface, the
     share-link ops, the tab save queue, `useTabRevisions` and `useTabScope` (now `hooks/editor/`), livedesign's
     and livedocuments' `canvas-gesture`, `tour-active` and `tour-tracks` (every editor's `canvas-gesture` and `tour-active` since), the Settings icons, the document share
     state, the tombstones and the workspace frame path; the editors import them from there (livehuddle keeps a
     binding for the share-link ops while its room hook is being reworked). To `@liveworkspace/model-core`:
     `animation` and `animation-sets` (livedesign and livedocuments; livediagram's sets are older and stay),
     `polyline`, `selection-mode`, `slug`, `drawn-count`, `image-credit`, and `insidePolygon` beside
     `segment-geometry`; each model package keeps a one-line `export *` binding. `server-emitted-events` to
     `@liveworkspace/api-schema` (each product still checks the pairs against its own vocabulary), the routers'
     `cache-policy` to `@liveworkspace/sites` (each e2e stack runs it from there) and `embeds-timeline` to
     `@liveworkspace/marketing-site`. Left: route files (`page.tsx`, `layout.tsx`), tool configs, e2e harness
     files and test fixtures; product tables that happen to match (licence apps and overrides, help telemetry
     overrides, retired patterns, the conversion header); files that are already a binding; and the groups only
     livediagram and livehuddle share, which wait for livediagram's feature removal (Work Tracker #650). CI
     refuses any new copy and the rest may only shrink ([ci.md](ci.md#copies-across-products)).
   - Product packages, the identical groups outside the model packages: the timing vocabulary livediagram,
     livedocuments and livehuddle shared (scales, Web Vitals thresholds, buckets, `timingType`) is
     `@liveworkspace/api-schema/timing-telemetry`, and each product's `timing-telemetry.ts` is one `export *` line
     (liveplanner and livedesign keep theirs, which name `ProjectLoad` and `DesignLoad`). The template search and the
     agents' template catalogue are `createTemplateSearch` and `createTemplateCatalogue` in
     `@liveworkspace/template-previews`; each product's `templates` binds them to its catalogue, categories, search
     words and Blanks wording, and every product's catalogue and search read the same before and after. livediagram's
     and livehuddle's `StableLabel` and card-grid classes were exported by their `ui` and used nowhere (the Explorer
     has its own), so they went. Left: bindings whose body names product-local modules (`define`, `folders`,
     `addressing`, the appearance store and toggle, `seo`, `Brand`, `SiteAccount`, the help telemetry ids, licences'
     `product.ts`) and product tables that happen to match.
4. **Carve `workbench` out of `apps/editor`** one area at a time (`lib/split`, `lib/tags`,
   `components/chrome`, the tab system, explorer, …). Each slice is moved once and deleted from
   every editor.
   - First slice: `@liveworkspace/workbench` (`packages/workbench`) holds the editor code that reads
     the same in all four editors (`livediagram/apps/editor`, `liveplanner/apps/editor`,
     `livedocuments/apps/editor`, `livedesign/apps/live`) and whose imports stay inside it, the shared
     `@liveworkspace/*` packages and npm: no `@<product>/*` and no editor file. It keeps the editor's
     folders (`lib/…`, `hooks/ui/…`, `hooks/canvas/…`, `components/primitives/…`), and its tests came
     with it: 254 files, about 13,100 lines (174 modules, 8,800 lines; 80 tests, 4,300 lines), about
     12,750 lines fewer in each editor. 125 were byte-identical and self-contained as they stood. 129
     more followed once two seams were settled: 89 copies differed only in their comments (one
     product's nouns, a renamed spec, one side behind), which now read the same; and they imported
     shared names (`Button`, `HoverCard`, `Portal`, `useMediaQuery`, the menu hooks) through the
     product's ui, which re-exports `@liveworkspace/ui` unchanged, so they import them from there.
     Every module is a subpath (`@liveworkspace/workbench/lib/listeners`) with no barrel, so an editor
     bundles only what it imports. What a product needs to differ is handed in as props, or as a small
     module the workbench exports for each editor to bind (`createX(config)`), never as a product
     import. The editors' repo-scan guards read `packages/workbench/src` beside their own folders, the
     style guards (optical, touch targets, motion budget) run in the package, and each editor's
     stylesheet scans it with `@source '../../../../packages/workbench/src'`.
   - Second slice: bindings. What blocked most of the rest was a product module imported at module
     level by files that otherwise read the same: `lib/telemetry.ts` (the product's telemetry
     client), `lib/user-preferences.ts`, `lib/debug-log.ts` (its storage key), `lib/api/core.ts`,
     `lib/canvas.ts`, the reload guard's keys and the stale-build signals. Those are now handed in
     once at startup: `@liveworkspace/workbench/bindings` exports `configureWorkbench({ … })`, each
     editor's `lib/workbench-bindings.ts` calls it with its facts (from its root providers and
     `app/global-error.tsx`), and workbench code reads them through `workbench` (`workbench.track`,
     `workbench.debugKey`, `workbench.api`, …). The bindings are `debugKey`, `track`,
     `reloadGuardKey`, `appRecoveryFlag`, `formatLogScope`, `runningStaleBuild`, `readPreferences`,
     `api` and `zoomMax` (packages/workbench/README.md lists what each is and who reads it). Types stay
     precise: `track` takes the narrow subset of events workbench code sends, so each product's
     wider `track` binds unchanged. Each default is a safe no-op, a development build warns once if a
     binding is read before it is set, and each product's keys stay constants in its
     `lib/workbench-keys.ts`, unchanged. Where a module was the same but for a type or a constant,
     the type became the subset the module reads (`UiScalePreferences`) or moved to the workbench with
     its module (`ApiError`, `QuickConnectDirection`, `Offset`, the zoom bounds in `lib/zoom-range`),
     which the product re-exports. That moved 44 more files (27 modules, 17 tests; about 3,200
     lines), about 2,600 lines fewer in each editor.
   - Still in each editor: the settings catalogue (its shared rows and its model since the nineteenth slice) and
     `settings-kit`, which differ per product (`lib/search.ts` binds the shared search since the eighth slice); the drag, long-task and selection code on `DragState`, which is typed on each
     product's element union; and the identical tests of modules that differ. Those are product
     differences or a change to the element model, not a missing binding.
   - Third slice: the editor code two or more editors carried in the same words, 99 modules, each at its editor
     path as its own subpath, with its tests: about 10,200 lines in `packages/workbench` and about 24,900 fewer across
     the editors. Where copies differed, the newer one won. Where a module held a product key or event name, it now
     reads a binding (`openSettingsEvent`, `panelPresenceEvent`, `panelLayoutEvent`, `startQueryKey`,
     and the optional `emptyCardDismissedKey`, `formatConfigKey` and `spotlightConfigKey`),
     with the values unchanged in each `lib/workbench-keys.ts`. A value only one component reads became a prop
     (`E2EAuthBridge`'s `sessionKey`). A drag type that a product's drop targets match lives beside `ICON_DND_MIME` in
     that product's `lib/icons.ts`. `useCanvasLongTaskLog` takes the editor's gesture reader, and livediagram's `crc32`
     is the one copy the zip writer and the PNG encoder share. Still in the products: routes, product copy and ids,
     the phone toolbar, the gesture reader, the modules whose names carry the product noun (share state, tombstones,
     visibility stores, which could move after a neutral rename), and the few variants with real behaviour of their
     own: livediagram's isometric grips, indicators and tour API, and liveplanner's select handlers and settings art.
   - Fourth slice: the editor UI that waited only on the product's ui, 28 modules that two or more editors carried in
     the same words once nouns are set aside (toasts, the table icons and controls, the palette dropdown, option rows,
     menu tiles, the context-menu and template-picker icons, the page lock and empty-page invite, the import report,
     the locked-element menu and more), each at its editor path as its own subpath, with their tests: about 3,570
     lines in `packages/workbench` and about 9,550 fewer across the editors. They import `Glyph`, `Tooltip`,
     `HoverCard`, `Button`, `Portal` and the rest from `@liveworkspace/ui` directly. `NotFound`, `SharePasswordGate` and
     `TrashedCard` differ only by the product's noun, so they take `noun` and each editor keeps a thin door at the old
     path that binds its word, leaving routes and copy unchanged. The menu icons' size steps sit in `menu-icon-base`,
     so an editor with its own context-menu icons pulls in none of the workbench's.
   - Product facts handed in (a later slice, after the fifth below): editor modules that differed from their copies
     only by one product fact, with the fact left in the editor. The seasonal looks (`lib/seasonal-looks`, written
     as constants each editor's `TabLook` takes), the laser pen's config, trail buffer and overlay
     (`lib/laser-config` with `laserConfigStorage(key)`, each editor binding its own `<product>:v2:laser-config`;
     `lib/laser-buffer`; `components/canvas/LaserOverlay`), the canvas surface contexts
     (`components/canvas/CanvasSurfaceContext`, livedesign's superset, for livediagram, livedocuments and
     livedesign) and the editor accent (`hooks/ui/editor-accent`, and `hooks/ui/useEditorAccent`'s
     `useEditorAccentStroke`, handed the stroke each editor's theme catalogue resolves). About 780 lines in
     `packages/workbench` and about 3,000 fewer across the editors (tests included); the copies guard's redundant
     lines fall by about 1,030. Each editor keeps its file at the old path, so no importer changed. Left: the
     laser config hook (`useLaserConfig`), which sends telemetry the dashboard's scan reads in each product's
     folders, and livehuddle's and liveplanner's surface contexts, whose theme and branch colours are their own.
   - Fifth slice: the byte-identical editor files that waited on one product import, 12 of the copies guard's
     groups (about 3,500 of the 19,700 redundant non-test lines across the five editors), each at its editor path
     as its own subpath, with their tests: about 1,800 lines in `packages/workbench` (1,200 of code, 600 of tests)
     and about 7,200 fewer across the editors. The panel drag, measure and corner-inset code
     (`useMovablePanelDrag`, `useMovablePanelMeasure`, `movable-panel-scale`) reads the props it needs from
     `components/primitives/movable-panel-geometry`, the part every editor's `MovablePanelProps` agrees on, and
     `PanelDragGeometry` lives there (each `lib/panel-layout.ts` re-exports it). The split divider reads the pane
     floor and key steps from `lib/split-sizes`, the Size section its bounds from `lib/element-size-bounds` and its
     row from `components/palette/MenuToggleRow` (each product's module re-exports what it held). The Collaborate
     rules (`collaborate-model`), the context-menu scaffold, the chart legend and surface and the element
     indicator style take the structural part of the product's rows, props or preferences they read, so each
     product's own types pass in as they are. `useToast` (the shared toast in `@liveworkspace/ui/toast`) reads Show Notifications through
     `readPreferences`, and every editor keeps a one-line door at `hooks/ui/useToast.tsx` for its many importers. `useMovablePanelMeasure` is livediagram's copy in every editor: its extra selector, the Draw dock,
     matches nothing where there is no dock. Left, and why: tests, e2e harness files and scripts (as in the first
     sweep); route files; the hooks that send telemetry (the Format and Spotlight config hooks, the debounced canvas
     telemetry, `trackOrganise`), since the telemetry dashboard's emitter scan reads each product's own folders and
     would need to read the workbench first; the groups only livediagram and livehuddle share (Work Tracker #650); and copies that
     import a module typed on the product's element union or vocabulary (looks and seasonal looks, the laser
     config, the panel layout's ids, themes, the settings catalogue, the image import types), or a component that
     differs per product (`ModePanel`, `TopCenter`, `ShowMe`, `AreaErrorBoundary`, the palette controls).
   - Sixth slice: 14 more of the copies guard's groups from the apps, about 3,300 of the 31,400 redundant non-test
     lines (measured as lines times copies less one, over each group). To `@liveworkspace/workbench`: the Format and
     Spotlight config hooks, `useDebouncedCanvasTelemetry` and `tab-folder-reporting`, which now send through
     `workbench.track` (its actions gain `Changed`, `Moved` and `Removed`; every product's manifest already held
     those pairs, and each telemetry coverage test reads the workbench beside its own folders);
     `InsetContent` with its `ContentInset`; and the changeset admission (`lib/changeset-seen`, typed on the fields
     of a relayed changeset it reads, and `hooks/editor/useChangesetSeen`). Copies that differed only in a
     comment's noun or their api-schema import now read the same and moved whole. To
     `@liveworkspace/auth-client/api-tokens`: the API token check, mint and revoke and `accountCredentials`, which
     each api re-exports at `src/db/api-tokens.ts` and `src/auth/accounts.ts`. To `@liveworkspace/mcp-kit/eval/summary`:
     the MCP benchmark's report. To `@liveworkspace/next-config`: the asset size gate, now the `asset-size-gate`
     bin each editor's build runs. And a new `@liveworkspace/e2e-kit` (`packages/e2e-kit`) holds the pure parts of
     the editors' Playwright suites: the contrast audit, the optical snap, and the canvas probe's calibration,
     interactive reading and trace tasks. Left, and why: the help apps' route files, already as thin as a route
     can be over `createHelpSite`; the canvas probe's budget and nightly report and the MCP bench's client, which
     name each product's tabs, gestures, issue title or port; the groups only livediagram and livehuddle share
     (Work Tracker #650); and copies over a module that differs per product (the settings catalogue, `TopCenter`,
     `ModePanel`, `ColourPicker`, `AreaErrorBoundary`, `useSplitView`'s `SplitView`, the laser config, the looks).
   - Seventh slice: what the sixth left because it named a product, now handed that name. To
     `@liveworkspace/e2e-kit`: the optical audit (`optical`, its runner, and `optical-discover`, its in-page half;
     every editor takes the copy that skips text with no client rects), and the canvas probe's budget
     (`perf/budget`, generic over the tabs each editor's probe names), its issue report (`perf/budget-report`, the
     title from `budgetIssueTitle(product)`) and the nightly run's I/O (`perf/nightly.mjs`, which
     `canvas-perf.yml` runs from each editor's folder with the product's name). To `@liveworkspace/mcp-kit`: the
     MCP benchmark's client (`eval/mcp-client`), with each product's port at its callers. About 2,350 of the
     21,400 redundant non-test lines. Left, and why: the product scripts each folder brought from its own repo
     (`scripts/git-hooks`, `ci-test-filters.mjs`, `ts-source-hooks.mjs`), which the root's hooks have replaced and
     which want removing rather than sharing; and copies over modules typed on the product (the flowchart and
     mind-map layout in livediagram's and liveplanner's model, page motion and the page model's ink in
     livedesign's and livedocuments', the image search and import, `ModePanel`, `MovablePanel`, the palette's
     icons and tiles).
   - Eighth slice: three near-copies every editor kept, now one copy in `@liveworkspace/workbench` each, with
     what differed handed in. The search panel's results (`lib/editor-search/build-search-results`, generic over
     the editor's own kind of file, its element types and what a palette pick adds; each `lib/search.ts` binds its
     nouns, whether a table is found by its cells, and liveplanner its Boards and Cards groups). The api client's
     core (`lib/api/core`, `createApiCore`: the request funnel, identity headers, response helpers, the DELETE
     shape and the token and share-password state; each `lib/api/core.ts` hands in its guest token, error
     telemetry, grants, release signal, workbench confinement where it has one and cache prefix, and keeps its
     envelope types and `tabForWire`). The start panel (`components/start/StartPanel`, `createStartPanel`: each
     editor's `components/start/StartPanel.tsx` hands in its card grid, tint, help link, chosen-row ink, other
     modes' block and whether it is a phone sheet; the component it returns is the editor's StartPanel itself, so
     no component level is added). About 2,600 lines in `packages/workbench` (tests included) and about 5,900
     fewer across the editors.
   - Ninth slice, the state every editor kept a near-copy of, one copy in `@liveworkspace/workbench` each with each
     editor's drifts handed in by name. The autosave (`hooks/persistence/useAutosaveCore`: the debounce, retry,
     resave and baseline; each `app/<item>/[id]/useAutosave.ts` hands in its calls, its meta op and whether it
     prepares against the last save, waits on a photo, claims a Participant's pictures and notes revisions); livediagram's and livehuddle's own
     `tab-save-queue.ts` went for the shared `lib/tab-save-queue` the other three already used). The
     Offline Mode store (`lib/offline/offline-store-core`, `createOfflineStore`: each `lib/offline/offline-store.ts`
     keeps its IndexedDB backend, names and versions, and its own extra writes). The api client's tab calls
     (`lib/api/tab-calls`, `createTabCalls`: each `lib/api/tabs.ts` hands in its path, id key, grant, open marker
     and save headers). The open and the unload flush (`hooks/persistence/useIdentityBootstrapCore` and
     `useUnloadFlushCore`, Work Tracker 1243: each `app/<item>/[id]/useIdentityBootstrap.ts` and `useUnloadFlush.ts`
     hands in its setters, seed, arrival, beacon and modules, and liveplanner its warm plan), with the load's progress
     and watchdog (`lib/load-progress`, `createLoadProgress`: each `lib/load-progress.ts` hands in its step, telemetry
     name and storage key): about 2,700 fewer lines across the editors and about 870 in `packages/workbench`, with
     1,290 of tests. Still per editor: the selection editing, the boxed drag and the clipboard, which read the
     element union on the pointer path.
   - Tenth slice (Work Tracker 1250), the assigned-action pieces the four editors kept as near-copies, one copy each
     with each editor's words and wiring handed in. The assignee picker (`components/dialogs/AssignActionAssigneePicker`:
     `AssigneePicker` and `PickableMember`, the editor's noun for its nudges), its dataset
     (`hooks/collab/useAssigneeOptions`, handed the editor's team-members read) and the team's people as rows
     (`hooks/collab/team-member-rows`), the action popover (`components/panels/ActionPopover`, liveplanner adding View
     on Board), and the Collaborate Panel's rows (`components/panels/collaborate/CollaborateRows`; liveplanner's
     `CollaborateRows.tsx` keeps only its Sheet-cell row names). Their discs paint through `lib/identity-fill`, the
     identity fill on the colour maths every editor's own `identity-fill.ts` binds. The compact relative time
     (`formatRelativeTimeCompact`) moved to `@liveworkspace/ui/relative-time` beside the other ladders.
   - Eleventh slice (Work Tracker 1188), the label editor all five editors kept as near-copies: one copy in `@liveworkspace/workbench/components/label-editor`
     ([label-editor.md](../liveworkspace/docs/specs/011-workbench/label-editor.md)). The editor (`LabelEditor`), its
     session, the runs machine the note editors also stand on (`useRichTextRuns`, which was each product's
     `useRichTextDocument` or livedesign's `useRichTextDesign`), the formatting commands, the DOM bridge, the block
     types, the label typography, the auto-fit and the hug measurer. Each editor keeps a binding at the old paths:
     `components/canvas/RichTextEditor.tsx` hands in its toolbar and its telemetry (livediagram its mind keys and
     Escape out of a placement), and `label-style.ts` and `text-hug-measure.ts` bind the run style (livedocuments'
     paints its Text Effects; livediagram adds the mind label's measure). The copies differed in comments and
     imports, and livedocuments read a run's highlight and gradient back, which the shared copy does for all five (liveplanner's and livehuddle's older copies also gain the right-to-left
     lines and the character cap).
     Right-to-left text over several lines is now painted a line at a time instead of with `plaintext`, so no long
     line in it is slow to type. Still per product: the label toolbars, the note editors' surfaces, and the text box's
     geometry (`lib/text-hug`).
   - Twelfth slice, what the editors still copied without touching an element model. First, copies of modules the
     workbench already had: the tour slot, the split's seam controls (`canFit` greys Fit Both Sides), the canvas gesture
     store, drag geometry and gestures, the select handlers, the agent focus overlay, the image search pane and hook,
     the palette's tool rows and drag ghost, the dialog flags, the share state (`confined` for a workbench frame) and
     the signed guest id, each now imported or bound. Then the plumbing of all six editors, one copy each:
     `lib/api/error-report` (`createErrorReport`), `lib/stale-html-guard`, `lib/server-release` (imported directly, its
     names neutral: `noteServerFormat`), `lib/editor-timing` (`createEditorTiming`), `lib/offline/offline-ids`
     (`createOfflineIds`), `lib/upload-image` (`createImageUpload`), `lib/import-images/browser`,
     `hooks/persistence/useWorkbenchPairings`, `hooks/ui/useShortcutsEnabled`, `components/tour/ShowMe` and
     `components/image-search/GalleryImageButton`. Then the workbench page (`lib/embed`, `hooks/embed`,
     `components/embed/WorkbenchStatus`): its phases, handshake, renewal, port, session calls, client confinement and
     the workspace frame's places and navigation, each a factory an editor binds to its own messages and item noun.
     Then `lib/chart-csv`, `lib/export-fonts` (`createFontEmbedder`; livedesign adds its display faces) and
     `lib/agent-presence-rows`, and one copy of the tests the editors repeated over shared code (the popovers and
     panels, the roster, relative times, the phone query). What an editor's `app/globals.css` must hold for that code
     is one check, `lib/testing/globals-css`, run over each editor's own file.
     livehuddle keeps its floating toolbar (it steers clear of a fresh
     duplicate) and its canvas theme context (its themes hold a floor the shared type does not).
   - Thirteenth slice, the editor code that reads the element model. `@liveworkspace/document-editor`
     (`packages/document-editor`) holds what livedocuments' and liveknowledge's editors ran word for word over the union
     they share ([architecture.md](../liveworkspace/docs/specs/002-architecture/architecture.md#the-shared-document-model)):
     arrows, the quick connect ring, table editing, the setters behind the element menu, layers, Word import and export,
     and the writing editor's helpers, each at the path it had in the editor (`app/document/[id]/useX` is
     `hooks/editor/useX`) with its tests. It is a package of its own, not a folder of the workbench, so a change to it
     reaches only the two editors that run it. Each editor's repo-scan guards, Tailwind sources and telemetry scans read
     it beside `packages/workbench/src`. Still per editor: whatever reads `pages`, the article schema and its plugins
     (liveknowledge's page links, livedocuments' flashcards), the themes (a brand kit's) and the room's messages.
   - Fourteenth slice, the editor code that reads an element only by its structure. What several editors ran word for word
     over their own unions is in `@liveworkspace/workbench`, typed by `@liveworkspace/element-model` or by the fields it
     reads: the code block, Sankey, web component and annotation views, the concept row bar, the table's cell editing, the
     Chip, Card, Concept and Stack menu sections (over `ElementStyleOps<E>`, which each editor binds to its own element in
     `lib/element-style-ops.ts`), the empty image face (each editor passes its brand ramp in
     `components/canvas/image-placeholder-tone.ts`), `useSplitView`, `useAddCustomColour`, and a page's animated
     background (`PageMotionLayer`, its export frame and `styles/motion-page.css`). Still per editor: the arrow drag
     handlers (shared since the eighteenth slice) and format painter, which lean on each product's own model functions, and `canvas-motion.css`.
   - Fifteenth slice, the tests every editor repeated over its own modules, and more of what they test.
     `@liveworkspace/editor-suites` (`packages/editor-suites`) holds one suite per test file, as `api-core`'s
     `testing/` does for the api Workers: a product's test file keeps its mocks and its own cases, and calls the suite
     with its modules, so every case still runs in every editor against that editor's code. The suites cover the
     themes, the room connector, the tab-by-tab load, the editor page's pure parts, the element style setters, the
     presence rows, autosave, the canvas pinch and wheel, the image element and the text box that hugs its words. A
     suite says `item` where a product says its own noun, which it is handed (`noun: 'document'`).
     To `@liveworkspace/workbench`, with their tests once: the video and embed face, the progress bar and ring, the
     concept face (livedesign hands in its own stage bar, whose buttons carry tooltips), the table's cell selection, keys
     and editor over `EditableTable`, the drop zone of a dragged tab, the label's Text animation
     (`createTextAnimation`, bound to the brand and the animation classes) and its words, the theme card's swatch
     (`createThemeSwatch`), the Accent Edge row, the name row, the animation set's tiles and double-tap to zoom. What
     each still differs in is a prop: the canvas's own paste (livediagram takes Excalidraw's too), the colour row, the
     name list, the miniatures. Still per editor: the arrow drag handlers, the changeset feed (shared since the nineteenth slice),
     `TableView` and `TableCellView`, and `canvas-motion.css`.
   - Sixteenth slice, what livesites kept from its fork of livedesign. Livesites binds the workbench's copies of what it
     still carried whole (the embed page's plumbing, uploads, export fonts, offline ids, the editor's dialogs, the
     gallery picture) and no longer has the side by side split, which a one-tab site never shows: `EditorFrame` keeps
     the frame round the canvas. One copy each in `@liveworkspace/workbench` of what both editors kept, bound by
     livedesign and livesites: the assigned-action state (`hooks/collab/useEditorActions`), its dialog, the
     Collaborate panel and the Collaborators modal (`createAssignActionDialog`, `createCollaboratePanel`,
     `createCollaboratorsDialog`), pinch and wheel zoom (`hooks/canvas/useCanvasPinchZoom`, whose ceiling livedesign
     raises on a photo page), the zoom menu, the landscape bars, the sign-in and name prompts, a token's paired
     workbenches, `lib/identity`, `lib/export-ink-bounds`, `lib/thumbnail-cache` and `lib/own-element-writes`. The
     other editors bind most of these since the nineteenth slice.
   - Seventeenth slice, more of the tests every editor repeated, and three pieces of what they test. New suites in
     `@liveworkspace/editor-suites`: the open and its recovery, the search results, the Offline store and its
     conversions, the changeset feed, the workbench's messages, the flush as a page unloads, the save over a newer copy,
     and the api client whole (`api-core-suite`, `api-client-suite` with its tab and image parts, `api-tabs-suite`).
     To `@liveworkspace/workbench`, with their tests once and a short suite over each binding: the colour picker
     (`createColourPicker`, handed the theme's colours and livedocuments' brand group), the search panel
     (`createSearchPanel`, handed the product's results, icons, words and telemetry; liveplanner's cards and boards
     and liveknowledge's leading group are its slots) and pan, marquee and held Space (`createCanvasPanAndMarquee`,
     handed what a sweep takes of the product's elements). `@liveworkspace/ask` gains the editor panel's question
     (`search/editor-panel-ask`), which the panel takes as a prop since `ask` reads the workbench. Still per editor then: the
     Settings catalogue and dialog, `ImagePicker`, and what the nineteenth slice took.
   - Eighteenth slice, the canvas and palette code left from the fifteenth. To `@liveworkspace/workbench`, each bound once
     in the editor's file at its old path: the split's frame (`createSplitViewFrame`, six editors, and the one
     `SplitViewContext`); the canvas's view, as parts an editor puts together (`hooks/canvas/useCanvasView`,
     `useRefittedTab`, `useRevealNewElement`, `useFocusGlide`), which livedesign, livedocuments, liveknowledge and
     liveplanner take whole (`createEditorViewport`) and livediagram, livehuddle and livesites take with their own
     fits; the arrow gestures and their moves (`createArrowDragHandlers`, `arrow-drag-apply`, and `ArrowDragState`, the
     arrow half of every `DragState`), handed what an end snaps to and which tool takes a press; the table
     (`createTableView`, with `TableCellView` and `TableCellMenu` still each editor's); and the element menu's Colours,
     Border, Shadow and Finish (`createElementColourBorderSections`), the same for several
     (`createMultiStyleSections`) and the several's Line, Pointer, Text and Table (`createMultiContentSections`). The
     arrow moves' and the table's tests are suites in `lib/testing/`, run by the workbench and by every editor. Still
     per editor, because what is left is the product's own: `BoxedElementView` and `CanvasElementsLayer` (each routes
     its own kinds and layers), the rest of `MultiSelectionContextMenu` and the menu hosts (which sections, in which
     order), the data sections, `TableCellView`, boxed drags, an arrow end's snapping, the format painter, a tab's
     canvas export, and `canvas-motion.css`.
   - Nineteenth slice (Work Tracker 2151), the editors' Settings, Offline Mode and real-time code. Each product's file
     stays at its old path and binds the shared one; whatever differs is a required binding with no default.
     - Settings: the rows several editors show in the same words (`components/dialogs/settings/rows/`, a file per group of
       editors that show them, so an editor loads and its telemetry scan counts only its own), the helpers a catalogue
       is written with (`settings-row-kit`), a row's types (`settings-specs`), the model over the live preferences
       (`createSettingsModel`; bound: whether a guest's own copy counts as shared across the apps, and the rows only one
       editor draws), the account rows, the API Tokens row (`createSettingsTokensRow`) and the category icons. A
       catalogue keeps its order, its categories and every row whose words, scope or telemetry are its own, and the
       rows whose event is computed (`uiScalePartRow`, `presentingToggle`, `presentingChoice`), since the telemetry
       dashboard names them at that path.
     - Real time: the changeset feed (`createChangesetFeed`, `lib/changeset-toast`), the reading again after a lost
       room (`createRoomResync`, `lib/resync-tab-list`), what a save's answer may not overwrite (`lib/meta-keep-local`,
       from `document-editor`), the presence rows and broadcast (`lib/presence-rows`, `usePresenceBroadcast`).
       Bound among others: what an item keeps beside its tabs (livediagram's deck, liveknowledge's style and settings),
       which copy a rebase starts from, whether a share link's read is told to `onRead` (not in livedesign and
       livesites), whether the canvas outlines a change (not livesites), and whether pictures count as held
       (livedesign).
     - Offline Mode: the conversions to and from the cloud (`lib/offline/sync-to-cloud`, `take-offline`), this browser's
       opens (`local-opens`) and a local item's figures (`offline-stats`), handed each product's reads, its parts, its
       log words and what it will not upload. No database, store or storage key moved: each
       editor's `offline-from-before.test.ts` spells out what the version before wrote and reads it back.
     - What the sixteenth slice left: the sign-in prompt and the thumbnail cache (`createThumbnailCache`, keyed by
       appearance too in livediagram and livehuddle) in all seven, the landscape bars (livediagram and livehuddle), the
       Collaborate panel (livediagram), the name prompt and the Assign Action dialog (liveplanner and livedocuments) and
       the Collaborators modal (livedocuments and liveknowledge).
     - The `@` list of a comment box (`hooks/ui/useMentionAutocomplete`, `lib/mention-pick`) in the six with mentions, each
       handing in its team's word and its scope.
     - Tests: the suites of these in `@liveworkspace/editor-suites`, with the Settings dialog's, search's and
       catalogue's, the preferences' and the accounts bridge's, run over each editor's binding. What those suites read
       of Settings comes through the workbench (`lib/suite-parts-testing`).
       Left, and why: `lib/offline/offline-backend.ts` and `AccountsBridge.tsx`, whose shared copies another branch was
       adding (their tests are suites); the Offline store's projections, `offline-activity`, `offline-images` and the
       default folders row, which read each item's own fields; livehuddle's tokens row, which pairs nothing;
       livediagram's Collaborators modal (its facilitator) and livehuddle's (its nudge), and liveplanner's (Follow is optional
       and its rows do not wrap); livediagram's name prompt (a Viewer's own words) and those of livehuddle and
       liveknowledge (their own wording); liveknowledge's Assign Action dialog and actions (a due date) and livediagram's
       dialog (its words wait on a settled edit); `useEditorActions` in the five, which read an Action panel's list or strip
       an element's; the Collaborate panel of liveplanner (a Sheet's cells), livedocuments (notes) and liveknowledge; pinch
       zoom, where liveplanner zooms the sheet under the pointer, livehuddle walks and turns in 3D, and livediagram and
       livedocuments do not give a wheel to a widget that scrolls itself; and the landscape bars of liveplanner (its tint),
       livedocuments and liveknowledge (a memo boundary for typing, and liveknowledge's words).
5. **`api-core`** out of the two `apps/api` Workers.
   - First slices, the plumbing every product's api, MCP and CLI had in its own copy, each one copy
     now with the product's own names handed in:
     - `api-kit`: the api Workers' responses and CORS (each product's `responses.ts` binds its
       extra headers and keeps its own answers), rate-limit keys (an IPv6 caller by its /64, an IPv4-mapped one by its IPv4 address), link
       unfurls, the refusal log and the `cloudflare:workers` test shim, plus the protocol helpers
       their `api-schema`s re-export (bearer and loopback reads, base64, the API-token shape, OAuth
       device codes and PKCE).
     - `mcp-kit`: the MCP app (`createMcpApp`, run by liveworkspace's one MCP: CORS, health, the Streamable-HTTP
       transport, the OAuth 2.1 server with the device grant), its request and tool scopes and
       preview fonts. Each MCP hands in its server and an `OauthServer` config (its CLI client and
       consent base) and keeps its tools.
     - `cli-kit`: the io shape (livediagram's extends it for the repository link), exit codes and
       errors, `config.toml`, XDG paths, debug lines, credentials and the keychain, OAuth sign-in,
       the api transport and PNG pictures. Each CLI's `product.ts` names it (`CliProduct`) and thin
       modules bind it, so callers did not change.
   - Still per product: the routes, tools and commands themselves, and what sits on a product's
     `api-schema`, `agent-verbs` or fake host (`testing/fake-io.ts`). Those follow `api-schema` and `agent-verbs` in
     step 3.

   - Second slices, the copies the first ones left, each one copy now:
     - `cli-kit`: the verbs' flag fields, the real `nodeIo` and the suites' `fakeIo`. Each CLI's `testing/fake-io.ts`
       binds it to its `PRODUCT` and its host's capabilities, and livediagram's io and fake io spread them for the
       repository link.
     - `mcp-kit`: the Worker's `Env`, the preview budget and `svgToPngBase64`, and the `show_my_<record>` prompt every
       server registers with its own nouns.
     - `mcp-kit` (`tool-result`): the tools' text, view and error results, the bearer-token guard, `ToolInputError`,
       the behaviour annotations and the rule that a fixable mistake answers as a tool error. Each MCP's
       `tool-helpers.ts` and `tool-annotations.ts` re-export them beside its own links, `loadTab` and `registerTool`.
     - `mcp-kit` (`template-elements`): the elements given beside a template on a create tool or `add_tab`, checked
       and turned into the `add` ops the template's tab takes. Each MCP's `template-elements.ts` binds its own checks,
       changeset client and tab route.
     - `api-kit`: the room's access closes, follows, multiplayer count and agent presence (each room hands in its
       trashed op), the image reference extractor, the telemetry relay's localhost check and the OpenAPI document
       types. About 4,600 lines of copies went; tool names, prompt text, CLI output and wire formats are unchanged.
   - Third slices, the api Workers' copies of the state they share:
     - `api-kit` (`room-client`, `createRoomClient`): the calls into an item's room (ops, the ledger, relays,
       selections, agent presence). Each `room-client.ts` names its room binding, id key and meta op, and keeps its
       own relays (livedesign's components, liveplanner's ordered item and sheet relays).
     - `auth-client` (`app-auth`, `createAppAuth`): the `/api/auth` routes (sign-in, callback, token, silent, guest,
       sign-out). Each `routes/auth.ts` names its cookies, its return-path rule and its PKCE cookie codec, and asks
       for a family name, a token age or an ASCII `Location` where its copy had one; every check, cookie flag and
       status is unchanged.
     - `email` (`layout`, `createEmailLayout`): the notification emails' shell and footer. Each `email/templates.ts`
       binds its brand and keeps its builders; `templates-golden.test.ts` pins every rendered email by hash, so
       the output is byte-identical.
     - Still per product: the lint and test configs (a few lines each), the CLI's version, png and io bindings,
       `room-scope.ts` (its op kinds are the product's).
   - Fourth slices, what the product CLIs, MCPs, apis, help and marketing apps still copied, each one copy now:
     `api-kit`'s hosted-vars script (`scripts/hosted-vars.mjs`, each api's `scripts/hosted-vars.mjs` binding its
     `hosted-vars.json`), the image reference index's SQL (`image-ref-index`) and the workbench pairing's room closer
     (`room-access-client`); `auth-client`'s workbench session checker (`workbench-sessions`); `cli-kit`'s global
     flags (`globals`) and entry (`bin`); `mcp-kit`'s test client (`testing/test-client`) and the benchmark's scorer
     and task bank (`eval/score`, `eval/task-bank`); `marketing-site`'s template gallery, Start from a template band
     and hero cursor; `help-site`'s Explorer Home illustration; `vitest-config`'s `workspace-manifests`. The product
     folders' own `scripts/git-hooks`, `.githooks` and `ci-test-filters.mjs`, which the root's hooks and CI plan
     replaced, are gone, and `ts-source-hooks.mjs` is one root script.

   - Fifth slice, the product CLIs' run: `cli-kit`'s `app/` holds one command from argv to an exit code (`createRun`),
     the router (`createRoute`), the local verbs (`guide`, `skill`, `api`, `auth`), `workbench pair`, the usage count,
     the read copies, the room stream, failures and printing. Each CLI's `main.ts` binds its verbs, guides, help, item
     words and own handlers (livediagram its links and graphs, liveknowledge its import), and its tests run the shared
     suites in `testing/suites`. The thin bindings (`auth/`, `config/`, `debug`, `transport`) went: a caller hands
     `PRODUCT` to `cli-kit` itself. livediagram and liveplanner now wait quietly on a full room, as the others did.
   - Sixth slice, what the apis, MCPs and wire schemas still copied. To `api-kit`: a stored name's cap (`stored-name`),
     the person tag, a changeset's id and log lines, the release headers (`createServerRelease`), the telemetry relay
     (`events-route`), the link unfurl (`unfurl-route`), the catalogues with icon search apart so an api without it
     never bundles the icons (`catalogues-route`, `icon-search-route`) and the invitations list (`team-invites`); each
     product binds its responses, vocabulary and headers, and its rate limiters stay its own. The tests every api
     repeated are suites under `api-kit/testing` (service bindings, a failed request, hostile frames, the ids a Viewer
     sees, archive routes, a scoped changeset's pictures, a closed account's rules, the relay, the catalogues). To
     `mcp-kit`: the tools' api client and telemetry (`createProductApi`), the preview's emoji and the freehand packer.
     To `api-schema`: the workbench messages (`createWorkbenchMessageParser`, each product its name, its item's word and
     the messages only it has). To `element-model`: a drag's preview on the wire (`drag-preview`, `drag-preview-ride`).
     livesites binds both slices too: its CLI keeps no read copies (`readCopies` answers none) and refuses the commands
     a site no longer has in their own words (`RETIRED_VERBS`, an option of `createRoute`).
   - Seventh slice, the tests every api repeated over its own routes, store and room. `@liveworkspace/api-core` is a
     new package: it sits on `api-kit` and `index-app` (which itself uses `api-kit`, so none of this could live there).
     Its `testing/` holds one suite per subject (`tab-delta-suite`, `ask-suite`, `reorder-suite` and so on), each a
     function a product's test calls with its item's noun, its handlers and its `sqliteD1`. A product's test file keeps
     its module mocks, that call, and the cases only it has. Where the products really differ, the suite takes the
     difference as a binding that has to be given, never a default that hides it: who may save a tab delta
     (liveknowledge's Participant may), what a one-tab link to another tab's delta answers (403 or 404), and what a
     comment on a full tab answers (410 in livehuddle, which has no comments, else 413).
     The OpenAPI drift test is shared the same way (`route-parity-suite` over `dispatch-probe`, which follows a
     product's import of `@liveworkspace/api-core/routes/<name>` to read the shared route's paths).
   - Eighth slice, the first of the code itself, each a factory a product binds once: the changeset records
     (`changeset-store`), who holds what in a room (`room-selections`; whose selections count is each product's), the
     check of a browser's token (`person-identity`), and two whole routes, an agent's presence
     (`routes/agent-presence`) and linking a tab into another item (`routes/tab-link`). The modules that decide access
     are held at full coverage in api-core's `vitest.config.ts`. A product keeps its telemetry call in its binding, so
     the emitter scan still finds it.
   - Ninth slice, the largest tests still repeated, one suite each in `api-core/testing`: the manifest and its schemas
     (`manifest-suite`), the Worker's front door (`front-door-suite`, `workbench-workspace-suite`), signing in
     (`auth-routes-suite`), closing an account (`account-suite`), the item room's tickets and trust headers
     (`room-routes-suite`), connected tabs, the comment routes and the index's older doors (`connected-tabs-suite`,
     `comment-routes-suite`, `index-adapters-suite`), views over REST (`views-route-suite`) and changesets end to end
     (`changesets-routes-suite`). A product keeps its mocks, the one call and its own cases, and
     the bindings say where it differs.
   - Tenth slice, two modules that decide no route's access: a stored tab row's two mappers (`tab-row`) and an element's
     comments (`comments`: who wrote one, whose words a save may change, whose ids a reader sees, the listing). What
     differs is bound: whether an empty profile name is kept (livediagram, liveplanner and livehuddle) or reads as none,
     whether comments carry an agent's marks (not livehuddle's), and where threads sit (a Sheet's cells too in
     liveplanner). The comments module is held at full coverage in api-core's own test, and each product tests its
     bindings. Later, `comment-emails` joined them: which of a comment's two emails its item's owner gets, the
     mention or the new comment one. Each of the six products with comments binds how it sends them (livehuddle has
     none).

   - Eleventh slice, the item room's own tests. `room-kit` holds the fakes a room is driven through and a product's
     ways into it (`roomKit`: how it makes a room, its argument order for a session, whether a hello names one), and
     the suites run over it: `room-fanout-suite`, `room-roles-suite`, `room-order-suite`, `room-scope-suite`,
     `room-agents-suite` and, where a room has a facilitator, `room-facilitator-suite`. `room-client-suite` covers the
     Worker's calls into the room. Bound, not unified: which presence kinds a Viewer's session may send, what the
     ledger keeps (answers, comments or notes), who may free a selection, whether a Viewer's selection holds, and
     whether a workbench opens the item.
     The item's own store is tested the same way: `item-store-kit` runs the real Worker over one room and one SQLite
     database per item (`itemStoreKit`, `roomNamespace`), under `item-store-suite`, `item-speed-suite`,
     `item-internal-suite` and `tab-sharing-suite`. Bound: who may link a tab between two items (the owner of both, or
     whoever edits both), what the item keeps beside its tabs, and how many calls a push takes.
     An item's Community post is tested through `community-kit` (the index stood in for the service's half) and
     `community-suite`. Bound: the category and body a product posts, whether publishing reads the first tab, whether a
     link's answer is the item whole, and the product's own drawing and component routes.
     The editor's whole-tab save is tested through `tab-save-kit` and `tab-save-suite`. Bound: what the schema gate
     refuses, what a token is told to do instead, who holds a tab-scoped link, and whether the item places images,
     keeps a component library, merges pages or keeps a connected tab's file name.
     The item's rules run through `automation-world` (one real room on node:sqlite, driven as the Worker drives it),
     under `automation-runs-suite` and `automation-events-suite`; each product's `test-automation-world.ts` binds its
     room to it. Bound: what else a session needs to join, the templates and version steps a rule has, how an agent
     writes, and the moments only one product has. liveplanner's own world and engine tests stay its own.

   - Twelfth slice, what the seven apis' tests still copied. New suites in `api-core/testing`, called as before by each
     product's own test file: the image route with its claims and usage (`image-routes-suite`, `image-claims-suite`,
     `image-usage-suite` over `image-routes-kit`), the item's own routes (`item-route-suite`, and `item-deck-route-suite`
     for livediagram and livehuddle), an item as a Drive file (`internal-file-suite`), the ids each share level reads
     (`viewer-ids-suite`), the participants route (`participants-suite`, and `participants-accounts-suite` for livedesign and
     livesites), the outbox (`outbox-suite` over `outbox-kit`), snapshots (`snapshots-suite`), grants in the room
     (`room-grants-suite`), a Participant in the room (`room-participant-suite` over `room-participant-kit`), the team
     notices (`team-notices-suite` and `own-space-notices-suite` over `team-notices-kit`) and an item drawn for a preview (`drawing-suite` over
     `drawing-kit`). The test database and the route context are one core each (`item-sqlite-d1`, `route-context`), which a
     product's `test-sqlite-d1.ts` and `routes/test-route-context.ts` bind to its tables, its rooms' RPCs and its context.
     A suite with a speed budget is handed the CPU clock (`cpu`), or imports it itself: `vitest-budgets` follows a test
     file's imports to either.
     A mock a `vi.mock` factory needs lives in a kit it imports (`drawing-kit`, `room-participant-kit`). Bound, not
     unified, among others: whether whose an image is stays in the item's store or in the Worker, whether a grant that
     names no owner starts an item, whether an add a Participant stamped comes back to them, and which session a full
     room turns away. Still per product: liveplanner's image route, its cards in the outbox and its viewer ids, the
     parked outbox and snapshot reader tests, `participant-write`, `room-op-gate`, and the pushes.

   - Thirteenth slice, what the product CLIs, MCPs and marketing apps still copied. To `cli-kit`: the commands over one
     item (`item/`: `wait`, `watch`, `pull`, `push`, `export`, the pull file and its offline views, and what a room op
     means), and the three help levels (`app/help`). Each CLI's `item.ts` names its item, and its command files bind the
     shared ones. Bound, not unified: the ops only one room has (votes, cards, a page's comments, a component's main),
     the writing a tab keeps beside its elements, the text formats, whether anything is sent back (livesites' CLI only
     pulls), and how long a rate limit is waited out. cli-kit tests them through a small product of its own
     (`testing/livetest-item`), and each CLI runs the same suites (`testing/suites`). livediagram keeps its pull file in
     `@livediagram/repository-link`, whose mirror files hold no time.
     To `mcp-kit/testing`: the tests of every registered tool (`tools-suite`, handed a table of what each tool does to
     what it touches), the image tools and a space's gallery (`image-tools-suite`, `image-spaces-suite`), the Archive
     (`archive-tools-suite`) and tab folders (`tab-folder-tools-suite`). liveplanner's and liveknowledge's tool tests stay
     their own: their tools are cards, sheets and pages, not elements.
     To `marketing-site`: the canvas cards' drawing parts and the sharing cards for every product (each binds its hue, its
     pills, its words and who can hold a link), what a root layout says to search engines (`lib/site-facts`), and the
     brand contrast suite (`lib/brand-contrast-testing`).
     Left, largest first, and why: the hero pictures, `feature-art/together` and the feature art beyond those cards, which
     draw each product's own work; the output schema, changeset and view tests of the MCPs, whose cases follow each
     product's elements; `tools.ts`, where each product wires its own verbs; the FAQ, sitemap and page routes, thin over
     their product's content; and a root layout's markup and boot scripts, which each `ui` package's tests read in place.

   - Fourteenth slice, live code every api repeated, each difference a required binding with no default:
     - `email` (`item-emails`, `createItemEmails`): the emails about an item. Each `email/templates.ts` binds its noun,
       its words and where a button leads, and keeps the emails only it sends.
     - `index-adapters` (`createIndexAdapters`): the item, trash, folder, share and team calls an API client makes,
       answered from the index.
     - `changesets/`: the request a route receives, the submit, the write, its room op and the revert. Bound: the
       engine, the sources a `replace` takes, which tab may be made or edited, what a confined grant may not leave
       behind, the rules a tab write meets, the lint, and what else a write carries. A product's `changesets/<name>.ts`
       binds each. livesites, whose agents do not submit, binds the write and the revert.
     - `routes/item-views`: `?view=` on a tab and on an item. Bound: the views, whether there is a lint, what an
       overview may read of a tab, and livedesign's `components` view. livesites answers its own two views itself.
     - `routes/comment-routes` and `routes/comment-list`: the comment endpoints and the listing. Bound: where a thread
       sits (a Sheet's cell in liveplanner, a section livesites makes an element for), whether a guest is credited by
       the name they send, who a comment is told to, and whether its author may edit it or a Participant react to it.
       livehuddle, which takes no comment, binds the listing alone.

     These modules are held at full coverage in api-core's own tests, and each product's tests run the checks through its
     own bindings. A binding reads `../db` when it is called, never as its module loads, so a test may stand in for part
     of it; a route verb only some products have (`react`) is compared in the product, where its drift test reads it.
     Left: the changeset `after` modules (which emails and events follow a write is the product's).

   - Fifteenth slice, the item room's doors and the routes around an item, each bound once by a product's file of the
     same name, each difference a required binding with no default:
     - `routes/access`: who a request is from and what it may do with an item, off the index's grant, which every route
       and room door asks. Bound: the workbench session asking (livehuddle has none), whether a website's link is a
       content-only pass (not in livehuddle and livesites), and what narrows a level further (liveknowledge's agent
       scopes). Its `gateWrite` stays its own.
     - `routes/tab-put`: the editor's whole-tab save, one order of steps for all seven. Bound: whether a save says what
       it changed, what a one-tab link may not change or place, the fields another route owns, who signs a comment,
       the last word on what is stored, and who is told. liveknowledge's page tree and liveplanner's form rounds each
       have one named place in it.
     - `routes/changesets`, `routes/tab-name`: an agent's writes and a rename. Bound: who may write (liveknowledge's
       Participant may), 403 or 404 for a refused tab, and the level a token's read shows the room. livesites' submit
       answers that a site has no elements to change.
     - `routes/room-routes`, `room-session`, `room-internal`, `room-rules`: joining a room, what it pins on a session,
       the calls its Worker makes into it, and what a hello may say. Bound: the headers only one room reads, whether a
       ticket may be view-only, whose stickies are signed, the op kinds the Worker may send, and which name is shown.
     - `routes/item-doors`: what the Worker settles before an item's Durable Object, starting an item on its first read,
       and its tabs alone. Bound: the intent a create asks for, whose rename is the index's title too, and whether a
       signed-in person who came through a link may start an item.
     - `routes/index-routes`, `routes/teams`, `routes/trash`, `routes/account`, `routes/notify-action`, `limits`,
       `connected-tab` and `openapi-document`, which assembles the public API document from a product's own manifest.

     The modules that decide access are held at full coverage in api-core's own tests; each product's tests run its
     binding, and none of them moved. A Durable Object class, its schema steps and `wrangler.toml` stay each product's.
     Left, and why: the item room's class, its content and its frames, outbox and snapshots, whose copies differ in most
     of their lines; the schema steps, which never move; `index.ts` and the items' own create, read and save inside the
     room, where each product keeps its own fields; `room-client`, `walkthroughs`, `library` and the automations' kits,
     already thin over a shared module; `room-participant`, `room-scope` and `room-op-gate`, which read each product's
     elements; image routes, `media`, `thumbnail`, the manifests and `routes/auth`, which other open work changes; and
     livesites' publishing, schedules and automations.

6. **Avatar mode out of livediagram's editor**, so a second product (livehuddle) can walk the same characters.
   `@liveworkspace/avatar` (`packages/avatar` then) held the parts of Avatar mode that read no element union: the sprite
   and head, the Avatar panel's body, the walker, walking and the camera, speech bubbles and the composer, the action
   keys, Avatar Pad arrivals, the costume and its parser, and the pure office pieces (walls and doorways, fence and
   footprint collision, chair seats, the seat points of every seating kind, Avatar Pad placement). It reads a board through a structural contract
   (`scene.ts`: an element's `id` and `type`, a shape's `shape` and box) rather than a product's union, and each
   product binds its storage key prefix, telemetry and colour maths once with `configureAvatar` (livediagram's
   `lib/avatar-bindings.ts`). The wire shapes (`AvatarPresence`, the `avatar`, `avatar-push` and `avatar-say` ops and
   their parsers) moved to `@liveworkspace/api-schema`, and the segment distance the fence and the whiteboard share to
   `@liveworkspace/model-core/segment-geometry`. livediagram re-exports what it used to own, so its callers and
   behaviour are unchanged. Since Work Tracker #650 (2026-11-09) livediagram has no Avatar mode at all: it moved to
   livehuddle with the Spaces templates and the furniture, livediagram draws a stored piece as a placeholder and its
   room drops the avatar ops. Part 2 of #650 then moved the package into livehuddle as `@livehuddle/avatar`
   (`livehuddle/packages/avatar`), with what only it used elsewhere: the wire shapes (from `@liveworkspace/api-schema`),
   furniture turning (the Rotate buttons, the placing facing and its Space key, from `@liveworkspace/workbench`), the
   room's walker memory and lean packets (from `@liveworkspace/api-kit/room-presence-relay`, which keeps the cursor
   relay and batching both rooms use and takes a product's own sample tracks), and the help centres' pixel character
   (from `@liveworkspace/help-site`). The reaction bursts, which livediagram's Reaction Pad still throws, went to
   `@liveworkspace/model-core/reaction-bursts`.

7. **Modules with one user go to it** (2026-12-14, the owner's decision). A module in `packages/` that exactly one
   product imports, or only liveworkspace/, moved to that user with its tests, its subpath export went, and the
   shared package dropped what it no longer needed. What a test of the module itself imports does not count as a
   use; a module another package in `packages/` imports is shared and stayed.
   - To livediagram: `element-model`'s `exact-start` and `model-core`'s `markdown-heading` (into
     `@livediagram/document`), `template-previews`' `template-inks` (into `@livediagram/templates`),
     `marketing-site`'s `lib/hero-motion` (its marketing app), and to its editor `vitest-config`'s
     `stub-resize-observer` (`test/`), Make Plan Cards' hero art, and the workbench's `PlayIcon`, the image import's
     report, `useStoredOpen`, the sent-knowledge indicator, `useAfterApiWrite` and then
     the api write signal it reads.
   - To liveknowledge's editor: the workbench's `SendWordsToDiagramButton`, `article-received` and `ResourcesFlyout`
     (the first two tests split out of the workbench's suites), and `e2e-kit`'s `rounded-size` (`e2e/`).
   - To livehuddle's editor: the workbench's `useViewportTransform`, `ItemAppMark` and the palette carry's factory.
   - To liveplanner: `automations-ui`'s snapshot kit and `RuleSummarySheet`, then the rule summary's hero art, and
     View as Diagram's hero art (its editor), `community-ui`'s editor state (`lib/community-editor`), and `email`'s
     inbound reader (its api's `email-intake/inbound`, while it is the one app that takes mail).
   - To livedocuments' editor: `office-files`' `pptx-shapes` and `text-fit` (`lib/office-import`), and the PowerPoint
     writer (`pptx-write`, `pptx-parts`, `pptx-slide-xml`, then `pptx-types` and `ooxml-theme`, `lib/office-export`).
   - To livedesign's editor: the workbench's `PageLockButton`.
   - To liveworkspace/: `@liveworkspace/platform-kit` (`liveworkspace/packages/platform-kit`, new) takes `index-app`'s
     `worker-http`, `api-kit`'s `csv` and `testing/service-d1` and `testing/unavailable-d1`, and `settings`'
     `onboarding`; the one CLI takes `cli-kit`'s `bin` (`src/bin-runner.ts`) and then its update check; the help
     centre takes `vitest-config`'s `workspace-manifests` (`lib/testing/`); liveworkspace.app takes the Report
     dialog's hero art.
   - Stayed, and why: entry barrels over internals the package's other entries share (`account-menu`'s `menu-parts`,
     `ask`'s `ui`, `explorer`'s `new-team`, `settings-ui`'s `token-list` and `welcome`, `model-core`'s root index);
     modules built on several unexported internals that other modules share (`brand`'s `static`, `vector-export`'s
     `outline-svg`, `drive`'s `server`, whose Drive client types the shared `plan/` code reads); `mcp-kit`'s
     `server-json`, which the package's own listing tests check descriptors with; `element-model`'s
     `testing/flowchart` and `testing/mind`, test kits of the package's own suites; `model-core`'s
     `person-entry-lock`, which every product's share-roles spec names as the one rule their write paths are due to
     take; `help-registry`'s per-app slices, one set of six bindings over the catalogue the help centre reads; and
     the workbench's `TechPickerTab` (the Technology tab's factory), which livedocuments' editor took up again as a
     second user while this moved.
     No whole package was left with a single user.

## One home

This monorepo is the one home of every product. Their work, CI and deploys happen here; the old
per-product repositories are history. The products came in with `git subtree add` and keep their
history; the `.github/` folders they brought are gone, since GitHub reads workflows only from
the root ([ci.md](ci.md)). The pre-push hook is the root's, driven by CI's planner
([ci.md](ci.md#before-a-push)); the products' own `.githooks/` are not installed.
