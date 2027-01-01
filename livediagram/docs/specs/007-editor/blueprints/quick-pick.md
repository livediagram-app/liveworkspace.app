# Quick Pick

Derived from [Toolbar layout](../toolbar-layout.md) "Quick Pick" (Work Tracker 1923; Remove From Quick Pick, Work
Tracker 1986; folding into More, Work Tracker 2181). The spec decides what Quick Pick
is; this records how it is built.

## Domain and naming

- **Quick Pick**: the five slots on the category bar after the selection mode. One name in code, copy and telemetry
  (`QuickPick`, `quick-pick`, aria-label "Quick Pick"); never "recents bar" or "favourites".
- **Pick**: a tile Quick Pick shows. A pick is a `PaletteTileDef` from the mode's palette, rendered by `PaletteTile`.
- **Recents**: the tile ids this person used last in a mode, newest first (`readQuickPicks(mode)`).
- **Starters**: a mode's fallback ids (`QUICK_PICK_STARTERS`), shown after the recents to fill the five.
- **Offered**: the tiles the mode's palette offers that Quick Pick may hold (`quickPickable`).
- **Hand**: the tile being used but not yet landed (`useQuickPickHand`).
- **Use**: a tile in hand whose element lands; it puts the tile first in the recents and clears it from the removed.
- **Removed**: the tile ids this person took out of a mode's Quick Pick (`readRemovedPicks(mode)`), kept out of the
  slots until used again. **Remove From Quick Pick** is the one verb that adds to it.

## Behaviour and state

- `QuickPickMode = 'diagram' | 'workshop'`; `isQuickPickMode` guards the editor mode. Quick Pick shows only where
  `ToolbarPalette`'s `categoryBar` is true (a bar mode, not an event-storming board, not a Participant).
- Picks: `quickPickIds(recents, starters, offered, removed)` walks recents, then starters, then the rest of `offered`
  in its order (only reached once a removal leaves the first two short), keeps ids in `offered` and not in `removed`,
  skips duplicates, stops at `QUICK_PICK_SLOTS` (5). Ids map back to their tiles in the offered list.
- Removal: `forgetPick(recents, id)` drops `id` from the recents; `removePick(mode, id)` writes the recents without it
  and adds it to the removed (newest first, capped at `QUICK_PICK_REMOVED_MAX`, 50), then tells every subscriber.
  `notePick(mode, id)` takes `id` out of the removed as it puts it first, so a use brings it straight back.
- Recording: `rememberPick(list, id)` puts `id` first, removes its earlier place, and caps at 5 (so the one used
  longest ago drops only when a new id arrives into a full list). `notePick(mode, id)` is a no-op when `id` is already
  first.
- The hand (`Hand` ref, never read during render): `noteTile(def)` from every `tileHandler` press (not a put-down, not
  an `open` tile) sets `held`, cleared after `SETTLE_MS` (100ms) unless something is armed or a drag is on;
  `noteDrag(e)` on the palette root's `dragstart` reads the tile from the drag's payload (`tileForDrag`) and sets
  `dragging`; `endDrag()` on `dragend` clears `dragging` after `SETTLE_MS` and drops `held` if nothing is armed.
- `useQuickPick` effect per render: `rose` is the tab's element count above last render's. It stores `armed` and
  `tiles` on the hand; when `pendingDraw` names another tile than `held` (armed by its key or from Search,
  `tileForPending`), that tile is held. If `rose` and `held` is offered, `notePick(mode, held.id)`. With nothing armed
  and no drag, `held` clears.
- A press put down again: `tileHandler`'s cancel path runs before `noteTile`, and `pendingDraw` returns to null with no
  rise, so the held tile clears and nothing is recorded.

- Folding (Work Tracker 2181): `splitPicks(picks, shown, pendingDraw)` parts the picks into what the strip shows and
  what More lists. `shown` null shows all. Otherwise the first `shown`, except that an armed pick (`tileActive`) past
  them takes the last shown place; with `shown` 0 nothing shows. What folds keeps the picks' order.
- How many show: `useBarFolds(cardRef, { enabled, categoriesKey, scale })` returns `{ shown, quick }` (categories and
  picks; null is all). It measures once, with everything drawn bare: each category button's end, the first one's start,
  each `data-category-bar-quick` slot's end, and what trails the last button. `barFold` answers the categories from
  `stripRoomBesideMenu`; only at 0 categories does `quickFold` answer the picks, from that room plus
  `menuNameRoom(menu)`, the width the mode switch's name gives back.

## Interfaces and contracts

- `CategoryBarButtons.moreTools?: readonly MoreTool[]` (`id`, `label`, `icon`, `shortcut`, `active`, `onChoose`): listed
  first in More, which shows whenever there is one. `quickMoreTools` builds them from the folded picks with
  `tileHandler`.

- `lib/quick-pick.ts`: `QUICK_PICK_SLOTS`, `QUICK_PICK_REMOVED_MAX`, `QUICK_PICK_STARTERS`, `isQuickPickMode`,
  `rememberPick`, `forgetPick`, `quickPickIds`, `quickPickKey`, `quickPickRemovedKey`, `readQuickPicks`,
  `readRemovedPicks`, `notePick`, `removePick`, `resetQuickPicks` (tests), `useQuickPicks(mode)` and
  `useRemovedPicks(mode)` (`useSyncExternalStore`).
- `components/palette/QuickPickMenu.tsx`: `QuickPickMenu({ at, name, onRemove, onClose })`, the workbench
  `ContextMenu` (a bottom sheet on a phone) labelled "Quick Pick menu", a `MenuHeader` with the pick's name and one
  plain `MenuActionRow`, **Remove From Quick Pick**.
- `QuickPick` takes `onRemove(def)`, which `ToolbarPalette` binds to `removePick(mode, def.id)`; each pick sits in a
  `PickHold` span carrying its `contextmenu`, `useLongPress` and Shift+F10 / Menu-key handlers. `useQuickPick` reads
  `useRemovedPicks(mode)` beside the recents and passes them to `quickPickIds`.
- The pick's hover card stays shut while its menu is open, and on a pick a touch has pressed until a mouse or pen
  comes over it again (a long press there is the menu, never the card): `PickHold` hands the tile `hintOff`, which
  `PaletteIconButton` passes to `HoverCard` `disabled`.
- `components/palette/quick-pick-use.ts`: `quickPickable(categories, hasImage)`, `tileForPending(tiles, pending)`,
  `tileForDrag(tiles, dataTransfer)`; a `dataTransfer` without `getData` carries no tile.
- `components/palette/palette-tile-drag.ts`: `tileDragPayload(action)` names the `{mime, value}` a tile's drag carries
  (the one source for `tileDragStart` and `tileForDrag`).
- `PaletteTileActions.noteTile?(def)`, fed from `usePaletteCatalogue`'s `onTileChosen`.
- `CategoryBarButtons.leading?: ReactNode` (`@liveworkspace/workbench`): rendered first inside the bar's
  `role="toolbar"` row, so it swipes with the bar on a phone.

## Data and persistence

- `localStorage` keys `palette:quick-pick:diagram` and `palette:quick-pick:workshop`, each a JSON array of at most 5
  tile id strings, and beside each `palette:quick-pick:<mode>:removed`, a JSON array of at most 50 removed tile ids. Classification: per-browser UI preference, not personal data beyond which palette tiles were used;
  never in the document, never sent anywhere.
- Read once per mode into a module cache; a `storage` event for the key re-reads it (another tab). No migration: an
  unknown or retired id is simply not offered and is skipped.

## Errors and edge cases

- Storage refused (read or write throws) or garbled (not JSON, not an array, non-string members): read as `[]` or as
  the string members; a refused write keeps the use in the page's cache. No toast: the starters are a complete state.
- An id the mode does not offer (another mode's tile, a removed tile, BPMN in Workshop): skipped, the next fills in.
- A mode offering fewer than 5 of everything: fewer slots.
- Every recent and starter removed: the slots fill from the rest of the offered tiles in palette order, so the bar
  keeps its width. A removed starter stays out until used; a removed id the palette no longer offers is inert.
- Removing the pick that is armed leaves it armed: the tool in hand is not taken away, and its landing counts as a use
  (it comes back first).
- A collaborator's element landing while a tile is armed counts as a use (accepted: the armed tile is the person's
  intent and the next press of theirs lands its own).
- An element placed by a gesture with no tile (paste, duplicate, AI): nothing in hand, nothing recorded.

## Security and trust

- Local only; ids are validated as strings and matched against the offered tiles, so a tampered key can only show a
  tile the palette already offers. No role change: a Participant has no category bar, a Viewer no palette.

## Performance and limits

- At most 5 ids per mode; `quickPickIds` is O(recents + starters) set lookups. `quickPickable` is memoised on the
  palette's tabs. The effect does constant work per render; no timers beyond the 100ms settle.

## Presentation and UX

- Slot: `PaletteTile` `compact quickPick` (the strip tile: 36px, `w-[36px]` so the phone top row's `[&_.w-9]:w-11` passes
  it by and `phone:w-8` keeps it 32px wide; the key at `bottom-[3px] right-1`, hidden on touch), keyed
  by index so slots never move; inside, a span keyed by the tile id with `animate-fade-in motion-reduce:animate-none`
  (150ms) so a changed occupant fades in place.
- Tray (Work Tracker 2072): the group itself is `rounded-lg bg-brand-50/60 ring-1 ring-inset ring-brand-100
dark:bg-brand-500/[0.08] dark:ring-brand-500/20` (`QUICK_PICK_TRAY`), against the Selection Mode button's `bg-brand-50`
  / `brand-500/15` and an armed tile's `bg-brand-100` / `brand-500/20` with a `brand-300` ring. The ring is inset, so a
  phone's swiping rail never clips it and the tray adds no size. It stands 4px off its neighbours (`ml-0.5 mr-1`, the
  left margin dropped on a phone) in place of a `Divider`. No picks, no group, no tray.
- On the tray a tile (`quickPick`) is `rounded-lg`, hovers `brand-100/60` (dark `brand-500/15`), and draws its key in
  `slate-600` (dark `slate-400`).
- No empty state: the starters always fill the slots.

## Accessibility

- `role="group"` `aria-label="Quick Pick"`, inside the bar's `role="toolbar"`. Each pick keeps its tile's name, hover
  card and `aria-pressed` when armed.
- Folded, a pick is a `menuitem` in More named for its element, its key in `aria-keyshortcuts` and drawn at the row's
  end (not on a touch screen). More is lit while a folded pick is armed.
- Keyboard: Left and Right move among picks (Left from the first wraps to the last); Right from the last focuses the
  first `[data-category-bar-button]`. Reduced motion drops the fade.

## Web Experience

- No layout shift: the slot count only changes when the offered set or the strip's room does, never with use; fonts and icons are the
  palette's own, already loaded.

## Observability

- `track('UI', 'Used', 'QuickPick')` on a press inside Quick Pick (capture phase), or on a folded pick in More. The site explains it
  (`UI|Used|QuickPick`) and charts it in Palette Use.
- `track('UI', 'Removed', 'QuickPick')` when Remove From Quick Pick is chosen; explained and charted beside it.

## Testing

- `lib/quick-pick.test.ts`: starters, recents ahead, no duplicates, 5 cap, least recent dropped, already-present moves
  without dropping, offered filter, per-mode keys, reload, garbled and refused storage, subscribers and storage events.
- `components/palette/quick-pick-use.test.ts`: offered tiles, armed and dragged tiles found.
- `lib/quick-pick.test.ts` (removal): removed recents and starters leave the slots, the offered fill, the removed
  persist across a reload, a use brings one back first, the cap.
- `components/palette/QuickPick.test.tsx` ("Remove From Quick Pick"): right-click opens the menu named for the pick, Remove takes it out at
  once, the long press opens the same menu and its lift presses nothing, Shift+F10 opens it, a right-click elsewhere on
  the strip opens nothing, a use brings it back.
- `components/palette/QuickPick.test.tsx`: placement after the selection mode and before the first category, keys,
  both modes' starters, no Quick Pick without a bar, press and drag place as the tile, use counted on landing not on
  press, put-down counts nothing, key-armed use, refresh without drop, cap and order, drag landing and drag let go,
  per-mode recents, keyboard walk.
- `quick-pick-fold.test.tsx` (the split, the armed pick, More's rows), `useBarFold.test.tsx` and
  `split-strip-place.test.tsx` in workbench (how many show, both ways), `e2e/split-toolbar.spec.ts` (nothing overlaps at
  the narrowest divider).
- `tile-handler.test.ts`, `palette-tile-drag.test.ts`: `noteTile` and `tileDragPayload`.

## Constants and configuration

- `QUICK_PICK_SLOTS = 5` (owner: "up to 5"); `QUICK_PICK_REMOVED_MAX = 50` (bounds the key; more than every tile a
  mode offers in its first categories, safe 20 to 500); `SETTLE_MS = 100` (outlasts one render, short against any human
  gesture; safe 50 to 500); fade 150ms is the shared `animate-fade-in` micro motion.
