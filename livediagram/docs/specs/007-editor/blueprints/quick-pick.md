# Quick Pick

Derived from [Toolbar layout](../toolbar-layout.md) "Quick Pick" (Work Tracker 1923). The spec decides what Quick Pick
is; this records how it is built.

## Domain and naming

- **Quick Pick**: the five slots on the category bar after the selection mode. One name in code, copy and telemetry
  (`QuickPick`, `quick-pick`, aria-label "Quick Pick"); never "recents bar" or "favourites".
- **Pick**: a tile Quick Pick shows. A pick is a `PaletteTileDef` from the mode's palette, rendered by `PaletteTile`.
- **Recents**: the tile ids this person used last in a mode, newest first (`readQuickPicks(mode)`).
- **Starters**: a mode's fallback ids (`QUICK_PICK_STARTERS`), shown after the recents to fill the five.
- **Offered**: the tiles the mode's palette offers that Quick Pick may hold (`quickPickable`).
- **Hand**: the tile being used but not yet landed (`useQuickPickHand`).
- **Use**: a tile in hand whose element lands; the only thing that changes the recents.

## Behaviour and state

- `QuickPickMode = 'diagram' | 'workshop'`; `isQuickPickMode` guards the editor mode. Quick Pick shows only where
  `ToolbarPalette`'s `categoryBar` is true (a bar mode, not an event-storming board, not a Participant).
- Picks: `quickPickIds(recents, starters, offered)` walks recents then starters, keeps ids in `offered`, skips
  duplicates, stops at `QUICK_PICK_SLOTS` (5). Ids map back to their tiles in the offered list.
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

## Interfaces and contracts

- `lib/quick-pick.ts`: `QUICK_PICK_SLOTS`, `QUICK_PICK_STARTERS`, `isQuickPickMode`, `rememberPick`, `quickPickIds`,
  `quickPickKey`, `readQuickPicks`, `notePick`, `resetQuickPicks` (tests), `useQuickPicks(mode)`
  (`useSyncExternalStore`).
- `components/palette/quick-pick-use.ts`: `quickPickable(categories, hasImage)`, `tileForPending(tiles, pending)`,
  `tileForDrag(tiles, dataTransfer)`; a `dataTransfer` without `getData` carries no tile.
- `components/palette/palette-tile-drag.ts`: `tileDragPayload(action)` names the `{mime, value}` a tile's drag carries
  (the one source for `tileDragStart` and `tileForDrag`).
- `PaletteTileActions.noteTile?(def)`, fed from `usePaletteCatalogue`'s `onTileChosen`.
- `CategoryBarButtons.leading?: ReactNode` (`@liveworkspace/workbench`): rendered first inside the bar's
  `role="toolbar"` row, so it swipes with the bar on a phone.

## Data and persistence

- `localStorage` keys `palette:quick-pick:diagram` and `palette:quick-pick:workshop`, each a JSON array of at most 5
  tile id strings. Classification: per-browser UI preference, not personal data beyond which palette tiles were used;
  never in the document, never sent anywhere.
- Read once per mode into a module cache; a `storage` event for the key re-reads it (another tab). No migration: an
  unknown or retired id is simply not offered and is skipped.

## Errors and edge cases

- Storage refused (read or write throws) or garbled (not JSON, not an array, non-string members): read as `[]` or as
  the string members; a refused write keeps the use in the page's cache. No toast: the starters are a complete state.
- An id the mode does not offer (another mode's tile, a removed tile, BPMN in Workshop): skipped, the next fills in.
- A mode offering fewer than 5 of everything: fewer slots.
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
  (150ms) so a changed occupant fades in place. A `Divider` follows the group.
- No empty state: the starters always fill the slots.

## Accessibility

- `role="group"` `aria-label="Quick Pick"`, inside the bar's `role="toolbar"`. Each pick keeps its tile's name, hover
  card and `aria-pressed` when armed.
- Keyboard: Left and Right move among picks (Left from the first wraps to the last); Right from the last focuses the
  first `[data-category-bar-button]`. Reduced motion drops the fade.

## Web Experience

- No layout shift: the slot count only changes when the offered set does, never with use; fonts and icons are the
  palette's own, already loaded.

## Observability

- `track('UI', 'Used', 'QuickPick')` on a press inside Quick Pick (capture phase). The site explains it
  (`UI|Used|QuickPick`) and charts it in Palette Use.

## Testing

- `lib/quick-pick.test.ts`: starters, recents ahead, no duplicates, 5 cap, least recent dropped, already-present moves
  without dropping, offered filter, per-mode keys, reload, garbled and refused storage, subscribers and storage events.
- `components/palette/quick-pick-use.test.ts`: offered tiles, armed and dragged tiles found.
- `components/palette/QuickPick.test.tsx`: placement after the selection mode and before the first category, keys,
  both modes' starters, no Quick Pick without a bar, press and drag place as the tile, use counted on landing not on
  press, put-down counts nothing, key-armed use, refresh without drop, cap and order, drag landing and drag let go,
  per-mode recents, keyboard walk.
- `tile-handler.test.ts`, `palette-tile-drag.test.ts`: `noteTile` and `tileDragPayload`.

## Constants and configuration

- `QUICK_PICK_SLOTS = 5` (owner: "up to 5"); `SETTLE_MS = 100` (outlasts one render, short against any human
  gesture; safe 50 to 500); fade 150ms is the shared `animate-fade-in` micro motion.
