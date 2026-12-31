# Blueprint: the Publish panel (`apps/live`)

Derived from [Publishing](../publishing.md) "The Publish panel" and [Custom domains](../custom-domains.md) "States".

## Files

`apps/live/components/publish/`: `PublishPill.tsx` (the corner pill), `PublishHost.tsx` (binds the store to the open site, reads the status, mounts the sheet lazily),
`PublishSheet.tsx` (the sheet: frame, the order of its sections, notices and the badge), `PublishOverview.tsx` (the
home page's picture and the state chip), `PublishFoot.tsx` (the pinned foot: the primary button, Preview left of it
(`PreviewButton` in `components/site/preview`, opening `/site/<id>/preview` in the site's one Preview tab), Unpublish
and its confirmation; the first publish's field submits through it by `form`), `PublishContents.tsx` with `publish-checks.ts`
(What Gets Published: the pages and the editor-side notes, pure), `Reveal` in `publish-ui.tsx` (what appears and goes
grows in and folds away),
`PublishReader.tsx` (the whole body to someone who only reads it, from the same parts), `PublishProgress.tsx`, `PublishAddresses.tsx`, `AddressField.tsx` (the name field and its debounced check),
`CustomDomainRow.tsx`, `pictures/` (Site Pictures: `SitePictures.tsx` the two rows, `FaviconWindow.tsx`,
`SocialPictureWindow.tsx`, `PictureWindow.tsx` their frame over the shared `ResponsivePopover`, `PictureChoices.tsx` the
square and landscape choices, `picture-words.ts`), `PublishSpeed.tsx`, `PublishHistory.tsx`, `publish-ui.tsx` (heading, state dot, row button,
`useNow`), `usePublishAction.ts` (one door call: busy, the answer taken as status, a refusal kept),
`publish-client.ts` (the doors, the NDJSON reader), `publish-store.ts` (the status, the open flag and the running
publish, shared by the pill and the sheet; refreshed when the site opens, on opening the sheet, after a
publish, 3 s after the editor's last save lands, on the room's `publish-changed`, once the room is joined again after a
drop, and every 30 s while a domain is not Live and the sheet is open),
`publish-words.ts` (every sentence, pure).

## Wiring

- The pill is passed as `leadAction` of the editor's corner card beside Prototype (`editor-view-bars.tsx`), so on a
  phone it is in the Apps drawer's actions too.
- `PublishHost` sits beside the corner card in the header, so it stays mounted on a phone, where the card's actions
  move to the Apps drawer.
- Who sees them: `publishAccess` (`apps/live/lib/publish-access.ts`), the one rule, read by the corner card
  (`editor-view-bars.tsx`) and the command menu (`useEditorCommands.ts`). It answers `open` (an Editor or a
  Participant), `publish` (an Editor) and `gated` (an Editor's Offline site, `GatedPublishPill`), each only once
  hydrated and never for a link to one tab. The server is still the rule ([Publishing](../publishing.md) "Who may
  publish").
- What the panel is to this person: `publishMode(status, editor)` in the same file: `publish`, `sign-in` (an Editor's
  place held by a guest) or `read` (everyone else, and anyone the server says can't publish). `editor` is the session's
  `publish` answer, kept in the store by `bindPublishSite`. In `read`, `usePublishStatus` hands every part
  `readerStatus(status)`: no `can`, and a domain only while Live, so a part can't offer what the session has lost
  before the next status is in.
- A role that changes: `PublishHost` binds again and reads the status when `editor` changes, and closes the panel as it
  unmounts (the session may no longer open it). A `forbidden` or `not_found` refusal reads the status again
  (`usePublishAction`), and a status read refused as `not_found` or `forbidden` drops the one held.
- "Show Me" beside a failed check (`useShowProblem.ts`, `problem-target.ts`): the problem's route and node id find
  its page and section in the active tab's site (a header or footer node is shown on the problem's page); pressing it
  closes the sheet and sets the site editor's `pageId` and `selection`. A problem the site no longer has shows no
  Show Me.

- Site Pictures takes a picture through `usePictureIntake` (`components/site/pictures/`), which Page Settings' Social
  Picture row (`components/site/pages/PageSocialPicture.tsx`) shares: a file, a gallery pick or one of the site's own
  is measured, then refused (`tooSmall`), cropped (`PictureCrop`, over the workbench's `image-crop-math`) or saved. A
  file is measured before it is uploaded, so a refused one never reaches the gallery, and only the crop is uploaded.
  The needs, the tolerance and the edits are the model's (`@livesites/design/site` `site-pictures.ts`), which the
  build and the agents' changes read too.
- The window gives its place to the image picker while that is open and comes back after, so one surface at a time
  takes Escape and outside presses.

- The arrow beside the primary button, its two forms and the foot's line about each rule are the shortcuts'
  ([Automations blueprint](../../013-workspace/blueprints/automations.md#shortcuts)), drawn only while the site is live
  and only for someone who may keep its rules. The open form is the store's (`form`), so Escape folds it away first
  (`closePublishForm`) and the panel second.

- **Keeping up.** `useRoomConnection` hands `publish-changed` to `publish-signal.ts` (`emitPublishChanged`), and says it
  itself when a dropped socket joins again. The store reads the status again unless this session's own publish is
  running, which ends with a status of its own. The read is numbered as every other, so one begun before the publish
  never lands over it. `useSourcesKeepUp` reads again each source whose version differs once the live build changes.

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
`publish-checks.test.ts` (the pages line and each note), `PublishSheet.test.tsx` (states: never published,
publishing, published, live, failed checks, guest, an Editor who is not the owner, held, the overview's chip, custom
domain states including not set up and Free; the pill), `pictures/SitePictures.test.tsx` (the rows, each window,
roles, too small, crop, a failed upload), `usePictureIntake.test.tsx`, `crop-picture.test.ts`, `app/site/[id]/editor-view-bars.publish.test.tsx` (who
sees Publish), `PublishSheet.reader.test.tsx` (a Participant's pill and panel in every state, a role changing while it is
open), `lib/publish-access.test.ts` (the rule, for every role).
