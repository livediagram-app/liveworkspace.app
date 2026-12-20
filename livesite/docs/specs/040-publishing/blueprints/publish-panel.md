# Blueprint: the Publish panel (`apps/live`)

Derived from [Publishing](../publishing.md) "The Publish panel" and [Custom domains](../custom-domains.md) "States".

## Files

`apps/live/components/publish/`: `PublishPill.tsx` (the corner pill), `PublishStatusLine.tsx` (the bottom strip's
line), `PublishHost.tsx` (binds the store to the open design, reads the status, mounts the sheet lazily),
`PublishSheet.tsx` (the sheet: frame, first publish, Publish Again, notices, badge and Unpublish),
`PublishProgress.tsx`, `PublishAddresses.tsx`, `AddressField.tsx` (the name field and its debounced check),
`CustomDomainRow.tsx`, `PublishSpeed.tsx`, `PublishHistory.tsx`, `publish-ui.tsx` (heading, state dot, row button,
`useNow`), `usePublishAction.ts` (one door call: busy, the answer taken as status, a refusal kept),
`publish-client.ts` (the doors, the NDJSON reader), `publish-store.ts` (the status, the open flag and the running
publish, shared by the pill, the line and the sheet; refreshed when the design opens, on opening the sheet, after a
publish, 3 s after the editor's last save lands, and every 30 s while a domain is not Live and the sheet is open),
`publish-words.ts` (every sentence, pure).

## Wiring

- The pill is passed as `leadAction` of the editor's corner card beside Prototype (`editor-view-bars.tsx`), so on a
  phone it is in the Apps drawer's actions too.
- The line is passed to the tab bar's `status` slot, ahead of its right-hand controls; hidden under 640 px, where
  the pill's dot says changes are waiting.
- `PublishHost` sits beside the corner card in the header, so it stays mounted on a phone, where the card's actions
  move to the Apps drawer.
- Who sees them: an Editor (`can.level === 'edit'`), on a design the cloud holds (not Offline), once hydrated. The
  server is still the rule ([Publishing](../publishing.md) "Who may publish").
- "Show Me" beside a failed check, selecting the element on the canvas, waits on the site editor's selection store
  landing on this branch; until then a failed check lists each problem with its page.
- The sheet is `next/dynamic` with `ssr: false`: nothing of it loads until the pill is pressed
  ([Web performance](../../016-platform/web-performance.md)).

## Look

The workbench's sheet and button primitives (`@liveworkspace/ui`), the brand's cyan for the pill and progress, amber
for Waiting for DNS, red for errors, green for Live, each with a text label so colour is never the only sign. Light,
dark, Steel and Midnight from the app's tokens. 460 px wide from the right from 640 px up; a bottom sheet under it,
to 90% of the height, scrolling inside.

## Accessibility

`role="dialog"` with `aria-labelledby` on the title; focus moves to the title on open and back to the pill on close;
Escape closes; the progress bar is `role="progressbar"` with `aria-valuenow`; each finished step is announced by an
`aria-live="polite"` region; every icon button has an `aria-label`; the DNS record is a table with headers.

## Tests

`publish-words.test.ts`, `publish-client.test.ts` (NDJSON, refusals), `publish-store.test.ts` (a run's steps),
`PublishSheet.test.tsx` (states: never published, publishing, live, failed checks, guest, an Editor who is not the
owner, held, custom domain states; the pill and the line), `app/design/[id]/editor-view-bars.publish.test.tsx` (who
sees Publish).
