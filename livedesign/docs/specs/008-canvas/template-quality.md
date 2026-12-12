# Template quality

Status: shipped (Work Tracker 1724)

Every livedesign template scores **at least 8.5 out of 10** on the shared
[template quality guide](../../../../liveworkspace/docs/specs/022-interface-design/template-quality.md): five criteria
(First screen, Economy, Layout, Content, Finish), two points each, scored from screenshots of the template as the
editor opens it on a 1440x900 desktop, in light and dark. livediagram's pass (Work Tracker 1721) is the reference; this
spec adds what is particular to livedesign, whose templates are **designs made of pages** (logo artboards, wireframe
screens in their devices, a photo, a model on its build plate), not one board. Each template's own content is in
[Canvas and palette](canvas-and-palette.md) "Templates", [Logo pages](../007-editor/logo-pages.md) "Logo layouts" and
"Branding templates", [Wireframe pages](../007-editor/wireframe-pages.md) "Templates",
[Photo pages](../031-photo/photo-pages.md) and [Model pages](../032-model/model-pages.md) "Templates".

## How a template is looked at

- Through the real path: `/new?template=<kind>` on the router, as a person following a template link or picking it on
  the template start. The tab opens fitted on its **first page** ([Pages mode](../007-editor/pages-mode.md) "Centred in
  the viewport"), with the page list (Contents) docked at the left and the example tray over the canvas's top edge
  while the template's examples are untouched.
- Each page is then looked at the way a person reaches it: picked in Contents, which fits that page. A template is
  scored on its **first screen** (the first page as it opens) and on **every page** after it, light and dark.
- The blanks (Blank Tab, Blank Logo, the five blank wireframes and 3D Model) are not scored: they are empty on purpose.

## The criteria, read for designs of pages

The shared guide's five criteria hold as written. For a design of pages they read:

| Criterion        | What it asks of a livedesign template                                                                                                                                                                                                                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **First screen** | The first page is the template's best foot forward: it shows what the template is (the logo itself, the app's first real screen) and reads at the zoom it opens on. Nothing on it is cut by the page edge, the example tray or the page's own label and controls.                                                                       |
| **Economy**      | The number of pages suits the job: each page shows something the others don't (no two screens alike, no lockup repeated under another name). Words on a page say what it is once; the how-to lives in the first page's one line or the notes, never on every page. A page is no fuller than its device or artboard holds comfortably.   |
| **Layout**       | Every element sits inside its page and its safe area, nothing overlaps or touches another unless it is meant to, edges align on a shared grid, gaps are even, and every word fits its box on one line or wraps cleanly (`page-lint`). A lockup is optically centred on its artboard; a screen keeps the device's own bars clear.        |
| **Content**      | One made-up brand or product told through every page (its name, prices, dates and people agree from page to page), specific to the job (a coffee roaster's lockups, a ride app's pickup times), and correct to the form: a logo kit's real deliverables, a flow's real next steps.                                                      |
| **Finish**       | A clear hierarchy on each page (one title, then the work, then the caption), colour that carries the brand and means the same on every page, real type (the display face where a logo needs one), and fills that keep their ink readable on the page in light and dark: a page's own paper stays the paper in either theme, on purpose. |

## What the first screen leaves clear

The page a template opens on is fitted below the Toolbar strip and the example tray, with the page's label and its
controls (Mirror, Guides, the cog) above its top edge, so nothing a template draws is hidden when it opens.

## Light and dark

A template's pages are white paper in either appearance, unless a page chooses its own (Logo Design's App Icon board on cream) (`TEMPLATE_PAPER` in `packages/templates/src/template-page-kit.ts`):
its logo artboards and its wireframe screens are drawn for white, the way the printed sheet or the app in light mode they
stand for is, so in the dark editor each page stays a white sheet on the dark canvas rather than taking the editor's slate
paper, where an ink swatch, a navy outline or a light-grey picture would sink. The editor's chrome, the canvas round the
pages and a blank page follow the theme as before.

## What it took (Work Tracker 1724)

Round 0 scored 35 of 37 templates under 8.5 (mean 7.5). What lifted them, in the order it mattered:

- **The first view of a 3D model frames the model**, not the whole 256 mm plate a keyring sat small on
  ([Model pages](../032-model/model-pages.md) "The first view").
- **A layout family drawn in a brand's colours, not the theme's**: the logo explorations drew their marks in the theme's
  pale fill and thin line, which read as guides on an artboard; Lumen's ink and brass make them read as logos.
- **No empty texts**: a bar with no title placed an empty text, and the editor drew its "Text" hint on six screens.
- **Words sized again when a flow rewrites them**: chips kept the layout's widths and wrapped "Following".
- **A photo's landing framed on the page as it is now**: a sample set after the landing resized the first page, and the
  landing's follow-up framed its old size, opening the Story cut off.
- **Pips beside bare words**, not over their last letter (tab bar labels read "Inbo").
- **White paper in dark** for designs drawn for white.

## Keeping it there

- `page-lint` `templates.test.ts`: every word of every template fits its box, as it is drawn.
- `template-text-widths.test.ts`: every text box is fitted to its words, and a wrapping one is no wider than the
  template.
- `template-quality.test.ts` (`packages/templates`): every element of a template on pages lies inside a page, no text
  is empty, every logo and flow page has its own paper (white unless it chooses one, as Logo Design's App Icon board
  does cream), a flow's chips are wide enough for their words, and the logo
  explorations show no layout placeholder and no theme-coloured fill.
- `template-builders-wireframe-flows.test.ts`: no two screens of a flow alike, and no two flows sharing their words.
- A change to a template is rescored from fresh screenshots against the guide before it ships.
