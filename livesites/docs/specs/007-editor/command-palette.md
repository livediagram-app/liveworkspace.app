# Command palette (⌘K)

Make every editor action reachable by typing its name. This is **not a new
surface**: the global Search panel ([Canvas and palette](../008-canvas/canvas-and-palette.md) "Search panel") already has a
grouped, keyboard-navigable results list with an **Actions** group backed by
the command registry (`lib/editor-commands.ts`). This spec promotes that
Actions group into a full command palette by (a) binding the conventional
**Cmd/Ctrl+K** shortcut alongside the existing Cmd/Ctrl+., and (b) widening
the registry from selection/design verbs to the whole app surface.

## Shortcut

- **Cmd/Ctrl+K opens the Search panel**, identically to Cmd/Ctrl+. (both
  stay; `K` is the convention users arrive with, `.` is grandfathered).
  Works in zen mode and read-only views, like the existing binding.
- **The Explorer page binds the same two chords** to its own Search panel (`useSearchShortcut` in
  `@liveworkspace/explorer`), standing aside while the person is typing in a field and while a dialog
  is open, as the editor's chords do.

## Registry expansion

New commands join `buildEditorCommands`, each mapping 1:1 to an existing
editor handler (the non-negotiable rule of that registry: no behaviour
forks, no drifted telemetry):

- **History:** Undo, Redo: offered only when `canUndo` / `canRedo`.
- **View:** Toggle zen mode, Fit to screen.
- **Cleanup:** Auto Layout (one per style), Auto-align: their only home since the tab menu's
  Cleanup category was removed ([Layout cleanup](../008-canvas/layout-cleanup.md)); Renumber Steps, while the tab
  holds a step number ([The step number](../009-elements/step-number.md)).
- **Dialogs:** Export…, Import…, Settings, Keyboard shortcuts (opens
  Settings on its Keyboard category, [User preferences](user-preferences.md)), Browse templates.

## Read-only visitors

For read-only views the registry returns
the **view-safe subset** (zen mode, fit to screen, export, Collaborators, and
the canvas tool switches that do not write to the design); mutating
commands and the Format painter tool stay editor-only. `CommandContext` carries `isReadOnly` so the gating lives
in the pure builder where it's unit-tested.

## Locked tabs

The palette offers only what would do something. On a **locked tab** (`tabLocked`) the element
verbs, layout cleanup and the Format tool are withheld, since the tab refuses every element edit;
the design, tab and view commands stay.

## On a site tab

A site tab has no canvas elements, so the commands that act on them are not offered there: the canvas tool switches
(Select, Hand, Eraser, Format Painter, Laser Pointer, Spotlight, Inspect), the selection's element verbs, Auto Layout,
Auto-align, Renumber Steps, Show Flow View, the fork's Open Theme and Open Canvas Options, and the search's **Add to
canvas** group (the Palette's tiles, icons and stickers, `EditorSearchPanel`). In their place come
the site editor's own commands (`lib/editor-commands-site.ts`), each the action its button runs
([Site editor](../004-interface-design/site-editor.md)):

- **Every role:** **Open Pages** (on a phone, the site map sheet; on a desktop it expands a collapsed sidebar and
  focuses the current page's row); **Go to &lt;Page&gt;** for each other page (it shows in the frame, as a press on
  its row in the Pages sidebar does); **Show Desktop**, **Show Tablet** and **Show Phone** for the breakpoints not
  shown (the toolbar's switch, keys 1, 2 and 3); **Collapse Pages** or **Expand Pages** (not on a phone);
  **Preview Dark** / **Preview Light** while the theme's Dark Mode for Visitors is not Always (not on a phone, as
  the toolbar).
- **Editors:** with a page's section selected (not the header or footer), **Move Section Up**, **Move Section
  Down**, **Duplicate Section** and **Delete Section**; **Add Section** (the category bar's flyout of the selected
  section's kind, else Hero's, opened as from the keyboard); **Add Page**; **Style** (the bottom-right
  Style button's panel); **Remix the Look** (on a phone); **Shuffle the Look** (not on a phone); **Publish…** where
  the Publish pill shows (an Editor, a site saved to the cloud).
- Zen, Fit to Screen (the site's Fit), Export… (the site's export), Collaborators, Undo, Redo, the design commands,
  Share, Import…, Settings and Keyboard Shortcuts stay as on every tab. The tab commands (New Tab, Duplicate Tab,
  Rename Tab, Lock Tab, Split Right, Next Tab and Previous Tab, Add a Tab from a Template) are not offered: a site
  has one tab ([Site editor](../004-interface-design/site-editor.md) "One site, one tab").

## Unchanged on purpose

- Commands still match only on a **non-empty query**: an empty palette lists
  navigation results, not a catalogue whose first entry Enter would blindly
  run (some commands are destructive).
- Ordering: command results stay after navigation groups, so picking a tab
  or element by name keeps the default Enter.
- Telemetry: opening the panel and running commands keep their existing
  events; the underlying handlers own their own tracking, so no new events.
