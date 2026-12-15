# Folder content previews

Status: shipped, in the shared Explorer ([`@liveworkspace/explorer`](../../../../packages/explorer/README.md))

A folder card in the Explorer's card grid previews what it holds: the newest three things inside stand like papers
in a drawn folder, the design snapshots first (newest first), then its subfolders' glyphs, the folder lit by the
colours of the apps inside ([one-explorer.md "The folder card: a prism folder"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#the-folder-card-a-prism-folder)).
An empty folder reads "Empty" on its pocket. It is the shared Explorer's `FolderPrismCard`
(`packages/explorer/src/explorer/FolderPrism.tsx` at the repo root), over the index's `FolderPreview`.

livedesign's part is the snapshots: each tile is the design's own preview, served by liveworkspace's previews
service from the design's tabs ([Design SVG snapshots](../006-design/design-snapshots.md),
[previews.md](../../../../liveworkspace/docs/specs/006-media/previews.md)), so a folder tile and a design card show the same image.
