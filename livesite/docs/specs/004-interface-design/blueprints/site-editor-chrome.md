# Site editor chrome

How [Site editor](../site-editor.md) "The canvas" and "The chrome" are built: one frame, the Pages sidebar, the right
panel joined to the corner card, Style in the bottom-right cluster, and no tab bar.

## State

`components/site/site-editor-store.ts` holds the site editor's local state. What changed for the one-frame chrome:

| Field            | Meaning                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `breakpoint`     | The frame shown and the breakpoint edited, one value (the old `tablet` flag is gone)                                                                   |
| `panel`          | `'style'` (the right panel's Style), `'pages'` (a phone's site map sheet), `'sections'`, `'design'` (a phone's sheet), `'remix'`, `'connect'`, or null |
| `styleView`      | Which Fine Tune part Style shows (`'type'`, `'colours'`, `'dark'`, `'shape'`) or null for its home                                                     |
| `pagesCollapsed` | The sidebar as the rail; read from and written to `localStorage['livesite:pages-sidebar']`                                                             |

The breakpoint is remembered per site in `localStorage['livesite:frame:<design id>']` (`site-frame.ts`, which also holds `switchFrame` and the labels),
written on every switch and read when the site opens; a phone always opens on Phone.

## Layout and Fit

- `SiteCanvas` renders one `PageFrame` for the current page at `breakpoint`, with `data-site-page` on its wrapper
  (the line over the frame inside it as `data-site-page-label`) so `site-view.ts` measures it as it did a row.
- `site-view.ts` `fit()` takes the room between `siteSideInsets(canvas)`: the left is the docked sidebar's resting
  right edge (`[data-site-pages-sidebar]`, through `restingRect`) or the rail's (`[data-site-pages-rail]`), plus 24 px;
  the right is the right panel's lane (`SITE_RIGHT_PANEL_WIDTH` at the panels' UI scale, plus 24 px) while the panel
  keeps a lane (an Editor on a window 1200 px and wider), else the open panel's left edge, else 24 px. The zoom is
  `min(1, room / frame width)` and the frame is centred in the room, its line `topClearance` under the top.
- `section()` brings a section into view in the one frame, the same insets kept.
- A switch of breakpoint (`switchFrame`) renders the new frame, then either brings the selected section into view
  or fits; it is wrapped in `performance.mark`/`measure` as `livesite:switch-frame`.

## The pieces

| Piece                     | Where                                                                                                                                                                                                                                                                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DockedSidebar`           | `packages/workbench/src/components/canvas/DockedSidebar.tsx`: the aside (left or right), its join band (`MenuJoinBand`), opaque surface, inner rounded top corner, inner-edge shadow, slide-in, resize handle. livedocuments' and livedesign's Contents sidebar (`ContentsSidebar`) and livesite's two panels all draw through it |
| Corner card joined        | `EditorCornerActions`' `joinedWidth` (`packages/workbench/src/components/chrome/EditorCornerActions.tsx`): the card's own frame goes (`MENU_CARD_JOINED`), its width is the panel's less the insets, its frame eases (`MENU_CARD_FRAME_MOTION`)                                                                                   |
| `SiteCornerActions`       | `components/site/chrome/SiteCornerActions.tsx`: reads the store and the panel's width, hands `joinedWidth` and the presence avatars (`SitePresence`) to the card                                                                                                                                                                  |
| `SitePagesSidebar`        | `components/site/pages/SitePagesSidebar.tsx`, `SitePagesRail.tsx`, `SitePagesSheet.tsx`, all over `SiteMapList.tsx` (rows, keys, drag, the More menu) and `PageSettingsForm.tsx`                                                                                                                                                  |
| `siteMap`, `reparentPage` | `packages/design/src/site/site-map.ts`: the tree by route, nav order numbers, and a move into or out of a page with its children                                                                                                                                                                                                  |
| `SiteRightPanel`          | `components/site/chrome/SiteRightPanel.tsx`: the right `DockedSidebar` holding `SiteDesignPanel`'s body or `StylePanel`                                                                                                                                                                                                           |
| `StylePanel`              | `components/site/style/StylePanel.tsx` (home: presets, Keep chips, Fine Tune rows), `PresetPreview.tsx`, `FineTuneRow.tsx`; the Theme Studio sections are reused as they are                                                                                                                                                      |
| `SiteFrameSwitch`         | `components/site/SiteFrameSwitch.tsx`: the segmented Desktop, Tablet and Phone control (`role="radiogroup"`)                                                                                                                                                                                                                      |
| `SiteChromeControls`      | The sidebar's foot: Publish line, Learn, Tools, Settings, Feedback, the bell and Light and Dark (the tab bar's `ChromeControls`, unchanged)                                                                                                                                                                                       |

The tab bar (`editorViewFooter`) returns null on a site item; `CanvasChrome` hands the site its sidebar in Contents'
place (`useContentsChrome` returns the site's sidebar), so the menu join, the toast start and the corner stacks follow
it as they follow Contents.

## Telemetry

| Event                                                                  | When                                      |
| ---------------------------------------------------------------------- | ----------------------------------------- |
| `UI / Changed / SiteFrameDesktop`, `SiteFrameTablet`, `SiteFramePhone` | The breakpoint switch, by any of its ways |
| `UI / Opened / SiteStyle`                                              | Style opened                              |
| `UI / Opened / SiteStyleType` (and `Colours`, `Dark`, `Shape`)         | A Fine Tune row opened                    |
| `UI / Changed / SitePagesCollapsed`, `SitePagesExpanded`               | The sidebar collapsed or expanded         |
| `Element / Reordered / SitePage`                                       | A drag or Move Up and Down (kept)         |
| `Element / Moved / SitePageInside`, `SitePageOut`                      | A page moved into another or out          |
| `Element / Added / SitePage`, `SiteChildPage`                          | Add Page, Add Page Inside                 |
| `Theme / Changed / SitePreset`                                         | A preset applied (kept)                   |

`SiteThemeStudio` (Opened) and `SiteTablet` (Changed) are retired; the livesite telemetry dashboard's charts read the
new names (liveworkspace/apps/telemetry `dashboards`).

## Performance

- One frame: the old row drew every page at two or three widths (up to 3 x pages shadow roots). Now one shadow root
  renders; a page change replaces its HTML, a breakpoint switch changes the frame's width and re-lays out the same
  HTML. Measured in the shots run: `livesite:switch-frame` and Fit.
- Preset previews: each draws the header and the first section of the home page through the same per-section cache
  (`renderEditorPage` over a trimmed site), so twelve previews cost twelve style sheets, not twelve renders.
