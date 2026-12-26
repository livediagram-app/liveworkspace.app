# Import and export

Follow the references below only as needed; never upfront.

- ./import-image-pipeline.md - when working on storing outside pictures (a picked image search result, an import's images): the shared browser-side resize (2048 px, WebP) + gallery upload, Offline Mode embedding, named failures (gallery full, unsupported, too large, no image storage) and the import report
- ./svg-import.md - when working on bringing an SVG in (Import to Tab, drop, paste) as editable path elements: cubics within 0.25 px, nonzero fills resolved through Combine, first-stop gradients, the import report, parseInert only, the 2 MB / 5,000-element picture fallback
- ./export-fidelity.md - when working on Export fidelity: An exported image is a picture of the design: whatever the canvas draws, every export draws. Three renderers for the same content (canvas, SVG emitters, PNG canvas-2D drawers) had each drifted, so labels exported two thirds of their size and twenty-two kinds exported as an empty labelled box. Held by one definition per decision in @livedesign/design, imported by both sides, plus the list of kinds the PNG path must rasterise
- ./blueprints/README.md - when implementing from a blueprint: the import image pipeline

## The dialogs' header

The Export and Import dialogs wear the [dialog hero
header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md), their title (**Export Tab** or **Export
Selection**, **Import to Tab**) and its one line in the band, then **Help** and the close. Export draws the tab
leaving as files: a page in the bottom left, a dashed line along the foot to format tiles fanned in the bottom right,
the file going out in front in the accent; an arrow rising out of a tray is its mark. Import draws files coming in:
two files in the bottom left, a dashed line along the foot to a dashed frame in the bottom right, a file dropping
in over its edge; an arrow into a tray is its mark. Both arts are shared
(`@liveworkspace/ui/dialog-hero-art/export`, `/import`), so every product's pair reads alike.

An import's refusal names what it read: a picked file is "This file isn't valid JSON.", pasted text "This pasted text
isn't valid JSON." (a JSON tab); never "File" for text that was pasted (Work Tracker 1060).

## Photo and model files

A JSON tab export is the tab whole, its photo and 3D model pages included:

- **Download .json carries their files**: every blob the tab's photos and models name (tiles, sources, masks, previews
  and imported meshes, [Photo store](../031-photo/photo-store.md)), as `files: [{ id, type, data }]` at the end of the
  `livedesign.tab` envelope, `data` in base64. The envelope's `schemaVersion` stays 2: `files` is optional, and a file
  without it imports as before. At most 200 MB of files. Each is read through the tab, so the export holds only what
  the person exporting can see.
- **The box and Copy leave the files out**, and a note under the box says so.
- **An import stores the files for the tab it lands on first**, then replaces the tab: the store's own checks apply
  (an edit link, each blob 10 MB, the tab's cap), and a file that is not what its id says is left out. If the store
  refuses or cannot be reached, nothing is imported and the dialog says why. The pages' photos and models replace the
  tab's own with the pages.
- **Text without files** (copied, or an older export) takes them from the tab it came from while that is a tab of the
  same design; one the receiving tab already holds is not sent again.
- **Never silently**: a file that could not be read, did not fit or was found nowhere is counted, under the box after a
  download and in the import report after an import. The rest of the tab still travels.
- A JSON file past 300 MB is refused before it is read.
