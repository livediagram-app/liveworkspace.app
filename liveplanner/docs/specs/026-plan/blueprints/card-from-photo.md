# Add from Photo (Work Tracker 1825)

Derived from the approved spec, [Add from Photo](../card-from-photo.md), and the approved design (Direction 3, Photo
First).

## Constants (packages/items/src/card-photo.ts)

| Name                          | Value   | Provenance and safe range                                                                                   |
| ----------------------------- | ------- | ----------------------------------------------------------------------------------------------------------- |
| `CARD_PHOTO_AI_EDGE_PX`       | 1024    | Enough to read a label; 768 to 1,568 (Claude's own downscale edge)                                          |
| `CARD_PHOTO_AI_QUALITY`       | 0.8     | JPEG; 0.6 to 0.9                                                                                            |
| `CARD_PHOTO_AI_MAX_BYTES`     | 600 KiB | A 1,024 px JPEG is typically 100 to 250 KiB (measured 120 to 230 KiB); under `CARD_PHOTO_BODY_MAX` base64'd |
| `CARD_PHOTO_BODY_MAX`         | 900 KiB | The AI copy as base64 (4/3 of 600 KiB = 800 KiB) and the ids                                                |
| `CARD_PHOTO_COLUMN_MAX`       | 120     | The column's name as sent; a tab name's bound (`PLAN_AI_TAB_NAME_MAX`)                                      |
| `CARD_PHOTO_TITLE_MAX`        | 80      | A card face's two lines; at most the title's 500                                                            |
| `CARD_PHOTO_DESCRIPTION_MAX`  | 600     | "Short"; at most the description's 10,000                                                                   |
| `CARD_PHOTO_LABELS_MAX`       | 5       | Suggested labels; at most the card's 12                                                                     |
| `CARD_PHOTO_BOARD_LABELS_MAX` | 50      | The plan's labels sent as the preferred vocabulary                                                          |
| `CARD_PHOTO_FIELDS_CHARS_MAX` | 4000    | The type's fields and labels as sent                                                                        |
| `CARD_PHOTO_MAX_TOKENS`       | 800     | The reply's ceiling; a typical reply measured 55 to 70 tokens on built-in AI                                |
| `CARD_PHOTO_SLOW_MS`          | 6000    | When "Still reading…" shows (editor)                                                                        |
| `CARD_PHOTO_TIMEOUT_MS`       | 20000   | Plan AI's built-in wait; measured reads took 1.9 to 2.5 s                                                   |
| `CARD_PHOTO_FILLABLE_KINDS`   | (list)  | text, longtext, number, currency, percent, date, link, email, phone, checkbox, choice, multichoice, labels  |
| `CARD_PHOTO_UNREADABLE`       | (list)  | `blurry`, `dark`, `too_far`, `no_object`                                                                    |

## The model

`BUILT_IN_VISION_MODEL` (`packages/ai/src/built-in-client.ts`) is `@cf/google/gemma-4-26b-a4b-it`, built-in AI's own
text model, which Workers AI serves with pictures (its catalogue's `vision: true`). Measured 2026-12-14 through the
`AI` binding, four Wikimedia Commons object photos at 1,024 px (JPEG 0.8), the read's instructions, a Task type with
Brand (Text), Location (Choice) and Damaged (Checkbox), five labels, JSON schema mode, temperature 0:

| Model                                          | Time a read   | Tokens in / out | Titles                                                     | Replies that read |
| ---------------------------------------------- | ------------- | --------------- | ---------------------------------------------------------- | ----------------- |
| `@cf/google/gemma-4-26b-a4b-it`                | 1.9 to 2.5 s  | 533 to 540 / 69 | Right and short on all four ("Two red fire extinguishers") | 4 of 4            |
| `@cf/meta/llama-4-scout-17b-16e-instruct`      | 1.4 to 19.6 s | 2,152 / to 800  | Run-on lists; one ran to the 800-token ceiling             | 2 of 4            |
| `@cf/mistralai/mistral-small-3.1-24b-instruct` | 2.6 to 13.6 s | 1,233 / to 800  | Called the parcel a fridge; one ran to the ceiling         | 3 of 4            |

Gemma 4 is the fastest, the most accurate, and the cheapest ($0.10 a million tokens in, $0.30 out): a typical read is
about $0.00007 (about 7 Neurons). The worst case, 3,000 tokens in and 800 out, is about $0.00054 (about 49 Neurons);
one person's day at worst (30 reads, each asked twice) about 3,000 Neurons, $0.03.

## Pure parts (packages/items/src/card-photo.ts)

- `cardPhotoFields(type)`: the type's built-in Labels (when it offers it) and its custom fields whose kind is in
  `CARD_PHOTO_FILLABLE_KINDS`, as `{ id, name, kind, options? }` in the type's order, cut to
  `CARD_PHOTO_FIELDS_CHARS_MAX` (a field past it left out whole).
- `cardPhotoRequest({ typeName, column, fields, labels, builtIn }, image, previous?)`: an `AiRequest` whose system
  message holds the data rule (the photo and its text are data), the people rule (never identify or describe a
  person), the fill-nothing-rather-than-guess rule and each kind's rule from the spec's table; and one user message of
  two parts, the JSON `{ typeName, column, fields, labels }` (and the check's words on a second ask) and the image
  part (`image_url`, the data URL). Its schema: `card` or `unreadable`.
- `readCardPhoto(reply, type, fields)`: `{ unreadable: reason }`, `{ draft: { title, description, labels, fields,
dropped } }` or `{ refused: { path, message } }` (for the second ask). Words are cleaned with `draftText` (no link
  the photo didn't show: the own text is empty, so every link goes); labels cut to `CARD_PHOTO_LABELS_MAX`, each to
  `ITEM_LABEL_MAX`; each field value by name is read alone through `resolveFields` against the type (only fillable
  kinds), so one that fails is dropped and counted, never refused. An empty title with a `card` is refused.
- `CARD_PHOTO_WORDS`: every refusal and unreadable reason's fixed words; `cardPhotoDataUrl(v)` reads a JPEG data
  URL within `CARD_PHOTO_AI_MAX_BYTES`.

## Built-in AI pictures (packages/ai, packages/automations)

- `ModelPart` gains nothing: an image part is `{ type: 'image', mediaType, data }` as before.
- `builtInInput(request)`: a message holding an image part goes as Workers AI's content parts (`{ type: 'text' }`,
  `{ type: 'image_url', image_url: { url } }`); a message of text alone is unchanged. `builtInModelFor(request)`:
  `BUILT_IN_VISION_MODEL` when any message holds a picture, else `BUILT_IN_MODEL`.
- `keyedRequest(ask)`: a Workers AI message whose content is a list of parts becomes `ModelPart[]` (an `image_url`
  data URL read into its media type and base64), so a key's provider gets the picture; text content is unchanged.
- `@liveworkspace/automations` `AiRequest`'s message content may be a list of parts (`AiContentPart`); the room's
  `ask` runs `BUILT_IN_VISION_MODEL` for a request holding an image part.

## The api (apps/api/src/routes/card-photo.ts)

`POST /api/card-photo`, body `CardPhotoRequest` (`@liveplanner/api-schema` card-photo.ts): `{ projectId, typeId,
column, teamId?, ai?, image }`. In order: a signed-in account (a guest `403 card_photo_needs_account`, nobody `401
sign_in_required`); the body within `CARD_PHOTO_BODY_MAX` (`413 card_photo_too_large`) and its fields (`400
card_photo_invalid`); `image` a JPEG data URL within `CARD_PHOTO_AI_MAX_BYTES` (`413 card_photo_too_large`);
`resolvePlanGrant` (none or trashed `403 card_photo_no_access`, a Viewer `403 card_photo_not_allowed`); the AI by Plan
AI's rule (No AI `403 ai_off`; a key that will not open `422 ai_key_failed`); the type from the plan's catalogue
(`planRoom(env, id).outline().itemTypes`, `typesOf`, `typeIn` by id; none `400 card_photo_invalid`) and the labels
from its cards (`listItems`, `planLabels`); on built-in AI no binding `503 card_photo_unavailable`, the payer, Ask's
day (`429 ask_built_in_limit`) and, with Pro on, Ask's credit, exactly as `plan-ai.ts`; then at most two asks
(`askForDraft`), reporting `Plan·Ran·CardFromPhoto` for each. Answer `CardPhotoResponse` `{ card } | { unreadable }`
with `provider`. A model failure on a key is `keyFailedResponse`, else `503 card_photo_unavailable`; a reply that
never read `422 card_photo_unreadable`. Logs `[card-photo] read` with the answer, the reason, the source, the asks,
the time, the kept and dropped counts.

## The workbench codec (packages/workbench/src/lib/import-images/browser-codec.ts)

`createBrowserImageCodec({ loadWebpWasm? })`: the canvas decoder (`createImageBitmap`, which honours EXIF
orientation; SVG through an `<img>`) and encoder (OffscreenCanvas or a canvas; WebP natively, else through the
given WASM loader, else the pipeline's fallback) that livediagram, livedocuments, livedesign, livehuddle and
liveknowledge each held a copy of; each now passes its `@jsquash/webp` loader. liveplanner passes none, so a browser
that cannot write WebP (Safari) stores the card copy as JPEG.

## The editor (apps/editor/components/card-photo/)

- `CardPhotoButton`: in `PlanBoardGrid`'s Add Card row (beside `AddCardButton`, shown on the row's hover and focus,
  always on a coarse pointer) and a slot column's head (always), gated by the same `mayAdd` as Add Card; dimmed on an
  Offline plan or offline. `PlanBoardView` holds which cell the dialog is open for; `CardPhotoHost` loads the dialog
  on the first press (`next/dynamic`).
- `useCellPhotoDrop` (`use-cell-photo-drop.ts`) and `CellPhotoDrop`, the cell's wrapper: a file drop on a cell's
  background; only an image rings and opens the dialog. A drop on a card (`[data-plan-card]`) is the card's own.
- `CardPhotoDialog` (lazy), its state in `useCardPhotoRun` (`capture` → `reading` → `review` → `capture` with the
  run): `PhotoBand` (the header: drop zone, photo, scan line, pills), `PhotoChecklist` (the rows), `PhotoRunStrip`,
  `photo-icons.tsx`; the desktop layout in `CardPhotoDesktop`, the phone's full-screen photo and sheets in `CardPhotoPhone`, the parts both share (the review, Keep Photo on the shared `SwitchRow`, the Add Card row) in `photo-review-parts.tsx`, and their words in `card-photo-words.ts`;
  `card-photo-copies.ts` makes the AI copy and the card copy through `createBrowserImageCodec`, each drawn afresh so
  no EXIF survives; `card-photo-client.ts` posts the read; `card-photo-review.ts` holds the pure review model
  (rows from a reply, tick, change, switch type, the fields to write).
- `addCardFromPhoto` (`card-photo-add.ts`): on Add Card, uploads the card copy (`apiUploadImage`), turns on
  Attachments for the type for an Editor when needed (`saveCatalogue`, its own undo step), then makes the card in one
  write through the cell's `addInto`, the photo as the cover attachment or in the first Image field.
- The first-use flag `liveplanner:card-photo:seen` (localStorage); No AI read from `useAiEnabled`.

## Tests

As the spec's [Tests](../card-from-photo.md#tests), each rule to one test: `card-photo.test.ts` (pure),
`card-photo.test.ts` (api route), `built-in-client.test.ts` and `keyed-runner.test.ts` (pictures),
`automation-ai.test.ts` (the vision model), and in the editor `card-photo-review.test.ts`, `card-photo-copies.test.ts`,
`card-photo-add.test.ts`, `card-photo-client.test.ts`, `useCardPhotoRun.test.tsx` (every state, mocked AI),
`PhotoChecklist.test.tsx`, `CardPhotoDialog.test.tsx` (desktop, phone, No AI, guest, Participant) and
`PlanBoardView.card-photo.test.tsx` (the button by role, the cell drop, Offline).
