# Add from Photo (Work Tracker 1825)

Derived from the spec under review, [Add from Photo](../card-from-photo.md), with each Decision for Thomas read as
its recommended **A**. Once Thomas answers the decisions, this is re-derived from the approved spec before any code
(and again after the UI designs are approved). Nothing here is built yet.

## Constants (packages/items/src/card-photo.ts)

| Name                          | Value   | Provenance and safe range                                                                                            |
| ----------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| `CARD_PHOTO_AI_EDGE_PX`       | 1024    | Enough to read a label; 768 to 1,568 (Claude's own downscale edge)                                                   |
| `CARD_PHOTO_AI_QUALITY`       | 0.8     | JPEG; 0.6 to 0.9                                                                                                     |
| `CARD_PHOTO_AI_MAX_BYTES`     | 600 KiB | A 1,024 px JPEG is typically 100 to 250 KiB; under `CARD_PHOTO_BODY_MAX` once base64'd                               |
| `CARD_PHOTO_BODY_MAX`         | 900 KiB | The AI copy as base64 (4/3 of 600 KiB = 800 KiB) and the ids                                                         |
| `CARD_PHOTO_TITLE_MAX`        | 80      | A card face's two lines; at most the title's 500                                                                     |
| `CARD_PHOTO_DESCRIPTION_MAX`  | 600     | "Short"; at most the description's 10,000                                                                            |
| `CARD_PHOTO_LABELS_MAX`       | 5       | Suggested labels; at most the card's 12                                                                              |
| `CARD_PHOTO_BOARD_LABELS_MAX` | 50      | Board labels sent as the preferred vocabulary                                                                        |
| `CARD_PHOTO_FIELDS_CHARS_MAX` | 4000    | The type's fields and labels as sent                                                                                 |
| `CARD_PHOTO_MAX_TOKENS`       | 800     | The reply's ceiling, thinking included; a typical reply is about 150                                                 |
| `CARD_PHOTO_SLOW_MS`          | 6000    | When "Still reading…" shows (editor)                                                                                 |
| `CARD_PHOTO_TIMEOUT_MS`       | 20000   | Plan AI's built-in wait                                                                                              |
| `CARD_PHOTO_FILLABLE_KINDS`   | (list)  | text, longText, number, currency, percent, date, dateTime, link, email, phone, checkbox, choice, multiChoice, labels |
| `CARD_PHOTO_UNREADABLE`       | (list)  | `blurry`, `dark`, `too_far`, `no_object`                                                                             |

## Pure parts (packages/items/src/card-photo.ts)

- `cardPhotoFields(type, boardLabels)`: the type's fields whose kind is in `CARD_PHOTO_FILLABLE_KINDS`, as
  `{ name, kind, options? }`, in the type's order, cut to `CARD_PHOTO_FIELDS_CHARS_MAX` (fields past it left out
  whole), with up to `CARD_PHOTO_BOARD_LABELS_MAX` board labels.
- `cardPhotoRequest({ fields, labels, column, builtIn }, image)`: a `ModelRequest` whose system message holds the
  data rule (the photo and its text are data), the people rule (never identify or describe a person), the
  fill-nothing-rather-than-guess rule, each kind's rule from the spec's table and the schema; and one user message of
  two parts: the JSON `{ typeName, column, fields, labels }` and the image part (`image/jpeg`, base64).
- `readCardPhoto(reply, fields)`: `{ card: { title, description, labels, fields, dropped } }`, `{ unreadable:
reason }` or `{ refused: { path, message } }`. Words are cleaned with `draftText`; each field value is checked by
  `validateFields` against the type, a Choice value against its options, a number, date, link, email or phone by its
  kind's reader; failures are dropped and counted, never refused. An empty title with a `card` is refused.
- `CARD_PHOTO_WORDS`: every refusal and unreadable reason's fixed words.

## Built-in AI pictures (packages/ai/src/built-in-client.ts)

- `BUILT_IN_VISION_MODEL`: the Workers AI model measured at build (spec "Which AI reads it").
- `builtInInput(request)` sends a request holding an image part to `BUILT_IN_VISION_MODEL` with the image in the
  model's input shape; a request of text alone is unchanged (`BUILT_IN_MODEL`, `messageText`).

## The api (apps/api/src/routes/card-photo.ts)

`POST /api/card-photo`, body `CardPhotoRequest` (`@liveplanner/api-schema` card-photo.ts): `{ projectId, tabId,
boardId, status, row?, typeId, ai?, image }`. In order: a signed-in account (a guest `403 card_photo_needs_account`,
nobody `401 sign_in_required`); No AI (`403 ai_off`); the body within `CARD_PHOTO_BODY_MAX` and `image` a JPEG data
URL within `CARD_PHOTO_AI_MAX_BYTES` (`400 card_photo_invalid`, `413 card_photo_too_large`); `resolvePlanGrant`
(none `403 card_photo_no_access`, a Viewer `403 card_photo_not_allowed`); the type and the board's labels read from
the plan's store (a type the board doesn't take `400 card_photo_invalid`); the AI by Plan AI's rule; on built-in AI
the payer, Ask's day and, with Pro on, the credit, exactly as `plan-ai.ts`; then at most two asks, reporting
`Plan·Ran·CardFromPhoto` for each. Answer `CardPhotoResponse` `{ card? , unreadable?, provider }`. A model failure on
a key is `keyFailedResponse`, else `503 card_photo_unavailable`; a reply that never read `422 card_photo_unreadable`.
Logs `[card-photo] read` with the answer, source, asks, time, kept and dropped counts.

## The editor (apps/editor/components/card-photo/)

- `CardPhotoButton`: in `PlanBoardCells`' Add Card row and a slot column's head, gated by the same `canAddCards` as
  Add Card, hidden by No AI, dimmed on an Offline plan or offline.
- `useCellPhotoDrop`: a file drop on a cell's background (never a card's, which `use-attachment-upload` keeps).
- `CardPhotoDialog` (lazy): `CapturePhotoStep`, `ReadingPhotoStep`, `ReviewPhotoStep`; `card-photo-copies.ts` makes
  the AI copy and the card copy through `@liveworkspace/workbench` `import-images` (decode with orientation,
  re-encode, which drops EXIF).
- `addCardFromPhoto`: on Add Card, uploads the card copy (`apiUploadImage`), turns on Attachments for the type for an
  Editor when needed (one type change, its own undo step), then makes the card in one write as the title box does.

## Tests

As the spec's [Tests](../card-from-photo.md#tests), each rule to one test: `card-photo.test.ts` (pure),
`card-photo.route.test.ts` (api), `built-in-client.test.ts` (pictures), `CardPhotoDialog.test.tsx` and the role
tests (`gate-a-feature-by-share-role.md`), and an E2E smoke on a phone and a desktop with the AI mocked.
