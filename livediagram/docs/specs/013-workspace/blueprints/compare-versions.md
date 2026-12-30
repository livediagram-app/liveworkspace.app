# Compare versions blueprint

Derived from [Compare versions](../compare-versions.md) (Work Tracker 1637). Engineering precision only; design lives
in the spec.

## Domain and naming

| Term          | Identifier                                  | Meaning                                                                                       |
| ------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Point         | `ComparePoint`                              | `{ kind: 'now' } \| { kind: 'change'; id } \| { kind: 'snapshot'; id }`                       |
| Point key     | `pointKey(point)`                           | `now`, `change:<cs id>`, `snapshot:<id>`: a picker option's value                             |
| Request       | `CompareRequest`                            | `{ tabId, from: ComparePoint \| null, to?: ComparePoint }`; `from: null` is the newest point  |
| Tab change    | `TabChange` (`@livediagram/document-views`) | `{ op: '+' \| '-' \| '~', id, kind, label, changes: TabFieldChange[] }`                       |
| Field change  | `TabFieldChange`                            | `{ field, text, before, after }`; `field` is the CLI diff's (`label`, `moved`, `restyled`, …) |
| Mark kind     | `MarkKind`                                  | `added`, `removed`, `moved`, `resized`, `relabelled`, `restyled`, `changed`                   |
| Compare entry | `CompareEntry`                              | One list row: `{ id, op, kinds: MarkKind[], kind, label, words, box, fromBox, route }`        |
| Change pin    | `useChangePins()`                           | The changes laid on History's rail                                                            |
| Compare store | `openCompare(request)`, `closeCompare()`    | The module store (`compare-store.ts`) the entry points write and `CompareHost` reads          |

## Behaviour and state

- CV1. `tabChanges(before, after, context?)` (`packages/document-views/src/diff.ts`) is the diff's model: removals in
  `before`'s printed order, then additions and changes in `after`'s. `diffView` maps each `TabChange` to its line and
  its `DiffView` entry; the CLI's output is unchanged (its goldens hold it). `commentThread` is compared with
  `sameThread` (`@liveworkspace/document-views/fields`): resolved, and each comment's id, text, `needsResponse` and
  reactions, never an author id, token id or server stamp.
- CV2. `classifyChange(change)` (`apps/editor/components/compare/compare-model.ts`): `+` is `added`, `-` is
  `removed`; for `~`, each field maps: `moved` to `moved`, `resized` to `resized`, `label` to `relabelled`,
  `restyled` to `restyled`, anything else to `changed` (once). The kinds keep that order.
- CV3. `compareEntries(from, to)` runs `tabChanges(from, to)` once and gives each entry its box: `to`'s for all but a
  removal (`from`'s), as drawn (`drawnBounds`, so a turned element's corners are inside it), and `from`'s box too for a move (`fromBox`). An arrow's `route` is its drawn line
  (`arrowRoutePoints`), its mark follows it and its box is the route's bounds, so it pans like any element.
- CV4. Points resolve to a `Tab` (`usePointRead`, `useComparePoints.ts`): `now` is the live tab (deferred with
  `useDeferredValue`, so a burst of edits redraws once); `change` reads `GET …/changesets/<id>/before`; `snapshot`
  reads `GET …/snapshots/<id>` and `snapshotTab(text, tabId)` parses the file with `parseDocumentEnvelope` and
  `migrateStoredTab`, its tab by id, or an empty tab when the snapshot has no such tab. A read is cached per key while
  the view is open. `usePointOptions` lists the pickers' points: the tab's changes (`?tab=`) and, through the
  snapshots door, its snapshots, newest first after Now.
- CV5. Opening: `openCompare` sets the request; `CompareHost` selects the request's tab first when it is not the open
  one, then renders `CompareView` (`next/dynamic`). Close and Escape clear it; a request whose tab is not in the document
  (deleted, or outside a tab-scoped link) closes at once. Closed with focus left on the page (Search's option that opened
  it is gone), `CompareHost` focuses the canvas (`[data-region="canvas"]`).
- CV6. The default From for Search's Compare Versions is the newest point by time among the tab's changes and
  snapshots; with none, the view opens on its empty state ("Nothing to compare yet").
- CV7. Picking a row sets `selected`; the picture pans so the entry's box is centred at the current zoom, and the mark
  for that id draws at the selected weight. ArrowUp and ArrowDown move the selection; Home and End go to the ends.
- CV8. Revert This Change (From is a change, `can.level === 'edit'` and not read-only): asks in `ConfirmPopover`, then
  `apiRevertChangeset` (the toast's call), then `track('UI', 'Reverted', 'CompareVersions')`. The changeset relayed
  back updates Now, and the view redraws. A change reverted from the view, or one a later
  changeset in the list reverted (`revertOf`), shows a disabled **Reverted** button: never reverted twice.

## Interfaces and contracts

- CV9. `GET /api/documents/<id>/changesets/<changesetId>/before` (`apps/api/src/routes/changesets.ts`): 200
  `ChangesetBeforeResponse` `{ changeset: ChangesetSummary, tab: Tab, kept: number }`; 404 when the read gate refuses
  the changeset's tab, the changeset is unknown, its parts are gone or its tab is gone. The tab is the stored tab with
  `planRevert`'s elements, redacted as the tab read redacts it for this reader (`tabForReader`, `apps/api/src/routes/tab-for-reader.ts`).
- CV10. `GET …/snapshots/<snapshotId>` (`@liveworkspace/snapshots`, SN10): 200 `{ snapshot, text }`, 404 missing,
  422 `snapshot_unreadable`; the same caller gate as the list. For anyone but the document's owner, `text` and
  `snapshot.author` carry no one else's ids (`snapshotTextFor`, `snapshotSummaryFor`). `snapshotsApi(...).read(id)`.
- CV11. The snapshots door takes an optional `compare(snapshot)`; `SnapshotRow` draws **Compare** when it is given.
- CV12. `useItemToolsRows` takes an optional `usePins` hook whose pins join the snapshots' on History's rail; a pin
  with `counts: 'event'` (`HistoryPinAt`) counts among its day's events. The editor's is `useChangePins`
  (`useChangePins.tsx`), each pin from `changePin(change, tabName, compare)`.
- CV13. `apiListChangesets(owner, documentId, share, { tab? })` sends `?tab=` when given.

## Errors and edge cases

- CV14. A point that fails to read shows its error words (`errorMessage`) and Try Again in the picture's place; the
  other point stays cached.
- CV15. From and To the same key: "No differences" (no read is made twice).
- CV16. An element with no box (an arrow whose ends resolve nowhere) is listed and selectable but draws no mark and
  does not pan.
- CV17. A Revert that keeps everything (all changed since) still closes the confirm and reports "Nothing to revert:
  every element changed since." under the list's head.

## Security and trust

- CV18. Both new reads sit behind the gates of what they read: the changeset route's read gate on the changeset's tab
  (a tab-scoped link cannot name another tab's changeset, it reads as missing), the snapshot route's caller (an Editor
  of the whole item, never a token). The view draws through `sanitizedHtml`.

## Performance and limits

- CV19. `COMPARE_BUDGET_MS = 32`: `compareEntries` and `comparePicture` together on two 500-element tabs, measured
  with `cpuMsOf` in `compare-model.perf.test.ts` (about 17 ms on an M-series laptop).
- CV20. Pan and zoom move one CSS transform on the picture's wrapper (`CompareStage`) and set `--compare-ci` (one over
  the zoom), which keeps strokes and badges at their screen size; the picture and the marks are memoised.

## Presentation and UX

- CV21. `CompareView` is a `Dialog` (`phoneSheet={false}`, full window less a 1 rem margin from `sm` up). From `md`
  the list is a 20 rem column on the right; below it, a bottom sheet (`COMPARE_SHEET_PEEK_PX = 168` peek, its handle
  toggles it to 60 % of the height; `SHEET_CLOSED` and `SHEET_OPEN` in `CompareView.tsx`). On a phone the picture
  stops above the peek, so its zoom controls are never under the sheet, and `centreOn(box, sheet)` centres a picked
  change in what the raised sheet leaves showing. A move's trail runs edge to edge (`trailOf` in `CompareMarks.tsx`).
- CV22. Mark colours and badges are the spec's table (`MARK_STYLES` in `compare-marks.ts`), picked by
  `canvasSurface(paper)`; each mark is stroked twice, a halo of the paper 5 px wider first. The picture is
  `comparePicture` (`compare-picture.ts`): To by `renderTabToSvg` with no pattern, both tabs through `tabAsSeen` in the
  viewer's appearance and with their photos (`useExportArt`), From's removed boxed elements drawn
  under it at `GHOST_OPACITY` 0.35; the marks are `CompareMarks` over it in the same coordinates.

## Accessibility

- CV23. The list is a `listbox` of `option`s with `aria-selected`; the picture is `role="img"` named "Tab <name>,
  <n> changes". Each row's badge is `role="img"` named by its kind's word. Focus starts on the dialog; Tab reaches the
  pickers, then the list, whose `aria-activedescendant` follows the selection.
- CV24. The selected mark draws last, thicker, inside a faint outer ring; nothing animates.

## Observability

- CV25. A failed point read logs `[compare] point-failed` with `{ kind, status }`; a failed revert
  `[compare] revert-failed` with `{ status }`.

## Testing

- CV26. `diff.test.ts`: `tabChanges` names each kind; the CLI's goldens are unchanged.
- CV27. `changesets.test.ts` "the tab before a change": the before tab, a Viewer's read, a tab-scoped link refused
  another tab's changeset, an unknown id.
- CV28. `routes.test.ts` (snapshots): read answers the text; `client.test.ts`: `read(id)`; `history-snapshots`: Compare
  on each row where the door gives one.
- CV29. `compare-model.test.ts`: every kind classified, boxes, arrows, ordering, the picture's ghosts, the shades'
  contrast; `compare-model.perf.test.ts`: the budget.
- CV30. `CompareView.test.tsx`: rows select, keyboard, Swap, a snapshot point, Revert, empty and error states;
  `CompareHost.test.tsx`: opening from the store, Revert by role, a tab outside the document, History's change pins;
  `editor-commands.test.ts`: Compare Versions view-safe; `useItemToolsRows.test.tsx`: an app's pins on the rail.

## Constants and configuration

| Constant               | Value   | Why                                                                     |
| ---------------------- | ------- | ----------------------------------------------------------------------- |
| `COMPARE_BUDGET_MS`    | 32      | Two frames: diff and draw happen once per pair of points, not per frame |
| `COMPARE_PAD_PX`       | 8       | How far a ring sits outside its element                                 |
| `COMPARE_ZOOM_MIN/MAX` | 0.1 / 4 | The canvas's own zoom range                                             |
| `SHEET_CLOSED`         | 168 px  | The phone sheet's resting height: the count and two rows                |

## Defaults ledger

See DEFAULTS.md rows CV-D1 to CV-D3.
