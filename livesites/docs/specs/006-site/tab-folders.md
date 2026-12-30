# Tab folders

> **Not in livesites's editor.** A site is one tab, so the editor shows no tab bar and no folders. The stored fields and the order rules below stay for the api and for sites from the fork. See [Not in livesites](../002-project-scope/not-in-livesites.md).

## Why

A site's tabs are a flat, ordered list along the tab bar. Once a site grows past a handful of tabs that list gets unwieldy. Users want to group related tabs into a named **folder**, e.g. put three tabs under "Organisation" and two under "Plans", that takes one chip of space on the bar when they're not using it.

It is unrelated to [Folders](../013-workspace/folders.md), which nests **sites** in the Explorer.

## Scope

- **One level.** A folder contains tabs; folders never contain folders.
- **Per-design.** Tab order lives on the `site_tabs` link, not on the `tabs` row, and folder membership lives in the same place. Folder membership is **never** part of the tab body (`tabs.data`).
- **Identified by name.** There is no folder entity or table. A folder _is_ a name string. It exists as long as at least one tab in the site carries that name; it disappears when the last member leaves. Renaming a folder = rewriting the name on every member.

## Data model

One nullable column on the site's link table, in its own SQLite (`apps/api/src/site-room/site-schema.ts`):

```sql
site_tabs.folder TEXT  -- NULL = loose (no folder)
```

No index (folders are derived by a client-side scan over the already-ordered read). The column lives on the site's link to the tab (`site_tabs.folder`, in the site's own SQLite), beside its order.

### Folder colour

A second nullable column beside it holds the colour someone chose for the folder:

```sql
site_tabs.folder_color TEXT  -- NULL = Automatic (the colour from the folder's name)
```

- **A hue name, never a colour value.** It is one of the eight folder hues (`blue`, `violet`, `emerald`, `amber`, `rose`, `cyan`, `orange`, `pink`; `TAB_FOLDER_COLOURS` in `@liveworkspace/api-schema/tab-folder-colour`), so each appearance keeps its own ink for it, light and dark, and nothing stored can be a colour the bar can't read. Anything else refuses the write (400 `invalid tabs`).
- **Every member carries the same value.** There is still no folder row: a folder's colour is its first member's non-null `folder_color`, else the Automatic pick from its name. Setting a colour writes it on every member in one change (one undo step); a tab that joins a folder takes the folder's colour; a tab that leaves one drops it. A loose tab has none.
- **Renaming keeps it.** Renaming rewrites the name on every member and leaves their colour alone, so a folder with a chosen colour keeps it under its new name (a folder on Automatic takes its new name's pick). Renaming into a name another folder already uses merges the two, and the merged folder takes that folder's colour, else the renamed one's.
- **Added as its own schema step** (`ALTER TABLE site_tabs ADD COLUMN folder_color TEXT NULL`, in the site's own SQLite, never D1); every row already there reads as Automatic.

## Ordering: one flat list, folders are contiguous runs

There is **one** per-design order (the existing `site_tabs.order_index`). A folder is a **maximal run of adjacent tabs that share a folder name**, drawn under one chip. There is no second ordering dimension and no per-folder order.

To keep that invariant true after any reorder or membership change, the client **normalizes** the order before persisting:

> Stable-sort the tabs by the key `(folderAnchorIndex, originalIndex)`, where `folderAnchorIndex` is the minimum original index among all tabs sharing that (non-empty) folder name. Loose tabs anchor on their own index.

This groups every folder's tabs at the position of the folder's first member, preserves each tab's order within its folder, and interleaves loose tabs by position. Normalization is idempotent and preserves tab object identity for tabs whose content did not change (so the autosave content diff doesn't spuriously re-save bodies). The single implementation lives in `packages/design/src/tab-folders.ts` (`normalizeFolderOrder`, `groupTabsIntoRuns`, `folderNamesInSite`) and is consumed by the tab-bar renderer, the client save path, and the server route (defensive).

## Persistence & realtime

Folder rides the **same wire path as `orderIndex`**, never the per-tab content `PUT`:

- `PUT /api/sites/:id` body widens from `{ name?, tabIds? }` to also accept `{ tabs?: { id, folder? }[] }`. New clients send `tabs` (order = array position, plus folder); the server falls back to `tabIds` (folder null) for older clients. Empty/whitespace folder names are trimmed to NULL server-side. An entry that is neither a tab id nor `{ id, folder? }` with a text or null folder refuses the whole request (400 `invalid tabs`) before anything is written, the rename included.
- The `site-meta` room op's `tabs` entries widen to `{ id, name, orderIndex, folder? }` so a peer's folder change applies live. `folder` is optional throughout, so an older peer/client omitting it is treated as loose, with no parse break.
- `reorderTabs` writes `site_tabs.folder` alongside `order_index`. The per-tab content upsert (`upsertTab`) leaves `site_tabs.folder` untouched, so a content save can never clobber membership.
- The persisted tab body strips `folder` (centralised with `templateChosen` in `stripUiTabFields`), so folder never leaks into the shared `tabs.data`.
- Each `tabs` entry also takes `folderColor?: string | null`, a hue name or null for Automatic. Present, it is written as sent. **Omitted, the stored colour is kept**, except that a tab whose folder the request changes takes the colour of its new folder's other members (their colour in the request, else as stored), and a loose tab has none. So a write that knows nothing of colour (an older client, an agent's `{ id, folder }` move) keeps a folder's colour and files a tab into it in that colour. The rule is `reorderTabs` in `packages/index-app/src/item-tab-order.ts`, one for every product. The editor sends every foldered tab's colour (null for Automatic) with every order write.
- The tab and summary DTOs, the `site-meta` op's `tabs` entries, a copy, a snapshot, the Drive file and the offline store carry `folderColor` beside `folder`, optional everywhere, so an older peer or file omitting it reads as Automatic, and a stray value in a file is dropped.

## Agents

A livesites site has one tab, so agents make no tab folders: there is no `change_tabs` tool, no `tab folder` command
and no `folder` on a new tab ([MCP server](../015-api/mcp-server.md#43a-no-add_tab-or-change_tabs),
[CLI](../015-api/cli.md)). A fork-era site's folders still read: `read_site`'s `tabs` list gives a tab in a folder
its `folder` name, and `tab ls` prints `in "<folder>"` after it. The shared pieces
(`@liveworkspace/agent-verbs/tab-folders`, `@liveworkspace/agent-verbs/mcp/tab-folder-tools`) stay the other
products'; livesites uses only their reading half (`listedTab`, `listedTabsOf`).

## Edge cases

- **One-tab folder** → valid.
- **Empty/whitespace name** → treated as loose everywhere (client normalize, create handler rejects, server trims to NULL).
- **Name uniqueness within a site** → same name is the same folder (members merge into one run on normalize).
- **Shared tab, foldered in A, loose in B** → naturally correct: folder is on the link, never in the body.
- **Two members disagree on a colour** (left by an older write) → the first member's in bar order wins; the next colour change writes one value on every member.

## Cross-references

- [Per-tab storage](per-tab-storage.md): per-tab storage; folder is link metadata, not body content.
- [Tab ↔ design many-to-many](tab-site-many-to-many.md): the `site_tabs` link table folder now extends.
