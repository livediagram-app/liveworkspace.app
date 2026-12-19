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
| 5   | The site model: pages as routes, the three breakpoints side by side, breakpoint overrides, sections and components                                                                                                             |       |
| 6   | Theme Studio: presets, type pairing, contrast scale, palette (locks, from a photo, contrast check), shape, motion, Shuffle and Remix                                                                                           |       |
| 7   | The Section Library, each kind previewed in the site's theme                                                                                                                                                                   |       |
| 8   | Connected content: Articles (livedocuments), Docs (liveknowledge), Forms (liveplanner), Designs (livedesign)                                                                                                                   |       |
| 9   | Publishing: the static build, `<name>.livesite.app`, the Publish panel, speed checks, reports and takedown                                                                                                                     |       |
| 10  | Custom domains (Pro): Cloudflare for SaaS custom hostnames, with the DNS states                                                                                                                                                |       |
| 11  | The marketing site and help (livesite's own help scope)                                                                                                                                                                        |       |
| 12  | Launch: lift the hold, fold livesite into the one MCP and CLI, the owner's steps                                                                                                                                               |       |

## Where steps 1 to 4 stand

- **Step 3** registered livesite in every platform list, listed and held. It needed two D1 migrations on the
  platform's own databases, because their CHECK constraints name the apps: accounts `0033_livesite.sql` and the
  index's `0045_items_livesite.sql`. Neither has been applied anywhere; the index one must be rehearsed on a
  production export by the owner first. The one MCP and the one CLI join at launch (step 12).
- **Step 4** removed logo, photo and 3D model pages with their engines, help, specs and tests; what was cut and what
  stays is in [Not in livesite](../002-project-scope/not-in-livesite.md).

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
