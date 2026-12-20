# Blueprint: the Publish panel (`apps/live`)

Derived from [Publishing](../publishing.md) "The Publish panel" and [Custom domains](../custom-domains.md) "States".

## Files

`apps/live/components/publish/`: `PublishPill.tsx` (the corner pill), `PublishStatusLine.tsx` (the bottom strip's
line), `PublishSheet.tsx` (the sheet, lazily loaded), `PublishProgress.tsx`, `PublishAddresses.tsx`,
`CustomDomainRow.tsx`, `PublishSpeed.tsx`, `PublishHistory.tsx`, `publish-client.ts` (the doors, the NDJSON
reader), `usePublishStatus.ts` (the status, refreshed on open, after a publish, 3 s after the editor's last save, and
every 30 s while a domain is not Live and the sheet is open), `publish-words.ts` (every sentence, pure),
`publish-open.ts` (the open flag shared by the pill and the line).

## Wiring

- The pill is passed as `leadAction` of the editor's corner card beside Prototype (`editor-view-bars.tsx`), so on a
  phone it is in the Apps drawer's actions too.
- The line is passed to the tab bar's right end.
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

`publish-words.test.ts`, `publish-client.test.ts` (NDJSON), `PublishSheet.test.tsx` (states: never published,
publishing, live, failed checks, guest, Participant, domain states), `PublishPill.test.tsx`.
