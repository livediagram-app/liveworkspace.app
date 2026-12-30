# Selection store and the canvas boundary

Derived from [Canvas performance](../canvas-performance.md), the rules **The canvas re-renders only
for what it shows** and **A selection change re-renders what it touches**. This blueprint is where the selection lives and who
re-renders when it changes.

## Files

| File                                                                       | Role                                                                     |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `../packages/workbench/src/lib/selection-store.ts`                         | `createSelectionStore`, `Selection`, `SelectionStore`, `EMPTY_SELECTION` |
| `../packages/workbench/src/hooks/canvas/useSelectionStore.tsx`             | `SelectionStoreProvider`, `useSelectionStore`, `useSelectionOf`          |
| `../packages/workbench/src/hooks/ui/useStableEventProps.ts`                | `useStableEventProps`: every `on*` function prop identity-stable         |
| `../packages/workbench/src/components/primitives/withStableEventProps.tsx` | `withStableEventProps(Inner)`: `memo` plus stable `on…` props            |
| `apps/live/app/site/[id]/editor-ui-state.ts`                               | Creates the store; `selectedId` / setters come from it                   |
| `apps/live/components/canvas/EditorCanvasHost.tsx`                         | Provides the store; passes the canvas stable event props                 |
| `apps/live/components/canvas/Canvas.tsx`                                   | `memo`; no `selectedId` / `multiSelectedIds` props                       |

## Domain and naming

| Term              | Identifier                         | Meaning                                                                 |
| ----------------- | ---------------------------------- | ----------------------------------------------------------------------- |
| Selection         | `Selection`                        | `{ selectedId: string \| null; multiSelectedIds: ReadonlySet<string> }` |
| Selection store   | `SelectionStore`                   | One per editor; holds the `Selection`, notifies on a real change        |
| Element flags     | `ElementSelectionFlags`            | `{ selected, multi, single }` for one element id                        |
| Canvas boundary   | `withStableEventProps(CanvasView)` | The point below which an editor render re-renders nothing by itself     |
| Stable event prop | `useStableEventProps(props)`       | `props` with each `on[A-Z]…` function replaced by a stable forwarder    |

"Selected" keeps its existing meaning: `selectedId` is the single selection, `multiSelectedIds` the
marquee or Shift set, and an element is selected when it is either.

## Behaviour and state

### The store

- `createSelectionStore()` starts at `EMPTY_SELECTION` (`{ selectedId: null, multiSelectedIds: new
Set() }`, frozen).
- `get()` returns the current `Selection`. Its identity changes only on a real change, so it is a
  valid `useSyncExternalStore` snapshot.
- `setSelectedId(next)` and `setMultiSelectedIds(next)` take a value or an updater, exactly as
  React's `setState` (`SetStateAction`), so every existing call site keeps its shape.
- `setSelection(next: Selection)` sets both at once and notifies once.
- A set that changes nothing notifies nobody: the same `selectedId`, or a multi set with the same
  members (size and every member; `new Set()` over an empty set is no change). On a real change the
  store keeps the new `Set` the caller passed; it is never mutated afterwards.
- Listeners run synchronously after the change, in subscription order.
- A handler or effect reads `store.get()` when it runs. A handler that sets and then reads sees the
  new value (unlike a stale closure); every set-then-read in the editor is listed in the plan and
  either reads before it sets or uses `setSelection`.

### Where the store is made

- `useEditorUiState` creates the store once (`useState(createSelectionStore)`) and does not
  subscribe to it: the editor root never renders for a selection change. It returns
  `selectionStore`, `readSelection` (`selectionStore.get`) and the two setters, and no
  `selectedId` / `multiSelectedIds` values. `EditorView` hands the store to
  `SelectionStoreProvider` around its tree.
- `multiSelectedIds` is a `ReadonlySet<string>` everywhere it is read: every parameter that took a
  `Set<string>` only reads it (`containerContents`, `duplicateElements`, `unionBoxedBounds`,
  `deletableIds`, and the editor hooks' inputs), and nothing mutates the selection in place.

### Subscribing

- `useSelectionOf(select, equal = Object.is)` subscribes with `useSyncExternalStore`, keeps the last
  selected value, and returns it unchanged while `equal(previous, next)`: a subscriber re-renders
  only when what it selected changed.
- `elementSelectionFlags(selection, id)` is pure: `selected` is `selectedId === id ||
multiSelectedIds.has(id)`, `multi` is `multiSelectedIds.has(id)`, `single` is `selectedId === id &&
multiSelectedIds.size === 0`. Element views compare the three booleans.

### The canvas boundary

- `Canvas` is exported as `withStableEventProps(CanvasView)`: a boundary component that runs
  `useStableEventProps(props)` and renders `memo(CanvasView)` with React's shallow comparison.
- No `on…` prop is called during render; the audit in the plan confirms it, and any found is renamed
  out of the convention rather than wrapped.
- `Canvas` receives neither `selectedId` nor `multiSelectedIds`.

### Above the canvas

Every editor hook that took `selectedId` / `multiSelectedIds` takes `readSelection: () =>
Selection` instead and reads it where it acts. By kind:

| Reader                            | Hooks and components                       | Becomes                                                                                                                                    |
| --------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Handlers                          | the editor hooks that act on the selection | `readSelection()` at the start of the handler                                                                                              |
| Effects that follow the selection | `usePresenceBroadcast`                     | a `selectionStore.subscribe` inside the effect, acting on each change; never `useSelectionOf`, which would render the root that calls them |

- The editor root does not read the gesture store (`useElementGestureActive()`, whether a move,
  resize, reshape, stroke or erase is open, is kept for a reader that only asks that), so a pan, zoom
  or marquee renders no part of the editor above the canvas.

## Interfaces and contracts

```ts
// ../packages/workbench/src/lib/selection-store.ts
export type Selection = {
  readonly selectedId: string | null;
  readonly multiSelectedIds: ReadonlySet<string>;
};
export const EMPTY_SELECTION: Selection;
export type SelectionStore = {
  get(): Selection;
  subscribe(listener: () => void): () => void;
  setSelectedId(next: SetStateAction<string | null>): void;
  setMultiSelectedIds(next: SetStateAction<Set<string>>): void;
  setSelection(next: Selection): void;
};
export function createSelectionStore(): SelectionStore;
export type ElementSelectionFlags = { selected: boolean; multi: boolean; single: boolean };
export function elementSelectionFlags(s: Selection, id: string): ElementSelectionFlags;
export function sameFlags(a: ElementSelectionFlags, b: ElementSelectionFlags): boolean;
export function sameMembers(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean;
export function selectionIds(selectedId: string | null, multi: ReadonlySet<string>): Set<string>;

// ../packages/workbench/src/hooks/canvas/useSelectionStore.tsx
export function SelectionStoreProvider(props: {
  store: SelectionStore;
  children: ReactNode;
}): JSX.Element;
export function useSelectionStore(): SelectionStore; // throws outside a provider
export function useSelectionOf<T>(select: (s: Selection) => T, equal?: (a: T, b: T) => boolean): T;

// ../packages/workbench/src/hooks/ui/useStableEventProps.ts
export function useStableEventProps<T extends object>(props: T): T;

// ../packages/workbench/src/components/primitives/withStableEventProps.tsx
export function withStableEventProps<P extends object>(Inner: ComponentType<P>): ComponentType<P>;
```

- `useSelectionStore()` outside a provider throws `SelectionStoreMissing`: a missing provider is a
  wiring bug, never a silent empty selection.
- The multi set handed to readers is the store's `ReadonlySet`; callers that need a `Set` copy it.

## Data and persistence

- The selection is session state; nothing is persisted. Presence still broadcasts it, now from a
  store subscription in `usePresenceBroadcast` instead of a dependency array.
- That subscription is `broadcastSelection` (`@liveworkspace/workbench/lib/selection-write-hold`), shared by every
  editor: each `select` op carries the selection plus the elements let go of whose change has not landed
  (`stillWritingIds` against the tabs on screen, the save baseline and the holds of
  `@liveworkspace/workbench/lib/own-writes`), sent again when a hold is released and after `WRITE_HOLD_MAX_MS`
  (10 s); see [Live app](../../007-editor/live-app.md) "Held until the holder's change lands".

## Errors and edge cases

- An updater that returns the same value: no notification.
- Clearing an already-empty multi set (`new Set()`): no notification.
- A selected element deleted (locally or remotely): the existing pruning paths call the setters, as
  today; the views of deleted elements unmount.
- Switching tabs clears the selection through the setters, as today.
- A handler running after unmount reads the store, which outlives no editor: the store is created in
  the editor's state and dropped with it.
- Two editors in one page (tests) have two stores; nothing is module-global.

## Performance and limits

- Per selection change: one `get()` comparison per subscriber. With 1,000 element views that is
  1,000 selector calls of O(1) and as many re-renders as views whose flags flipped.
- The editor root renders 0 times for a selection change; the props diagnostic counts `LivePage`
  renders per action.

## Observability

- `[selection] change` (debug, scope `selection`) `{ single, multi }` on every real change.
- `[selection] store missing` is the thrown error's message.
- The canvas props diagnostic (a development-only patch, never committed) lists the canvas props
  that changed per render; the plan runs it after each phase.

## Testing

| Rule                                                  | Test                                                                                |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------- |
| No-op sets notify nobody; real changes notify once    | `selection-store.test.ts`                                                           |
| `setState`-shaped setters, updaters see the latest    | `selection-store.test.ts`                                                           |
| Subscribers re-render only when their slice changes   | `useSelectionStore.test.tsx`                                                        |
| Missing provider throws                               | `useSelectionStore.test.tsx`                                                        |
| Event props stable, newest called, presence respected | `useStableEventProps.test.ts`                                                       |
| An editor render re-renders nothing in the canvas     | `withStableEventProps.test.tsx`: same data, fresh handlers, inner view renders once |
| Selection behaviour unchanged                         | the existing selection unit tests, unchanged                                        |
| The budget                                            | the probe on the branch, by hand                                                    |

## Constants and configuration

- None new.

## Defaults ledger

- None: the spec states the behaviour; this blueprint adds no default.
