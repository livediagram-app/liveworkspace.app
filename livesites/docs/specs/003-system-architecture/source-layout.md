# Source layout: group `apps/live` components + hooks by domain

Status: **done**. Both `apps/live/hooks/` and `apps/live/components/` have
been reorganised into the buckets below.

## Taxonomy

Group by domain, not by type. Target subdirectories (indicative, not
exhaustive; each file lands in the bucket that owns its concern):

`apps/live/components/`

- `canvas/`: `Canvas*`, overlays, marquee.
- `dialogs/`: modal surfaces (`Dialog`, `ConfirmDialog`, `ShareDialog`,
  `ExportTabDialog`, `SettingsDialog`).
- `panels/`: side/floating panels (`CollaboratePanel`,
  `GalleryPane`, Explorer surfaces).
- `palette/`: the toolbar strip's tiles and the concept rows editor.
- `chrome/`: header, toolbars, docks, tab bar.
- `toast/`: the toast stack, card, queue, timer and floor ([Toasts](../004-interface-design/toasts.md)); `useToast` stays in `hooks/ui/`.
- `primitives/`: local leaves (`PortalMenu`, chart leaves) not
  promoted to `@livesites/ui` or `@liveworkspace/ui` (which holds `Portal`).

`apps/live/hooks/`

- `canvas/`: marquee, pan and zoom, keyboard shortcuts.
- `persistence/`: folders, teams, capabilities, share links.
- `ui/`: confirm, toast, panel layout, escape/click-outside.
- `collab/`: room connection, presence.

Rules:

- Import via the `@/components/<domain>/X` / `@/hooks/<domain>/X` path; no
  per-directory barrels (keeps tree-shaking + matches today's direct-path
  imports).
- A file belongs to the domain of its concern, not the screen that happens
  to render it first.
- Cross-app primitives keep migrating to `@livesites/ui` (see review #4/#5:
  `Button`, `TextInput`); domain folders are for app-local code.

## `apps/live/app/site/[id]/editor-state/`

The editor's state, one slice per concern (`use<Concern>.ts`), composed in a fixed order by `app/site/[id]/useEditorState.ts`,
and `editor-view.ts`, the view-model built from them ([architecture](../../development/architecture.md#editor-state)).
Slice names come from the vocabulary every product's editor shares (`useEditorSite`, `useEditorSelection`,
`useEditorTools`, `useEditorViewport`, `useEditorCollaboration`, `useEditorPersistence`, `useEditorComments`,
`useEditorUndoState`, ...); a product-only concern is `useEditor<Name>` (`useEditorComponents`).
