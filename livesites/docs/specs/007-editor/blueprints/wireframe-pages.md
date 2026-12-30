# Wireframe pages blueprint

Derived from [Wireframe pages](../wireframe-pages.md). The page machinery it extends is in
[Pages](pages-mode.md); this blueprint names only what the wireframe kind adds or changes.

## Domain and naming

| Spec term        | Identifier                                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- |
| wireframe page   | `Page` with `kind: 'wireframe'`; `PageKind` member `'wireframe'`                                                 |
| device           | `Page.device`, `WireframeDeviceId`; `WIREFRAME_DEVICES` (label, `short`, class, portrait screen, `turns`)        |
| device class     | `WireframeDeviceClass` (`'phone' \| 'tablet' \| 'computer' \| 'watch'`); `pageDeviceClass(page)`                 |
| device frame     | `wireframeFrameSvg` (`wireframeFrameUnderSvg` beneath the content, `wireframeFrameOverSvg` above it)             |
| screen           | `DeviceGeometry.screen` and `radii`; `pageScreenRect(page)`, `pageClipPathData(page)`                            |
| system bars      | `Page.systemBars` (absent is shown); `DeviceGeometry.bars`; `deviceHasSystemBars`, `pageShowsSystemBars`         |
| safe area        | `deviceSafeArea(geometry, systemBars)`; `pageContentBox(page)` (any kind: a wireframe page's safe area)          |
| frame look       | `Page.frameLook`, `WireframeFrameLook` (`'theme'` absent); `WIREFRAME_FRAME_LOOKS`, `WIREFRAME_FRAME_LOOK_LABEL` |
| frame theme      | `WireframeFrameTheme`, `wireframeFrameTheme(theme)`, `tabWireframeFrameTheme(tab)`                               |
| wireframe layout | `WireframeLayoutId`, `WIREFRAME_LAYOUTS`, `WIREFRAME_LAYOUT_CATEGORIES`, `wireframeLayoutsFor(class)`            |
| screen form      | `ScreenForm` (`'watch' \| 'phone' \| 'wide'`), `screenForm(box)`                                                 |
| measurements     | `InspectSpec` (`inspectElement`), `SpacingLine` (`neighbourSpacing`, `pairSpacing`), `InspectRect`               |
| screen link      | `PageLink` (`ElementLink` kind `'page'`, `pageId`); `ScreenLink` (`PageLink \| BackLink`); `isScreenLink`        |
| back link        | `BackLink` (`ElementLink` kind `'back'`)                                                                         |
| transition       | `PageLinkTransition`, `PAGE_LINK_TRANSITIONS`, `DEFAULT_PAGE_LINK_TRANSITION`, `pageLinkTransitionOf`            |
| broken link      | `ScreenLinkTarget` state `'broken'` (`resolveScreenLink`)                                                        |

"Device" alone always means the page's `WireframeDeviceId`; never "mockup" or "frame" for the device itself.

## Where the code lives

| File                                                                                    | Role                                                                                                             |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `packages/design/src/wireframe-device.ts` (+ test)                                      | Devices, groups, gutters, geometry (`deviceGeometry`), the safe area, paths, `wireframeAddress`                  |
| `packages/design/src/wireframe-device-svg.ts`                                           | The frame under the screen, in each device and look; re-exports the two below                                    |
| `packages/design/src/wireframe-frame-paint.ts`                                          | Each look's paint and finish (Theme, Outline, Sketch, Marker) and the parts a frame is built from                |
| `packages/design/src/wireframe-frame-over.ts`                                           | What is drawn over the screen: the camera in it, the status bar and home indicator                               |
| `packages/design/src/wireframe-page.ts`                                                 | The page-level answers every caller asks once: geometry, screen, content box, clip, frame                        |
| `packages/design/src/pages-edits.ts`                                                    | `pageDeviceSet` (orientation, frame look, system bars; re-fit), `not_a_wireframe`                                |
| `packages/templates/src/wireframe-layouts.ts`, `wireframe-layouts-*.ts`                 | The layouts by category; `wireframeLayoutsFor`                                                                   |
| `packages/templates/src/wireframe-layout-kit.ts`                                        | `WF` (the wireframe greys), `ui(box)`, `screenForm`, bars and navs, `fitToBox`, `scaleFrom`                      |
| `packages/templates/src/wireframe-flow-data.ts`, `template-builders-wireframe-flows.ts` | The Wireframes templates' flows: their screens, words and links, and building them                               |
| `packages/design/src/inspect-element.ts` (+ test)                                       | Inspect's reading of an element (`inspectElement`) and its CSS and plain values                                  |
| `packages/design/src/inspect-spacing.ts` (+ test)                                       | The spacing lines to neighbours, containers and the screen edge; between two elements                            |
| `packages/design/src/page-link.ts` (+ test)                                             | Screen links: the stored shape, `isWellFormedLinkField`, `resolveScreenLink`, `screenName`, `describeScreenLink` |
| `packages/design/src/validate.ts`                                                       | The `link` field check in `COMMON_FIELD_CHECKS` (`SCREEN_LINK_RULE`)                                             |
| `packages/site-views/src/attributes.ts`                                                 | `link=page:<pageId>`, `link=back`, `transition=`, `broken` (`ViewModel.pageIds`)                                 |
| `packages/agent-verbs/src/mcp/element-docs.ts`                                          | `SCREEN_LINKS`: the element format's screen link facts                                                           |
| `apps/live/lib/editor-capabilities.ts`                                                  | `linkScreens`, `playPrototype`                                                                                   |

## Behaviour and state

### Page model

- `pageDeviceGeometry(page)`: `deviceGeometry(page.device ?? DEFAULT_WIREFRAME_DEVICE, page.orientation ===
'landscape')` for a wireframe page, else null. A turned device (one whose `turns` is true) swaps the screen's sides
  and turns the frame; a device that does not turn is always portrait.
- The page's rect is the whole frame (`DeviceGeometry.width`, `height`); the screen is inset within it.
- Parsing: a missing or unknown `device` reads as `iphone`, an unknown `frameLook` as Theme, an orientation on a
  device that does not turn as portrait.
- A new page of a device held landscape (`WIREFRAME_DEVICES[id].landscape`, the iPhone Duo) starts turned.

### The safe area

`deviceSafeArea(g, systemBars)`: the screen less the bars while shown and the class's `WIREFRAME_GUTTER` each side.
A turned phone keeps its camera side (`bars.left`) clear with or without the bars. `pageContentBox` answers it for a
wireframe page and the sheet less its margin for any other, so layouts and snapping ask once.

### Page edits

- **`pageDeviceSet(tab, pageId, patch)`** with `{ orientation?, frameLook?, systemBars? }`: refuses `unknown_page`,
  `locked` and `not_a_wireframe`; keeps the device; drops `frameLook` when Theme and `systemBars` when shown; a
  turn or a bars change re-fits the content into the new safe area as a change of size does. No change answers the
  tab unchanged.
- Each is one undoable page edit, synced as a page field.

### The frame

`wireframeFrameSvg(page, { dark, theme })` answers `{ under, over, screen }`: the device under the screen, the camera and system bars over its content, and the screen's outline, as
markup shared by the canvas (`WireframeDeviceSheet`, `WireframeDeviceOverlays`), the thumbnails and the export. The
looks follow the spec; Theme reads its colours through `tabWireframeFrameTheme(tab)`. Under Sketch or Marker the
frame is a line drawing (`SKETCH_FRAME_PX`, `MARKER_FRAME_PX`). The status bar reads `9:41` (the watch `10:09`), in
ink that reads on the screen's background. A browser's address is `wireframeAddress(page.name)`.

### Layouts

- `wireframeLayoutsFor(deviceClass)`: a watch the `wf-watch` category alone, any other device every other category;
  absent (an agent's catalogue) every layout.
- A responsive builder (`responsive(phone, wide, { column })` in `wireframe-layouts-start.ts`) picks by
  `screenForm(box)`: under `WATCH_MAX_WIDTH` the watch, under `PHONE_MAX_WIDTH` the phone column, else wide. A tall
  screen (height over `TALL_RATIO` times width) that suits a column takes the phone form in a centred column at most
  `COLUMN_MAX` wide, or across the width for `column: 'full'`. A wide screen shorter than `SHORT_HEIGHT` is laid out
  at `SHORT_HEIGHT` and scaled down by no less than `SHORT_SCALE_MIN`. `fitToBox` then scales whatever still
  overflows the safe area down as one, centred across.
- Parts are drawn in `WF` greys over the theme; pictures are empty image placeholders.

### Flow templates

- **Data** (`packages/templates/src/wireframe-flow-data.ts`, gathering `wireframe-flows-web.ts` (browser, laptop), written with `wireframe-flow-kit.ts`'s types and helpers;
  pure data, no builder imported): `WireframeFlow = { device,
brand?, copy?, links?, screens }`, each screen `{ name, layout, copy?, links? }`.
  - `brand`: the product's name, put in place of the substring `Your App` in every label of the flow.
  - `copy`: `Record<label, string | readonly string[]>`, keyed by a layout's own label (before any copy): a string
    replaces every element so labelled; a list replaces the first such element with its first entry, the second
    with its second, and so on, the rest keeping the last. A screen's `copy` is applied over its flow's, key by key.
    The brand applies after the copy.
  - `links`: `Record<control, target>`; `control` is an element's label after copy and brand, or `icon:<iconId>`
    (an `icon` shape with that `iconId`); `target` is a screen's name, or `back`. A flow's `links` apply on every
    screen, under the screen's own, and never link a screen to itself (that entry is skipped on its own screen).
- **Building** (`template-builders-wireframe-flows.ts`, `buildWireframeFlow(kind)`): each screen's layout built on its
  page (`buildPageLayout`), then `relabelScreen` (the copy, then the brand), then `linkScreen`: each control resolves
  to the **first** element of the screen, in build order, that matches it, and gets `link`: `{ kind: 'page', pageId }`
  for a screen (the page id `page-<n>` of the target's index plus one, as `wireframeFlowPages` names it) or
  `{ kind: 'back' }`, with `transition: 'slide'` on `iphone`, `ipad` and `watch` flows (`FLOW_SLIDE_DEVICES`) and none
  on `browser` and `laptop`. A control that matches nothing, or a target naming no screen, is skipped (the test
  fails on it; the builder never throws for a template).
- **Applying**: `templateCanvasOverrides(kind).pages` carries the pages with those ids to every path (the start,
  `/new`, `buildTemplateTab` for agents and the api), so the links resolve as they land.

### Screen links

- **Stored shape.** `link?: ElementLink` on any element, with two more kinds: `{ kind: 'page', pageId, transition? }`
  and `{ kind: 'back', transition? }`. Absent `transition` reads `DEFAULT_PAGE_LINK_TRANSITION` (`'instant'`) through
  `pageLinkTransitionOf`; nothing writes `'instant'` back, and a stored `'instant'` is kept as given.
- **Validation.** `COMMON_FIELD_CHECKS` runs `isWellFormedLinkField` on `link`: a `page` link needs a `pageId` string
  of 1 to `PAGE_LINK_ID_MAX` characters, and either kind a `transition` in `PAGE_LINK_TRANSITIONS` or none; anything
  else is refused naming `link` with `SCREEN_LINK_RULE` (`invalid_result` for edit operations, `invalid` for a
  Participant's op, the api's design schema for a save). Every other link kind passes unchecked, as before, so no
  stored site starts failing. Whether `pageId` is on the tab is never a validation question.
- **Resolution.** `resolveScreenLink(link, pages)` answers `{ state: 'page', page, index }`, `{ state: 'back' }` or
  `{ state: 'broken' }` (no page of the tab has that id); it never throws, for any `pages`. Every reader (the
  marker, the menu, the player, the Flow view, the views) goes through it, so a broken link reads alike everywhere.
- **Deleting a page** leaves the links to it as they are: undo restores the page and the links resolve again.
- **Naming.** `screenName(page, index)`: the trimmed name, else `Screen <index + 1>`. `describeScreenLink`: "Goes to
  <screen>", "Goes back to the screen before", or "Broken link: its screen was deleted".
- **Screen mode.** `EditorElementDialogs` passes `screens` (`screenLinkChoices(pagesOf(activeTab), element,
elements)`: each page as `{ id, name: screenName(page, index), here }`, `here` the page `pageAt` finds under the
  element's `elementAnchorPoint`) when `wireframeTabPages(pages)` and `can.linkScreens(element)`; otherwise none and
  the dialog shows its three old modes. With `screens` the modes are Screen, External URL, Tab, Design, and the dialog
  opens on Screen unless the current link is a url, tab, element or design link or the caller asked for a mode.
  `ScreenLinkMode` holds the chosen transition in state (seeded `pageLinkTransitionOf(current)` for a screen link,
  else `'instant'`); a screen row commits `{ kind: 'page', pageId, transition? }` and Back `{ kind: 'back',
transition? }`, `transition` omitted when Instant. A `here` row is `disabled`. The broken note shows when
  `resolveScreenLink(current, pages).state === 'broken'`. The dialog mounts for `!isReadOnly`, or for a read-only
  session when `can.linkScreens(element)` and `screens` (a Participant's own element), then with `screenOnly`: no
  mode switcher, the Screen mode alone; `useCloseVanishedDialogs` closes it on the same test.
- **Linking from the handle.** `useElementLinks.linkElementToScreen(elementId, pageId)` commits
  `relinkToScreen(el.link, pageId)` on that element alone (the current transition kept from a screen link, none
  otherwise) and tracks `Element · Linked · Screen`.
- **Roles.** `can.linkScreens(el)`: an Editor any element; a Participant `!locked && addedBy === adderKey`; a Viewer
  none. `can.playPrototype` is true for all three. The server rule is the participant content rule unchanged: `link`
  is not among the fields a Participant writes on someone else's element (`PARTICIPANT_TEXT_FIELDS`, ...), and its own
  element takes any field.

## Interfaces and contracts

- `Page` fields: `kind: 'wireframe'`, `device?: WireframeDeviceId`, `orientation?: PageOrientation`,
  `frameLook?: WireframeFrameLook`, `systemBars?: boolean`; validated by the api with the site schema.
- `change_pages` ([MCP server](../../015-api/mcp-server.md)): `{ op: 'add', kind: 'wireframe', device? }`;
  `{ op: 'set', page, frameLook?, systemBars?, orientation? }`; a `set` naming a device, or a wireframe field on
  another kind of page, is refused `not_a_wireframe` (`packages/api-schema/src/pages.ts`). A page's rectangle answer
  carries the safe area beside the page's rect.
- Screen links: `update_site` elements and edit operations' `set` take `link` as a stored field; views print
  `link=page:<pageId>` or `link=back`, then `transition=<t>` when not instant and the `broken` flag when the page id is
  not in `ViewModel.pageIds` ([Design views](../../024-agents/blueprints/site-views.md) `VW28`).

## Errors and edge cases

- An unknown device, look or orientation reads as the default (Page model above).
- A device without system bars (a computer) ignores `systemBars`.
- Laying loose content out into pages never makes a wireframe page.
- A screen link to a page not on the tab (deleted, or from a copy whose pages differ) is broken: kept, read as
  broken, never followed, never a load, save, render or export failure.
- A back link on the first screen shown does nothing.
- A screen link on a page that is not a wireframe page is kept and never followed.
- The shown screen deleted while playing: the player shows the first screen. The tab turned into another kind, or
  another tab made active: the player closes. A hotspot whose box lies wholly off the screen is left out.
- A share link's `prototype` on a tab that is not a wireframe tab is ignored, as `inspect` is.
- The Flow view on a tab with no screen links draws nothing (no `<svg>`); a linked element on a hidden layer, off every
  page or wholly off its screen is left out; a link to its own screen draws only its outline; on a tab that is not a
  wireframe tab, or in Zen, nothing is drawn while the store stays on.

## Security and trust

The frame is the app's own markup, never content; nothing on the page reaches it. Every control is gated on `can`
(`can.editPages` for the device), as every page control is ([Share roles](../../013-workspace/share-roles.md)).

## Testing

| Rule                                                                                                                                                                                                                                                                                                                                 | Test                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Devices, turning, the iPhone Duo, the address; parsing, screen, safe area, clip, frame and export; adding, the +, device edits and refusals                                                                                                                                                                                          | `packages/design/src/wireframe-device.test.ts`                                                                                                     |
| A flow's links: every control on its screen, every target one of the flow's screens and not its own, back arrows are back links, every screen reached from the first, Slide on a phone, tablet or watch, Continue on Mobile App's Onboarding goes to Sign In; copy and brand applied, lists in turn, a screen's copy over its flow's | `packages/templates/src/template-builders-wireframe-flows.test.ts`                                                                                 |
| Every template's words fit their boxes                                                                                                                                                                                                                                                                                               | `packages/page-lint/src/templates.test.ts`                                                                                                         |
| Layouts by device class; each flow on its own pages                                                                                                                                                                                                                                                                                  | `packages/templates/src/wireframe-layouts.test.ts`                                                                                                 |
| Inspect's reading: size, position, colours, border, radius, text; CSS and plain values                                                                                                                                                                                                                                               | `packages/design/src/inspect-element.test.ts`                                                                                                      |
| Spacing to neighbours, containers and the screen edge; between two elements                                                                                                                                                                                                                                                          | `packages/design/src/inspect-spacing.test.ts`                                                                                                      |
| Screen links: shape, transitions, resolution, a deleted page reading as broken, naming, the `link` check                                                                                                                                                                                                                             | `packages/design/src/page-link.test.ts`                                                                                                            |
| A Participant sets a screen link on its own element only; a malformed one is refused                                                                                                                                                                                                                                                 | `packages/design/src/participant-content.test.ts` ("screen links")                                                                                 |
| Agents set a screen link and are refused a malformed one; views print it; the element format names it                                                                                                                                                                                                                                | `packages/edit-operations/src/operations/set.test.ts`, `packages/site-views/src/attributes.test.ts`, `packages/agent-verbs/src/mcp/schema.test.ts` |

## Constants and configuration

| Constant                              | Value                                      | Where                        |
| ------------------------------------- | ------------------------------------------ | ---------------------------- |
| `DEFAULT_WIREFRAME_DEVICE`            | `'iphone'`                                 | `wireframe-device.ts`        |
| `WIREFRAME_GUTTER`                    | phone 16, tablet 24, computer 32, watch 12 | `wireframe-device.ts`        |
| Device screens                        | as the spec's table                        | `WIREFRAME_DEVICES`          |
| `BROWSER`                             | border 1, toolbar 52, radius 12            | `wireframe-device.ts`        |
| `STATUS_TIME` / `WATCH_TIME`          | `9:41` / `10:09`                           | `wireframe-frame-over.ts`    |
| `SKETCH_FRAME_PX` / `MARKER_FRAME_PX` | 1.4 / 3                                    | `wireframe-frame-paint.ts`   |
| `WATCH_MAX_WIDTH` / `PHONE_MAX_WIDTH` | 300 / 600                                  | `wireframe-layout-kit.ts`    |
| `SHORT_HEIGHT` / `SHORT_SCALE_MIN`    | 600 / 0.72                                 | `wireframe-layouts-start.ts` |
| `TALL_RATIO` / `COLUMN_MAX`           | 1.2 / 560                                  | `wireframe-layouts-start.ts` |
| `PAGE_LINK_TRANSITIONS`               | `instant`, `slide`, `dissolve`             | `page-link.ts`               |
| `DEFAULT_PAGE_LINK_TRANSITION`        | `'instant'`                                | `page-link.ts`               |
| `PAGE_LINK_ID_MAX`                    | 64 (a page id is `page-` and 8 hex)        | `page-link.ts`               |

## Defaults ledger

None.
