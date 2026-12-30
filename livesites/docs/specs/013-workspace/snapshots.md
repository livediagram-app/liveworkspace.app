# Snapshots

Status: built (Work Tracker 948)

Manual save points of the whole site, built once for every app. The platform spec,
[Snapshots](../../../../liveworkspace/docs/specs/014-snapshots/snapshots.md), is the source of truth for what a
snapshot is, the five kept, Revert and its automatic snapshot, the generation fence, the roles, the dialog and the
API. This spec says only what is livesites's own. (Not the previews in `006-*`, which are drawings of a site.)

## What a snapshot holds here

The site as its own export file, the `livesites.site` envelope (`exportSiteFile`, site-room/site-file.ts): every tab with its folder, and what else that file carries. A chart or a table linked to a plan keeps its link, which the exported file drops.

## Pictures it holds

A snapshot names the pictures its file places by their gallery ids, and the site counts them as pictures it places while the snapshot is kept, so a revert never meets one the media service swept ([Snapshots](../../../../liveworkspace/docs/specs/014-snapshots/snapshots.md) "Pictures a snapshot holds"; [Images](../009-elements/images.md) "Retention"). They go from its report once the last snapshot naming them goes.

## What a revert puts back

- **Every tab**, with its id, order and folder, written as a save writes it (its revision moves forward); a tab made
  since is deleted, and one removed since comes back.
- **The component library** becomes the snapshot's, so every instance on a restored tab finds its component.
- The site's name stays.

## Roles

As the platform spec's table, through this app's edit gate on the whole site ([Share roles](share-roles.md)): an
Editor of the whole site takes, reverts and deletes; a tab-scoped link, a Participant and a Viewer see nothing (404);
an API token is refused (403).

### Whose ids a reader sees

A snapshot is stored whole, with the account or guest id of everyone who commented. Only the site's owner is read it
that way. Any other Editor is read it as the live site's own reads serve them: on every comment the author id and API
token id are left out unless the comment is their own, and the names and colours stay. Comments are found on an
element's thread, on a tab or in the component library. The same goes for who took a snapshot, in the list and in a
read: a name and a colour, with the id only for the person themselves (what "You" is read from) or a rule. A snapshot
that can't be checked for ids is answered as unreadable, never sent as it is.

Only what is sent changes. The stored snapshot keeps every id, and a revert reads the store, never a reader's copy, so
each comment comes back under its author, whoever reverts. One rule for every app: `@liveworkspace/snapshots`
(`reader.ts`), told who owns the site by this app's door.

## In History

Snapshots live inside **History** in the footer's **Tools** menu ([The footer's Tools menu](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)
"History, with Snapshots in it"; owner, 2026-11-17), there for that Editor once the site is stored on the server
(never Offline, a workbench frame or a Community visit): **Take Snapshot** over History's timeline and each
snapshot pinned on it, or the snapshots on their own for an Editor through a share link, naming the item
"design" ([Snapshots](../../../../liveworkspace/docs/specs/014-snapshots/snapshots.md) "In History"). There is no
Snapshots row of its own.

## Where it is built

`/api/sites/<id>/snapshots`, answered inside the site's Durable Object by `@liveworkspace/snapshots` through this app's door
(`livesites/apps/api/src/site-room/site-snapshots.ts`): its export, its content replace, its gate and the room's close.
