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

| File                                               | Role                                                                                                             |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `packages/design/src/wireframe-device.ts` (+ test) | Devices, groups, gutters, geometry (`deviceGeometry`), the safe area, paths, `wireframeAddress`                  |
| `packages/design/src/wireframe-device-svg.ts`      | The frame under the screen, in each device and look; re-exports the two below                                    |
| `packages/design/src/wireframe-frame-paint.ts`     | Each look's paint and finish (Theme, Outline, Sketch, Marker) and the parts a frame is built from                |
| `packages/design/src/wireframe-frame-over.ts`      | What is drawn over the screen: the camera in it, the status bar and home indicator                               |
| `packages/design/src/wireframe-page.ts`            | The page-level answers every caller asks once: geometry, screen, content box, clip, frame                        |
| `packages/design/src/inspect-element.ts` (+ test)  | Inspect's reading of an element (`inspectElement`) and its CSS and plain values                                  |
| `packages/design/src/inspect-spacing.ts` (+ test)  | The spacing lines to neighbours, containers and the screen edge; between two elements                            |
| `packages/design/src/page-link.ts` (+ test)        | Screen links: the stored shape, `isWellFormedLinkField`, `resolveScreenLink`, `screenName`, `describeScreenLink` |
| `packages/design/src/validate.ts`                  | The `link` field check in `COMMON_FIELD_CHECKS` (`SCREEN_LINK_RULE`)                                             |
| `apps/live/lib/editor-capabilities.ts`             | `linkScreens`, `playPrototype`                                                                                   |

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

### Screen links

- **Stored shape.** `link?: ElementLink` on any element, with two more kinds: `{ kind: 'page', pageId, transition? }`
  and `{ kind: 'back', transition? }`. Absent `transition` reads `DEFAULT_PAGE_LINK_TRANSITION` (`'instant'`) through
  `pageLinkTransitionOf`; nothing writes `'instant'` back, and a stored `'instant'` is kept as given.
- **Validation.** `COMMON_FIELD_CHECKS` runs `isWellFormedLinkField` on `link`: a `page` link needs a `pageId` string
  of 1 to `PAGE_LINK_ID_MAX` characters, and either kind a `transition` in `PAGE_LINK_TRANSITIONS` or none; anything
  else is refused naming `link` with `SCREEN_LINK_RULE` (`invalid` for a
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

| Rule                                                                                                                                        | Test                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Devices, turning, the iPhone Duo, the address; parsing, screen, safe area, clip, frame and export; adding, the +, device edits and refusals | `packages/design/src/wireframe-device.test.ts`                     |
| Inspect's reading: size, position, colours, border, radius, text; CSS and plain values                                                      | `packages/design/src/inspect-element.test.ts`                      |
| Spacing to neighbours, containers and the screen edge; between two elements                                                                 | `packages/design/src/inspect-spacing.test.ts`                      |
| Screen links: shape, transitions, resolution, a deleted page reading as broken, naming, the `link` check                                    | `packages/design/src/page-link.test.ts`                            |
| A Participant sets a screen link on its own element only; a malformed one is refused                                                        | `packages/design/src/participant-content.test.ts` ("screen links") |

## Constants and configuration

| Constant                              | Value                                      | Where                      |
| ------------------------------------- | ------------------------------------------ | -------------------------- |
| `DEFAULT_WIREFRAME_DEVICE`            | `'iphone'`                                 | `wireframe-device.ts`      |
| `WIREFRAME_GUTTER`                    | phone 16, tablet 24, computer 32, watch 12 | `wireframe-device.ts`      |
| Device screens                        | as the spec's table                        | `WIREFRAME_DEVICES`        |
| `BROWSER`                             | border 1, toolbar 52, radius 12            | `wireframe-device.ts`      |
| `STATUS_TIME` / `WATCH_TIME`          | `9:41` / `10:09`                           | `wireframe-frame-over.ts`  |
| `SKETCH_FRAME_PX` / `MARKER_FRAME_PX` | 1.4 / 3                                    | `wireframe-frame-paint.ts` |
| `PAGE_LINK_TRANSITIONS`               | `instant`, `slide`, `dissolve`             | `page-link.ts`             |
| `DEFAULT_PAGE_LINK_TRANSITION`        | `'instant'`                                | `page-link.ts`             |
| `PAGE_LINK_ID_MAX`                    | 64 (a page id is `page-` and 8 hex)        | `page-link.ts`             |

## Defaults ledger

None.
