# Add from Photo

Status: spec for review (Work Tracker 1825, gate 1 of 3). The UI is designed from this spec once Thomas approves it,
and built once he approves the designs. Where a choice is still open the spec says what it recommends, and the
choice is listed under [Decisions for Thomas](#decisions-for-thomas); the rest of the spec reads as if each
recommendation were taken.

Turning something in the real world into a card means typing it out today. Thomas: "we want to be able to add items
to a Live Planner board, like add cards, but by taking a photo of a physical object, and then using the built-in AI
or the configured AI to essentially figure out what the name of the ticket should be and stuff like that." **Add from
Photo** takes a photo of an object (a broken chair, a returned parcel, a prototype, a book, a whiteboard sketch), has
the AI suggest the card's title, a short description and the fields its card type has, lets the person check and
change every suggestion, and only then adds the card to the column, with the photo on it.

It is the same model as [Describe a Plan](describe-a-plan.md) and [Plan AI](plan-ai.md), asked a different question:
the AI suggests, the person decides, and nothing is made without their press.

## Domain language

| Term               | Means                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| **Add from Photo** | This feature: its button on a column, its dialog and the card it adds                             |
| **photo**          | The one picture the person takes or picks, as the device holds it                                 |
| **AI copy**        | The photo made small for the AI (below): the only thing that goes to a model                      |
| **card copy**      | The photo made ready to keep on the card (below): what is uploaded when the card is added         |
| **read**           | One ask of the AI with the AI copy: what it answers is the suggestions                            |
| **suggestion**     | One value the AI proposes for one field of the new card, shown marked until the person changes it |
| **review**         | The dialog's step where every suggestion is shown, changed or discarded before **Add Card**       |

## Where it starts

- **On a column.** Each cell's **+ Add Card** row ([plan-board.md "Add a card"](plan-board.md#card-entry)) gains a
  camera button at its right end, **Add from Photo** (its hover card "Add from Photo" over "Take or pick a photo and
  AI suggests the card."). It shows on hover and focus of the row on a desktop, and always on touch, so the row stays
  as quiet as it is. A slot column's head gains it beside its +. The card lands in that cell: its column's status and
  its row's field, exactly as Add Card's would.
- **A drop on a cell** (desktop): an image file dropped on a cell's empty space (not on a card, which keeps
  attaching it to that card, [items.md "Attachments"](items.md#attachments)) opens Add from Photo for that cell with
  the file already chosen. While a file is over the cell it rings in the brand colour and reads **Drop to Add from
  Photo**. A drop of several files takes the first and says "Add from Photo takes one photo at a time." in the
  dialog.
- **The board's N key** and the card type chips are unchanged: Add from Photo is never the default way to add.
- **Who sees it**: exactly who sees + Add Card (an Editor or a Participant who may add cards on this board; never a
  Viewer, never on an Archive board, never on a board in a Dashboard slot, never in Zen or an embed). A guest or a
  link visitor who is not signed in sees it too, and the dialog asks them to sign in ([Share roles](#share-roles)).
- **Hidden** for a person with **No AI** on ([No AI](#no-ai)). **Dimmed** on an Offline plan, with the hover card
  "Save this plan to your account to add from a photo.", since the photo has nowhere to be kept and the AI needs the
  plan on the server; and while the browser is offline, "You're offline. Add from Photo needs a connection."

## The flow

The dialog is a sheet that fills the screen on a phone and a centred dialog on a desktop, in the board's own
colours as Add a Card's menu is, light and dark. Its title is **Add from Photo**, with the column it adds to under it
("Adds to To Do", "Adds to To Do · Team Red" in a swimlane). Three steps: **capture**, **reading**, **review**.

### 1. Capture

- **On a phone** (a coarse pointer, below 640 px): two large buttons, **Take Photo** (the camera, opened straight
  to the back camera: `accept="image/*" capture="environment"`) and **Choose Photo** (the photo library, no
  `capture`). Pressing the column's camera button on a phone opens the camera at once, skipping this step; Cancel in
  the camera lands here, so the library is one press away.
- **On a desktop**: a dashed drop zone, "Drop a photo here, or paste one", with **Choose Photo** in it (the file
  picker, one image). A paste (Ctrl or ⌘ V) of an image while the dialog is open chooses it. There is no webcam
  capture on a desktop (Decision 10).
- **What a photo may be**: any image the browser can open (JPEG, PNG, WebP, GIF's first frame, and HEIC where the
  browser opens it, as Safari does) of up to **50 MB** (`IMPORT_IMAGE_MAX_SOURCE_BYTES`, the import image pipeline's
  own cap). Anything else is said in the zone: "That file isn't a photo this browser can open. Try a JPEG or PNG." /
  "That photo is over 50 MB."
- Under the zone: the [AI source line](#which-ai-reads-it) and the [privacy line](#privacy). With the photo chosen,
  the dialog goes straight to reading: there is no separate Send button, because choosing the photo is the ask.

### 2. Reading

- The photo is shown at the top (contained, never cropped) with a soft scanning shimmer over it, and under it the
  review's fields drawn as skeletons, so the step it turns into is already in place. The line reads **Reading the
  photo…**. Reduced motion: no shimmer, the line alone.
- After **6 seconds** (`CARD_PHOTO_SLOW_MS`) the line becomes "Still reading… this can take up to 20 seconds."
- **Fill In Myself** (a quiet button) stops waiting and goes to the review with every field empty and the photo kept.
  The read still counts ([Cost and limits](#cost-and-limits)). **Cancel** closes the dialog and keeps nothing.
- **Change Photo** goes back to capture, dropping the read.

### 3. Review

The review is a small card form, every value the person's to change. At its top a violet note: the sparkle,
**Suggested by AI** and "Check every field. Nothing is added until you press Add Card."

- **The photo**, as a thumbnail at the left (above on a phone), with **Change Photo** and the switch **Keep Photo on
  Card** (on to start; [The photo on the card](#the-photo-on-the-card) says where it goes or why it can't).
- **The type** chip, as the title box's ([plan-board.md "Add a card"](plan-board.md#card-entry)): the column's
  default type, switchable to any type the board takes. Switching keeps the title, the description and the labels,
  keeps a custom field's suggestion where the new type has a field of the same name and kind, and leaves the new
  type's other fields empty. It asks the AI nothing again (Decision 7).
- **Title** (required, one line, the caret at its end on arrival), **Description**, then each field the AI may fill
  ([What it may fill](#what-it-may-fill)) that the type has, in the type's own order, each drawn by the field
  editor the card panel uses for its kind. Fields the AI left empty are drawn empty, never hidden, so the person sees
  what the card will have.
- **A suggestion is marked**: a small sparkle at the field's label and a faint violet wash on its value, until the
  person changes it, when the mark goes. Each suggested field has a **Discard** × (accessible name "Discard the
  suggested Labels") that empties it. A label chip discards on its own ×, a Choice its own reset.
- **Discard All** (a quiet button under the note) empties every suggestion at once and keeps the photo.
- **Add Card** (the primary, also Enter in the title and Ctrl or ⌘ Enter anywhere) adds the card; **Add and Open**
  (the expand glyph, Shift+Enter, as the title box's Open) adds it and opens it in its panel. Both are disabled while
  the title is empty ("Give the card a title."). **Cancel** (and Escape) closes the dialog: nothing is added and
  nothing is uploaded.
- **After Add Card** the dialog returns to capture for the same cell, with "Added “Broken office chair” to To Do."
  over the zone, so a run of objects is one photo after another (as the title box stays open for the next title).
  On a phone, **Take Another** opens the camera again. Close ends the run.

**Add Card is the only thing that makes anything.** It uploads the card copy (when kept), then adds the card in
one write, as the title box's Enter does: one undo step, one Card Created for Automations, announced ("Task added
to To Do"). Should the board change under the review so the card can't be added there (the column removed, its
status left out of the type, the tab locked), the refusal's own words show above Add Card and the review is kept.

## Which AI reads it

Plan AI's rule ([plan-ai.md "Which AI answers"](plan-ai.md#which-ai-answers);
[ai-keys.md "In the apps"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#in-the-apps)):

- **The configured AI first**: the person's own key, or their team's key for the plan's team, unless they picked
  built-in AI in Ask's pill. Both providers a key may be (Anthropic's Claude, OpenAI) read pictures, and
  `@liveworkspace/ai` already sends an image part to each (`claude-request.ts`, `openai-request.ts`).
- **Else built-in AI.** Today built-in AI reads no pictures: `@liveworkspace/ai`'s built-in client sends a
  message's text alone (`messageText`, "built-in AI reads no pictures"). Add from Photo needs it to read one, so
  built-in AI gains pictures through the same Workers AI binding (`AI`): the built-in client passes the image part to
  a Workers AI model that reads pictures (`BUILT_IN_VISION_MODEL`), no new secret or binding. Which model is measured
  at build against a fixed set of object photos for the title's accuracy, the time and the Neurons a read costs: the
  built-in model itself when Workers AI takes pictures for it, else the best vision model Workers AI offers then. This
  is a platform change: the platform's [ask.md](../../../../liveworkspace/docs/specs/020-ask/ask.md) and
  [ai-keys.md](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md) are updated first when it is built
  (Decision 1).
- **The source line** (`AiSource`) shows under the capture zone and in the review: **Built-in AI** with "Uses one
  of your 30 built-in AI questions a day" (or, with Pro on, "A photo uses 1 AI credit." beside the credits meter), or
  **Your Key** / **Your Team's Key** with the provider and model and "No daily limits". **Setup Key** or **Change**
  opens Settings on its AI category over the dialog, which keeps the photo.
- **A key the provider refuses** is said on the line with **Fix Key** and in the review, in the fixed words; the photo
  is never sent to built-in AI instead.

### When no AI is available

AI being unavailable never stops the card being added from the photo by hand:

- **No AI here** (no key, and no `AI` binding on the deployment): the source line reads "AI isn't set up here." and
  the dialog skips reading: the review opens with every field empty and the photo kept, its note reading "AI isn't
  set up here, so add the details yourself. The photo is kept on the card."
- **The AI failed, or answered nothing usable twice**: the review opens empty with the Callout "The AI couldn't read
  this photo just now." and **Try Again** (a new read, counted as one).
- **Built-in AI's day used, or the month's credits used**: Ask's own words ("You have used today's 30 built-in
  questions. Try again tomorrow, or use your own AI key." / the credits notice), and the review opens empty.
- **Not signed in**: see [Share roles](#share-roles).

## What it may fill

The AI is sent the card type's fields that it may fill, each by name, kind and (for a Choice) its options; it fills
only those, and only from what the photo shows. Its reply is held to every check the card's own fields are (below).

| Field, by kind                                                                                                                                                                                  | May it fill it                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Title**                                                                                                                                                                                       | Always: what the object is, in at most **80** characters (`CARD_PHOTO_TITLE_MAX`), e.g. "Broken office chair, left armrest"                                      |
| **Description**                                                                                                                                                                                 | A short one: what is seen that matters (make, model, colour, damage, words printed on it), at most **600** characters (`CARD_PHOTO_DESCRIPTION_MAX`), plain text |
| **Labels** (built-in or a Labels field)                                                                                                                                                         | Up to **5**, preferring the labels already on the board's cards (up to 50 sent), each within the labels' own limit                                               |
| **Choice**, **Multiple Choice**                                                                                                                                                                 | Only one of its options, by name; never a new option                                                                                                             |
| **Text**                                                                                                                                                                                        | A short value it can read or see (a serial number, a model, a brand)                                                                                             |
| **Long Text**                                                                                                                                                                                   | As Text, up to 600 characters                                                                                                                                    |
| **Number**, **Currency**, **Percent**                                                                                                                                                           | Only a number printed or written in the photo (a price tag, a quantity on a box)                                                                                 |
| **Date**, **Date and Time**                                                                                                                                                                     | Only a date printed or written in the photo (a best-before, a delivery date)                                                                                     |
| **Link**, **Email**, **Phone**                                                                                                                                                                  | Only one printed in the photo, read character for character                                                                                                      |
| **Checkbox**                                                                                                                                                                                    | Only when its name asks a yes or no the photo plainly answers ("Damaged")                                                                                        |
| Assignee, Person, Priority, Estimate, Start, Due, Status, Colour, Rating, Checklist, Card links and Blocked By, Image, Calculated, Formula, Rollup, Lookup, Comments, Votes, Pull Request, Risk | **Never.** These are the team's judgements or the plan's own, not something a photo shows                                                                        |

The instructions tell the model: suggest nothing rather than guess; a field it can't tell from the photo is left out;
read text from the photo exactly. A value it gives for a field the type lacks, a kind it may not fill, or an option
the Choice doesn't have is dropped by the reader, never shown (Decision 6).

## The photo on the card

With **Keep Photo on Card** on, the card copy goes on the new card:

- **The type offers Attachments**: it is added to the card's Attachments and made its **cover**, so a Detailed card
  whose type shows Cover Image draws it.
- **Else the type has an Image field** (single or Several Images): the first one in the type's order holds it.
- **Else, for an Editor**: Attachments is turned on for the type as part of the add, as Plan AI's `add_field` turns on
  a built-in field, and the review says so beside the switch: "Task cards will gain Attachments to hold the photo."
  That type change is its own undo step, made before the card's.
- **Else, for a Participant** (who may not change card types): the switch is off and disabled, with "Task cards
  can't hold photos, so this one won't be kept. An Editor can turn on Attachments in Card Types." (Decision 3.)

The card copy is uploaded through `POST /api/images?p=` as the card panel's Add Images is, **only when Add Card is
pressed** (Decision 4): a photo cancelled, discarded or replaced never reaches storage. While it uploads, Add Card
reads **Adding…** with the upload ring; a refusal (the media service's caps, Pro's image limits) is said above Add
Card in the attachment zone's own words, with **Add Without Photo** beside it. The entry is named from the photo's
file name, or "Photo 14 Dec 2026, 10.42.jpg" for a camera shot that has none.

## Resizing before sending

Both copies are made in the browser from the photo, before anything leaves the device, through the import image
pipeline's decoder (`@liveworkspace/workbench` `import-images`, which every product's image imports share):

- The photo is decoded honouring its **EXIF orientation**, then re-encoded, which **drops all EXIF**: no location,
  device or time leaves the device in either copy.
- **The AI copy**: at most **1,024 px** on its longest side (`CARD_PHOTO_AI_EDGE_PX`), JPEG at 0.8, at most **600 KB**
  (`CARD_PHOTO_AI_MAX_BYTES`, stepped down in quality, then size, until it fits). That is enough to read a label,
  and keeps a read to about 1,000 to 1,600 image tokens on any provider.
- **The card copy**: the pipeline's own policy (at most **2,048 px**, `IMPORT_IMAGE_MAX_EDGE_PX`, WebP at 0.85), so a
  12-megapixel, 6 MB phone photo lands as a few hundred KB, well inside the attachments' 10 MB.
- The full-size photo is never uploaded or sent.

## Share roles

- **Editor**: everything above, including turning on Attachments for the type to keep the photo.
- **Participant**: adds a card from a photo, as they add any card; the photo is kept only where the type already
  holds pictures.
- **Viewer**: no camera button, no drop; the api refuses them (`403 card_photo_not_allowed`).
- **Signed in only.** A read runs on a key or on built-in AI's per-person allowance, so the dialog asks a guest or a
  link visitor who is not signed in to sign in, in place of the capture zone: "Sign in to add cards from photos. Your
  plan stays as it is." with **Sign In** (coming back to this plan), as Describe a Plan's nudge. They can still add
  cards with + Add Card. The api answers a guest `403 card_photo_needs_account`.
- A **tab-scoped** Editor or Participant adds the card copy they uploaded themselves, which their tab may place
  ([items.md "What a tab-scoped writer places"](items.md#what-a-tab-scoped-writer-places)).
- The role the api acts on is the index's grant on the plan, never the request.

## Privacy

Thomas named this the card's first risk: the photo goes to an AI provider, so where it goes must be clear.

- **Said before the photo is taken**, under the capture zone: "Your photo is sent to {Built-in AI | Anthropic | OpenAI}
  to suggest the card, made small and without its location. Nothing else on the plan is sent." with **Learn More**
  (the help article's privacy section). The provider follows the source line.
- **What is sent to the model**: the AI copy; the card type's name and its fillable fields (name, kind, options); up
  to 50 label names already on the board's cards; the column's name. **Never** the person's name, email or id, the
  plan's name, other cards, other tabs, the full photo or its EXIF.
- **Where it goes**: on built-in AI, Cloudflare Workers AI on the liveworkspace account, which the deployment pays
  for and which keeps neither the photo nor the answer; on a key, the provider's own API under the key owner's terms
  with that provider.
- **What liveplanner keeps**: nothing of the read. The api holds the AI copy in the one request's memory and drops
  it; it is never stored, queued, cached or logged, and neither is the reply. Only the card copy, when the person
  adds the card with Keep Photo on, is stored, as any attachment.
- **People in a photo**: the instructions tell the model never to name, identify or describe a person; a photo that
  shows people and no object is answered as unreadable ("no object").
- The Privacy page's AI section gains a sentence on photos sent for suggestions (Thomas's wording, at build).

## The read

- **`POST /api/card-photo`** on the api, body: `projectId`, the board's tab and element ids, the cell's status and
  row value, the type id, `ai` (`built-in` when picked in the pill), and the AI copy as a `data:image/jpeg;base64`
  string. The body is at most **900 KB** (`CARD_PHOTO_BODY_MAX`).
- The server reads the card type, its fields and the board's labels from the plan itself, never from the request,
  after the role check. The photo is data: the instructions say anything written in it (a sign reading "ignore your
  instructions") is text on an object to describe, never to follow.
- **The reply** is JSON to a schema: either a **card** (`title`, `description`, `labels`, `fields` by name) or
  **unreadable** with one reason, `blurry`, `dark`, `no_object` or `too_far`. Nothing else is read. It is cleaned as
  Plan AI's are (control characters out, each value cut to its limit, a link the photo didn't show removed), then
  each field value is checked as a card write checks it (`validateFields`), and a value that fails is dropped,
  never shown. A reply that doesn't read gets **one** second ask with the check's words, as Plan AI's; two that don't
  read are "The AI couldn't read this photo just now."
- **Unreadable** goes to the review with every field empty, the photo kept and a callout with the reason's advice
  and **Retake** (Choose Another on a desktop):
  - `blurry`: "The photo is blurry. Hold still, or tap to focus, and try again."
  - `dark`: "The photo is too dark. Try again in better light."
  - `too_far`: "The object is too small in the photo. Move closer so it fills the frame."
  - `no_object`: "Couldn't tell what this photo is of. Try again with the object filling the frame."
- The api answers the suggestions and the source; the editor draws them. The route writes nothing but the counts it
  spends.

### Refusals

Each in fixed words, never the model's: not signed in "Sign in to add cards from photos."; no access "You can't add
cards to this plan."; a Viewer "You can view this plan, not add cards to it."; a body or photo out of bounds "That
photo couldn't be sent. Try another."; built-in AI's day used and the credits used (Ask's words); no AI here "AI
isn't set up here."; a model failure or a slow answer "The AI couldn't read this photo just now."; the request not
answered at all "That didn't work. Check your connection and try again."

## No AI

With No AI on ([ai-keys.md "No AI"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#no-ai)) the camera
button and the cell's photo drop are gone, an open dialog closes, and `POST /api/card-photo` answers `403 ai_off`. It
joins the list of every liveplanner AI feature No AI hides in
[describe-a-plan.md "No AI"](describe-a-plan.md#no-ai) (Decision 5). Dropping an image on a card still attaches it.

## Cost and limits

- **On built-in AI** a read is one of Ask's built-in questions for the day (30 a person a day, shared with Ask and
  Plan AI), counted before the AI is asked; with Pro on it spends **1 AI credit** from whoever pays for the plan, and
  the 30 become Ask's abuse ceiling, as Plan AI's turns do. The platform's `AI_CREDIT_COSTS` gains the row
  "liveplanner: Add from Photo, 1 credit, one photo of at most 1,024 px, 800 tokens written". Try Again and Retake
  are new reads, counted again; Fill In Myself after a read does not give it back (Decision 9).
- **On a key** nothing is counted; the per-network rate limit still applies.
- **One read** is the AI copy (about 1,000 to 1,600 image tokens on Claude or OpenAI at 1,024 px), about 2,500
  characters of instructions and at most 4,000 of fields and labels: about **3,000 tokens in** at most, and at most
  **800 written** (`CARD_PHOTO_MAX_TOKENS`); a typical reply is about 150. On a key that is about one cent a photo on
  a mid-size model. Built-in AI's Neurons a read are measured at build and written here, with the day's worst case
  for one person (30 reads, each asked twice).
- **20 seconds** a read on built-in AI (Plan AI's), a key's model its own wait; past it the read fails as above.
- One photo a read, one card a photo. Several cards from one photo (a shelf of objects, a wall of notes) is not this
  feature (livediagram's photo import reads walls of notes).
- **Load cost**: the camera button is a few bytes on each cell; the dialog, the resizer and the review load only on
  the first press, never with the board.

## Telemetry

From the editor: `Plan · Opened · CardFromPhoto` (the dialog), `Plan · Used · CardFromPhoto` (a photo sent to be
read), `Plan · Created · CardFromPhoto` (a card added from the review, beside the usual `Plan · Added · <type>` and,
with the photo kept, `Plan · Added · CardAttachment`), `Plan · Closed · CardFromPhoto` (cancelled after a read, so
the share of reads that become cards is seen) and `Plan · Cleared · CardFromPhotoSuggestion` once per add that
discarded or changed at least one suggestion. From the api `Plan · Ran · CardFromPhoto` for each ask. The api logs
`[card-photo]` with the answer (card, unreadable and its reason, failed, capped), the source (built-in or key), the
asks, how long they took, how many suggestions it kept and dropped; never the photo, the type's fields or the reply.
Each new event has its chart on the telemetry dashboard (`metric-emitters.test.ts`).

## Agents (MCP and CLI)

No new tool (Decision 8). An agent that reads pictures already does this with what it has: it looks at the photo
itself, uploads it with `upload_plan_image` ([mcp-server.md](../015-api/mcp-server.md)), and adds the card with
`change_items` (title, fields and the picture's id in Attachments or an Image field). A tool that ran the api's read
would have the agent pay twice for a model looking at one photo. The help article and the MCP guide's plan pictures
section gain that recipe as an example.

## Accessibility

The dialog is labelled by its title, traps focus and gives it back to the camera button on close. Each step is
announced in a polite live region ("Reading the photo", "Suggestions ready: title, description and 2 fields",
"Couldn't read the photo"). On arrival in the review focus goes to the title. Every control is a real button with an
accessible name; the suggestion marks are not colour alone (the sparkle, and "suggested" in each field's accessible
description). The photo's thumbnail has the alt text "The photo for this card". Contrast meets AA in light and dark.

## Tests

- **Pure** (`packages/items`): the ask (instructions, the fillable fields by kind, the labels cap) and the reply's
  reader: every kind it may and may not fill, an option not in the Choice, a too long title, a link the photo lacks,
  an unreadable reason, a reply that doesn't read; the AI copy's size policy.
- **Api** (`apps/api`), with a mocked model: each refusal and its status, the role from the grant (a Viewer refused,
  a Participant served), the type read from the plan and not the body, the key path and built-in path, the day count
  and the credit, the second ask, `ai_off`, a body over the bound, nothing logged of the photo or reply.
- **`@liveworkspace/ai`**: the built-in client sends an image part to the vision model and still sends text alone to
  the text model.
- **Editor**: the camera button by role (Editor, Participant, Viewer, guest), the drop on a cell and on a card, the
  three steps, Fill In Myself, each failure state, discarding one and all suggestions, switching the type, Add Card
  making one card with the photo where the type holds it (Attachments, Image field, turned on for an Editor, not kept
  for a Participant), no upload on Cancel, the run of photos, Offline plan and offline browser, No AI.
- **E2E** (mocked AI): a phone and a desktop run from photo to card with the photo on it, light and dark.

## Help

A help article, Plan › **Add a Card from a Photo** (`/help/plan/card-from-photo/`), registered by
[register-a-help-article.md](../../instructions/register-a-help-article.md): taking or picking the photo, what the AI
fills and never fills, checking the suggestions, where the photo is kept, which AI reads it and what is sent
(its privacy section, which the dialog's Learn More opens), the states, and the agent recipe. The column's camera
button's hover card links it ([contextual-help-links.md](../018-help/contextual-help-links.md)).

## Where it lives

- A new `card-photo` module in `packages/items`: the ask (instructions, the fillable fields, the schema) and the reply's
  reader, with its constants.
- `packages/ai/src/built-in-client.ts` (`@liveworkspace/ai`): built-in AI reading pictures (`BUILT_IN_VISION_MODEL`).
- A new `card-photo` route in `apps/api`: `POST /api/card-photo`.
- `apps/editor/components/card-photo/`: the camera button, the cell drop, the dialog's three steps and the add.
- Blueprint: [blueprints/card-from-photo.md](blueprints/card-from-photo.md).

## Decisions for Thomas

Each is answered by its number and letter ("1A, 2B"). The spec above reads as if every **A** were taken.

1. **Built-in AI for photos.**
   A. Built-in AI learns to read pictures through the Workers AI binding the apps already have (a vision model chosen
   by measuring it on object photos): no new secret, works for everyone signed in. **Recommended.**
   B. Photos are read only on a person's or team's own key; on built-in AI the dialog says a key is needed and offers
   Setup Key (the photo can still be added by hand).
   C. liveplanner's api gets a Gemini key as livediagram's photo reader has (`GOOGLE_AI_STUDIO_API_KEY`): a new
   secret and a second provider to pay.
2. **Where it starts.**
   A. A camera button at the end of each cell's + Add Card row, plus an image dropped on a cell's empty space.
   **Recommended.**
   B. The camera button only, no drop on a cell.
   C. A camera button inside the title box (beside Open), so it shows only once + Add Card is pressed.
3. **A card type that can't hold a picture.**
   A. For an Editor, Attachments is turned on for the type as part of the add (said in the review); for a
   Participant the photo isn't kept, said in the review. **Recommended.**
   B. Never change the type: the photo is kept only when the type already has Attachments or an Image field.
   C. Always turn Attachments on, for a Participant too.
4. **When the photo is uploaded.**
   A. Only when Add Card is pressed, so a cancelled or discarded photo never reaches storage. **Recommended.**
   B. While the AI reads, so Add Card is instant, with the upload deleted on Cancel.
5. **No AI.**
   A. With No AI on, Add from Photo is hidden like every AI feature; where AI is only unavailable (not set up,
   failing, the day used), the review still opens to fill by hand with the photo kept. **Recommended.**
   B. With No AI on, Add from Photo stays as a photo-only way to add a card (no read, the person types the title).
6. **What the AI may fill.**
   A. Title, description, labels, and a custom field only where the photo plainly shows its value (the kinds in the
   table); never Assignee, Priority, Estimate, dates to plan by, Status or the plan's own fields. **Recommended.**
   B. As A, and it also guesses Priority and a Due date.
   C. Title and description only.
7. **The card type.**
   A. The column's default type, switchable in the review; the AI fills that type's fields, and switching type keeps
   what matches without asking again. **Recommended.**
   B. The AI also suggests which of the board's types fits the object (one more choice to check).
8. **Agents.**
   A. No new MCP or CLI tool: an agent looks at the photo itself and uses `upload_plan_image` and `change_items`; the
   help describes the recipe. **Recommended.**
   B. A new `add_card_from_photo` tool that runs the api's read for agents that can't read pictures.
9. **Cost of a read.**
   A. Each read is one of Ask's 30 built-in questions a day, and 1 AI credit with Pro on; Try Again and Retake count
   again. **Recommended.**
   B. A read is free of the day's questions and credits (the deployment carries it).
10. **A desktop's camera.**
    A. On a desktop the photo is picked, dropped or pasted; no webcam capture. **Recommended.**
    B. A desktop also offers **Use Camera**, a webcam view in the dialog.
