# Send Feedback

People have no quick way to tell us how a product feels or what is getting in their way. **Send Feedback** is one
window, the same in every app, opened from a smiley in each app's footer and on each landing page. What it sends
becomes a card on the liveworkspace Feedback board, through that plan's Incoming Webhook
([liveplanner automations.md "Incoming Webhook"](../../../../liveplanner/docs/specs/026-plan/automations.md#incoming-webhook)):
no service of its own, no table, nothing kept here (Work Tracker 1583; owner, 2026-12-16: "when somebody completed a
submission in the UI, we send a web hook that we can then configure to create cards in a liveplanner board").

The engineering detail is in [blueprints/feedback.md](blueprints/feedback.md).

## Where it is

- **Every editor and the Explorer**: a smiley icon in the footer's control cluster, just left of the notification
  bell, with no label. Its hover card, the shared `HoverCard` that Settings and the bell beside it wear, is titled
  **Send Feedback** over "Tell us what you like or what's in the way.", and its `aria-label` reads **Send Feedback**. It
  has the footer's button size and hover (`CHROME_BTN`). On a phone the bar leaves it out, as it does the bell and the
  light and dark pair, so the tabs have that room: there it is the **Feedback** tile in the Apps drawer
  ([phone-apps-drawer.md](../011-workbench/phone-apps-drawer.md) "The Apps drawer"), which opens the same window
  (owner, 2026-12-17: "On mobile move the feedback button from the footer into the mobile menu").
- **Every landing page** (each product's marketing site, liveworkspace.app's pages, the help centre): wherever the light
  and dark switch floats on the right (the page-edge rail's Appearance card, from `xl`), the smiley sits directly
  under it in the same card, a hairline between them, with the same size and hover as the switch.
- Pressing it opens the window. Its code loads the first time it is pointed at, focused or pressed, so a footer and a
  landing page carry only the button.

## The window

One shared window (`@liveworkspace/feedback`), every app's alike: the shared `Dialog`, centred from `sm` with a steady
height (its body scrolls), and on a phone a sheet docked to the bottom edge (`phoneSheet`), with its grab handle.

1. **The header**: the illustrated hero header (`HeroDialogHeader`) with art of its own
   ([dialog-hero-header.md](../004-index/dialog-hero-header.md) "Send Feedback"), titled **Send Feedback**, its line
   "Tell us what you like or what's in the way.", and the close button.
2. **How Do You Feel?**: five feelings in one row, in this order, left to right: **Frustrated**, **Confused**,
   **Okay**, **Happy**, **Love It** (owner: "Frustrated on the left, love it on the right"). Each is a face over its
   name, a toggle button (`aria-pressed`). Pressing one picks it (its face and border take the feeling's colour, a
   scale from red to green: rose, orange, amber, lime, emerald, so the two ends never read alike);
   pressing the picked one again unpicks it, so none is picked. At most one is picked.
3. **The explanation**: a free-text box under the label **What's Happening?**, placeholder "What were you doing, and
   what did you expect to happen?". It becomes the card's description as written (owner: "This becomes the
   description"); nothing on screen says so.
4. **Show Us** (Optional): a dashed tile, **Capture Part of the Screen**, "Any text is blocked out before it leaves
   your device". It steps the window aside and lays the capture overlay over the page (below). Once taken, the tile
   becomes the preview: the very image that will be sent, "Text hidden. This is exactly what we'll see.", with
   **Retake** (the overlay again) and **Remove**. While it is drawn the preview's frame stands there already, a spinner
   where the image will be, with "Blocking Out Text…"; a capture that
   fails says "That part of the screen couldn't be captured. Try again." and the tile stays, so it can be tried again.
5. **You Can Reply to Me by Email**: a row with the house iOS-style switch (`Switch`), "We'll only use it to answer
   this feedback", off by default. On, an email field opens under it: filled from the account when signed in,
   editable, empty otherwise. The address is sent only while the switch is on; with it on, the address must look like
   one ("That doesn't look like an email address.").
6. **Cancel** and **Send Feedback**, at the window's foot, right aligned on a desktop; on a phone both full width,
   Send Feedback above Cancel.

**Send Feedback is disabled** until a feeling is picked or some text is typed. Pressing it shows **Sending…** (the
button busy, the window not closable). Sent, the body becomes **Thanks, We've Got It**, "Your feedback goes straight
to the team." and, with the switch on, "We may reply to <address>.", then **Done**. Nothing names liveplanner, the
board or the project (owner: "Don't show sent with liveplanner or the project"). A refusal keeps everything as it was
and says why in one line under the form:

| Answer                 | What it says                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 429                    | "You've sent feedback a few times in a short while. Please wait a minute and try again."                                                                            |
| 503                    | "Feedback can't be sent right now. Please try again later."                                                                                                         |
| 413                    | "That screenshot is too large to send. Retake a smaller part, or remove it."                                                                                        |
| no answer in time      | "That took too long to send. What you wrote is still here: check your connection and try again." With a screenshot: "…: try again, or remove the screenshot first." |
| anything else, or none | "We couldn't send your feedback. Please try again."                                                                                                                 |

A send ends by itself after 30 seconds, plus what a slow line (about 320 kbit/s) needs to carry the screenshot, so a
stalled connection never holds the window open.

**The page address and the app** go with every report and are never shown in the window. The address is the page's
origin and path, without its query or fragment (a share link's code or a grant never leaves).

## Capturing part of the screen

The window steps aside (closed, its state kept) and a dimmed overlay covers the page.

- **Drag to choose an area**: a frame with its size beside it ("300 × 260"), corner handles, the page under it
  undimmed. A press without a drag chooses nothing.
- **The toolbar**, one line at the bottom centre, never wrapping: a shield and "Drag to choose an area. Text in it is
  blocked out.", then **Cancel**, **Whole Screen** and **Use This Area** (disabled until an area is chosen), in that
  order (owner: "Cancel should be on the left of whole screen"). On a narrow screen the hint shortens to "Drag to
  choose an area." and below `sm` it is left out, so the buttons stay on one line.
- **Escape** cancels; **Enter** uses the area. Touch drags as a mouse does.
- Cancel brings the window back as it was. Whole Screen or Use This Area brings the window back at once, its preview
  spinning while the capture is drawn behind it (owner, 2026-12-17: "it should popup automatically but with the preview
  having a spinner"). The window and its dim are left out of the drawing and of the measuring of the page's text, so
  the capture shows the page alone.

**Redaction, on the device, before anything is sent.** The capture is drawn from the page itself (never the
screen), with every piece of text painted transparent in the copy being drawn, so no letter is ever in its pixels:
text nodes in HTML and SVG (`text`, `tspan`, `textPath`), generated content, inputs', textareas' and selects' values
and placeholders, a broken image's alt text, and text painted with a gradient (its background is drawn whole, never
clipped to the letters). Where each line of text stood, a rounded skeleton bar is drawn
(slate 300 on a light page, slate 600 on a dark one), so the layout reads. Pictures, videos, canvases, frames and
inline background pictures may hold text no page knows of, so they are pixelated in 16 px blocks, which no glyph
survives. The window's own UI and the overlay are never drawn. The preview is an object URL of the encoded bytes
themselves: what the window shows is exactly what is sent.

## Sending

`POST /api/community/feedback` on liveworkspace.app (the Community Worker, which answers it whether or not its
Community is switched on), JSON, with the person's access token when signed in.

- **Who may send**: a page of one of the apps or liveworkspace.app (by its Origin), or a localhost page in
  development. Any other origin is **403**.
- **Rate limits**: at most 5 a minute from one network and 5 from one person (an account, by its verified token),
  **429** past either.
- **The body**: at most 2.2 MB (**413** past it). A feeling (one of the five) or text (at most 2,000 characters after
  trim) or both; otherwise **400** `invalid_feedback` naming the part. An email, when sent, is at most 254 characters
  and looks like one. The app is one of the eight (liveworkspace and the seven products); outside development the
  page's origin names it, never the body. The screenshot is PNG or WebP, at most 1.5 MB, its bytes the type it says
  with dimensions in its header.
- **The screenshot** is stored through the media service before anything is forwarded, with Community's own service
  key (media's `MEDIA_KEY_COMMUNITY`, which may only upload, and only as liveplanner): uploaded as liveplanner's,
  owned by the Feedback plan's owner and for the Feedback plan (the plan id from the webhook address), so the
  service keeps it while the card places it and the board shows it to the plan's owner and their team. Without the
  media configuration a report with a screenshot is **503**.
- **The forward**: a signed call to the configured Incoming Webhook address, as liveplanner's spec describes: JSON
  under 16 KB, `X-Liveworkspace-Timestamp` and `X-Liveplanner-Signature: sha256=<hex>` (HMAC-SHA256 of
  `<timestamp>.<body>`), keyed with the rule's secret. The address is the Worker's `FEEDBACK_WEBHOOK_URL`, a plain var in its
  wrangler.toml (it names only the plan and the rule, and the signature protects the call), and the secret its
  `FEEDBACK_WEBHOOK_SECRET`, a Worker secret, never in the repository or the browser. Without either,
  every report is **503**. The body:

  ```json
  {
    "title": "The board takes a few seconds to load",
    "description": "The board takes a few seconds to load when I switch tabs…",
    "feeling": "Frustrated",
    "screenshot": "<media image id, or empty>",
    "email": "<only when the switch is on, or empty>",
    "app": "liveplanner",
    "page": "https://www.liveplanner.app/plan/…"
  }
  ```

  The title is the explanation's first line (at most 100 characters, cut at a word), or, with no text,
  "<Feeling> feedback from <app>" ("Love It feedback from livediagram"). The description is cut, at a word, so the
  whole body stays within 16 KB.

- **The answer**: the webhook's 202 is **201** `{ "ok": true }`; its 429 is **429**; anything else, or no answer
  within 10 seconds, is **502** `feedback_not_sent`. Nothing is kept here; the logs name the outcome and the app,
  never what was said or who said it.

## On the board

The liveworkspace Feedback board (card type Feedback; columns Received, In Progress, Responded) holds one Incoming
Webhook rule, **Feedback From the Apps**, whose one step is Create Card into Received with its title, description and
fields filled from the call: Feeling, App, Page, Email Address and Screenshot
([automations.md](../../../../liveplanner/docs/specs/026-plan/automations.md) "Create Card"). An empty value leaves its
field empty.
