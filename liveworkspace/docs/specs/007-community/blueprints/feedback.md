# Send Feedback: blueprint

Derived from [feedback.md](../feedback.md). The spec decides; this file adds engineering precision. Defaults applied
where the spec is silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `COMn`. Paths are relative to the
repository root.

## Files

| File                                                                               | Role                                                                                                                              |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `packages/feedback/src/limits.ts`                                                  | every number below, named                                                                                                         |
| `packages/feedback/src/report.ts`                                                  | the feelings and apps, the wire shape (`FeedbackInput`), `readFeedback` (the route's one check), `isFeedbackEmail`, `pageAddress` |
| `packages/feedback/src/webhook.ts`                                                 | `feedbackTitle`, `webhookBody` (the forwarded JSON, cut to fit), `signWebhook` (the HMAC headers)                                 |
| `packages/feedback/src/ui/FeedbackButton.tsx`                                      | the footer's smiley and the landing rail's, with the tooltip; mounts the window lazily                                            |
| `packages/feedback/src/ui/FeedbackControl.tsx`                                     | the footer's mount: the person's email from `useDeferredAuth`, the app, the Community base                                        |
| `packages/feedback/src/ui/FeedbackDialog.tsx`                                      | the window: its phases (editing, picking, capturing, sending, sent) and messages                                                  |
| `packages/feedback/src/ui/FeelingPicker.tsx`                                       | the five faces, toggle buttons                                                                                                    |
| `packages/feedback/src/ui/CaptureField.tsx`                                        | the dashed tile, its busy and failed states, the preview with Retake and Remove                                                   |
| `packages/feedback/src/ui/AreaPicker.tsx`                                          | the overlay: the drag, the frame and its size, the one-line toolbar, its keys                                                     |
| `packages/feedback/src/ui/capture.ts`                                              | `captureRedacted(area)`: modern-screenshot (loaded on demand), text transparent, then `redact.ts`, then the encode under the cap  |
| `packages/feedback/src/ui/redact.ts`                                               | pure geometry and paint: `textBoxes`, `mediaBoxes`, `paintBars`, `pixelate`                                                       |
| `packages/feedback/src/ui/send.ts`                                                 | `sendFeedback`: the request and its outcomes                                                                                      |
| `packages/ui/src/dialog/hero/art/feedback.tsx`                                     | the window's hero art                                                                                                             |
| `packages/ui/src/ShareRail.tsx`, `liveworkspace/apps/site/components/SiteRail.tsx` | the Appearance card takes the smiley under the switch (`feedback` slot)                                                           |
| `<product>/apps/<editor>/components/chrome/ChromeControls.tsx`                     | each editor's footer places `FeedbackControl` before the bell pair                                                                |
| `liveworkspace/apps/site/components/explorer/ExplorerBottomBar.tsx`                | the Explorer's footer, the same                                                                                                   |
| `liveworkspace/apps/community/src/feedback/route.ts`                               | `POST /api/community/feedback`: origin, limits, body, the screenshot, the forward                                                 |
| `liveworkspace/apps/community/src/feedback/config.ts`                              | the configuration read from the Worker's env                                                                                      |
| `liveworkspace/apps/community/src/feedback/screenshot.ts`                          | the media service upload                                                                                                          |

## Constants

| Name                            | Value            | Why                                                                                       |
| ------------------------------- | ---------------- | ----------------------------------------------------------------------------------------- |
| `FEEDBACK_TEXT_MAX`             | 2,000            | room to explain, and the forwarded body stays well under the webhook's 16 KB              |
| `FEEDBACK_EMAIL_MAX`            | 254              | RFC 5321's longest path                                                                   |
| `FEEDBACK_PAGE_MAX`             | 2,000            | a practical URL cap                                                                       |
| `FEEDBACK_TITLE_MAX`            | 100              | a card title that fits a card face                                                        |
| `FEEDBACK_SCREENSHOT_BYTES_MAX` | 1,500,000        | well under the media service's 10 MB                                                      |
| `FEEDBACK_BODY_BYTES_MAX`       | 2,200,000        | the screenshot as base64 (4/3) plus the text                                              |
| `FEEDBACK_SCREENSHOT_EDGE_MAX`  | 1,600 px         | the long side; enough to read a layout                                                    |
| `FEEDBACK_REDACT_BLOCK_PX`      | 16               | pixelation block: no 16 px glyph survives it                                              |
| `FEEDBACK_WEBHOOK_BYTES_MAX`    | 15,000           | under the Incoming Webhook's 16 KB, with room for its headers' sake                       |
| `FEEDBACK_FORWARD_TIMEOUT_MS`   | 10,000           | the webhook answers 202 at once; past this the report is not sent                         |
| rate limit                      | 5 a 60 s per key | `FEEDBACK_RATE_LIMITER` (namespace 1114, staging 2114); keys `net:<network>`, `acct:<id>` |

## Interfaces and contracts

`POST /api/community/feedback`, `Content-Type: application/json`, optional `Authorization: Bearer <access token>`:

```ts
type FeedbackInput = {
  app: FeedbackApp; // checked against the Origin's app outside development
  feeling?: Feeling; // 'Frustrated' | 'Confused' | 'Okay' | 'Happy' | 'Love It'
  text?: string; // 0..2000 after trim; a feeling or text is required
  email?: string; // only when the switch is on
  url: string; // origin + path, http(s), no query or fragment
  screenshot?: { type: 'image/png' | 'image/webp'; data: string }; // base64
};
```

Answers: `201 { ok: true }`; `400 { error: 'invalid_feedback', field }`; `403 origin_not_allowed`; `405`;
`413 feedback_too_large`; `429 rate_limited`; `502 feedback_not_sent`; `503 feedback_unavailable`.

The forward: `POST <FEEDBACK_WEBHOOK_URL>`, `Content-Type: application/json`, `X-Liveworkspace-Timestamp: <unix s>`,
`X-Liveplanner-Signature: sha256=<hex HMAC-SHA256(secret, "<ts>.<body>")>`, body
`{ title, description, feeling, screenshot, email, app, page }`, every value a string (empty when absent).

The screenshot: `createMediaClient({ app: 'liveplanner.app', key: FEEDBACK_MEDIA_KEY }).upload({ owner:
FEEDBACK_MEDIA_OWNER, document: <plan id from the webhook address>, … })` over the `MEDIA` service binding.

## Configuration

| Name                      | Kind             | What                                                                                                                                |
| ------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `FEEDBACK_WEBHOOK_URL`    | var              | the Feedback rule's Incoming Webhook address, in wrangler.toml; empty until the rule exists                                         |
| `FEEDBACK_WEBHOOK_SECRET` | secret, pasted   | that rule's secret (`lwh_…`), typed in once at install (service-keys manifest)                                                      |
| `FEEDBACK_MEDIA_KEY`      | secret, internal | the `community-to-media` service key, media's `MEDIA_KEY_COMMUNITY`, which only uploads, as liveplanner.app; each deploy tops it up |
| `FEEDBACK_MEDIA_OWNER`    | var              | the Feedback plan's owner as the media service names it (`user_…` or `team:<id>`), in wrangler.toml                                 |
| `FEEDBACK_RATE_LIMITER`   | ratelimit        | 5 a minute per key                                                                                                                  |
| `MEDIA`                   | service          | `liveworkspace-media` (`-staging`): a fetch to its route on this zone would stall                                                   |

## Behaviour and state

- The dialog's phases: `editing` → `picking` (the overlay; the dialog closed, its state kept in the button) →
  `capturing` (two frames after the overlay is gone, then the drawing) → `editing`; `editing` → `sending` → `sent`
  or back to `editing` with the refusal's line.
- The preview's object URL is revoked when it is replaced, removed or the window closes.
- Redaction order: measure text and media boxes on the live page relative to the area, draw the copy with every text
  transparent and the feedback UI filtered out (`data-feedback-ui`), pixelate media, paint the bars, encode WebP
  (PNG where the browser makes none), shrinking by 0.75 up to four times to fit the cap.
- A drag shorter than 8 px either way chooses nothing (COM5).

## Security and trust

- Text never reaches the pixels: it is transparent in the drawn copy; bars and pixelation only mark where it was.
- The rule's secret and the media key live only in Worker secrets (the media key is an internal service key the deploy sets; media lets it only upload, as liveplanner.app); the address and the plan owner are plain vars (no secret in either, and the signature protects the call). The browser never sees the webhook.
- The app comes from the Origin outside development, so a page cannot file as another app.
- The logs carry the outcome and the app only.

## Tests

`packages/feedback`: `report.test.ts` (every refusal, each feeling, the email check's worst case under a CPU budget),
`webhook.test.ts` (titles, the 16 KB cut, the signature against a known vector), `ui/redact.test.ts` (every text kind:
text nodes, SVG text, inputs, textareas, selects, placeholders; media kinds; paint and pixelate), `ui/capture.test.ts`
(the transparent style, the filter, the encode loop), `ui/send.test.ts` (each outcome), `ui/FeedbackDialog.test.tsx`
(order of feelings, pick and unpick, disabled Send, email switch, sending, sent, each refusal), `ui/AreaPicker.test.tsx`
(drag, size label, keys, toolbar order). `liveworkspace/apps/community/src/feedback/route.test.ts` (each answer, the
media upload, the signed forward).

## Defaults ledger

- COM5: a drag under 8 px chooses nothing.
- COM6: the email field is filled from the account each time the window opens, not remembered across opens.
