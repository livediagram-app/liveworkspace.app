# Build plan

Status: **built** on one branch, `feat/livesite` (Work Tracker 1710), as one pull request that carries D1 migrations and
new infrastructure. The CI hold is lifted, so merging it is the launch, after the owner's steps before merging ([Platform registration](../016-platform/platform-registration.md#before-merging)).

livesites is built as liveknowledge was: forked in-tree, renamed, registered, cut down, then made its own. Specs first
at every step. The whole build is one piece of work in logical commits, never "part 1 of N" pull requests
(root AGENTS.md).

| #   | Step                                                                                                                                                                                                                           | State |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| 1   | Specs: [Purpose](../001-project-vision/purpose.md), [Scope](../002-project-scope/scope.md), [Domain language](../003-system-architecture/domain-language.md), [Site editor](../004-interface-design/site-editor.md), this plan | done  |
| 2   | Fork `livedesign/` at main `528fc4101d` into `livesites/`, renamed, on the 37xx ports, in cyan                                                                                                                                 | done  |
| 3   | Platform registration ([Platform registration](../016-platform/platform-registration.md))                                                                                                                                      | done  |
| 4   | Cut down to wireframe pages ([Not in livesites](../002-project-scope/not-in-livesites.md)); the item is a Site in copy                                                                                                         | done  |
| 5   | The site model: pages as routes, the three breakpoints (one at a time, switched in the toolbar), breakpoint overrides, sections and components                                                                                 | done  |
| 6   | Theme Studio: presets, type pairing, contrast scale, palette (locks, from a photo, contrast check), shape, motion, Shuffle and Remix                                                                                           | done  |
| 7   | The Section Library, each kind previewed in the site's theme                                                                                                                                                                   | done  |
| 8   | Connected content: Articles (livedocuments), Docs (liveknowledge), Forms (liveplanner), Designs (livedesign) ([Connected content](../050-connected-content/connected-content.md))                                              | built |
| 9   | Publishing: the static build, `livesites.app/live/<name>`, the Publish panel, speed checks, reports and takedown ([Publishing](../040-publishing/README.md))                                                                   | built |
| 10  | Custom domains (Pro): Cloudflare for SaaS custom hostnames, with the DNS states ([Custom domains](../040-publishing/custom-domains.md))                                                                                        | built |
| 11  | The marketing site and help (livesites's own help scope)                                                                                                                                                                       | done  |
| 12  | Launch: lift the hold, fold livesites into the one MCP and CLI, add a Site to the Website Build kit, the owner's steps                                                                                                         | done  |

## Where steps 1 to 4 stand

- **Step 3** registered livesites in every platform list, listed and held. It needed two D1 migrations on the
  platform's own databases, because their CHECK constraints name the apps: accounts `0034_livesites.sql` and the
  index's `0045_items_livesites.sql`, which the owner rehearses on a production export before merging
  ([Platform registration](../016-platform/platform-registration.md#before-merging)). The one MCP and the one CLI joined at launch (step 12).
- **Step 4** removed logo, photo and 3D model pages with their engines, help, specs and tests; what was cut and what
  stays is in [Not in livesites](../002-project-scope/not-in-livesites.md).

## Where steps 5 to 7 stand

- **Step 5** put a Site on the tab (`Tab.site`, [The site model](../030-site/site-model.md)): pages as routes with
  their checks, sections of auto-layout nodes, Tablet and Phone overrides that cascade from Desktop, the site-wide
  header and footer, and one renderer (`@livesites/design/site`) that the editor's frames and the published site
  share. Site edits travel the room as id-keyed steps on `tab` and `tab-meta` ops and in a save's `X-Save-Changes`,
  so two people editing different sections both keep their work; undo, history and offline are the tab's. The editor
  ([Site editor](../004-interface-design/site-editor.md)) draws each page at the three breakpoints, selects across
  them, edits words in place, and has the Pages panel, the Design panel with the breakpoint switch and Reset to
  Desktop, the section toolbar, the Add Section line and the keyboard. A site tab keeps pages mode off: its pages are
  the site's.
- **Step 6** is [Theme Studio](../030-site/theme-studio.md): 12 presets, type pairing over the fonts the site
  renderer loads, the contrast scale, the palette with locks, From a Photo and the AA check with Fix, corners,
  motion, Shuffle with Keep chips and Remix the Look on a phone. A theme change is one commit (one undo step) and
  renders no section again: the theme is CSS variables.
- **Step 7** is [The Section Library](../030-site/section-library.md): 13 kinds and the header and footer, 49
  variants, six whole-site templates, Start a Site (From a Template, Describe It, Blank Site) and Describe a New One
  ([Describing with AI](../030-site/site-ai.md), a new api route, `POST /api/site-ai`). The Connected group joins
  with step 8. From a livedesign Wireframe waits on a cross-app read of a design's elements (site-ai.md "Not yet").
- Measured: one section render is a cached string build (`livesites:render-section`); a theme change renders no
  section, and an edit renders only the section it changed, so three frames of a ten-section page cost three section
  renders per edit.

## Where step 8 stands

- **Step 8** is [Connected content](../050-connected-content/connected-content.md): the Section Library's Connected
  group, Connect Content (a side sheet, a bottom sheet on a phone), connected sections drawn live on the canvas with a
  Live badge and the Design panel's From (Edit in the source app, Refresh, Change Source, Disconnect), Start a Site
  from a livedesign wireframe through the same reads, and publishing that reads every source again as the publisher: posts at
  `<route>/<slug>` with a feed, docs pages with their tree, search and Previous and Next, forms posted through the
  host to liveplanner, and design pages as pictures. Sources are read with the person's own grant from the index and
  each app's existing reads (`@liveworkspace/connected-content`); no app gained a door, and nothing needed a D1
  migration. The article body is `@liveworkspace/article`'s `articleHtml`, moved there from liveknowledge's Publish
  to the Web, which now uses it from there.
- Not yet, with their reasons in the spec's "Not yet": Shown on &lt;site&gt; in the source app (an index table),
  pictures inside an article's writing, tags, republishing when a source changes, and sheets as data.

## Where the code lives

- The editor is `apps/live` (`@livesites/live`); a site opens at `/site/<id>` and its canvas is the Pages mode of
  [Pages mode](../007-editor/pages-mode.md), with wireframe pages ([Wireframe pages](../007-editor/wireframe-pages.md)).
- The site's model is `packages/design` (`@livesites/design`): a site's tabs and pages, its page kinds and the
  wireframe page's size presets. Routes, breakpoints and overrides (step 5) extend the page model there, with the
  room's ops in `apps/api` and the editor's state in `apps/live/app/site/[id]/editor-state`.
- Themes (step 6) start from the fork's tab themes ([Theme](../011-theme/README.md)) and the auto-layout web
  components ([Web components are elements; groups are gone](../009-elements/web-components-and-no-groups.md)).
- Connected content (step 8) reads through the index's grants and each app's api, as Connect File and live embeds do
  (`packages/workbench/src/components/connect`, `packages/element-model/src/live-item.ts`).

## Where steps 11 and 12 stand

- **Step 11** is done. The marketing site ([Marketing site](../019-marketing/marketing-site.md)) is livesites's own:
  pointed at websites, its comparisons the site builders people weigh it against (Webflow, Framer, Squarespace and
  Wix, each with its own slug and look in `@liveworkspace/comparisons`), its art drawing sites rather than logo or
  photo pages, and its hero's middle card starting a Blank Site until livesites has a tour. livesites is a help scope of
  its own in the one help centre, with Your Site and Publishing, About, Start a Site and the articles it shares with
  livedesign ([Platform registration](../016-platform/platform-registration.md#help-centre)).
- **Step 12** is the launch change ([Platform registration](../016-platform/platform-registration.md#launch)): the CI
  hold is lifted; the one MCP runs `@livesites/mcp` (kind `site`, its tools named for a site, the `LIVESITES_API`
  binding, a tick on the consent page, no `mcp.livesites.app`); the one CLI runs `@livesites/cli` as `livesites` and
  `liveworkspace site`; the Website Build kit makes a Site beside livedesign's Wireframes; and the help centre lists
  livesites in its MCP, CLI and workbench articles, with a livesites CLI Commands article of its own. Working with
  Designs and its two children stay livedesign's: their examples are logo and photo pages.
- What is left is the owner's, in two lists: before merging (the zone, the buckets and KV ids, the staging
  certificate, email, billing, rehearsing the index rebuild) and after it (the accounts client and its secrets per
  environment, Google, moderation, Deploy Production, and later Cloudflare for SaaS)
  ([Platform registration](../016-platform/platform-registration.md#dns-domain-secrets-and-billing-owner-only)).

## Rules for every step

- Each step adds or removes its code, tests, help articles and specs together, so the specs never describe what the
  product does not have.
- Every step leaves `corepack pnpm --filter "@livesites/*" typecheck` and the touched suites green.
- Code two products need moves to `packages/` instead of being copied again (root AGENTS.md).
- A published site stays fast: page weight and Core Web Vitals are measured and bounded in the step that adds to them.

## Owner only

Before merging: `livesites.app` and its zone, the publishing buckets and KV namespaces (their ids committed), the
staging sites' certificate, email sending, billing, and rehearsing the index rebuild. After merging: the accounts
client and its secrets per environment, Google's Drive MIME type and sign-in origins, moderation, Deploy Production,
and later Cloudflare for SaaS. Every internal service key is made by the deploy. The full list is in
[Platform registration](../016-platform/platform-registration.md#dns-domain-secrets-and-billing-owner-only).
