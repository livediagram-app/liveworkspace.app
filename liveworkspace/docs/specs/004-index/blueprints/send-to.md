# Send To: blueprint

Derived from [send-to.md](../send-to.md). The spec decides; this file adds engineering precision. Nothing here is a
new Worker, queue, secret, binding or D1 migration: the index gains one person route that calls livedocuments'
existing template door, and the drafting is livedocuments' Describe a Document, unchanged on its api.

## Flow

```
element menu / selection menu / read-only toolbar button
         │ openSendTo({elements, plan?, knowledge?, selection?})   (workbench send-to/send-to-entry.ts)
         ▼
SendToPlanHost → SendToHost (mounted while an item is open; knows signedIn, offline, the app, the title)
         │ SendToDialog: four tiles, sendToTiles(state) decides each one's reach and reason
         ├─ Plan            → the ask's plan() (livediagram: Make Plan Cards for 2+ shapes) or sendElements(...)
         ├─ Knowledge Base  → sendToKnowledge(knowledge())
         └─ Slide Deck / Infographic → SendToDocumentStep
                  │ selectionOutline(selection, title) → Markdown, ≤ DOCUMENT_SEND_WORDS_MAX
                  │ POST /api/index/document-sends/documents {kind, name, sourceId}
                  │ Add as a connected tab on: POST /items/:source/linked-tabs {targetId, oneWay?} (useLinkTabs)
                  ▼
index document-sends.ts: sender(ctx) (an account in person) → limiter `document-send:<person>`
         │ loadItem(source, view) → folder: the source's when it is the person's own and in no team
         │ makeOnce → callAppForJson(livedocuments, /items/from-template, {owner, folderId, name, template, newId?})
         ▼ ← 201 {item, link}   (link: appSiteOrigin(livedocuments)/document/<id>)
SendToDocumentStep: the pending tab (opened in the press) → link#send=<documentSendFragment(...)>
         ▼
livedocuments editor: adoptDescribeAskFromAddress reads `#send=` (readDocumentSendFragment), strips it
         │ DescribeRequestHost → DescribeHost(scope document) → DescribeDocumentDialog {prompt, auto}
         ▼ Make Outline, then Build, without a press; landing as Describe a Document always lands
```

## The pieces

| Where                                                        | What                                                                                                |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `packages/index-client/src/document-sends.ts`                | Kinds, templates, caps, `readDocumentSendAsk`, the fragment's writer and reader, `documentSendName` |
| `packages/index-client/src/client.ts`                        | `newDocumentForSend(ask)`                                                                           |
| `liveworkspace/apps/index/src/document-sends.ts`             | `POST /document-sends/documents`                                                                    |
| `packages/workbench/src/components/send-to/`                 | The entry, the tiles' rules, the outline, the dialog, the toolbar button                            |
| `packages/workbench/src/components/link-tabs/`               | Add as a connected tab: the step's row and its link, shared with every Send to picker               |
| `packages/ui/src/dialog/hero/art/send-to.tsx`                | The dialog's art                                                                                    |
| `livedocuments/apps/editor/components/canvas/describe-page/` | The fragment's ask, and the dialog's `prompt` and `auto`                                            |

## The route

`POST /document-sends/documents` `{kind: 'slides' | 'infographic', name, sourceId, attempt?}`:

- 401 without a person; 403 for a delegate (an app acting for a person) or a guest (`sign_in_required`).
- 429 over the kit run limiter, its own key.
- 400 for a kind not listed, a name empty or over `TITLE_MAX`, a source id that is not one, an attempt that does not read.
- 404 when the person cannot read the source (`loadItem(view)`), or it is in the Trash or archived.
- 503 `document_unavailable` when livedocuments does not answer with a document of the person's own.
- 201 `{item, link}`.

## One item an attempt

Spec "Trying again". No table: the item's id is the record.

- **The browser** (`packages/index-client/src/attempt.ts`): `newAttempt()` holds one id until `done()`; `readAttempt`
  is the index's reader (16 to 64 of `A-Za-z0-9_-`); `maybeMade(err)` says whether a failed ask may have made its file
  (any failure but a 4xx). Every body takes an optional `attempt`; a file made beside another uses its `tabId`.
- **The index** (`liveworkspace/apps/index/src/attempts.ts`): `makeOnce(env, person, app, ask, attempt, make)` names
  the item `attemptId([app, person, attempt, n, ...ask])`, a SHA-256 cut to a version 8 UUID, and calls the door with
  it as `newId`. An item of that id already there must be the person's own, of the app, theirs to edit, and neither
  trashed nor archived; otherwise, and on the door's 409 `moved_on`, the next `n` is tried (`NAMES_MAX`), and past the
  last a plain new item is made. `resumed` tells the caller the item was there already, so a later failure never
  deletes it.
- **The app** (`packages/index-app/src/import-item.ts`): with `newId`, `importItemAs` takes `createItem`'s 409
  `item_exists` as the earlier try's item once `getItem` shows it is the owner's and the app's. The write is one
  transaction that refuses an item holding tabs (`…_not_empty`). Refused, the item is this attempt's when one of its
  tabs has an id minted for it (`attemptFirstTabId`: the item's id, its last group counting the tabs) and is answered
  `{status: 'ok', resumed: true}`; with none it is `moved_on`. A write that fails deletes nothing, since another try
  may be filling the item.
- **livediagram**: the drawn tab is `attemptFirstTabId(newId)`, never the first in the bar. A plan's drawing found
  again is redrawn from the board as it is now, unless its tab was saved since it was made. `newTabId` (a new tab in
  an existing diagram) is answered undrawn when the diagram holds it (`hasTab`).
- **A page in a knowledgebase there already** (a write-up, a call's summary): `attemptPageIds(person, attempt, ask)`
  names the same `NAMES_MAX` ids and sends them all as `newIds`, for the knowledgebase's step door to choose from, as
  its rows are not the index's to read ([Write It Up](../write-up.md)).

## The fragment

`#send=<base64url of JSON {v: 1, kind, prompt}>`, written by `documentSendFragment` and read by
`readDocumentSendFragment`, which refuses anything but version 1, a listed kind and a prompt of 1 to
`DOCUMENT_SEND_WORDS_MAX` characters. The reader strips the fragment with `history.replaceState` before the dialog
opens.

## Tests

- index: the route's refusals and its call to the door (folder rule, template per kind).
- index-client: the ask reader, the fragment's round trip and refusals, the name.
- workbench: the selection menu's Send To row under exactly one rule (Work Tracker 1676); `sendToTiles` for every
  reason in order; `selectionOutline` (frames as parents, arrows, the cap, reading
  order, a long input's CPU time); the dialog (tiles, keyboard, the step, Cancel trashes a late document, the link; Add as a connected tab: off for a source the person may not
  change, linked before the new tab is pointed, one way with Both ways off, a failed link still ending on Open Deck).
- every app: the toolbars carry no send buttons; the menus' Send To rows; the read-only button.
- livedocuments: the fragment's ask opens Describe a Document on the words and runs it.
