# Build plan

Status: **in progress** on one branch, `feat/livesite` (Work Tracker 1710), one pull request, marked not ready
because it carries D1 migrations and new infrastructure. Nothing deploys: the CI group is held
([Platform registration](../016-platform/platform-registration.md)).

livesite is built as liveknowledge was: forked in-tree, renamed, registered, cut down, then made its own. Specs first
at every step. The whole build is one piece of work in logical commits, never "part 1 of N" pull requests
(root AGENTS.md).

| #   | Step                                                                                                                                                                                                                           | State |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| 1   | Specs: [Purpose](../001-project-vision/purpose.md), [Scope](../002-project-scope/scope.md), [Domain language](../003-system-architecture/domain-language.md), [Site editor](../004-interface-design/site-editor.md), this plan | done  |
| 2   | Fork `livedesign/` at main `528fc4101d` into `livesite/`, renamed, on the 37xx ports, in cyan                                                                                                                                  | done  |
| 3   | Platform registration ([Platform registration](../016-platform/platform-registration.md))                                                                                                                                      | done  |
| 4   | Cut down to wireframe pages ([Not in livesite](../002-project-scope/not-in-livesite.md)); the item is a Site in copy                                                                                                           | done  |
| 5   | The site model: pages as routes, the three breakpoints side by side, breakpoint overrides, sections and components                                                                                                             | done  |
| 6   | Theme Studio: presets, type pairing, contrast scale, palette (locks, from a photo, contrast check), shape, motion, Shuffle and Remix                                                                                           | done  |
| 7   | The Section Library, each kind previewed in the site's theme                                                                                                                                                                   | done  |
| 8   | Connected content: Articles (livedocuments), Docs (liveknowledge), Forms (liveplanner), Designs (livedesign) ([Connected content](../050-connected-content/connected-content.md))                                              | built |
| 9   | Publishing: the static build, `<name>.livesite.app`, the Publish panel, speed checks, reports and takedown ([Publishing](../040-publishing/README.md))                                                                         | built |
| 10  | Custom domains (Pro): Cloudflare for SaaS custom hostnames, with the DNS states ([Custom domains](../040-publishing/custom-domains.md))                                                                                        | built |
| 11  | The marketing site and help (livesite's own help scope)                                                                                                                                                                        |       |
| 12  | Launch: lift the hold, fold livesite into the one MCP and CLI, add a Site to the Website Build kit, the owner's steps                                                                                                          |       |

## Where steps 1 to 4 stand

- **Step 3** registered livesite in every platform list, listed and held. It needed two D1 migrations on the
  platform's own databases, because their CHECK constraints name the apps: accounts `0033_livesite.sql` and the
  index's `0045_items_livesite.sql`. Neither has been applied anywhere; the index one must be rehearsed on a
  production export by the owner first. The one MCP and the one CLI join at launch (step 12).
- **Step 4** removed logo, photo and 3D model pages with their engines, help, specs and tests; what was cut and what
  stays is in [Not in livesite](../002-project-scope/not-in-livesite.md).

## Where steps 5 to 7 stand

- **Step 5** put a Site on the tab (`Tab.site`, [The site model](../030-site/site-model.md)): pages as routes with
  their checks, sections of auto-layout nodes, Tablet and Phone overrides that cascade from Desktop, the site-wide
  header and footer, and one renderer (`@livesite/design/site`) that the editor's frames and the published site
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
- Measured: one section render is a cached string build (`livesite:render-section`); a theme change renders no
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

## Where the next steps start

- The editor is `apps/live` (`@livesite/live`); a site opens at `/design/<id>` and its canvas is the Pages mode of
  [Pages mode](../007-editor/pages-mode.md), with wireframe pages ([Wireframe pages](../007-editor/wireframe-pages.md)).
- The site's model is `packages/design` (`@livesite/design`): a design's tabs and pages, its page kinds and the
  wireframe page's size presets. Routes, breakpoints and overrides (step 5) extend the page model there, with the
  room's ops in `apps/api` and the editor's state in `apps/live/app/design/[id]/editor-state`.
- Themes (step 6) start from the fork's tab themes ([Theme](../011-theme/README.md)) and the auto-layout web
  components ([Web components are elements; groups are gone](../009-elements/web-components-and-no-groups.md)).
- Connected content (step 8) reads through the index's grants and each app's api, as Connect File and live embeds do
  (`packages/workbench/src/components/connect`, `packages/element-model/src/live-item.ts`).
- The marketing site (step 11) is the fork's, pointed at websites. Its hero's middle card starts a Blank Site where
  livedesign's plays its tour, until livesite has a tour; its one comparison is Figma for website layouts, which the
  step replaces with the site builders people actually weigh it against (Webflow, Squarespace, Wix, Framer), each
  with its own slug and look in `@liveworkspace/comparisons`. Some feature art still draws logo and photo pages.

## Rules for every step

- Each step adds or removes its code, tests, help articles and specs together, so the specs never describe what the
  product does not have.
- Every step leaves `corepack pnpm --filter "@livesite/*" typecheck` and the touched suites green.
- Code two products need moves to `packages/` instead of being copied again (root AGENTS.md).
- A published site stays fast: page weight and Core Web Vitals are measured and bounded in the step that adds to them.

## Owner only, before anything deploys

Registering `livesite.app` and its zone, the accounts client, the service keys, email sending, Google's Drive MIME
type, rehearsing the index rebuild, and later Cloudflare for SaaS. The full list is in
[Platform registration](../016-platform/platform-registration.md).
