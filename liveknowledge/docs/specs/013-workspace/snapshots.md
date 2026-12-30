# Snapshots

Status: built (Work Tracker 948)

Manual save points of the whole document, built once for every app. The platform spec,
[Snapshots](../../../../liveworkspace/docs/specs/014-snapshots/snapshots.md), is the source of truth for what a
snapshot is, the five kept, Revert and its automatic snapshot, the generation fence, the roles, the dialog and the
API. This spec says only what is liveknowledge's own. (Not the previews in `006-*`, which are drawings of a document.)

## What a snapshot holds here

The document as its own export file, the `liveknowledge.document` envelope (`exportDocumentFile`, document-room/document-file.ts): every tab with its folder, and what else that file carries. A chart or a table linked to a plan keeps its link, which the exported file drops. That file keeps each page's unpublished draft (a revert gives it back; [editing](../030-knowledgebase/editing.md#what-reads-the-saved-page-only)); a copy does not.

## Pictures it holds

A snapshot names the pictures its file places by their gallery ids, and the document counts them as pictures it places while the snapshot is kept, so a revert never meets one the media service swept ([Snapshots](../../../../liveworkspace/docs/specs/014-snapshots/snapshots.md) "Pictures a snapshot holds"; [Images](../009-elements/images.md) "Retention"). They go from its report once the last snapshot naming them goes.

## What a revert puts back

- **Every tab**, with its id, order and folder, written as a save writes it (its revision moves forward); a tab made
  since is deleted, and one removed since comes back.
- **The slide deck** a document carries (the model keeps it, [Not in liveknowledge](../002-project-scope/not-in-liveknowledge.md) "Kept from the fork, and why") becomes the snapshot's.
- **Version History is kept, beside it** ([version-history.md](../006-document/version-history.md)): a revert
  writes each tab as a save does, so the idle trigger may keep a tab's previous content as an automatic
  version, and named versions stay. Version History restores one tab; a snapshot reverts the whole document.
- **One store** (Work Tracker 1097): Name This Version keeps its version in the snapshot tables too, scoped to its tab
  (`tab:<tab id>`), so this list, its five and its revert never see one ([Version history](../006-document/version-history.md)
  "Where versions are kept"). A tab a revert removes takes its named versions with it.
- The document's name stays.

## Roles

As the platform spec's table, through this app's edit gate on the whole document ([Share roles](share-roles.md)): an
Editor of the whole document takes, reverts and deletes; a tab-scoped link, a Participant and a Viewer see nothing (404);
an API token is refused (403).

### Whose ids a reader sees

A snapshot is stored whole, with the account or guest id of everyone who commented. Only the document's owner is read
it that way. Any other Editor is read it as the live document's own reads serve them: on every comment the author id
and API token id are left out unless the comment is their own, and the names and colours stay. Comments are found on
an element's thread, a margin note's included. The same goes for who took a snapshot, in the list and in a read: a
name and a colour, with the id only for the person themselves (what "You" is read from) or a rule. A snapshot that
can't be checked for ids is answered as unreadable, never sent as it is.

Only what is sent changes. The stored snapshot keeps every id, and a revert reads the store, never a reader's copy, so
each comment comes back under its author, whoever reverts. One rule for every app: `@liveworkspace/snapshots`
(`reader.ts`), told who owns the document by this app's door.

## In History

Snapshots live inside **History** in the footer's **Tools** menu ([The footer's Tools menu](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)
"History, with Snapshots in it"; owner, 2026-11-17), there for that Editor once the document is stored on the server
(never Offline, a workbench frame or a Community visit): **Take Snapshot** over History's timeline and each
snapshot pinned on it, or the snapshots on their own for an Editor through a share link, naming the item
"document" ([Snapshots](../../../../liveworkspace/docs/specs/014-snapshots/snapshots.md) "In History"). There is no
Snapshots row of its own.

## Where it is built

`/api/documents/<id>/snapshots`, answered inside the document's Durable Object by `@liveworkspace/snapshots` through this app's door
(`liveknowledge/apps/api/src/document-room/document-snapshots.ts`): its export, its content replace, its gate and the room's close.
