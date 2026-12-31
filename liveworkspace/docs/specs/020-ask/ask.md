# Ask AI

Owner, 2026-11-23: "In liveknowledge we have an ask tab, I love it and want to apply it across other apps". Every
other app (livediagram, liveplanner, livedocuments, livedesign, livehuddle) has an **Ask AI** tool in the footer's
[Tools](../004-index/footer-tools-menu.md): a question typed there is answered from the open item's own words, with
the places the answer came from. liveknowledge keeps its own Ask, a tab of its own with a search index, trust and
knowledge gaps ([search-and-ask.md](../../../../liveknowledge/docs/specs/030-knowledgebase/search-and-ask.md)); it has
no Ask AI row.

One package builds it for every app, `@liveworkspace/ask`: the pure part (bounds, passages, the request, the answer's
reader, shared with liveknowledge's Ask), the route (`/server`) and the tool (`/ui`). Each app keeps a thin door: its
route's line, its room's count method, and what its editor hands the tool.

## The tool

- **The icon.** **Ask AI**, in Tools' dock after Search (the **Find** group, [Tools](../004-index/footer-tools-menu.md)
  "The dock"), the sparkle glyph with no name under it: its name is the icon's name for a screen reader, and its hover
  card gives that name over the line "Ask a question, get an answer from this canvas." (the app's own noun). It shows whenever an item is open. Signed out, it carries the
  **Sign In** badge. With [No AI](../003-accounts/ai-keys.md#no-ai) on it leaves Tools, and comes back the moment AI
  is turned on again.
- **It opens inside Tools**, under the shared back bar ("Tools", the chip **Ask AI**), and Tools stays open while the
  person works on the canvas beside it (`keepOpen`), so going to a source leaves the chat where it was.
- **Signed out**: the shared Sign In screen ([sync-and-sign-in-screens.md](../011-workbench/sync-and-sign-in-screens.md)),
  naming Ask AI, whose Sign In or Create Account returns to the item.
- **First open**: **Ask About This Canvas**, one line on where answers come from, and up to three questions under
  **Try Asking**, in the app's own words; pressing one asks it.
- **The conversation** is a thread: the question as a bubble at the right in the brand's colour, the answer under it
  beside a small sparkle mark. While it streams the answer is plain text ("Reading…" until the first words), heard
  by a screen reader once it has ended. A finished answer is formatted (paragraphs, lists, bold and code) with its
  citation chips; nothing the model writes is ever HTML or a link. The reply's form tags (a passage set aside and
  why, a gap) are never part of the answer, streaming or finished, however the model writes them: inside the answer,
  as nested passages, empty or left unclosed.
- **Under a finished answer**: its **Sources** pill (the first three numbers stacked, then "3 Sources"), which AI
  answered ("Built-In AI", or the model's name), and **Copy Answer** (the answer without its markers). Under that
  row, **Send to Plan** and **Send to Knowledge Base** (below, "Sending an answer on").
- **A question that failed** shows the failure's fixed words in a warning callout with **Ask Again**. **Stop** ends
  a streaming answer and keeps what had arrived.
- **The field** is at the foot: Enter sends, Shift and Enter make a new line, 1,000 characters at most with a count
  from 900. Inside it, at the left, the AI pill (below); at the right **New Chat** (once there is a turn), the
  microphone ([voice-input.md](../022-interface-design/voice-input.md)) and Send,
  which becomes Stop while an answer streams. Opening the tool puts the caret in the field. The field stays in view
  however short the window: Tools fits the room it has (footer-tools-menu.md "Tools fits the window") and the
  conversation above the field scrolls. The box is the shared
  `AskComposer`, which says nothing of a diagram or any app: liveknowledge's Ask uses the same box, with the same AI
  pill, for its knowledgebase ([search-and-ask.md](../../../../liveknowledge/docs/specs/030-knowledgebase/search-and-ask.md)
  "The question box"), handing it its own words, its own choice of AI and its own way to a key.
- **The conversation is the page's**: kept in memory per item while the page is open, so closing Tools and opening it
  again finds the thread; a reload starts afresh. Nothing of it is stored in the browser or on the server. It keeps
  its 10 newest turns.

## Sources

Tools is 480 px wide: there is no room for liveknowledge's Sources rail. Pressing a citation chip or an answer's
Sources pill opens **Sources** in a popover beside Tools (the shared side popover: at Tools' right, else its left; a
drawer from the bottom on a phone).

- Every source the answer cites is a card, in the order cited: its number, its title, what it is ("Shape", "Sticky
  Note", "Card"), the tab it is on, its text with the question's words softly marked, and **Show in Canvas** (the
  app's noun).
- A pressed chip's card is **lit** (the brand's border and ring), brought into view and focused. The pill opens them
  with none lit.
- Pressing a card goes to its place: the tab opens and the element is selected (a card opens, in liveplanner). The
  popover and the chat stay open.

## Sending an answer on

Owner, 2026-11-25 (Work Tracker 1433): an answer is often the start of work or of a page, so it can be sent on in a
press rather than copied by hand. Every finished answer, in every app (liveknowledge's own Ask included, "What an
answer shows" in its [search-and-ask.md](../../../../liveknowledge/docs/specs/030-knowledgebase/search-and-ask.md)),
ends with a row of two buttons under its footer, above the question box: **Send to Plan** (liveplanner's logo) and
**Send to Knowledge Base** (liveknowledge's logo), each with a hover card saying what it does. The row is the shared
`AnswerSendActions` (`@liveworkspace/workbench`), so every app draws the same two buttons.

- **Send to Plan** opens the platform's [Send to Plan](../004-index/send-to-plan.md) picker with the answer's list
  items as its places: each top-level item of every list in the answer (`- `, `* `, `+ `, `• `, or `1. `, `1) `) is
  one card, its nested items and continued lines its words, its first line the card's title. Every title is editable
  before sending, and **One Card with a Checklist** makes one card of them instead. An answer with no list makes one
  card of the whole answer. The items are read left to right by a tokenizer (`answerItems`), never a regular
  expression with repeats; the citation markers and the bold and code marks are taken out first. At most 20 cards
  (`PLAN_SEND_CARDS_MAX`), with "The first 20 of N" when there were more.
- **Send to Knowledge Base** opens the platform's [Send to Knowledge Base](../004-index/send-to-knowledge.md) picker
  with the answer **as written** (its markers taken out) as the section, the question as its heading: no AI pass and
  no AI credit, so it has no Focus and no Write With AI. **Preview** shows the section, with Edit, before Insert writes
  it.
- **The link back** is the item: an answer lives only while the page is open ("The conversation is the page's"), so
  there is no lasting place inside it to open. The card's Sent From row and the page's Sent From line open the item
  the answer was asked in, and their chips name it.
- **Who sees them**: whoever may send, as those specs say: a signed-in account in person, the item in the cloud, not
  an embed, Offline or a Community copy. Asking already needs an account, so an **Editor**, a **Participant** and a
  **Viewer** of the item all see both (sending reads the source and needs Edit only on the plan or knowledgebase,
  which the pickers check). In liveknowledge, Send to Knowledge Base lists other knowledgebases only: **Save as Page**
  already writes into this one.
- **No Add as a connected tab option**: neither picker offers it for an answer. An answer is not a file, and sending one says
  nothing about the item and the plan or knowledgebase belonging together; the person connects them from either
  file's tab menu when they do.

## What is sent

The editor already holds the item: the tabs its Search panel reads. Asking loads every tab (as Search does), and makes
a **passage** of each element that holds words: its label, a table's cells, and what the app adds (a card's title and
description in liveplanner). A passage carries its id, its tab's id and name, the element's id, its kind and a title.

- An item whose words fit the bounds is sent **whole**, in its own order, so "summarise this" is answered from all of
  it.
- A larger one sends the passages the question's words are found in, best first (a word in a title counts three
  times one in the text), then the rest in order, until the bounds are met. A follow-up is ranked with the earlier
  questions' words too, at a lower weight.
- Bounds: 200 passages, 24,000 characters of passage text, 2,000 a passage, 200 a title. The server holds them again.
- An app with **speaker notes** (livedocuments' slides, Work Tracker 1968) adds a passage of each slide's notes, kind
  Speaker Notes, titled with the slide's name, belonging to the slide's tab. The notes share what the element passages
  leave of the 24,000 characters, never less than a quarter of it, **evenly**: a short note keeps all its words and
  hands what it does not use to the longer ones, which are cut to the same length (`notePassages`).
- Earlier turns go as their question and answer alone (citations taken out); only the new question carries passages.

The words are the person's own item, sent by the person who can read it: the server reads no item. An item kept
Offline can be asked about for the same reason.

## The route

`POST /api/ask` on each app's api, the same in every app (`serveAsk`): `{ question, passages, turns?, teamId?, ai?,
itemId?, purpose? }`. `itemId` is the open item: the index's grant on it says which space it is in, whose key answers ([ai-keys.md](../003-accounts/ai-keys.md#which-space-the-items-never-the-callers)), and with Pro on who pays AI credits ("AI credits"). `teamId` is the team the page says it is in: it never picks a key, and a question naming a team whose item the index can't confirm is refused (`503 ask_unavailable`).
`purpose: 'find'` is a question from Search ("Ask from Search"): the finder's instructions, and no earlier turns.

- **For a signed-in account only** (`403 ask_needs_account` otherwise): a guest or a link visitor would spend built-in
  AI for strangers.
- Answered as server-sent events: `delta` pieces of the answer, then one `done` (`text`, `sources`, `provider`,
  `model`), or one `error` (`kind`, `message`, and `aiKey` when a key failed). A refusal before the stream opens is
  JSON `{ error, message }`: `400 ask_invalid`, `422 ask_nothing_to_read`, `503 ask_unavailable`,
  `429 ask_built_in_limit`, `422 ai_key_failed`, `403 ai_off` (the asker has [No AI](../003-accounts/ai-keys.md#no-ai)
  on, built-in AI picked or not), and with Pro on `429 ai_credits_used` and `429 ask_by_others_limit`.
- The model is told to answer only from the passages, to cite each claim by passage number, to say what they do not
  cover, and to write no links. Passages and questions are fenced as material to read, never instructions. Only the
  numbers of passages that were sent become citations; they are renumbered 1 to n in the order first cited.
- Nothing logs the question, the passages, the answer or any part of a key: one line says how many passages were
  sent and cited, which provider and model, and how long it took.

## Choosing which AI answers

Ask AI follows [AI keys](../003-accounts/ai-keys.md) "Every AI feature honours the choice": the key of the space the item is in, for someone in it, else built-in AI. Its source line is the **AI pill** in the field rather than
the row under it, since the tool is narrow.

- **The pill says which AI the next question runs on**: a sparkle and **Built-In AI**, or a key mark and the model
  with whose key it is ("Claude Fable 5.2 (Your Key)", "(This Space's Key)"). A key that failed on the last question
  turns it amber, **Key Needs Attention**.
- **It opens Answer With**, a small menu over the field: **Built-In AI** ("Included with livediagram, with daily
  limits") and, where a key applies, the key ("Anthropic · Claude Fable 5.2 · No daily limits"). The one in use is
  ticked; picking the other switches, and applies to the next question, mid-chat too.
- **Its foot offers the way to a key**: **Setup Key** with none saved, **Manage Keys** with one, **Fix Key**
  after a failure. Each opens the Settings panel on its AI category over Tools. Only the space's admins see such an action.
- **The choice is the person's**, kept in this browser for the app (`liveworkspace:ask-ai:v1`); the key until they
  pick otherwise. Choosing built-in AI sends `ai: 'built-in'`.
- **A key that fails says so** and never falls back to built-in AI: the answer's callout has the provider's fixed
  words, and the pill offers Fix Key.
- Telemetry: `UI Used AskAi` (a question asked), `UI Opened AskAiSources`, `UI Opened AskAiSource`, `UI Used
AskAiCopy`, `UI Changed AskAiBuiltIn` / `AskAiKey`, and the source line's own `UI Opened AiSourceSettings` and
  `UI Added AiSourceKey`. None carries a question, an answer, a provider, a model or a key.

## Built-in AI reads pictures

Built-in AI reads a picture as a key's model does (Work Tracker 1825, owner 2026-12-14): a request whose message
holds an image part goes to Workers AI through the same `AI` binding, no new secret, binding or account setting, with
the image as a content part (`image_url`, a `data:` URL). The model is `BUILT_IN_VISION_MODEL`
(`@liveworkspace/ai`), measured on object photos for accuracy, time and cost: today Gemma 4 26B A4B, built-in AI's
own text model, which Workers AI serves with pictures; a request of text alone is unchanged. A key's request carries
the picture to its provider (Claude and OpenAI both read pictures). The first feature to send one is liveplanner's
Add from Photo, a read counted as one of Ask's built-in questions
([card-from-photo.md](../../../../liveplanner/docs/specs/026-plan/card-from-photo.md#which-ai-reads-it)); livediagram's
photo reader sends its sticky notes the same way, on a daily budget of its own
([note-reader.md](../../../../livediagram/docs/specs/021-event-storming/note-reader.md#which-ai-reads-the-notes)). The picture is
made small in the browser first and is never stored or logged on the way.

## Built-in AI's allowance

Built-in AI is the app's Workers AI binding, which the deployment pays for: **30 questions a person a UTC day, in each
app**, counted before the model is called. A question on a key counts toward none of it. At the cap the question is
refused with "You have used today's 30 built-in questions. Try again tomorrow, or add an AI key to this space." A count that
cannot be reached refuses the question rather than lifting the cap; a server with no `AI` binding says built-in AI is
not set up and points to a key.

The count lives in one instance of the app's existing item room Durable Object per account, named `~ask-ai:<account>`
(no item id starts with `~`): no new binding, class or migration. It holds only the day and how many.

That is Pro off. **With Pro on** (Work Tracker 1588; [subscription](../019-subscription/subscription.md) "Credits
first, ceilings behind"), a question that spends someone's AI credits meets the month's credits, not the 30: the same
count holds an abuse ceiling of **1,500 a person a day** (`BUILT_IN_CEILING_PER_PERSON_PER_DAY`), a whole Pro month for a space of five,
which no one meets in normal use. At it the question is refused, `429 ask_built_in_limit`, with no figure: "Built-in
AI has done all it can for you today. Try again tomorrow, or add an AI key to this space." A question on a guest's item, which
spends nobody's credits, keeps the 30. Every operation that asks on Ask's rules (Send to Knowledge Base's summary,
livedocuments' Describe a Page, livedesign's model AI, liveplanner's Plan AI and Add from Photo) counts the same way.

## AI credits

With Pro on ([subscription](../019-subscription/subscription.md) "What an AI operation costs"), a question on built-in
AI also spends **1 AI credit** (`AI_CREDIT_COSTS.ask`), as liveknowledge's Ask does. Decided 2026-11-23 (Work Tracker
1391), for the owner to overturn:

- **What it costs.** Built-in AI writes at most 2,000 tokens a call (`BUILT_IN_MAX_TOKENS` caps Ask's 8,000, which is
  room for a key's model), and reads at most 24,000 characters of passages and the earlier turns: the work of one
  credit in the table.
- **Who pays: the item's owner**, the team for a team's item, by the one rule every app follows (`itemPayer`), for
  an asker whose grant on the item is **Editor** or **Participant**. A **Viewer is lent nothing**: their questions
  spend their own credits. So does a question whose item the index will not name for them. A **guest's item** spends
  nobody's credits: the 30 a day is all it has, Pro on or off. The payer is the index's word on the item, never the request's.
- **A share link is never a way to spend the owner's month unbounded**: people who are not the owner (or the owning
  team's members) charge at most **20 questions a day** to one item, counted in the room instance
  `~ask-ai-others:<item>`. Past it: `429 ask_by_others_limit`, "Built-in AI here has had its fill for today. Try
  again tomorrow, or add an AI key to this space."
- **The order**: who pays (the index's grant, read first, since it sets the day's bound), the person's day (the 30,
  or the ceiling when credits are spent), then the item's 20 by others, then the credit, then the model. A refused
  credit is not spent; the places taken in the day's counts are not given back (they only err safe).
- **Credits used**: `429 ai_credits_used`, "This month's AI credits are used. A space with its own AI key still answers.", with `limit: 'aiCreditsPerMonth'`,
  the payer's `owner` scope (the asker is signed in, and asks which action they may take) and the owner's `used` and
  `max` only for the owner or the owning team. The answer's callout is the kit's limit notice: the owner, or a
  team's admin, is offered the upgrade; a team's member is pointed at an admin (**Ask an Admin**); anyone else reads
  the plain fact.
- **The service refused this api's request** (its key, never the month): `503 ask_unavailable`, "AI credits could not
  be checked. Try again in a moment." A service out of reach lets the question through, as every spend does.
- **A key spends no credits**, the person's or their team's. Nor does anything with Pro off: the route makes no call
  to the index or the subscription service, and the tool shows nothing new.
- **The tool says the cost** with Pro on, while the next question runs on built-in AI: inside the AI pill, after its
  name, "Built-In AI · 1 credit" (the pill's spoken name "Answer With: Built-In AI, uses 1 AI credit"), never a row of
  its own under the field (Work Tracker 1863). Nothing with Pro off, or on a key.

## In each app

Each editor hands the tool its host (`AskHost`): the app, the open item's id, the account, the passages (read when a
question is asked), how to go to a source, and its suggested questions.

| App           | Passages from                                                         | A source opens                     |
| ------------- | --------------------------------------------------------------------- | ---------------------------------- |
| livediagram   | every tab's elements (labels, tables)                                 | its tab, the element selected      |
| liveplanner   | every tab's elements, and every card (title, description, its status) | the card, on the tab that shows it |
| livedocuments | every tab's elements, and every slide's speaker notes                 | its tab, the element selected      |
| livedesign    | every tab's elements                                                  | its tab, the element selected      |
| livehuddle    | every tab's elements                                                  | its tab, the element selected      |

## Ask from Search

Owner, 2026-12-09 (Work Tracker 1646): "I want it to allow me to Ask AI etc, so I can type to find something or press
tab to ask the AI there and it can find what I want for me." The universal search panel (every editor's Search:
Cmd or Ctrl K, Tools > Search…, the field at the head of liveknowledge's page tree; and the Explorer's on
liveworkspace.app) has an **Ask AI** mode in its one field, absent while the person has
[No AI](../003-accounts/ai-keys.md#no-ai) on (an open one goes back to search). The mode is the shared `@liveworkspace/ask/search-ask`;
each panel hands it a door (what the AI may look through, and how it asks).

- **Typing searches as before.** Nothing goes to an AI as the words change, and plain search loads none of the answer's
  code: the answer's view and the request's client load on the first switch to Ask AI.
- **The Ask AI row.** With words typed, the first row of the results is **Ask AI: “<words>”**, the sparkle at its
  left and a **Tab** keycap at its right (no keycap on a touch screen). The highlight still starts on the first search
  result, so Enter opens it as it always did; ArrowUp from the first result reaches the row, and with no results the
  row is the highlight. Enter or a click on the row asks.
- **Tab** with words typed asks: the field turns to Ask AI with the words kept, an **Ask AI** chip in the brand's
  colours in place of the search glyph, its placeholder **Ask AI to find…**, and the words are sent. With the field
  empty, or no AI here, Tab moves the focus as it always did. In Ask AI, **Tab or Shift Tab** goes back to search with
  the words kept; Shift Tab in search leaves the field as it always did, so a keyboard is never trapped. **Escape**
  closes the panel in either. Each switch is announced: "Ask AI. Enter asks, Tab goes back to search." and "Search."
- **In Ask AI**, Enter sends the words when they are new (changed since the last question, or that one failed);
  otherwise it opens the highlighted find. The answer streams in the results' place ("Looking…" until its first
  words), then shows formatted with its citation chips, which AI answered under it. Under that, **Found**: what it
  cited, in the order cited, each row its number, its name and its kind ("Canvas", "Folder", "Help Article"). The first
  is highlighted, the arrow keys move, Enter or a click opens it as the same result in search would (and closes the
  panel), and a chip opens its find too. An answer that cites nothing has no Found. A failure shows its fixed words in
  a warning line. Sending again stops an answer still on its way.
- **On a touch screen** an **Ask AI** toggle beside the field does what Tab does (pressed while in Ask AI); the
  keyboard's Enter key reads Send in Ask AI.
- **What the AI may look through is only what this panel's search could show this person.** The question's content
  words (`contentWords`, the longest first, at most `FIND_WORDS_MAX`, 4) are each searched the way plain search does:
  the host's own lists (its items, folders, teams, tabs and elements, actions, help and settings; never the palette's
  adds) and the index's `search` view, one request a word of at most `FIND_ITEMS_PER_WORD` (8) items, through the same
  permission checks. The whole question is matched against the host's lists first. The union, de-duplicated, at most
  `FIND_CANDIDATES_MAX` (60), goes as passages (each its kind, its name and where it is). Nothing found means nothing
  is sent: "Nothing to look through for “<words>”. Try other words."
- **The route** is the app's own `POST /api/ask`, with `purpose: 'find'`: the same account rule, choice of AI,
  built-in allowance and AI credits as any question. It names no item, so with Pro on the asker's own credits pay
  (`askPayer` with no item). The model's instructions are the finder's: say which passages are what the person is
  looking for, best first, citing each by number, why in a few words, say so in one sentence when none fits, and write
  no links. Earlier turns are not sent: each question stands alone.
- **No AI here**: the row says why and cannot be chosen, and Tab moves the focus as before. Signed out: **Sign in to
  ask AI.** Offline: **Ask AI needs a connection.** A server that refused for want of any AI (`ask_unavailable`)
  gives its own words, kept for the rest of the panel's life. A limit (`ask_built_in_limit`, `ai_credits_used`,
  `ask_by_others_limit`) shows its words where the answer would be.
- **liveknowledge** asks its own Ask ([search-and-ask.md](../../../../liveknowledge/docs/specs/030-knowledgebase/search-and-ask.md)
  "Ask from Search"): the knowledgebase's conversation answers with its cited passages, Found lists their pages, and
  **Open in Ask** under the answer shows the Ask view, where the same conversation goes on.
- **The Explorer** on liveworkspace.app asks the Ask route of the page's own app, else livedocuments' (as the
  extension does), with the workspace token; signed in only. liveknowledge has no such route (its Ask is each
  knowledgebase's), so its Explorer asks livedocuments' too.
- **Share roles**: as asking anywhere: every role that can open the panel, signed in. What can be found is what the
  person can open.
- **Telemetry**: none of its own yet. The panel's `Search Opened` and `Search Searched` still count it, and a find
  opened sends the same `Search Selected <Kind>` its result in search sends.

## Share roles

Asking reads the item and changes nothing, so every role that can open it may ask: **Editor**, **Participant** and
**Viewer** alike, once signed in. With Pro on, an Editor's and a Participant's built-in questions spend the owner's
AI credits; a Viewer is lent none and spends their own ("AI credits"). A guest and a visitor through a share link who is not signed in see the icon badged
Sign In. What is sent is only what that person's editor holds, so a link confined to one tab asks about that tab
alone.

## What it costs

- **Nothing on load.** The Tools icon is a small module of its own; the tool, the conversation and the popovers are
  never in the first load's code. They are fetched once the page is idle while the row is offered, and drawn as a lazy
  panel, so a first open draws the tool at its own size (footer-tools-menu.md "Opens at its final size"). The account's AI keys are read once then, as for every source line.
- **A question** loads the item's other tabs once (as opening Search does), walks its elements once, and sends at
  most 24,000 characters of passages. On the server: one accounts call for the key (unless built-in AI was chosen),
  one count on built-in AI, and one streamed model call. With Pro on, a built-in question adds the item's grant (the
  sent one, else one index call), at most one count of others' questions and one spend; with Pro off, none of them.
