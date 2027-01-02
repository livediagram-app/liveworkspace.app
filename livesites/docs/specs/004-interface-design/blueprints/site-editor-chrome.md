# Site editor chrome

How [Site editor](../site-editor.md) "The canvas" and "The chrome" are built: one frame on one device
([Device preview](../device-preview.md)), the Pages sidebar, the category bar's galleries, the right panel joined to
the corner card, Style in the bottom-right cluster, and no tab bar.

## State

`components/site/site-editor-store.ts` holds the site editor's local state. What changed for the one-frame chrome:

| Field            | Meaning                                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `frame`          | The device shown (`FrameDevice`: a device id from `devices.ts` or `custom`, `landscape`, and Custom's width and height)            |
| `breakpoint`     | The breakpoint edited: always `frameBreakpoint(frame)`, the band the frame's width falls in, written with it by `setFrame`         |
| `panel`          | `'style'` (the Style popover), `'pages'` (a phone's site map sheet), `'design'` (a phone's sheet), `'remix'`, `'connect'`, or null |
| `styleView`      | Which Fine Tune part Style shows (`'type'`, `'colours'`, `'dark'`, `'shape'`) or null for its home                                 |
| `pagesCollapsed` | The sidebar as the rail; read from and written to `localStorage['livesites:pages-sidebar']`                                        |

`setSiteEditor` holds the one rule between Style and the right panel, so no way of opening Style can miss it. A patch
that turns `panel` to `'style'` first blurs the field being typed into (`leaveField`, through open shadow roots, so
the page's own words count; a button keeps its focus), which commits it as leaving it does, then clears `selection`,
`editing` and `connectFor` with the patch: `rightPanelContent` is null in the same render. A patch that selects while
`panel` is `'style'` and names no panel closes Style. Tests: `site-editor-store.test.tsx`.

`SiteStyle` puts focus on the Style button (`STYLE_BUTTON`) as it unmounts when focus went with the popover, whatever
opened it. Tests: `style/SiteStyle.test.tsx`.

The device is remembered per site in `localStorage['livesites:frame:<design id>']` as JSON (`site-frame.ts`, which also
holds `setFrame`, `switchFrame` and the labels), written on every change and read when the site opens
(`openingFrame`); the old values `desktop`, `tablet` and `phone` read as those breakpoints' default devices. A phone
opens on iPhone 17 unless it remembers a phone.

`components/site/devices.ts` is the device list and its arithmetic: `DEVICES` (id, label, CSS width and height, kind,
whether it turns), `DEFAULT_DEVICE` per breakpoint (Desktop, iPad Pro 11", iPhone 17: the `BREAKPOINT_WIDTHS`),
`breakpointOfWidth` (by `BREAKPOINT_MAX_WIDTH`, the container queries' own edges), `devicesIn(band, landscape)`,
`frameSize`, `clampCustom` (320 to 3840 wide, 320 to 4000 tall) and `parseFrame`.

## Layout and Fit

- `SiteCanvas` renders one `PageFrame` for the current page at `frameSize(frame).width`, with `data-site-page` on its
  wrapper (the line over the frame inside it as `data-site-page-label`, the device's name in `data-site-frame-device`
  unless it is the breakpoint's own) so `site-view.ts` measures it as it did a row. `FoldLine` draws
  Custom's height as a dashed line across the frame, its number at the frame's right edge at screen scale.
- `site-view.ts` `fit()` takes the room between `siteSideInsets(canvas)`: the left is the docked sidebar's resting
  right edge (`[data-site-pages-sidebar]`, through `restingRect`) or the rail's (`[data-site-pages-rail]`), plus 24 px;
  the right is the right panel's lane (`SITE_RIGHT_PANEL_WIDTH` at the panels' UI scale, plus 24 px) while the panel
  keeps a lane (an Editor on a window 1200 px and wider), else the open panel's left edge, else 24 px. The zoom is
  `min(1, room / frame width)` and the frame is centred in the room, its line `topClearance` under the top.
- `section()` brings a section into view in the one frame, the same insets kept.
- A change of size (`setFrame` from the selector, `switchFrame` from 1, 2 and 3) renders the new frame, then fits
  it (`SiteCanvas`, an effect keyed on the frame's `width x height`); it is wrapped in `performance.mark`/`measure`
  as `livesites:switch-frame`. `switchFrame(bp)` does nothing when the device shown is already in `bp`.
- `section()` glides the offset there (`glideOffset`, 240 ms, eased in and out, stopped by any other move of the
  view, at once under reduced motion), so a press on a section in the Pages sidebar scrolls smoothly.

**The device round the page** ([Device preview](../device-preview.md) "The device round the page"), in
`components/site/device/`:

- **Rows and drawing are shared**, in `@liveworkspace/design-model`: `device-body.ts` (`DEVICE_BODIES`, `bodyGeometry`,
  `turnedBody`, `bodyReach`, `cameraInScreen`), `device-body-finish.ts` (`BODY_METALS`, `bodyShadow`) and
  `device-body-drawing.ts` (`bodyDrawing`, `bodyCamera`: SVG nodes, no raw markup). They take the rect, radii, turn and
  rounded path of `wireframe-device.ts`, whose nine devices livedesign draws unchanged. `shownBody(frame)` joins a row to
  a device in `devices.ts`; null for Custom.
- **Three layers** in `CanvasWorldLayer`: the world (the page), `DeviceStage` (screen px, not panned: dimming, body,
  line), and a second world layer with the same transform for what stands over the body. `OverPage` portals the pins,
  controls and toolbar into it at the frame's place, so React's events still follow the page's tree. The page's world
  origin is the same for every device (`LABEL_BAND`), so a peer's cursor lands the same whatever each person shows.
- **The hold is worked out, never remembered** (`device-hold.ts` `stageOf`): the screen's top is
  `clamp(heldTop, page top, page foot - screen)`, a sticky box's rule, and the scroll is how far the page is past it.
  `heldTop` is the top chrome's clearance (kept by the last Fit in `hold-store.ts`), `HEADROOM` (56 px: the line, or the
  section toolbar at the page's top) and the body's top edge. `heldZoom` fits the body above `FOOTROOM` (72 px, clear of
  the corner controls); a monitor's stand may come to `STAND_FOOTROOM` (20 px).
- **The strip** (`stripOf` in `device-body.ts`: the camera's foot and `STRIP_GAP`, 11 px; 0 turned, with no camera or
  with one in the edge) is `ShownBody.strip`, and `ShownBody.view` the screen less it. The page rests at `Stage.start`,
  the strip's height under the held screen's top, and the scroll is counted from there, so every step, count and glide
  is in the view a visitor's browser has. `DeviceStage` draws it over the page and under the body, clipped to the
  screen's corners and slid up with the page; the sheet's own top corners are square then. Its colour is `pageGround`
  (`page-ground.ts`): the first ground across the page's top, read from what is drawn when the page changes, never on a
  scroll.
- `site-view.ts`: `fit`, `focus` and `section` place the page by `offsetForScroll` while a body is held; `reveal` brings a
  press on the dimmed page on screen and `step` moves a screen. A gliding Fit that follows within 450 ms (the Design panel
  opening) keeps the place they aimed for. `site-scroll-bounds.ts` `heldReach` stops the page in the screen.
- **Dimming**: a strip per part of the page on the canvas, less the selected section (`dimStrips`), each with the body's
  outline cut out by a box-shadow's spread. The sheet has a hairline outside its edge (`HELD_SHEET`), which the dimming
  doesn't reach. **Corners**: the sheet is clipped to the screen's radii; a press the clip
  drops is handed to the section beneath (`corner-press.ts`).
- **Cost**: a scroll changes no node of the body. The shadow is drawn once at the device's size and scaled on its own
  layer, as drawing its blur at each step of a zoom was most of that step; the SVG is drawn at its shown size. Antenna
  lines and the light on buttons go under 50%. The drawing is its own chunk (`next/dynamic`).
- **Preview** (`preview-device.ts` `previewView`): one tree for a body, a width and the full window, so the iframe is
  resized and never loaded again; the iframe is the view, under the strip, which `PreviewFrame` fills by `pageGround`
  each time a document is drawn; `useKeptFrame` follows the editor's stored device.
- Tests: `device/*.test.ts(x)`, `site-view.test.tsx`, `preview/*.test.ts(x)`, `e2e/device-body.spec.ts`, and the
  package's `device-body.test.ts`.

**The pages stay in reach** (Thomas, 2026-12-29: "dont let me scroll way off the top or bottom of a page"): a wheel,
a pan or a zoom brings the pages' top no more than 48 px under the top chrome and their foot no higher than 96 px
above the canvas's bottom; pages shorter than the canvas keep their top there. Up and down only. Past that reach the
pages stretch like a rubber band (Thomas, 2026-12-29: "should softly rubber band"): about half of a small scroll
shows, ever less of a long one, never more than 120 px, and 140 ms after the scroll rests they spring back over
320 ms, eased out; a scroll meanwhile takes over from the spring. Under reduced motion they stop at the reach. When the
pages themselves change size under a still view (an Undo that takes a section away, a page deleted) and leave their
foot out of reach, the view eases them back by the same spring with no stretch first (at once under reduced motion):
`site-scroll-bounds.ts` watches the pages' column with a ResizeObserver as well as the view.
`useSiteScrollBounds` (`site-scroll-bounds.ts`) does it on the frame after any change of the view.

## The pieces

| Piece                     | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DockedSidebar`           | `packages/workbench/src/components/canvas/DockedSidebar.tsx`: the aside (left or right), its join band (`MenuJoinBand`), opaque surface, inner rounded top corner, inner-edge shadow, slide-in, resize handle. livedocuments' and livedesign's Contents sidebar (`ContentsSidebar`) and livesites's two panels all draw through it                                                                                                                      |
| Corner card joined        | `EditorCornerActions`' `joinedWidth` (`packages/workbench/src/components/chrome/EditorCornerActions.tsx`): the card's own frame goes (`MENU_CARD_JOINED`), its width is the panel's less the insets, its frame eases (`MENU_CARD_FRAME_MOTION`)                                                                                                                                                                                                         |
| `SiteCornerActions`       | `components/site/chrome/SiteCornerActions.tsx`: reads the store and the panel's width, hands `joinedWidth` and the presence avatars (`SitePresence`) to the card                                                                                                                                                                                                                                                                                        |
| `SitePagesSidebar`        | `components/site/pages/SitePagesSidebar.tsx` (with the rail), `SitePagesSheet.tsx` (the foot row and the sheet's Add Page in the workbench's `contents-foot` classes, livedocuments' `ContentsAddPage` the same), all over `SiteMapList.tsx` (rows, keys, drag, the More menu, a page's sections: `usePageActions().showSection`) and `PageSettingsForm.tsx`                                                                                            |
| `siteMap`, `reparentPage` | `packages/design/src/site/site-map.ts`: the tree by route and a move into or out of a page with its children (the rows no longer show the nav order)                                                                                                                                                                                                                                                                                                    |
| `SitePanel`               | `components/site/site-ui.tsx`: the right `DockedSidebar` (its lane from `chrome/right-panel.ts`) holding the Design panel's body, a bottom sheet on a phone                                                                                                                                                                                                                                                                                             |
| `SiteStyle`               | `components/site/style/SiteStyle.tsx` (home: the look's parts as cards, the presets' carousel, Keep While Shuffling), `PresetPreview.tsx`; the Theme Studio sections are reused as they are                                                                                                                                                                                                                                                             |
| `DeviceSelector`          | `components/site/DeviceSelector.tsx`: the workbench `PaletteDropdown` (the selection mode's control) at the toolbar's far left; options banded by breakpoint (`groupLabels`), names alone with no sizes (the trigger's `ariaLabel` keeps the size for a screen reader); its `footer` Portrait and Landscape (`Orientation`) or Custom's Width and Height (`CustomSize`)                                                                                 |
| `StepSlider`              | `components/site/design/StepSlider.tsx`: a size from named steps as a range input over the steps' indexes, ticks under the track for its steps; `aria-valuetext` is the step's name and its px at the breakpoint (`spacePx`, `sectionSpacingPx`), and `stepReadout` gives the Field's label row the same                                                                                                                                                |
| Field kit                 | `components/site/design/fields.tsx`: `Field` (label row: label, own-setting dot, Reset with the accessible name Reset to Desktop, readout; control below), `SwitchField`, `PictureChoice` (a radiogroup of picture tiles, arrows move it), `Swatches` (Auto then the palette roles in one row, ticked, named by tooltip), `MoreOptions` (closed disclosure over `AnimatedHeightBox`); `INPUT` is the 32px field; glyphs in `glyphs.tsx`                 |
| Node controls             | `components/site/design/NodeControls.tsx` (Content, Link, Colour, Visibility), `LayoutControls.tsx` (Direction, sliders, More Layout, On Phone), `ImageControls.tsx` (Image, Frame; `IMAGE_WIDTHS`, `nearestWidth`), `LiveText.tsx` (live typed field; a growing box for text), `TextStylePicker.tsx` (a listbox in `PopoverOrSheet`, each style drawn by `styleSample`), `LinkField.tsx` (`SegmentedRadio` None, Page, Website, Email; `normaliseUrl`) |
| Project link              | `components/site/design/ItemLinkControls.tsx`: a Work project's Link over `LinkField`, from the project or any part of it (`linkedItemOf`), written to the item's Desktop base                                                                                                                                                                                                                                                                          |
| `ImageField`              | `components/site/design/ImageField.tsx`: the thumbnail card (a picture through `useShownPicture`, else `BuiltInPreview`), Replace and Remove, Use a Link; opens `components/panels/ImagePicker.tsx` with its `builtIn` source (`BUILT_IN_IMAGES`); a pick is `sitePictureAddress`, an Offline pick `fitSitePicture` (at most `SITE_PICTURE_MAX`, parse.ts's `src` cap)                                                                                  |
| A section's own look      | `design/HeaderScrolling.tsx` (When Scrolling), `design/FeatureParts.tsx` (an item's Content and add buttons, `DetailsSit`), `design/PicturesControls.tsx` (`PicturesControls` for the section; `PictureFrame`, the nine places and `keptPart` in an image's Frame). All write Desktop's base through `editorFor(…, 'desktop')` or `item-parts.ts`                                                                                                       |
| Site pictures             | `components/site/pictures/site-pictures.ts`: `deferPictures` holds the canvas's `/api/images/` pictures in `data-ls-picture`, `fillPictures` (SiteFrame, after each section is built) and `useShownPicture` fetch each once with the person's token (`apiFetchImageBlobUrl`); the api counts them in `image_refs` (`apps/api/src/db/site-image-refs.ts`)                                                                                                |
| Typed words               | `components/site/typed-words.ts`: `readWords` walks an edited node's children for the words and line breaks `innerText` would give, without the style's capitals (`text-transform`); `SiteFrame` reads with it before and after typing, and Escape puts back a copy of the nodes drawn before                                                                                                                                                           |
| `PageSettingsPopover`     | `components/site/pages/PageSettingsPopover.tsx`: `PageSettingsForm` in the workbench `PortalMenu` (`surface="control"`, a dialog) anchored to the row's More button; a `PhoneDrawer` on a phone                                                                                                                                                                                                                                                         |
| Describe                  | `SiteToolbar`'s trailing group: its own icon-only button (`h-9 w-9`, Preview Dark's size; named "Describe"; registered in the bar's `buttons` map as `describe`, `data-category-bar-button`) left of Preview Dark, opening the Describe a New One category's flyout                                                                                                                                                                                     |
| `EditingLine`             | `components/site/design/EditingLine.tsx`: the Design panel's first line, `role="status"`: the breakpoint's chip, its words, Reset to Desktop                                                                                                                                                                                                                                                                                                            |
| Galleries                 | `components/site/bar/site-galleries.ts` (`SITE_GALLERIES`, `CONNECTED_GALLERY`, `galleryOfKind`), `site-bar-categories.tsx` (the bar's categories, each a gallery), `SectionGallery.tsx` (the workbench `createPreviewGalleryTab` over `PaletteCategoryBrowser`, kinds down the side, a card per layout), `SectionThumb.tsx`                                                                                                                            |
| `SiteChromeControls`      | The sidebar's foot: Publish line, Learn, Tools, Settings, Feedback, the bell and Light and Dark (the tab bar's `ChromeControls`); `spread` lays every control, the pair's two included (`data-chrome-pair` as `contents`), 32 px square and evenly apart                                                                                                                                                                                                |

The tab bar (`editorViewFooter`) returns null on a site item; `CanvasChrome` hands the site its sidebar in Contents'
place (`useContentsChrome` returns the site's sidebar), so the menu join, the toast start and the corner stacks follow
it as they follow Contents.

## Typing while others change the page

How "Typing goes on while others change the page" ([Site editor](../site-editor.md) "The canvas") is built. Typing is a
**typing session** (`components/site/typing/typing-session.ts`), one per frame, held in a ref by `SiteFrame`.

| Part           | Where                         | What it does                                                                                                          |
| -------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `startTyping`  | `typing/typing-session.ts`    | Opens an element for typing and owns its listeners: `blur` finishes, Enter and Escape, composing, `selectstart`       |
| `redraw`       | the session                   | Takes a section's new drawing round the words; answers `kept`, or `gone` when the new drawing does not hold the words |
| `redrawAround` | `typing/redraw-around.ts`     | The DOM work: the words' element and every element holding it stay, and everything beside them is replaced            |
| `placeAround`  | `typing/redraw-around.ts`     | Puts the page's sections in order without ever moving the one being typed into                                        |
| `holdKeys`     | `typing/hold-keys.ts`         | The neutral place focus goes when the words go                                                                        |
| `onTextEdited` | `SiteCanvas` from `SiteFrame` | The words kept, and whether someone else changed them meanwhile (`overTheirs`), which raises the toast                |
| `onTextGone`   | `SiteCanvas` from `SiteFrame` | The words went: saves them if the node is still on the site, else `sayEditLeft`; then `holdKeys`                      |

- **Redraw.** `redrawAround(was, next, words)` finds the words in the new drawing by `data-node` and compares the two
  chains of elements from the section down to them. Same tags: attributes are copied on to the elements that stay
  (`contenteditable` and the canvas's own animation classes kept) and the nodes beside them are swapped. Only the words'
  own tag changed (a text style, or the page's one `<h1>` moving): the typed nodes move into the new element. Another
  layout: the new section goes in and the words' element moves to its place. Swap Layout gives every part a new id, so words whose id is gone are
  looked for by what they said (`findWords`: the same turn among as many alike), and `onTypingMoved` tells the store
  their new id. The last two refocus and restore the
  selection in the same task, with `blur` ignored meanwhile.
- **The words drawn last** are kept beside the typed ones, so Escape and an unchanged finish show the newest, and
  `overTheirs` is the newest differing from those typing began with.
- **The root** keeps its element while typing: a theme change copies its attributes instead of drawing the page again.
- **Composing.** From `compositionstart` to `compositionend` the section keeps its drawing, its CSS and its place among
  its neighbours; the session asks for one redraw when composing ends, by any way.
- **Gone** is also the words no longer being drawn (`checkVisibility`), read once per redraw while typing, never per key.
- **Keys.** `holdKeys` focuses a read-only, unseen text box (`inputmode="none"`, so no keyboard opens) that stops its own
  key and clipboard events and keeps Backspace from the browser (some still go back a page on it from a read-only
  field). Every key handler already leaves a text field alone, so none needs to know of it. It goes
  when it loses focus, on any pointer press, or on Escape.
- **Cost.** A keypress runs nothing of this. A change costs one redraw of the changed section, as before.
- **Roles.** Only an Editor types, so only an Editor is affected. A Participant and a Viewer see changes as before.
- **Tests.** `typing/redraw-around.test.ts`, `typing/hold-keys.test.ts`, `typing/typing-session.test.ts`, `typing/two-people-typing.test.tsx` (a person on
  the real canvas and history, and another whose edits come as room ops), `typing/typing-speed.test.tsx`, and
  `e2e/typing-together.spec.ts` with two browsers.

## Telemetry

| Event                                                                  | When                                     |
| ---------------------------------------------------------------------- | ---------------------------------------- |
| `UI / Changed / SiteFrameDesktop`, `SiteFrameTablet`, `SiteFramePhone` | The breakpoint shown changed, by any way |
| `UI / Changed / SiteDevice`, `SiteDeviceCustom`                        | Another device in the same breakpoint    |
| `UI / Changed / SiteDeviceLandscape`, `SiteDevicePortrait`             | The device turned                        |
| `UI / Opened / SiteGalleryKind`, `UI / Searched / SiteGallerySearch`   | A gallery's kind chosen, or searched     |
| `UI / Opened / SiteStyle`                                              | Style opened                             |
| `UI / Opened / SiteStyleType` (and `Colours`, `Dark`, `Shape`)         | A Fine Tune row opened                   |
| `UI / Changed / SitePagesCollapsed`, `SitePagesExpanded`               | The sidebar collapsed or expanded        |
| `Element / Reordered / SitePage`                                       | A drag or Move Up and Down (kept)        |
| `Element / Moved / SitePageInside`, `SitePageOut`                      | A page moved into another or out         |
| `Element / Added / SitePage`, `SiteChildPage`                          | Add Page, Add Page Inside                |
| `Theme / Changed / SitePreset`                                         | A preset applied (kept)                  |
| `UI / Opened / SitePreview`                                            | Preview pressed (site-editor.md)         |

`SiteThemeStudio` (Opened) and `SiteTablet` (Changed) are retired; the livesites telemetry dashboard's charts read the
new names (liveworkspace/apps/telemetry `dashboards`).

## Performance

- One frame: the old row drew every page at two or three widths (up to 3 x pages shadow roots). Now one shadow root
  renders; a page change replaces its HTML, a breakpoint switch changes the frame's width and re-lays out the same
  HTML. Measured in the shots run: `livesites:switch-frame` and Fit.
- Preset previews: each draws the header and the first section of the home page through the same per-section cache
  (`renderEditorPage` over a trimmed site), so twelve previews cost twelve style sheets, not twelve renders.
