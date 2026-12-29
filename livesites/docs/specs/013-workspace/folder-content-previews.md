# Folder content previews

Status: shipped, in the shared Explorer ([`@liveworkspace/explorer`](../../../../packages/explorer/README.md))

A folder card in the Explorer's card grid previews what it holds: the newest three things inside stand like papers
in a drawn folder, the site snapshots first (newest first), then its subfolders' glyphs, the folder lit by the
colours of the apps inside ([one-explorer.md "The folder card: a prism folder"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#the-folder-card-a-prism-folder)).
An empty folder reads "Empty" on its pocket. It is the shared Explorer's `FolderPrismCard`
(`packages/explorer/src/explorer/FolderPrism.tsx` at the repo root), over the index's `FolderPreview`.

livesites's part is the snapshots: each tile is the site's own preview, served by liveworkspace's previews
service from the site's tabs ([Design SVG snapshots](../006-site/site-snapshots.md),
[previews.md](../../../../liveworkspace/docs/specs/006-media/previews.md)), so a folder tile and a site card show the same image.
