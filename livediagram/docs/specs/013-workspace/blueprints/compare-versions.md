# Compare versions blueprint

Derived from [Compare versions](../compare-versions.md) (Work Tracker 1637). Engineering precision only; design lives
in the spec.

## Domain and naming

| Term             | Identifier                                   | Meaning                                                                                       |
| ---------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Point            | `ComparePoint`                               | `{ kind: 'now' } \| { kind: 'change'; id } \| { kind: 'snapshot'; id }`                       |
| Point key        | `pointKey(point)`                            | `now`, `change:<cs id>`, `snapshot:<id>`: a picker option's value                             |
| Request          | `CompareRequest`                             | `{ tabId, from: ComparePoint, to?: ComparePoint }`: what an entry point asks for               |
| Tab change       | `TabChange` (`@livediagram/document-views`)  | `{ op: '+' \| '-' \| '~', id, kind, label, changes: TabFieldChange[] }`                        |
| Field change     | `TabFieldChange`                             | `{ field, text, before, after }`; `field` is the CLI diff's (`label`, `moved`, `restyled`, …)  |
| Mark kind        | `MarkKind`                                   | `added`, `removed`, `moved`, `resized`, `relabelled`, `restyled`, `changed`                   |
| Compare entry    | `CompareEntry`                               | One list row: `{ id, op, kinds: MarkKind[], kind, label, words, box, from, to }`               |
| Change pin       | `useChangePins()`                            | The changes laid on History's rail                                                             |
| Compare store    | `openCompare(request)`, `closeCompare()`     | The module store the entry points write and `CompareHost` reads                               |

## Behaviour and state

- CV1. `tabChanges(before, after, context?)` (`packages/document-views/src/diff.ts`) is the diff's model: removals in
  `before`'s printed order, then additions and changes in `after`'s. `diffView` maps each `TabChange` to its line and
  its `DiffView` entry; the CLI's output is unchanged (its goldens hold it).
- CV2. `classifyChange(change)` (`apps/editor/components/compare/compare-model.ts`): `+` is `added`, `-` is
  `removed`; for `~`, each field maps: `moved` to `moved`, `resized` to `resized`, `label` to `relabelled`,
  `restyled` to `restyled`, anything else to `changed` (once). The kinds keep that order.
- CV3. `compareEntries(from, to)` runs `tabChanges(from, to)` once and gives each entry its box: `to`'s for all but a
  removal (`from`'s), and `from`'s box too for a move. An arrow's box is the bounds of its two ends
  (`arrowEndsOf`), so it pans like any element.
- CV4. Points resolve to a `Tab` (`useComparePoint`): `now` is the live tab (deferred with `useDeferredValue`, so a
  burst of edits redraws once); `change` reads `GET …/changesets/<id>/before`; `snapshot` reads
  `GET …/snapshots/<id>` and parses the file with `parseDocumentEnvelope`, its tab by id, or `{ ...now, elements: [] }`
  when the snapshot has no such tab. A read is cached per key while the view is open.
- CV5. Opening: `openCompare` sets the request; `CompareHost` selects the request's tab first when it is not the open
  one, then renders `CompareView` (lazy). Close, Escape and a tab switch clear it.
- CV6. The default From for Search's Compare Versions is the newest point by time among the tab's changes and
  snapshots; with none, the view opens on its empty state ("Nothing to compare yet").
- CV7. Picking a row sets `selected`; the picture pans so the entry's box is centred at the current zoom, and the mark
  for that id draws at the selected weight. ArrowUp and ArrowDown move the selection; Home and End go to the ends.
- CV8. Revert This Change (From is a change, `can.level === 'edit'` and not read-only): asks in `ConfirmPopover`, then
  `apiRevertChangeset` (the toast's call), then `track('UI', 'Reverted', 'CompareVersions')`. The changeset relayed
  back updates Now, and the view redraws.

## Interfaces and contracts

- CV9. `GET /api/documents/<id>/changesets/<changesetId>/before` (`apps/api/src/routes/changesets.ts`): 200
  `ChangesetBeforeResponse` `{ changeset: ChangesetSummary, tab: Tab, kept: number }`; 404 when the read gate refuses
  the changeset's tab, the changeset is unknown, its parts are gone or its tab is gone. The tab is the stored tab with
  `planRevert`'s elements, redacted as the tab read redacts it for this reader (`readerSafeTab`).
- CV10. `GET …/snapshots/<snapshotId>` (`@liveworkspace/snapshots`, SN10): 200 `{ snapshot, text }`, 404 missing,
  422 `snapshot_unreadable`; the same caller gate as the list. `snapshotsApi(...).read(id)`.
- CV11. The snapshots door takes an optional `compare(snapshot)`; `SnapshotRow` draws **Compare** when it is given.
- CV12. `useItemToolsRows` takes an optional `usePins` hook whose pins join the snapshots' on History's rail.
- CV13. `apiListChangesets(owner, documentId, share, { tab? })` sends `?tab=` when given.

## Errors and edge cases

- CV14. A point that fails to read shows its error words (`errorMessage`) and Try Again in the picture's place; the
  other point stays cached.
- CV15. From and To the same key: "No differences" (no read is made twice).
- CV16. An element with no box (a freehand run collapsed in the outline, a removed arrow whose ends are gone) is listed
  and selectable but draws no mark and does not pan.
- CV17. A Revert that keeps everything (all changed since) still closes the confirm and reports "Nothing to revert:
  every element changed since." under the list's head.

## Security and trust

- CV18. Both new reads sit behind the gates of what they read: the changeset route's read gate on the changeset's tab
  (a tab-scoped link cannot name another tab's changeset, it reads as missing), the snapshot route's caller (an Editor
  of the whole item, never a token). The view draws through `sanitizedHtml`.

## Performance and limits

- CV19. `COMPARE_BUDGET_MS = 32`: `compareEntries` and `compareSvg` together on two 500-element tabs, measured with
  `cpuMsOf` in `compare-model.perf.test.ts`.
- CV20. Pan and zoom move one CSS transform on the picture's wrapper; nothing re-renders on a pan.

## Presentation and UX

- CV21. `CompareView` is a `Dialog` (`phoneSheet={false}`, full window less a 1 rem margin from `sm` up). From `md`
  the list is a 20 rem column on the right; below it, a bottom sheet (`COMPARE_SHEET_PEEK_PX = 168` peek, its handle
  toggles it to 60 % of the height).
- CV22. Mark colours and badges are the spec's table (`MARK_STYLES` in `compare-marks.ts`), picked by
  `canvasSurface(paper)`; each mark is stroked twice, a 5 px halo of the paper first.

## Accessibility

- CV23. The list is a `listbox` of `option`s with `aria-selected`; the picture is `role="img"` named "Tab <name>,
  <n> changes". Each row's badge has its kind's word as text for screen readers. Focus starts on the list.
- CV24. The selected mark's pulse is one 600 ms ring, still under reduced motion.

## Observability

- CV25. A failed point read logs `[compare] point-failed` with `{ kind, status }`; a failed revert
  `[compare] revert-failed` with `{ status }`.

## Testing

- CV26. `diff.test.ts`: `tabChanges` names each kind; the CLI's goldens are unchanged.
- CV27. `changesets.test.ts` "the tab before a change": the before tab, a Viewer's read, a tab-scoped link refused
  another tab's changeset, an unknown id.
- CV28. `routes.test.ts` (snapshots): read answers the text, 404 for a missing one and for a caller who may not use
  snapshots, 403 for a token.
- CV29. `compare-model.test.ts`: every kind classified, boxes, arrows, ordering; the perf budget.
- CV30. `CompareView.test.tsx`: rows select and pan, keyboard, Revert offered by role (Editor, Participant, Viewer),
  empty and error states; `editor-commands.test.ts`: Compare Versions view-safe.

## Constants and configuration

| Constant                | Value | Why                                                                 |
| ----------------------- | ----- | ------------------------------------------------------------------- |
| `COMPARE_BUDGET_MS`     | 32    | Two frames: diff and draw happen once per pair of points, not per frame |
| `COMPARE_PAD_PX`        | 8     | How far a ring sits outside its element                             |
| `COMPARE_ZOOM_MIN/MAX`  | 0.1 / 4 | The canvas's own zoom range                                        |
| `COMPARE_SHEET_PEEK_PX` | 168   | The phone sheet's resting height: the count and two rows             |

## Defaults ledger

See DEFAULTS.md rows CV-D1 to CV-D3.
