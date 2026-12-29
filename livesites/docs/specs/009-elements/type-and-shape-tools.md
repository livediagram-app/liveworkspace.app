# Type and shape tools

The type controls a site's headings and wordmarks need beyond a font and a size, and what is left of livedesign's
logo tools for shapes. A site's mark is set as text or placed as an image on its pages
([Not in livesites](../002-project-scope/not-in-livesites.md)), so the two type tools a logo page had, **Wordmark type**
and the **display faces**, are offered for every text element on every page. The logo page's shape tools (Combine,
Tidy, Mirror and the construction guides) are not in livesites.

## Wordmark type

A text element carries four optional fields for wordmark type. They render wherever the text is (on any page, in
every export), and their controls sit in a **Wordmark** section of a text element's **Text** options (its element
menu), on any page. A value out of its range is refused by the design's validation, as any malformed field is.

- **Tracking** (`letterSpacing`): the space added between letters, in em, from -0.2 to 1 (absent is 0). Shown as a
  slider from -20 to 100 (hundredths of an em).
- **Weight** (`fontWeight`): **Regular** (400), **Medium** (500) or **Bold** (700), the weights every catalogue font
  loads, so a weight costs no extra font bytes. When present it wins over `textBold`; choosing a weight clears
  `textBold`, and the Bold button sets `textBold` and clears `fontWeight`.
- **Case** (`textCase`): **As Typed** (absent), **Capitals** (`upper`) or **Lower Case** (`lower`). The text keeps
  what was typed; only its display changes.
- **Arc** (`textArc`): bends the text along a circle, from -360 to 360 degrees (absent is flat). Positive bows **up**
  (text over the top of a circle, letters outward), negative bows **down** (text along the bottom, letters upright).
  - The arc's span is set by the element's box: under 180 degrees the arc spans the box's width, centred
    vertically; from 180 its circle is the largest that fits the box, less room for the letters; at 360 the text may
    run the whole circle.
  - The text is centred on the arc's midpoint and set at the size the export draws it (`labelFontPx(textSize)` times
    `textScale`), so the canvas and every file agree.
  - Arched text is one line: line breaks are read as spaces, and formatting on part of it (bold, or a colour on a
    range) yields to the element's own. Editing arched text shows it flat in the editor; the arc returns when
    editing ends.
- Each change is one edit, one undo, and syncs to collaborators like any element change.

## Display faces

A heading or a wordmark set large wants a display face, not a label face, so a text element can choose from a second,
curated **display library** beside the faces every page offers ([Fonts](../004-interface-design/fonts.md) "The
display library"): Google Fonts families, every one under the SIL Open Font License, in four categories, **Sans**,
**Serif**, **Script** and **Decorative**.

- **Where**: the **Font** section of a text element's **Text** options, on any page, above the Wordmark section: the
  standard tiles as everywhere, then **Display Library**, a search field ("Search n display faces"), the category
  chips (**All** first, each with its count) and a list of the faces, each row its name set in its own face with its
  style beside it (`Brush script`, `Stencil`). A press on a row sets the face (`Element.font`), a hover previews it,
  the face in use is marked, and a search that matches nothing says so with a Clear Search. The tab's Text style and
  the other products show the standard faces alone.
- **Choosing**: the id is stored in `Element.font` like any face, so it syncs to collaborators, reopens unchanged and
  undoes as one edit. Wordmark type applies as to any face. A face that has no bold draws bold text with the
  browser's synthesised bold, in every export too.
- **Loading**: only the families a tab's elements use are fetched, from the same Google Fonts service as the standard
  faces, once one is applied; none of the library ships in the editor's code beyond its list of names. The rows
  preview from a few letters of each face (Google Fonts' `text=` subset), fetched only for rows scrolled into view
  while the library is open.
- **Agents** set a display face with the same `font` field (its id, such as `bebas-neue` or `great-vibes`); edit
  operations and the MCP's value check accept the library's ids, and the element format lists them.
- **Fallback**: an id in neither list (unknown, or a face later retired from the library) draws in the tab's face as
  an unset one does, and a face that cannot load draws in its stack's system fallback.

## Shapes

- **A path of several contours** (an imported SVG's letter O, ring or cut-out) draws every contour, filled even-odd,
  and is edited one contour at a time, with **Simplify** for a contour of many plain corners
  ([Path tool](../023-draw-mode/path-tool.md) "Combined paths"; [SVG import](../020-import-export/svg-import.md)).
- **Not in livesites**: Combine (Unite, Subtract, Intersect, Exclude), Tidy and the Edit Points it gave a hand-drawn
  stroke, Mirror While Drawing and Mirror Copy, and the construction guides with their snapping. They were a logo
  page's, and nothing on a wireframe page offers them.

## Share roles

Wordmark type and a display face are element styles, gated as every element style is
([Share roles](../013-workspace/share-roles.md)): whoever may restyle a text element may set them, and a Viewer may
not.

## Telemetry

`Element` · `Changed` · `TextTracking` / `TextWeight` / `TextCase` / `TextArc` as a wordmark field is set, and the
font events every face sends ([Telemetry](../017-telemetry/telemetry.md)). Never the text or the value chosen.
