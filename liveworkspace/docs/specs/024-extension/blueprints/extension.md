# Browser extension blueprint

How [extension.md](../extension.md) is built: the package `@liveworkspace/extension` at `liveworkspace/apps/extension`.

## Files

| Path                                                              | What                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/manifest.ts`                                                 | `buildManifest(env, version)`: Manifest V3, hosts per environment (`hostPermissions`), commands, side panel, options, new tab                                                                                                                                                  |
| `scripts/build.mjs`                                               | Vite for the pages and the background module, then one IIFE per content script, then `manifest.json` from `manifest.ts`                                                                                                                                                        |
| `scripts/zip.mjs`                                                 | `pnpm package`: the built `dist/` as `liveworkspace-extension-<version>.zip` (deflate, node's own zlib), for the Chrome Web Store                                                                                                                                              |
| `scripts/icons.ts`                                                | `pnpm icons`: the toolbar icons (16, 32, 48, 128) from the brand mark, tinted with the platform accent                                                                                                                                                                         |
| `src/background/main.ts`                                          | the service worker: the handlers map (`serve`), the Ask port, the poll alarm, commands, the right-click menu, notifications, `start()`                                                                                                                                         |
| `src/background/auth.ts`                                          | the workspace token: read with the browser's cookies, held in memory and `chrome.storage.session`, renewed before expiry and once on a 401                                                                                                                                     |
| `src/background/api.ts`                                           | `createApi(auth)`: the index client and `raw` fetches, both with the bearer; `fromIndex` maps errors to `RpcError` codes                                                                                                                                                       |
| `src/background/items.ts`                                         | Home, search, pins, Shared With Me, one item, previews (`PREVIEWS_KEPT`), the latest change in words (`EVENT_WORDS`, "You" for the signed-in person)                                                                                                                           |
| `src/background/inbox.ts`                                         | the Inbox rows, Reply, Mark All Read, the unread count                                                                                                                                                                                                                         |
| `src/background/calls.ts`                                         | Live Now: Home's live calls and the Inbox's call rows, one list                                                                                                                                                                                                                |
| `src/background/due.ts`                                           | the new tab's Due Today, from the Inbox's assigned cards (`DUE_MAX`)                                                                                                                                                                                                           |
| `src/newtab/layout.ts`                                            | the new tab's arrangement (`NewTabLayout` in the synced settings): backdrop, what the hero shows, widgets by column; moves and reads back safely                                                                                                                               |
| `src/newtab/sections.ts`                                          | which item shows where on the new tab: Continue, Pinned, Live Now, then Recent, each once                                                                                                                                                                                      |
| `src/background/notify.ts`                                        | the badge (count, green in a call) and notifications (first look only learns; `NOTIFY_AT_ONCE`, `NOTIFIED_KEPT`)                                                                                                                                                               |
| `src/background/open.ts`                                          | tabs, the side panel on an item, the call window (`CALL_WINDOW`), sign-in and sign-out, New per app                                                                                                                                                                            |
| `src/background/overlay.ts`                                       | `showOverlay(tab, command)`: injects `content/overlay.js` once per page (`activeTab` + `scripting`), then sends the command                                                                                                                                                    |
| `src/background/destinations.ts`                                  | where Capture, Clip, Make a Card and side panel drops land: `places()` and `save()` with Undo, per kind (below)                                                                                                                                                                |
| `src/background/ask.ts`                                           | Ask over the `ask` port: the page's passages, the workspace's matches, livedocuments' `/api/ask` streamed back                                                                                                                                                                 |
| `src/background/kept.ts`                                          | whose things are kept, and clearing them: `keepFor` at each answer, `forgetPerson` at a sign-out ("Messages", Signing out)                                                                                                                                                     |
| `src/offscreen/*`                                                 | the page a sign-out opens for a moment to clear the lists in localStorage                                                                                                                                                                                                      |
| `src/shared/{cached,kept-for}.ts`                                 | the pages' kept lists; `keptFor` and how an open page hears of a sign-out                                                                                                                                                                                                      |
| `src/background/external.ts`                                      | `serveExternal(version)`: the `runtime.onMessageExternal` listener; answers `hello`, `get-settings`, `set-settings` (`EXTERNAL_SETTINGS`) and `signed-out` from `trustedOrigins()` (the sites' origins) only                                                                   |
| `src/background/links.ts`                                         | Live links: registering the content script when `<all_urls>` is granted, the badge and hover-card reads (`LIVE_TTL_MS`, `BADGE_IDS_MAX`)                                                                                                                                       |
| `src/content/overlay/*`                                           | the command bar, the picker, the capture tray and markup, the save sheet, the toast: React in a closed shadow root                                                                                                                                                             |
| `src/content/links/*`                                             | Live links on any page: plain DOM, no React (about 33 KB)                                                                                                                                                                                                                      |
| `src/popup/*`, `src/sidepanel/*`, `src/newtab/*`, `src/options/*` | the four extension pages; `options/Welcome` is the first run (Settings at `#welcome`, opened by `onInstalled` on install); `popup/size` the remembered popup size; `sidepanel/useTabContext` follows the tab beside the panel, `Overview` and `Activity` its two views         |
| `src/shared/*`                                                    | what both sides use: `rpc` (the typed message client and `serve`), `stale` (the self-restart when the background is older than a page), settings, places, item links, the Ask port's messages, `changeWords`, `scope`                                                          |
| `src/ui/*`                                                        | the pages' kit: `AppIcon`, `Preview`, `Avatar`, `Button`, `TipButton` (and its `Tip`), `HelpClose` (the Help and close pill), `ItemCard`, `ItemMenu` (the right-click menu), hooks (`useLoad`'s kept answers), time and theme                                                  |
| `src/styles/{base,newtab,look}.css`                               | the look: `look.css` the shared theme and base rules; `base.css` every page but the new tab, and the overlay's shadow root; `newtab.css` the new tab's own (its hero, the Explorer's backdrops, the work pictures), so those classes stay out of the popup's and the overlay's |

## EXT-S1 Manifest and permissions

- `permissions`: `storage`, `alarms`, `sidePanel`, `contextMenus`, `scripting`, `activeTab`, `notifications`, `search`, `offscreen`.
  `offscreen` is for one thing, clearing the pages' kept lists ("Messages", Signing out); the browser asks the person
  nothing for it.
- `host_permissions`: liveworkspace and every app's sites (`www.` and bare) in production; `http://localhost/*` and
  `http://127.0.0.1/*` in a development build, named "liveworkspace (local)".
- `optional_host_permissions`: `<all_urls>`, asked for only when Live links is turned on and given back when it is turned
  off.
- `externally_connectable.matches`: the same sites as `host_permissions`, so only their pages can send the
  extension a message (extension.md "Talking to the sites").
- No `cookies`, `tabs`, `history` or `declarativeNetRequest`. `manifest.test.ts` holds the list.
- Commands: `_execute_action` (Alt Shift L), `command-bar` (Alt L), `capture` (Alt Shift S).

## EXT-S2 Build and pack

- Vite 8 with `oxc` JSX; Tailwind 4 through PostCSS. Content scripts are IIFE libraries, since a content script cannot be
  a module. `pnpm build` makes production, `pnpm build:dev` the local build, `pnpm package` the zip.
- Releases (extension.md "Releases"): `.github/scripts/extension-release.mjs` (`version`, `upload <zip>`,
  `publish [--staged]`), run by `extension-release.yml`. The workflow gets an access token with the `chromewebstore` scope
  from `google-github-actions/auth` (Workload Identity Federation, no key) and hands it over as
  `CHROME_WEB_STORE_TOKEN`; the script, with no dependency, calls the v2 API under
  `https://chromewebstore.googleapis.com`: `GET …/publishers/{publisher}/items/{item}:fetchStatus`, `POST
/upload/v2/…:upload` (the zip as the body; polled through `fetchStatus` while `IN_PROGRESS`), `POST …:publish`
  (`publishType` `DEFAULT_PUBLISH` or `STAGED_PUBLISH`).
- Waiting changes (extension.md "Releases"): `.github/scripts/extension-unshipped.mjs`, run by
  `extension-unshipped.yml` (cron `17 7 * * *`, `workflow_run` after Extension Release, `workflow_dispatch`) with the
  job's `GITHUB_TOKEN` (`actions: read`, `issues: write`). The last release is the newest successful
  `extension-release.yml` run whose job is not named `Dry run` (the job is named after its Release input); its
  `head_sha`, through `git merge-base` with `main`, is where `git log --name-only` starts. `isShipped(path)` says which
  files count. The one issue is found among the open issues by its title, made, edited or closed with a comment;
  `--dry-run` (or no token) prints and touches nothing.
- Sizes (production, minified): `content/overlay.js` 339 KB (about 98 KB gzipped, React DOM most of it), injected only
  when the person opens the command bar or captures; `content/links.js` 33 KB on every page while Live links is on;
  `background.js` 45 KB; the whole `dist/` 860 KB.

## Messages

- The pages and content scripts call the background through `createClient<Handlers>()`, a Proxy over
  `runtime.sendMessage({ rpc, arg })`. `serve(handlers)` answers `{ ok: true, value }` or `{ ok: false, error }`;
  `RpcError` codes are `signed_out`, `offline`, `refused`, `not_found`, `failed`, `updating`.
- A call no handler answers means the background is older than the page (extension.md "After an update"):
  `serve(handlers, { onUnknown })` asks `createReloadForUnknown()` (`src/shared/stale.ts`), which keeps the time of its
  last self-restart in `chrome.storage.local` (`rpcReloadedAt`). Under an hour ago it answers `failed` with the
  Extensions-page advice; otherwise it records the time, answers `updating`, and calls `chrome.runtime.reload()` a
  moment later so the answer reaches the page first. The unknown call's name goes to the console only.
- A background from before this answers an unknown call with "Unknown call <name>" and restarts nothing. The pages'
  client (`src/ui/rpc.ts`, `createClient(send, { onStale })`) reads that answer as the same sign and restarts the
  extension itself, under the same guard; a content script, which can't, is told to reload from the Extensions page.
- The client sends a call once more, 250 ms later, when the browser says nothing is listening ("Receiving end does
  not exist": the background was starting or restarting); any other send failure, and a second miss, is `failed`
  with a plain message. `failureText(error, fallback)` (`src/shared/rpc.ts`) is the one way a page words a failure.
- liveworkspace's own pages send `ExtensionRequest`s (`@liveworkspace/sites/extension`) with
  `chrome.runtime.sendMessage(EXTENSION_ID, …)`. `serveExternal` (`src/background/external.ts`) first checks the
  sender's origin against `trustedOrigins()` and stays silent for any other origin or any message that isn't one.
  `hello` answers `{ type: 'hello', version, features: ['settings'] }` at once. `get-settings` answers
  `{ type: 'settings', schema: EXTERNAL_SETTINGS, values }`, the values picked from `readSettings()` by the schema's
  keys alone. `set-settings` is checked by `checkSettingChange` (shared: the key must be in the schema, the value a
  boolean for a toggle or one of a choice's option ids) before `writeSettings({ [key]: value })`; a refusal answers
  `{ type: 'error', reason }` and writes nothing. The two settings calls answer later, so the listener returns
  `true` for them. The page side is `extension-detect.ts` (`detectExtension`, `readExtensionSettings`,
  `changeExtensionSetting`) in `packages/settings-ui/src/account-panels/extension/`, which reads a `settings` answer
  through `readSettingsReply` (shared) and drops anything malformed.
- **Signing out.** `{ type: 'signed-out' }` runs `signedOut()` (`src/background/main.ts`), then answers the same. It
  forgets the token (`auth.forget`, which also voids an answer already on its way), then `clearKept`
  (`src/background/kept.ts`): the Cache API's previews; the session store's `inboxNotified`, `callsSeen`, `panelItem`
  and `pendingAsk`; the notifications showing; `team` and `lastPlaces` in the settings; and the pages' lists.
  The lists are in localStorage, which a service worker can't reach, so it opens `src/offscreen/index.html` (reason
  `LOCAL_STORAGE`), whose script runs `forgetCached` (`src/shared/cached.ts`) as it loads, and closes it.
  `chrome.storage.local` `keptFor` names whose things are kept: an account, `''` for nobody with everything cleared, or
  absent when unknown (a copy from before this), which a signed-out answer clears once. It is written last, so a clear
  that failed is tried again at the next check. `keepFor(sub)` runs the same clear when an answer names nobody or
  another account; `team` and `lastPlaces` go only when it knows they were someone else's, so a new browser keeps the
  ones the browser's own sync brought. Open pages watch `keptFor` and ask who is signed in when it empties; a page writes a
  kept list only while the lists have an owner, so an answer landing after the clear is not kept. The background counts
  sign-outs, and `items.home` and `inbox.read` refuse an answer asked for before one.
  The page side is `tellExtension` (`@liveworkspace/auth-client/extension-sign-out`), called by `askSignOut`
  (`@liveworkspace/auth-client/sign-out`) and the site's `lib/session.ts`; it fetches `tellExtensionSignedOut`
  (`@liveworkspace/sites/extension`) only to sign out, so no page's first load carries it.
- Ask streams over a port named `ask`; the side panel and the command bar open it, the background closes it when the
  answer ends.

## Where things land (destinations.ts)

Every call carries the workspace bearer.

| Kind      | Places                                                              | Save                                                                                    | Undo                    |
| --------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------- |
| card      | index `listItems` liveplanner, `GET /api/projects/<p>/plan` columns | `POST /api/images?p=`, then `POST /api/projects/<p>/items`                              | `DELETE …/items/<card>` |
| knowledge | index liveknowledge, `GET /api/documents/<kb>/pages`                | `POST /api/images`, then `PUT …/pages/<page>` (`mode: 'append'`)                        | the changeset reverted  |
| diagram   | index livediagram                                                   | `POST /api/images`, then an image element and a sticky note with the link, by changeset | the changeset reverted  |
| design    | index livedesign                                                    | the same as a diagram, under `/api/designs`                                             | the changeset reverted  |
| doc       | index livedocuments                                                 | `POST …/tabs/<tab>/pages`, an article appended: a quote and the link, no picture        | the changeset reverted  |

`PLACE_ITEMS` items, `PARTS_PER_ITEM` parts each; the last place per kind is kept in settings (`lastPlaces`).

## The side panel

The selected item is its `Preview` (the index's preview image, keyed by id, version and appearance), read again each
minute while the panel is visible (`useFresh` in `ItemPane.tsx`), with its latest change and Open. It frames no editor:
Chrome sends none of our sites' `SameSite=Lax` sign-in cookies into a frame inside an extension page, so a framed editor
opens signed out. A signed-in editor in the panel would need a ticketed session for the extension's origin, as live
embeds have ([workbench.md "Live embed tickets"](../../011-workbench/workbench.md#live-embed-tickets)); not built.

## Cost

- The poll alarm, once a minute: one Inbox read and one Home read, for the badge and notifications. Nothing else runs
  while no page of the extension is open.
- Live links: one Home read a minute serves every page's live dots; each hover reads one item, its preview and its
  latest change, cached per item.
- Previews: at most `PREVIEWS_KEPT` in memory in the background.

## Not built

- A workspace-wide Ask route: Ask uses livedocuments' `/api/ask` with the workspace's search matches as passages.
- Ticking a due card off from the new tab: each opens its card.

## Tests

Vitest with jsdom and a `chrome` stub (`src/test/setup.ts`, `resetChrome()`): the manifest, every background module,
the RPC kit (the unknown-call restart and its hourly guard, the resend, a trash call end to end), each page's component, the overlay's command bar, capture tray and save sheet, the Live links script. Run
`corepack pnpm --filter @liveworkspace/extension test`.
