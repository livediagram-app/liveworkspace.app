# The phone's top row and Apps drawer: blueprint

Derived from [phone-apps-drawer.md](../phone-apps-drawer.md). The spec decides; this file only adds engineering
precision. Paths are relative to the repository root.

| File                                                                          | Role                                                                                                                                                                           |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/workbench/src/components/chrome/phone-apps/phone-apps-store.ts`     | The module store the corner actions publish to on a phone; `usePublishPhoneApps`, `usePhoneApps`                                                                               |
| `packages/workbench/src/components/chrome/phone-apps/phone-apps-tiles.ts`     | `phoneAppsTiles`: which tiles show, from the published actions, the call, the Inbox and the app (pure)                                                                         |
| `packages/workbench/src/components/chrome/phone-apps/ExplorerMenuButtons.tsx` | The menu card's buttons: the app's logo as the Explorer panel's button from the phone breakpoint up, the logo as Apps below it; Apps, its unread dot and the drawer while open |
| `packages/workbench/src/components/chrome/phone-apps/AppsDrawer.tsx`          | The drawer's header, tiles, the item's own actions and the Account row, in `PhoneDrawer`                                                                                       |
| `packages/workbench/src/components/item-call/useItemCallAction.ts`            | Start or join the item's call: shared by `ItemCallButton` and the Call tile                                                                                                    |
| `packages/workbench/src/components/chrome/EditorCornerActions.tsx`            | On a phone draws no card (clears its room) and publishes its props instead                                                                                                     |
| `liveknowledge/apps/editor/components/chrome/TopRowActions.tsx`               | The same for liveknowledge's top-row actions                                                                                                                                   |
| `packages/workbench/src/components/chrome/phone-toolbar-items.ts`             | `PHONE_TOP_ROW_CARD`: a phone's 56 px card, 44 px items                                                                                                                        |
| Each editor's `components/chrome/ToolbarExplorerButton.tsx`                   | Draws `ExplorerMenuButtons` in its menu card, which leads with the logo at every width                                                                                         |

## The store

- `PhoneAppsSnapshot`: `itemName`, `shareWords`, `showShare`, `onOpenShare`, `onMakeCopy`, `copying`, `present`,
  `onOpenAccount`, `hasCall`, `offline`, and `slots` (the approval, lead action and share action nodes).
- `publishPhoneApps(next | null)` keeps the newest snapshot and tells two sets of listeners: `shape` listeners only when
  `snapshotKey(next)` changes (booleans and words, never closures), `live` listeners always. The Apps button reads the
  shape; the open drawer reads live, so its slots and handlers are never stale.
- `usePublishPhoneApps(snapshot, phone)`: a layout effect publishing each render while `phone`, and `null` on a desktop
  and on unmount.

## The app's section

- `phone-apps-section.ts`: `usePhoneAppsSection(node, active, slot?)` publishes a `ReactNode` under `slot.key`
  (default `app`) at `slot.order` (default 0) in a layout effect while `active` and clears it on unmount (only its
  own); `usePhoneAppsSectionNodes()` reads them in order (`useSyncExternalStore`). `usePublishPhoneAppsDrawer(active)`
  (the phone's Apps button, `ExplorerMenuButtons`) says a drawer is offered; `usePhoneAppsDrawerOffered()` reads it.
- `AppsDrawer` draws each under the header in `data-phone-apps-section`, before the tiles.
- `PhoneChoiceGrid` (`phone-apps/PhoneChoiceGrid.tsx`): a section's labelled radio group of 44 px tiles, glyph well and
  name, three to a row, the current one raised; a press on another closes the drawer and then chooses. Options marked
  `action` are plain buttons in the same look (never checked). `PhoneModePicker` and the selection mode both draw it.
- `usePhoneSelectionModeSection({ options, value, onChange, offered, actions })` (`palette/phone-selection-mode.tsx`,
  Work Tracker 1989): while a drawer is offered and `offered`, publishes a `PhoneChoiceGrid` named **Selection mode**
  (`data-phone-selection-mode`) at order 1 (key `selection-mode`) over the options not `disabled`, and returns true so
  the strip leaves its `PaletteDropdown` out. livediagram's, livedocuments' and livedesign's `ToolbarPalette` call it
  with their `canvasToolOptions` (already a Participant's set where the viewer is one), `offered` false where the strip
  shows no picker (an event-storming board, livedesign's model tab), and `actions: ['zen']`.
- livediagram's `ToolbarExplorerButton` publishes a memoised `PhoneModePicker` (`role="radiogroup"` named **Editor
  mode**, one `role="radio"` button per `EDITOR_MODES` entry, `data-mode-option`) while on a phone and the viewer may
  switch, and draws `EditorModeSwitch` only off a phone.

## EditorCornerActions on a phone

`EditorCornerActions` reads `useIsMobileViewport()`. On a phone it publishes and renders only its zero-height layer and
`AskCitationBar`; the card (`CornerCard`, the old body) unmounts, and its unmount already clears `--corner-card-room`
and `--corner-card-span` and sends `CORNER_CARD_EVENT` (`sayCornerCard(null)` a frame later, when the card is gone).

## The menu card

- `ExplorerMenuButtons({ app, open, onToggle, buttonRef, itemId, inbox, wordmarkClassName })`. From the phone
  breakpoint up it is the app's logo as a button (`data-explorer-logo`, `data-dock-button`, `h-9`, the shared `Brand`
  with no `href`, its wordmark `hidden lg:inline` unless the host passes its own, the Inbox badge, `aria-label`
  `Explorer` or `Explorer, n in Inbox`, `aria-haspopup="dialog"`, `aria-expanded`), toggling the panel with itself as
  the anchor (Work Tracker 2042: no hamburger, and no link to the Explorer page; `MenuCardLogo` and the menu cards'
  `logo` prop are gone). The button's `[&:has(+*:not(:empty))]:mr-1` adds 4 px to the card's 4 px gap while a
  sibling that holds something follows it (liveplanner's `MenuNameSlot`, livediagram's `EditorModeSwitch`), so that
  sibling stands 8 px clear of the wash (Work Tracker 2052). On a phone: the logo button
  (`BrandMark` in an `h-9 w-9` button, which `PHONE_TOP_ROW_CARD` grows to 44 px; `aria-label="Explorer"`,
  `aria-expanded`, the same `onToggle` with itself as the anchor, `data-phone-logo`) and `AppsButton`.
- Both track `UI·Opened·ToolbarExplorer` on opening, as the hamburger did before them.
- `AppsButton`: `aria-label` `Apps` or `Apps, n in Inbox`, `aria-haspopup="dialog"`, `aria-expanded`; the dot is a
  `span` with `data-unread-dot`. Opening tracks `UI·Opened·PhoneApps`.

## The drawer

- `PhoneDrawer` with `layer="modal"`, `labelledBy` the header's `<h2>`, `attrs={{ 'data-phone-apps': '' }}`.
- Tiles from `phoneAppsTiles({ snapshot, call, inboxCount, app, signedIn })`, each `{ id, label, href? , badge? }`;
  links render as `<a>` (Explorer `explorerItemHrefHere(itemId)` from `@liveworkspace/account-menu/explorer-item`, with its `ExplorerIcon` and label, Inbox `explorerHref('inbox')`), the rest as buttons that
  close the drawer, then act.
- Copy Link: `navigator.clipboard.writeText(location.href)`, then the shared toast (`Link copied`), or `Couldn't copy
the link` when refused.
- The tiles and the slots share one grid (`data-phone-apps-grid`, `repeat(auto-fit, minmax(<a third less the gaps>, 1fr))`,
  so a short first row's tiles share its width). The slots sit in `data-phone-apps-slots`, `display: contents` inside
  it; `corner-actions.css` makes each slot's wrapper (the `HoverCard` span, or the bare control) one cell and its
  button or approval badge a tile (column, 84 px, 24 px glyph), and shows the `phone:sr-only` names.
- Account: `useDeferredAuth()`; signed in, a `PictureDisc` in `accountAvatarFill`; signed out, a link to
  `useAuthHrefs().signInHref`; nothing until `authLoaded`.

## Tests

- `phone-apps-tiles.test.ts`: the tiles per role (Editor, Participant or Viewer, guest), Present and Share following
  the corner card's props, Call only with a call source that may start or a live call, Copy Link hidden Offline, Inbox
  only signed in and never for livehuddle.
- `phone-apps-store.test.ts`: shape listeners hear a change of words or tiles, not a new closure; live ones hear both.
- `ExplorerMenuButtons.test.tsx` and each editor's `ToolbarExplorerButton.test.tsx`: the logo as the panel's button on a desktop (no hamburger, no link); the logo (opening the panel) and Apps on a phone; the
  unread dot and its name.
- `AppsDrawer.test.tsx`: the header words, Explorer is a link to the Explorer page (no panel opens), Share closes and
  opens Share, Copy Link copies, the Account row opens Account, Sign In for a guest.
- `EditorCornerActions.test.tsx`: no card on a phone, the room cleared, the props published; the card on a desktop.
