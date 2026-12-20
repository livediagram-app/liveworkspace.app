# Exporting a site

A site tab's Export draws the site's **pages**, as a visitor sees them, not the canvas's elements (a site tab has
none, so the fork's tab export came out blank). It is the same export dialog every tab opens (the tab's ⋯ menu,
the Explorer's menu, the command palette's Export), titled **Export Site**, with a site's own formats.

## Formats

| Card | What downloads                                                                                     |
| ---- | -------------------------------------------------------------------------------------------------- |
| PDF  | Every page in one PDF (the default), one PDF page per route at the page's own height; or one page  |
| PNG  | One page (the default) as a PNG; or every page, a `.zip` with one PNG per route (`NN <Title>.png`) |
| JSON | The tab as a `.livesite-tab.json`, the whole site, that imports back with everything intact        |

**No SVG.** A web page is HTML and CSS, which an SVG can only carry as a picture of the page: it would be a PNG in
an SVG's clothes, not the crisp, editable vector art the format promises. The format grid says so under its cards:
"SVG isn't offered for a site: a web page is HTML and CSS, not vector art. PNG and PDF draw each page as it
publishes."

## The options

Behind a PNG or PDF card, above the preview:

- **Size**: Desktop (1280, the default), Tablet (834) or Phone (390), the canvas's breakpoints, as a segmented
  switch. The page is drawn at that width; its height is the page's own.
- **Pages**: All Pages or One Page, and the page (by title, then route) for One Page, or for the preview with All
  Pages. It starts on the page the editor is on. A line says what the download will be ("4 pages, one PDF.", "A .zip
  of 4 PNG files, one per page.", "One PNG.").
- A **preview** of the chosen page at the chosen size, the very rendering the download makes, at a small scale.
- **Download PDF** / **Download PNG**. While it draws, the button says which page it is on ("Drawing Page 2 of 6").

## What is drawn

- **The site's own renderer**: each page is the HTML and CSS the canvas's frames draw ([Site editor](../004-interface-design/site-editor.md)
  "The canvas"), which is the published site's ([The site model](../030-site/site-model.md) "Rendering"): header,
  the page's sections, footer, the theme's variables and faces. Nothing of the editor's (selection, hover, the Live
  badge's styling, the Add Section line) is drawn.
- **Appearance**: as the frames show it. A theme whose Dark Mode for Visitors is Always exports dark; one that follows
  the system exports in the scheme Preview Dark shows; otherwise light.
- **Connected sections** draw what the canvas has read for them; one not read yet draws its skeleton, as on the
  canvas.
- **Pictures and faces are embedded**: each picture is fetched once per export and drawn from its bytes; the theme's
  faces are fetched from Google Fonts (Latin subsets) and embedded. A picture that cannot be fetched (its host
  refuses other sites) leaves its frame empty; a face that cannot be fetched falls back to the stack's system face.
- **Scale**: 2 device pixels per CSS pixel, lowered for a very long page so the canvas stays within what every
  browser draws (`exportScale`, the shared 16,384 px side and 16.7 MP caps).
- **PDF pages** are each page's picture at the page's width and height in print points (0.75 pt per CSS pixel), via
  the shared writer (`@liveworkspace/vector-export/pdf`); the document's title is the site's name.

## Performance

One page at a time: each page is laid out off screen in a shadow root at its width, measured, drawn and encoded
before the next starts, with a yield to the browser between pages, so a big site never holds the main thread for
long and the dialog's progress stays live. The browser draws the page's markup itself (an SVG `foreignObject` drawn
onto a canvas); fetched pictures and faces are kept for the whole export, so a logo every page shows is fetched
once. The preview is drawn at a quarter of the export's scale and kept per page and size.

## Files

`<Design> - <Tab>` as every tab export (export-fidelity.md "File names"); One Page adds ` - <Page title>`.

## Telemetry

`Document Exported` with `SitePNG`, `SitePNGPages`, `SitePDF` or `SitePDFPages` (one page or all), and `JSON` as
every tab.
