# Describe a Page

An Editor says in words what the next page should hold (its title and some of what it says) and AI makes it: a new
page of the tab's kind, right after the page here, on the layout that suits the words best, with the words written
into it. Work Tracker 1503 (owner, 2026-11-27): "an AI button next to the Add slide/page button, to the left of the
cog... must work in every livedocuments mode, not just slide decks". Its blueprint is
[blueprints/describe-a-page.md](./blueprints/describe-a-page.md). Every page of a tab at once, from an outline, is
[Describe a Document](./describe-a-document.md) (Work Tracker 1647), reached from this dialog and from the start.

## Every kind

The page is always of the tab's kind ("One kind a tab", [pages-mode.md](./pages-mode.md#one-kind-a-tab)), named for
it everywhere the feature shows:

| Tab of       | Named               | What AI makes                                                                 |
| ------------ | ------------------- | ----------------------------------------------------------------------------- |
| Slides       | Describe a Slide    | A slide on one of the slide layouts, its text slots written                   |
| Infographics | Describe a Page     | An infographic page on one of the page layouts, its text slots written        |
| Articles     | Describe an Article | A new article: a title, headings, paragraphs and lists, flowed onto its pages |
| Flashcards   | Describe a Card     | A new card: its text, written to be spoken from (a card holds text only)      |

- **A real layout, really filled.** A slide or an infographic page is laid out from the same catalogue the page
  panel's Layouts offer, and its words go in through the same slots an agent's `change_pages` fills
  ([pages-for-agents.md](../024-agents/pages-for-agents.md) "Text slots"): the headline, the line under it, the
  bullets, the body texts, the figures (a stat's "73%"), a table's rows and a compound element's parts (a process's
  steps, a stat row's values). A slot the content does not need is taken off the page, never left holding the
  layout's sample or a stand-in ("N/A"): its text, its bullet dot, its stat in a stat row, and the card it sat in
  once that card holds no other words (with the icon inside it). Four figures on a layout of six leave four. A
  picture frame starts empty, as the panel's does.
- **Never a placeholder.** Words that only hold a place ("[Insert number here]", "N/A", "TBD", "Lorem ipsum", "XX%")
  are never laid on a page or written into an article: a reply with any is asked for once more, told so, and the
  better of the two replies is kept with its placeholders' slots (or lines) dropped. Where the person asks for
  examples or figures without giving them, AI writes fitting, plausible ones, never presented as facts about a real
  person, company or event.
- **Named by its heading.** A laid-out page is named in Contents by the words AI wrote for its heading, not by
  whichever text is largest (a card's big figure).
- **AI picks the layout, a category first.** First the category (Work Tracker 1767): the layout categories the
  request can use (each one's name and job line, only those holding a layout it is offered), and AI names one. Then
  the layout, from that category's layouts alone (each layout's name, its description, when to use it and its
  slots), preferring a layout whose lists hold as many items as the request gives (four figures, five steps). The
  whole catalogue used to be sent with every page, and each rebuilt category made it longer; now the asks stay
  short however many layouts there are. Then
  it writes the words for that one layout, seeing each slot's role and sample so it knows what goes where. A slot's
  role is told by its place, not its name: the page's heading and the line under it, a card's big text or its
  smaller line, a stat's figure or caption, a step, a text at a part of the page. The page's title goes in the
  heading whatever that slot is called (on a facts grid the largest words are a card's). It never invents a layout
  and never writes outside a slot. A text cut at a limit never ends in half an emoji, here, in an outline or on a
  speaker note card.
- **Cards written whole.** A number and the words that say what it is are one card, asked for and written as one
  (`{figure, caption}`; a KPI's `{label, value, delta}`), never as a list of every number then a list of every
  caption, so a caption always sits under its own number. A card is a figure with its lines in the plain box they
  share, a stat of a stat row, or a big free figure with the lines set under it in its column; a box of words, or one
  holding a list of numbered items, is no card. AI writes only the cards the content needs: a card with an empty half
  (a number with no caption, or a caption with no number) is dropped whole, and so is a card showing a number another
  card already shows, which also asks AI once more (as a placeholder does). On a layout of two stat rows the cards
  written are spread evenly (four stats are two and two, not three and one).
- **Charts and changes only for trends.** A layout with a chart, a Data layout whose shapes draw a quantity (Pictogram's
  people and progress bars, which keep their sample amount whatever a draft writes, Work Tracker 1744), or whose cards
  each carry a change ("+18%" against last quarter, a KPI Dashboard), is offered to AI only when the request gives a trend: a change or a comparison
  with before ("grew", "vs last year", "+18%"), figures for two or more periods (Q2 and Q3, March and April, 2025 and
  2026), or a chart asked for. Otherwise it would keep its sample chart and invent changes; four plain figures land
  on a figures layout instead.
- **Figures, not numbered parts.** A layout of numbered parts (an agenda's "01", "02", steps, objectives, a cycle's
  stages) counts its parts with step markers: labels, never figures. The list AI chooses from marks it "Step markers,
  not figures" and names those slots step markers, and it is offered whatever numbers the request carries, so a deck
  called "Sprint 42" still gets its Cycle (Work Tracker 1734). When the request gives figures (two or more numbers,
  one of them more than a small count or with a unit: "12k", "94%", "1.4M"; a time or a year is no figure), the
  layouts with real figure slots (Big Number, the figures and stats layouts) are listed first and numbered parts last.
  A part's number slot never takes a figure longer than it holds ("1.4M" in an "01"): that card, or that slot, is
  dropped. A figures layout with more cards than figures is preferred over one sized to the count.
- **Never an invented caption.** Where the request gives its own figures, AI writes those, each with the words the
  request gives for it, and adds no caption, label or figure the request did not give or ask for.
- **An article or a card** is written as `write_article` writes one ([pages-for-agents.md](../024-agents/pages-for-agents.md)
  "write_article"): Markdown read into the writing, the editor flowing it onto as many pages as it takes; a card
  keeps its text only.

## The button

- **Where**: in Contents' foot, between Add Page (Add Slide, Add Card, ...) and Contents Options (the cog), in the
  docked sidebar; in the Contents popover and the phone's sheet, which have no cog, at Add Page's right. A square
  button the height of Add Page, the sparkle glyph, the pointer cursor, the shared hover, focus and pressed looks;
  its tooltip names it ("Describe a Slide") with "AI makes it from your words" under it.
- **Who**: an Editor on a tab that is not locked: the button shows wherever Add Page does. A Participant and a Viewer
  see neither. The AI itself is for signed-in people
  ([ai-keys.md](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md)), so a **guest Editor** sees the button
  badged **Sign In** (below), never nothing: the button is how a guest learns livedocuments has AI (Work Tracker
  1652).
- **At the page limit** (100) it is disabled, as Add Page is, its tooltip naming the limit.
- **A whole document.** The dialog's switch makes every page of the tab instead
  ([describe-a-document.md](./describe-a-document.md)).

## A guest

- **The badge.** A guest Editor's button wears the shared **Sign In** badge (`SignInBadge`, `@liveworkspace/ui`): a
  small door glyph in a white-ringed disc on the button's bottom right corner, as Tools' rows once wore theirs. It
  sits beside the button in a wrapper, not inside it, so the sparkle stays the button's one centred glyph (the optical
  audit). Its
  name and tooltip say it: "Describe a Slide with AI: Sign In". The start's Describe It tiles wear the word as their
  badge ([describe-a-document.md](./describe-a-document.md) "Where it starts").
- **Pressing it** opens the shared Sign In screen ([sync-and-sign-in-screens.md](../../../../liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md); Thomas, 2026-12-18),
  naming Describe a Slide ("**Describe a Slide** needs you signed in."), what signing in gives, **Sign In or Create
  Account** and **Not Now**.
- **Coming back.** Sign In leaves for the app's sign-in page with this very address to come back to, the dialog asked
  open on it (`?describe=page`, or `?describe=document` for the whole document) and the page here kept
  (`&describePage=<pageId>`). Back on the document, signed in, the dialog opens over that page, and the ask is taken
  out of the address so a refresh does not open it again. The document is the one the guest left: a guest's document
  is stored on our servers and signing in moves it to the account, and one kept Offline stays in this browser, so
  nothing the guest made is lost. Their unsaved typing is saved as the page goes, as on any leaving.
- **A Participant or a Viewer** still sees nothing: the badge is an Editor's, as the button is.

## The dialog

A centred modal (a bottom sheet on a phone) of one fixed height, room kept under the box for the longest thing it
says (a two-line refusal, or the slow line) so it never grows or moves, in the Describe with AI family (Describe a Rule,
Describe a Plan): the illustrated header (its own art: the person's words in a speech bubble with the sparkle,
turning by a dashed arrow into a slide with a headline and lines of text), the title ("Describe a Slide"), and the
line "Say what it is about and what it should say. AI picks a layout and writes it in."

- **Try an Example** above the box: three examples of the kind, each filling the box and putting the cursor in it.
- **The box**: up to 500 characters, its count under it, Ctrl or ⌘ Enter to make it.
- **The source line** (the shared `AiSource`, [ai-keys.md](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md)
  "The source line"): which AI makes it, with the way to add or change a key. On built-in AI its second line says
  the allowance: "Counts toward your 30 built-in AI questions a day." (Ask AI's day, the one count). With Pro on it
  says the cost instead, "Uses 1 AI credit": the credits are the limit and the 30 an abuse ceiling of 1,500 (ask.md
  "Built-in AI's allowance").
- **Make Slide** (Make Page, Make Article, Make Card), with the sparkle; Cancel beside it.
- **While it makes**: the box is read-only, the button busy ("Making…"). After eight seconds a quiet line under the
  box says "Still working. A model that thinks first can take up to a minute." Cancel stops the request (nothing is
  made, and the model's work stops with it); closing the dialog is a Cancel.
- **When it is made**: the dialog closes, the new page lands right after the page here (as Add Page's does, "Where a
  new page goes"), carrying the last page's size and background, glides into view and Contents marks it here. On a
  phone, Contents' sheet (which covered the canvas) closes, so the new page is in view. A
  toast says what was made ("Added a slide from the Agenda layout"). It is one edit: one undo takes the page away.
- **When it cannot**: the dialog stays open with the words kept, and says why under the box in fixed words, never the
  model's: not about a page ("That doesn't describe a slide. Say what it should be about."), a reply that could not
  be read, today's built-in AI used, a key that failed (said on the source line with Fix Key), the month's AI credits
  used (with Pro on), the server's AI not set up, or the connection.
- **The page limit or a lock reached meanwhile** (a peer's edit while it made): nothing is added, and the dialog says
  so.

## A tab wearing a brand kit

On a tab wearing a brand kit the person can read, the page is drafted in the kit
([brand-kit.md](../011-theme/brand-kit.md) "AI page building", Work Tracker 1662): its headings (texts drawn at 36 px or
more) in the kit's heading face, its other texts in the body face, and a drafted article or card in both faces and
the kit's accent. The page goes after the page here, so it is never the title slide and carries no logo. With no kit
worn, or one the person can't read, it is drafted as on any tab.

## Which AI makes it

Ask AI's rules ([ask.md](../../../../liveworkspace/docs/specs/020-ask/ask.md) "Which AI answers"): the key of the space the document is in when it has one and the person is in that space, else built-in AI. On built-in AI a page is one of the day's built-in questions
(Ask's count, `ASK_BUILT_IN_PER_PERSON_PER_DAY`), however many times the model is asked for it (three asks for a
laid-out page: its category, its layout and its words; one for a written one, and one more when a reply held placeholders or showed one number on two cards), and with Pro on it
costs **1 AI credit** (`AI_CREDIT_COSTS.pageDraft`), spent only once the page's words are in hand, so a failure, a
refusal or a cancel costs nothing ([subscription.md](../../../../liveworkspace/docs/specs/019-subscription/subscription.md)
"What an AI operation costs"). A key spends neither.

## No AI

A person who picks No AI in Settings › AI or the welcome's Your AI step
([ai-keys.md "No AI"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#no-ai)) sees no AI feature in
livedocuments, and each comes back the moment AI is turned on again, with no reload. Hidden while it is on:

- Describe a Page's button in Contents' foot, and Describe a Document asked from outside Contents (a start tile's ask
  or a guest's sign-in coming back is taken and dropped; an open Describe closes).
- Describe It on the start screen: its group, its tiles and its search finds.
- AI on text ([ai-text-actions.md](ai-text-actions.md)): the AI button and menu in an article's page toolbar, the AI
  control in a label's text toolbar, and the AI button and panel on a speaker note card.
- Ask AI in the footer's Tools and Search's Ask AI mode ([ask.md](../../../../liveworkspace/docs/specs/020-ask/ask.md)),
  and Automations' Describe a Rule and AI actions, through the shared packages.

The server refuses too: a draft, a text action or a question from a No AI account, through the editor, the API or an
assistant, answers `403 ai_off` and runs nothing. One person's No AI is theirs alone: collaborators on the same
document keep their AI.

## Privacy

Only the person's words and the catalogue's own names, descriptions and samples go to the model: nothing of the
document. Nothing logs the words or the reply; the log says the kind, the layout picked, how many asks it took and
how long.

## Telemetry

`UI · Opened · DescribePage` when the dialog opens; `Tab · Changed · PageDescribed` when a page is made (in place of
Add Page's own `PageAddedLikeLast`, which it does not send). Neither carries the words, the kind's catalogue or the
layout.
