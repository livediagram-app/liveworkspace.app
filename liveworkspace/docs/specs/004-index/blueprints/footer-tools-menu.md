# The footer's Tools menu: blueprint

Derived from [footer-tools-menu.md](../footer-tools-menu.md). The spec decides; this file only adds engineering
precision. Paths are relative to the repository root.

| File                                                                        | Role                                                                                           |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `packages/workbench/src/components/chrome/ChromeToolsMenu.tsx`              | `ChromeToolsMenu` (the button and its menu), `ChromeToolsItem`, `toolsDescription`             |
| `packages/snapshots/src/ui/history-snapshots.tsx`                           | `useHistorySnapshotsHost()`: Snapshots for History (FM9), null without a door                  |
| `packages/workbench/src/components/chrome/useItemToolsRows.tsx`             | the History row, History's modes (FM9)                                                         |
| `liveplanner/apps/editor/components/automations/automations-tools-item.tsx` | `useAutomationsToolsItem()`: the Automations row, null without a door                          |
| `livedocuments/apps/editor/components/versions/history-tools-item.tsx`      | `useVersionHistoryInTools(onOpen)`: Version History offered to History                         |
| `packages/walkthrough/src/ui/WalkthroughsTools.tsx`                         | `WalkthroughsTools({ menu })`: the Walkthroughs row (door key `walkthroughs`) and its view     |
| `packages/workbench/src/components/chrome/ToolsView.tsx`                    | `ToolsHeader` (the band, list or tool, FM6), `ToolsView`: a tool's view (slot, waiting, focus) |
| `packages/workbench/src/components/chrome/tools-door.ts`                    | `usePublishToolsItems`, `requestToolsView(id)`, `usePublishItemVersions`                       |
| `packages/ui/src/dialog/dialog-slot.ts`                                     | the slot a tool's dialog renders into, in place of a modal                                     |
| `packages/workbench/src/components/chrome/ChromeSettingsButton.tsx`         | `ChromeSettingsButton`: Settings, an icon alone with its hover card (FM12)                     |
| `packages/workbench/src/components/chrome/tool-pins.ts`                     | the `pinnedTools` value: `readPinnedTools`, `pinnedToolIds`, `setToolPinned` (FM13)            |
| `packages/workbench/src/components/chrome/pinned-tools-host.ts`             | `usePublishPinnedTools` (an editor's value and writer), `useToolPins(offered)` (FM13)          |
| `packages/workbench/src/components/chrome/tools-bar-store.ts`               | the tools offered, the mode whose pins show, what Tools has open (FM13)                        |
| `packages/workbench/src/components/chrome/ToolPin.tsx`                      | `ToolPinButton` (the chip on an icon), `ToolPinLine` (the line above the icons) (FM13)         |
| `packages/workbench/src/components/chrome/PinnedToolsStrip.tsx`             | `PinnedToolsStrip({ zen, dataTourId })`: the pinned bar, its menu and its +N (FM13)            |
| `packages/workbench/src/components/chrome/cluster-tools.tsx`                | `CORNER_ORDER`, `clusterToolItem`, `usePublishClusterTools`, `ClusterToolButton` (FM14)        |
| `packages/workbench/src/components/chrome/running-tools.ts`                 | `usePublishRunningTools`, `useRunningToolIds`, `useTimerRunning`, `TIME_UP_HOLD_MS` (FM15)     |
| `<product>/apps/<editor>/components/chrome/ChromeControls.tsx`              | builds the rows in the spec's order and draws `ChromeToolsMenu` right of Learn                 |

FM1. `ChromeToolsItem = { id, group, label, shortLabel?, description, icon, onSelect(anchor), inPlace?, view?, count?,
aside?, attention?, attentionLabel? }`. `count: ToolCount = { value, one, many, cap?, tone? }` is the tool's count
(FM4a); `aside` any other mark (Subscribe to Calendar's Pro mark), drawn only with no count showing. `shortLabel`: the name under its icon where `label` will not fit there (else `label`
less a closing `…`). `inPlace: true`: `onSelect` opens a dialog, which renders inside Tools (FM6). `view(ctx)`: the
tool's own view, drawn inside Tools (`ctx = { back, close, sheet }`). Neither: a press closes Tools, then calls
`onSelect` (Search; History where it holds only Version History, FM9).
`ChromeToolsMenu` takes `items` (nulls dropped) and `labelled`, and renders nothing with no items.

`group` is one of `TOOL_GROUPS` (`find`, `automate`, `collaborate`, `versions`, in that order). Every item is in
one grid (`data-tools-grid`, `role="group"` named "Tools"), in group order, no headings and no dock; each icon carries its `data-tools-group`.

FM2. The trigger: `CHROME_BTN` (+ `CHROME_BTN_LABELLED`), `ToolsGlyph`, label "Tools", `aria-label` "Tools" (with
", <attentionLabel>" for each item in attention), `aria-haspopup="dialog"`, `aria-expanded`, `data-tools-button`, no
HoverCard. An item in attention adds a dot (`data-tools-attention="amber" | "brand"`), amber when any item's is.

FM3. The popover: `AnchoredPopover` (`pointer`, `align="end"`, name "Tools", 480px), holding `HeroDialogHeader`
(`toolsHeroArt` from `@liveworkspace/ui/dialog-hero-art/tools`, its close) and the home screen under
`HERO_TOKEN_STYLE`. Each icon is a button (`data-tools-item={id}`, `aria-label` its `label`) in a `HoverCard` (title
`label`, description `description`): a 52 px `bg-brand-700 dark:bg-brand-600` square, the item's `icon` white at 24 px, its `aside` on
the top right corner, its short name under it (its `badges` are not drawn: its gate or view says them). A press on an `inPlace` or `view`
icon opens its view (FM6), any other closes the popover, then calls `onSelect(toolsButton)`. Keys: left and right one
icon, up and down `TOOLS_COLUMNS` (3), Home and End to the ends. The list sets no
height of its own; a tool's view takes `TOOLS_HEIGHT_PX` (FM6).

FM4a. `ToolCountBadge({ count, id? })` (ChromeToolsMenu.tsx, Work Tracker 1675) is the one count badge: a `CountBadge`
`size="md"`, `tone` `brand` (or `amber`), `role="img"`, `data-tools-count`, its text `toolCountText(count)` and its
`aria-label` `toolCountLabel(count)`. `toolCountText`: null for a value of 0 or less (no badge, and no corner wrapper),
`"<cap>+"` once `value >= cap`, `"99+"` past `TOOL_COUNT_MAX` (99), else the figure. `toolCountLabel`: that text and
`one` for exactly 1, else `many` ("1 rule", "12 rules", "20+ meetings"). The icon draws it in the corner wrapper
(`data-tools-aside`, `absolute -right-2 -top-2`, ringed white, slate-900 in dark) and adds its id to the button's
`aria-describedby`, after the line, so the count is read with the icon. Each tool memoises its row on the count's value
(and tone), so a count changing republishes one row and nothing else.

FM4. Automations (`useAutomationsToolsItem`): `count = { value: rules.length, one: 'rule', many: 'rules', tone:
'amber' when any rule is paused }`, every rule set up, on or off; a paused rule also sets `attention: 'amber'` with
`attentionLabel` "a rule is paused".

FM5. The Walkthroughs row: `id: 'walkthroughs'`, `group: 'collaborate'`, published with `usePublishToolsItems('walkthroughs',
rows)` only while `menu.available`; its `count` is the list's length (`walkthrough`, `walkthroughs`), never in
attention.

FM5a. Meetings (`ItemCallHost`): `count = { value: read.meetings.length, one: 'meeting', many: 'meetings', cap:
ITEM_CALLS_READ_MAX }` from `useItemCalls()`, the store the Call button's read already fills (no read of its own; none
until it lands). livediagram's Slide Deck (`useCanvasToolPanels`): `count = { value: slideDeck.deck.slides.length,
one: 'slide', many: 'slides' }`, its row memoised on `deckOffered` and that length. Its `view` draws `WalkthroughsPanel` (`bare`, no heading of its own) inside Tools; playing or recording closes Tools.
The rows array is memoised on `available`, `canRecord` and the count, so a recording's ticks never republish it: the
view reads the latest menu from a small store the row keeps (`useLatest`), not from the closure.

FM6. The drill-in. `ChromeToolsMenu` holds `view: id | null` and draws `ToolsHeader` (ToolsView.tsx) over every view:
`HeroDialogHeader` with `toolsHeroArt` throughout. On the list it is titled "Tools" with Tools' line and its title mark;
with a view it is titled the tool's `label`, its line the tool's `description`, and `onBack` set, so the mark's place
holds the header's back button (`data-dialog-hero-back`, `aria-label` and tooltip "Back to Tools"), the one Tab Style's
modal uses. No breadcrumb row. With a view, the body is `ToolsView`, then the tool. The popover's name reads
"Tools, <label>"; a polite live region (`data-tools-live`) says "<label>" on the way in and "Tools" on the way out.
Focus goes to the header's back button unless the tool took it; going back focuses `[data-tools-item={id}]`.
Off a phone, `AnchoredPopover` sets `--anchored-room` on its panel (the room inside it, its `maxHeight` less its
border), and Tools' floor (`TOOLS_HEIGHT_PX`) and a `ToolsView`'s height are each capped by it (`toolsRoomCap`), so on a short
window the view shrinks to the room and its own scroller takes the overflow, its foot in view. That scroller
(`data-tools-view-scroller`) is `relative`, the containing block of a tool's absolutely placed parts (`sr-only` words),
so none hangs off the popover's own scroll area and gives Tools a second scrollbar (Work Tracker 1976).

- **A level inside a tool** (Work Tracker 1670). `view(ctx)` is handed `ctx.nest(step | null)`: a tool that opens a
  level of its own (Meetings' meeting) sets `{ label, back }` while it shows and `null` as it leaves. While a step is
  set the header's back button calls `step.back` and is named "Back to <tool label>", and Escape calls it too; Tools
  clears the step whenever its view changes or closes.
- **Dialogs in place.** An `inPlace` press opens the dialog slot (`openDialogSlot()`, `@liveworkspace/ui`) before
  `onSelect`. The first `Dialog` that opens after it while it is unclaimed (it records the slot's `seq` the render it
  opens) claims it and renders into the slot's node (a portal), not as a modal: no backdrop, focus trap, Escape
  listener or phone sheet of its own, its `className` and `size` dropped. Inside it, `useDialogInline()` is true, so
  `DialogHeader` and `HeroDialogHeader` draw their title `sr-only` and their line and actions in a slim row, and
  `DialogCloseButton` draws nothing. Dialogs opened inside it are modals as ever (the context resets). The claim
  publishes `{ size, close(), escape() }`: the header's back button and Escape go through the dialog's own dismissal (`beforeClose`,
  `closeOnEscape`, then its `onClose`), and the dialog closing itself releases the slot, which returns Tools to the list.
- **Width.** `TOOLS_WIDTH_PX` (480), or the claimed dialog's own width (`lg` 544, `xl` 576, `2xl` 640, `3xl` 760), or a
  `view` row's `wide` (760). A `3xl` dialog's slot is `h-[min(44rem,calc(100dvh-6rem))]`.
- **Layers.** While a view shows, the popover sits at `--z-modal` (`AnchoredPopover`/`PopoverOrSheet` `layer="modal"`),
  so a dialog the tool opens (also `--z-modal`, later in the page) and its menus (`--z-popover`) draw over it; a press in
  `[data-dialog-backdrop]`, `[data-anchored-popover]`, `[role="menu"]` or `[role="listbox"]` is not outside it
  (`keepOpenWithin`). Escape yields to an open modal dialog (`passEscape`: a `[data-dialog-panel]` in the page).
- **Waiting.** Until a dialog claims the slot, `LoadingSweep`; with nothing after 10s, back to the list.
- **Reveal** (Work Tracker 1959). `useToolReveal(open, viewKey, popoverNode)` (`useToolReveal.ts`): set as it renders
  when `open` turns on with a view already set (a pinned button, `requestToolsView`), `held` keeps `PopoverOrSheet`
  `hidden` while `toolViewLoading(popover)` (a `[data-tools-view] [aria-busy="true"]` or an empty
  `[data-tools-view] [data-tool-view-slot]`), watched by a `MutationObserver`, released at once when nothing loads and
  at most after `TOOL_REVEAL_MAX_MS` (600). Released after a hold, focus goes to `[data-dialog-hero-back]` unless the
  view already holds it. Opened on the list, nothing is held. `AnimatedHeightBox` measures in a layout effect and runs
  its `ResizeObserver`'s measure under `flushSync`, so the height it sets is painted in the frame it was measured in.

FM7. `requestToolsView(id)` (tools-door.ts) holds one request for 20s: Tools, once it lists `id`, opens at it as if its
row were pressed. The liveplanner hosts ask it on a sign-in return (`useAskedOpen`) rather than opening a modal.

FM8. Retired (owner, 2026-11-17): Clear Example Content left Tools; the palette's example tray alone offers it.

FM9. History with Snapshots in it (owner, 2026-11-17). `useItemToolsRows({ app, history, signedIn, offline,
snapshots, usePins })`, `usePins` an optional hook the app hands for more pins on the timeline (livediagram's changes,
Work Tracker 1637: each `{ key, at, render, counts: 'event' }`, counted among a day's events, not its snapshots),
`snapshots` being the app's `useHistorySnapshotsHost()` (`{ useExtras, Alone }` or null; blueprint
SN22), and Version History read from `useItemVersions()` (published by livedocuments' `useVersionHistoryInTools`).
`historyMode({ timeline, snapshots, gated, versions })` picks, in order: `timeline` (a history host and not gated),
`snapshots` (a door), `gate` (signed out or Offline), `versions`, else no row. The row: `id: 'item-history'`,
label History, line "Snapshots, and who changed what." with snapshots, else "Who changed what, and when."; `inPlace`
but in `versions` mode; badges only in `gate` mode.

- `timeline`: `ItemHistoryDialog extras={{ top, pins }}`: `top` is the snapshots' take form (and Open Version
  History), `pins` the snapshots (`{ key, at, render(last) }`), merged into the days by `pinHistory` (explorer
  history.ts: by `dateKey(at)`, a day made for a pin alone, a sort only on a day holding a pin). Pins show under All
  only. A day's count reads "N events · M snapshots".
- `snapshots`: `Alone` (`SnapshotsDialog`) with `after`: the account line signed out, Open Version History.
- `gate`: the sign-in or sync gate, with Open Version History under it.
- Open Version History calls `leaveToolsWithDialog()` (dialog-slot.ts) then closes its dialog and opens Version
  History: the slot's `leaving` flag tells Tools to close rather than go back.
- A row's in-place confirm carries `data-keeps-escape`; Tools leaves Escape to it while focus is inside one.

FM10. The item's gate for other tools (owner, 2026-11-17). While `useItemToolsRows` is gated (signed out, or the item in
Offline) it publishes `{ badges, open(tool) }` through `usePublishToolGate` (tools-door.ts). `WalkthroughsTools`
reads `useToolGate()`: with no walkthroughs available and a gate set, it publishes its row badged with `gate.badges`,
`inPlace`, its press `gate.open('walkthroughs')`, which shows the item rows' `SignInDialog` for Walkthroughs. A sync
that passes asks `requestToolsView('walkthroughs')` (FM7), so Tools opens at the real row once it publishes.
`GatedTool` is `'walkthroughs' | 'publish'`: livesites's `GatedPublishPill` calls `gate.open('publish')` on an Offline
site; a sync that passes opens nothing, as the real Publish pill replaces it.

FM11. History's avatars (owner, 2026-11-17). Every entry's disc (`PersonAvatar`, packages/explorer HistoryParts.tsx)
asks the people store for its actor's picture, the reader's own included, so your entries wear your avatar: your
picture, else your initials on the brand. Others keep their picture or initials on their colour; someone unnamed or a
closed account the grey person glyph.

FM12. Settings beside Tools (Work Tracker 1674). `ChromeSettingsButton({ onOpen, label, description, className,
children })` (`packages/workbench/src/components/chrome/ChromeSettingsButton.tsx`): a `<button>` named `label` (the
host's `settingsLabel`), its icon its only content, wrapped in the shared `HoverCard` titled "Settings" with the host's
`settingsDescription`. The card is words alone, so it takes no pointer events (`HintSurface` `passThrough`); Settings'
focus trap hands focus back through `placeFocus`, so the card stays shut on it (Work Tracker 1797). Every editor's `ChromeControls` draws it with the cluster's button class (`CHROME_BTN`, plus
`CHROME_BTN_LABELLED` while Button Labels is on, as the bell takes), so its padding matches its neighbours'. The
Explorer's `ExplorerBottomBar` (liveworkspace/apps/site) keeps its own button inside its `HoverCard`, with no name
beside the icon.

FM13. Pinning a tool (Work Tracker 1839). `ChromeToolsItem` gains `rank?` (its place in its group, lower first, 0
absent), `pinnedByDefault?`, `pinnedButton?({ divided, onPress })` (its own button in the bar: the Timer's clock, the
Vote's dots), `active?` (its own panel open: pressed in the bar) and `keepInZen?`.

- Storage: each editor view calls `usePublishPinnedTools({ pins, read, write, ownerId })` with its live
  `userPreferences.pinnedTools`, its `readUserPreferences`, `writeUserPreferences` and the reader's participant id. A
  write builds `setToolPinned(readPinnedTools(read().pinnedTools), mode, id, pinned, isDefault)` and writes the whole
  preferences through the app's own store, so it merges, caches and saves as any key does. No D1 change: the key rides
  the existing preferences blob. With no editor publishing (the Explorer), `useToolPins` is null and Tools draws no pin.
- `ChromeToolsMenu` publishes what it shows (`usePublishOfferedTools`), wraps each tile and its `ToolPinButton` in a
  `group/tile` cell (the chip is a sibling of the tile's button, so a press on it never opens the tool), draws
  `ToolPinLine` above the grid while pins are offered, and says "<tool> pinned/unpinned" in its live region. It
  publishes `setToolsOpenState({ id, from, close })` while a tool is open, so the bar knows a pinned button's tool is open
  from it.
- `requestToolsView(id, now, from?)`: `from` is the pinned button. Tools hangs from its place in the bar
  (`hangingPlace(from)`: the segment's `[data-pinned-tool]` wrapper, which outlives the button a tool redraws as its
  state changes, such as the Timer's clock as it starts; Work Tracker 1988) while connected, and focus goes back to the
  control inside it on close (`focusControl`, `primitives/anchor-focus.ts`, which `AnchoredPopover` and
  `PopoverOrSheet` use too, so any anchor may be a wrapper). `TOOLS_HOME` (`''`) asks for the list (Choose Pinned Tools…).
- `PinnedToolsStrip` reads the offered tools (Tools' published list, plus the Tools door's items, which stay mounted
  in Zen when the footer is not), `useToolPins` and the mode (`usePublishToolsMode`, livediagram's
  `editorMode`; `all` elsewhere), keeps the pinned ids Tools offers (`pinnedToolsShown`; Zen keeps `keepInZen`), and
  draws one `ClusterStrip`, each segment in a `data-pinned-tool` wrapper carrying `onContextMenu` and `useLongPress`.
  `openPinnedTool`: a `view` or `inPlace` tool goes through `requestToolsView(id, now, button)`; any other calls
  `onSelect(button)`. `pinnedSlots(shown, slots)`: within `PINNED_SLOTS` (4; `PINNED_SLOTS_PHONE` 3 under
  `useIsMobileViewport`, or the cluster's `phoneSlots`, liveplanner 2) every pin shows; past it one fewer, and the
  rest fold into a `+N` segment whose `PortalMenu` lists them.
- The session tools: livediagram's and liveplanner's `SessionClusterStrip.tsx` now export `sessionToolItems(state)` and
  `usePublishSessionTools(state | null)` (door key `session-tools`), each tool `group: 'collaborate'`,
  `pinnedByDefault`, `keepInZen`, its `pinnedButton` the strip's old segment. The cluster draws
  `<PinnedToolsStrip dataTourId="session-tools" />` where the strip was. `useVoteReviewOpener` falls back to the Tools
  button (`[data-tools-button]`) when Vote is not pinned.
- livediagram's Diagram mode (Work Tracker 1843): `sessionStripTools('diagram')` offers the three with `pinned: false`,
  so `sessionToolItems` drops `pinnedByDefault` there; Workshop and an event-storming board keep it. Draw offers none.
- livedesign's Edit with AI (Work Tracker 1843): `model-ai-tools-item.tsx`, id `edit-with-ai`, `group: 'find'`,
  `rank: 1`, `keepOpen`, `pinnedByDefault` (it was the model tab's Ask AI button), published by `ModelAiToolsPublisher`
  on a model tab; its `view` is `ModelAiToolView`.
- livediagram's Find & Replace (Work Tracker 1930): `useFindReplaceTool.tsx`, id `find-replace`, `group: 'find'`,
  `rank: -1`, `keepOpen`, published through the tools door for everyone in the app's chrome (find-only unless an Editor); livediagram's Search row takes `rank: -2`, so
  the Find category reads Search, Find & Replace, Ask AI (rank 0), Edit with AI (rank 1) whatever order the rows were
  published in.
- Tests: `tool-pins.test.ts` (reading, order, defaults, modes, caps), `PinnedToolsStrip.test.tsx` (the chip and line,
  pin and unpin from Tools and from the bar's right-click and long press, order, defaults overridden for good, per mode,
  tools not offered hidden and kept, +N on desktop and phone, Zen, a pinned view tool opening Tools from its button,
  rank), and each app's `SessionClusterStrip.test.tsx`.
- The pin's reveal (Work Tracker 1845): `PIN_REVEAL` shows an unpinned chip under a fine pointer on
  `group-hover/tile` or `group-has-[:focus-visible]/tile`, not `group-focus-within`, so the focus Tools puts on its
  first icon as a mouse opens it shows no pin, and keyboard focus still does. `ToolPin.test.tsx` locks the classes.
- Room (Work Tracker 1845): `pinnedRoom(shown, slots)` is `max(slots, lead + (shown > lead ? 1 : 0))`, `lead` the
  count of leading `pinnedByDefault` tools (the defaults come first, `pinnedToolIds`), so a default pin never folds.
  `useToolPins` orders the defaults by `cornerOrder` (`defaultPinIds`).
- No pins in an app (Work Tracker 1845): `usePublishPinnedTools({ ..., pinning: false })` publishes no host, so
  `useToolPins` is null: Tools draws no `ToolPinButton` or `ToolPinLine`, and `PinnedToolsStrip` draws nothing.
  liveknowledge's `EditorView` passes it, and its `CanvasChrome` draws no `PinnedToolsStrip`.

FM14. The corner's buttons are tools (Work Tracker 1845). `TOOL_GROUPS` gains `canvas` (title Canvas) between
Collaborate and Versioning; `ChromeToolsItem` gains `cornerOrder?`. `cluster-tools.tsx`:

- `ClusterTool`: `id`, `label`, `shortLabel?`, `description`, `icon`, `group?` (`canvas` default), `cornerOrder`, `open`,
  `onToggle(button)`, `pinnedByDefault?` (true default), `count?`, `pinnedButton?` (an own button that reads its live
  state itself, liveplanner's `TrashSegment`) and `segment` (`label`, `hoverTitle`, `hoverDescription`, `name?`,
  `dataTourId?`, `toggle?`: the corner segment it drew, so names, hover cards, tour anchors and E2E selectors hold).
- `clusterToolItem(tool, press)`: the `ChromeToolsItem`, `onSelect(anchor)` calling `press(id, anchor)`, `active` its
  `open`, its `pinnedButton` a `ClusterPopoverSegment` from `segment` (with a brand `CountBadge` from `count`).
- `usePublishClusterTools(key, offered)`: `offered` is the cluster's tools now, `null`/`false` for one not offered (its
  button's old condition). The items are rebuilt while rendering only when their signature (every drawn field but the
  icon) changes, the toggles read through `useLatest`, and published through `usePublishToolsItems(key, …)`: a cluster
  rendering again redraws neither Tools nor the bar.
- `seam?` (on `ClusterTool` and `ChromeToolsItem`): `PinnedToolsStrip` draws no hairline before a tool whose `seam`
  matches the tool before it (`'pages'` on Contents, Photo, Inspect and Flow).
- `openToolFromTools(id)` (`tools-door.ts`): a published tool's `onSelect` from `[data-tools-button]`, for a tour's
  fallback (livediagram's `replay-dom.ts` `tidy-up`); liveplanner's `cardTypesDoor()` (`board-tracks.ts`) picks the
  pinned button, else `[data-tools-item="card-types"]`, else `[data-tools-button]`.
- liveplanner's `TrashSegment` renders `TrashDropTarget segment` while a card is dragged and marks itself shown
  (`useTrashSegmentShown`); `CanvasChrome` draws the standalone `TrashDropTarget` only without it.
- `CORNER_ORDER`: session 10, ai 15, pages 20 (+1, +2, +3 for a strip's later buttons), collaborate 30, tidyUp 40,
  layers 41, board 42, magnifier 50.
- Builders: `collaborateClusterTool({ openCount, open, onToggle })` (`CollaborateClusterButton.tsx`; id `collaborate`,
  group `collaborate`, label "Open Collaborate (N open)"), `contentsClusterTool` (`ContentsClusterSegment.tsx`; id
  `contents`); livediagram's `corner-tools.tsx` (`tidyUpClusterTool`, `layersClusterTool`, `useMagnifierClusterTool`);
  liveplanner's `plan-corner-tools.tsx` (`planCornerTools`: `plan-trash`, pinned by default off a phone; `card-types`,
  `editor` only; `board-settings`); livedesign's `photoClusterTool`, `inspectClusterTool`, `useFlowClusterTool`.
- Each cluster draws Undo / Redo, the page navigator where it has one, `PinnedToolsStrip`, any fixed status mark
  (liveplanner's `FormProblemsButton`, `TrashDropTarget` while an Editor drags a card off a phone), `ThemeStrip` (now
  with `open` for `aria-expanded`; livedesign's model tab keeps `ModelViewStrip`), and the zoom controls. Each calls
  `usePublishClusterTools('corner-tools', [...])` with its tools. livediagram's and liveplanner's `LayersThemeStrip`,
  `PlanCardsClusterStrip` (its More card tools fold), both `PagesClusterStrip`s and `MagnifierClusterButton` are gone.
- Tests: `cluster-tools.test.tsx` (the item, its pinned button, publishing only on change, default order, a default pin
  never folding), `ToolPin.test.tsx`, livediagram's `corner-tools.test.tsx` (per mode defaults), liveplanner's
  `plan-corner-tools.test.tsx` (Card Types and the Trash by role, the Trash on a phone), and liveknowledge's
  `no-pins.test.tsx` (Tools draws no pin).

FM15. A running tool shows until it ends (Work Tracker 1966). `running-tools.ts`:

- `usePublishRunningTools(key, ids)`: puts the tool ids running now under `key` while the caller is mounted (an empty
  list clears them), published again only when the ids change (their joined signature), so a publisher rendering again
  notifies nobody. `useRunningToolIds()` reads the union, in publish order, de-duplicated; its snapshot changes only
  when the set does (`useSyncExternalStore`). `__resetRunningTools()` is the test seam.
- `timerLeavesAt(timer)`: when a timer's running entry leaves, from the shared timer shape (`{ mode, running,
anchorAt?, frozenMs?, durationMs? }`, livediagram's and liveplanner's `TabTimer` alike): `null` (no end in sight)
  for a stopwatch and a countdown paused with time left; `anchorAt + TIME_UP_HOLD_MS` for a running countdown; `0` (gone
  already) for a countdown paused at zero. `TIME_UP_HOLD_MS` is 10 000 (the 0:00 pulse seen, then gone; safe 0 to
  60 000).
- `useTimerRunning(timer | null)`: false without a timer; true while `timerLeavesAt` is null; else whether the clock
  is before it, re-checked by one `setTimeout` to that instant (no interval, no tick), so the publisher renders once
  as time runs out, not every second.
- Each app's `usePublishSessionTools` (livediagram's and liveplanner's `SessionClusterStrip.tsx`) publishes
  `usePublishRunningTools('session-tools', ids)`: `session-timer` while `useTimerRunning(timer)`, `session-vote` while
  a vote is on the tab (`voteRunning`, its results walkthrough included), livediagram's `session-poll` while
  `pollRunning`, and only ids the mode offers (`offersTimer`, `offersPoll`); none while the state is null (no strip:
  Draw, a liveplanner tab without one, an embed).
- `PinnedToolsStrip`: `runningToolsShown(runningIds, pinnedIds, offered, zen, openFromEntry)` keeps the offered tools
  running (or `openFromEntry`, the id Tools has open from a `data-running-tool` wrapper) that are not in `pins.ids`, Zen
  keeping `keepInZen`. The pins get `pinnedRoom(shown, max(1, slots - running.length))`. After the pins and +N, each
  running entry is drawn in a `data-pinned-tool` wrapper with `data-running-tool=""` (the same press, right-click and
  long press), its `pinnedButton` or `PinnedSegment`. Its menu: Open, **Pin <tool>** (`pins.setPinned(item, true)`),
  Choose Pinned Tools…. The strip returns early only when there are neither pins nor running entries.
- Performance: the clock ticks inside the Timer's own segment (`useNow`); the strip re-renders when the running set,
  the pins or the offered tools change, never per second.
- Tests: `running-tools.test.tsx` (publish, union, signature, `timerLeavesAt`, `useTimerRunning` with fake timers),
  `PinnedToolsStrip.running.test.tsx` (an unpinned running tool shows at once and leaves when it ends, a pinned one
  stays a pin and never shows twice, Pin from its menu, never folding, kept while open from it, Zen, no pins host), and
  each app's `SessionClusterStrip` test (start, time up, end; Viewer and Participant see the entry).
