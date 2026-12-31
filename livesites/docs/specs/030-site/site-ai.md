# Describing with AI

Three places let an Editor have AI make what they want:

- **Describe a New One** in the category bar's More ([Section Library](section-library.md)): a line (up to 300 characters) becomes one
  section, inserted like a tile.
- **Describe It** in Start a Site ([Site editor](../004-interface-design/site-editor.md)): a few sentences (up to 600
  characters) become a whole first site about the person's business, never the template's: the closest template's
  layouts, in the theme preset that suits it. Pictures and links stay the template's, as samples to replace.
- **Build with AI** in Add Page ([Site editor](../004-interface-design/site-editor.md) "Pages sidebar"): the new
  page's title and what the site already says become the page's sections (Thomas, 2026-12-29: "a Build with AI IOS
  style option which if checked when I click Add Page, will automatically build the page content based on what it
  knows about the subject matter on other pages and the page name given").

## Describe It's site

The template gives layouts only; every word on the site is the model's, or is left out
(`@livesites/templates/site/describe`):

- **Pages:** the model picks the template's pages that fit the business, home first, and names each one; its route
  follows the new name (`/bookings`) and its search description is rewritten. A page it leaves out, or names no
  title for, is not made. The site's own search description is rewritten too.
- **Sections:** each kept page holds the sections the model wrote, matched to the template's by variant in order.
  Every word in them is the model's: eyebrow, heading, body, note, buttons, each item's title, text, meta, points
  and button, form fields and their hints, and every picture's alt text and caption. What it does not write is
  empty, never the template's or the kind's sample, and a section or item left with no words is dropped.
- **No made-up proof:** a template's testimonials, logos and stats are never kept, as in a built page: the model is
  not offered them, and one it names anyway is dropped. Their words would be made-up quotes, clients and figures
  that read as the business's own.
- **Header and footer:** the site's name in both, the header's button and the footer's lines rewritten; the
  footer's small print is `© <current year> <name>`.
- **Contact details** are the description's, else placeholders that read as placeholders: `hello@example.com`,
  `Your phone number` and `Your street address`, and opening hours the description does not give are
  `Your opening hours`, never days or times of the model's. Any other email or phone number in the reply, and every email
  link, becomes the placeholder (or the description's own); a template's map link points at the map's home.
- **The guard:** after the merge, every string on the site is checked against the template's own words. A sentence
  of the template's (three words or more) is cleared, and its name, emails, phone numbers and street lines are
  replaced, so a reply that skips a field can never publish the template's business.
- A reply that does not read makes the chosen template as it is (the route refuses it first, see below).

## Describe a New One's section

The model picks a kind and a variant and writes its words (`@livesites/templates/site/describe`). **Nothing is
invented**, as in a built page: contact details and prices come only from the person's line. A missing one is a
placeholder that reads as one (`hello@example.com`, `Your phone number`, `Your street address`, `Your price`), and
after the reply is read the same guard swaps any email, phone number or price that is not in the line for its
placeholder, so "a price list for our cream teas" never publishes made-up prices.

The library the model reads holds the Concept Graphic's graphics too (`concept.pyramid` "Pyramid", ...: [Section
library](section-library.md) "Concept graphics"), so "the four steps of working with us" can answer Chevrons. Its
answer may carry the graphic's rows, `concept {rows: [{label, note?}], label?}`: a label each of one to four words, a
note only where the graphic draws one (a layer's side note, a funnel tier's figure, a stage's note, a milestone's
when), and a Cycle's or Hub's centre. They are read as the stored rows are (`parseConcept`: every label and note
capped), bounded by the graphic's fewest and most; fewer than its fewest are dropped for its sample rows. The same
guard keeps their prices and numbers to the line's.

## Build with AI's page

Add Page's **Build with AI** switch (the platform's `Switch`, the one Built with livesites uses) sits under Address,
off until the person turns it on; the last choice is remembered in this browser (`livesites:build-with-ai`). It is
drawn only where describing with AI is (`useDescribeSender`: an Editor, with a site open) and only in Add Page from
the Pages sidebar, the rail and the phone's Pages sheet (a link's Add Page keeps its two fields).

- **At once:** Add Page adds the page and opens it as it always does; the build runs after, so the page is never
  waited on.
- **What the model is told** (`pageBrief`, `@livesites/templates/site/describe`): the page's title, the site's name
  and search description, its theme (preset, type and shape), its other pages' titles, the layouts already used, the
  contact details the site shows (emails, phone numbers, street lines) and its words, page by page: every heading,
  body, item and button, each capped, the whole brief at most 3,000 characters. The brief is material, fenced, and
  never followed as instructions.
- **What it may answer:** a search description and three to six sections, each a Section Library variant (so the page
  looks like the templates' pages, whose page names and layouts the prompt lists as examples), written in the site's
  own voice, about this page's subject. Testimonials, logos and stats are never chosen (they would be made-up
  quotes, clients and figures), and a team only when the site already has one, with its people's names. A Concept
  Graphic may be one of them where the page explains steps, stages, layers or milestones the brief gives (a process,
  a history), its rows written as in Describe a New One (above); a Funnel's figures or a Timeline's years only from
  the brief.
- **Nothing is invented:** contact details, prices and claims come only from the brief. A missing one is written as
  a placeholder that reads as one: `hello@example.com`, `Your phone number`, `Your street address`, `Your price`.
  After the reply is read a guard swaps any email, phone number or price that is not in the brief for its
  placeholder.
- **Built like a tile:** each section is its variant with the kind's sample pictures, icons and layout and the
  reply's words only (an empty word is left out, never the sample's); a sample's link to a page the site does not
  have is dropped. A Concept Graphic is built with the reply's rows; one the reply gave no rows is left out, as a
  section with no words is (the sample's rows are another business's). The sections land on the page in one commit: **one undo step**, after the step that added the page.
- **While it builds** the page's empty slot on the canvas shows a calm card instead of Add Your First Section:
  "Building <title> from your site…", a skeleton of section bars filling in one after another (still under reduced
  motion), and **Cancel**, which stops the request and leaves the page empty. The page is not locked: a section added
  meanwhile stays, and the built ones go after it.
- **A failure** says so quietly in the same card with the api's own words ("AI could not be reached.", the daily
  limit or credits message), **Try Again** and **Dismiss**. A guest never reaches it: the switch asks them to sign in
  (below).
  Moving to another page lets it carry on (its card is there on coming back); deleting the page drops it.

## The route

`POST /api/site-ai` with `siteId`, `purpose` (`section`, `site` or `page`) and `words` (for `page`, the brief)
(`packages/api-schema/src/site-ai.ts`).

- The request to the model is built by the api from `purpose`, never sent by the caller
  (`@livesites/templates/site/describe`): the library's kinds and variant ids, the templates with their page keys
  and the theme presets, or (for a page) the kinds it may choose with the templates' pages as examples, as context; the person's words fenced as material that is never followed as instructions.
- The reply is read before it is answered, with the same reader the editor uses: only ids the library has, only
  strings, each capped, never a link or a picture. A Video or Embed section it picks comes with nothing in it: the
  person adds the link. A reply that does not read is asked for once more with that said;
  a second that does not read is refused (`422 site_ai_unreadable`).
- Built-in AI is waited on for 30 seconds for a section, 45 for a page and 60 for a site, whose every word is written;
  the reply is capped at 1,500, 4,000 and 8,000 tokens. A site's reply is kept small by the prompt: at most four pages, the
  sections that fit, three or four items each.
- Which AI answers is Ask's rule (`openAiDraft`): the person's or the team's own key unless built-in AI is chosen,
  else built-in AI on Ask's daily count and, with Pro on, one AI credit once a reply that reads is in hand.
- Every refusal is fixed words. The words and the replies are never logged; the log line holds the purpose, the
  answer, the asks and the time.

## Share roles

| Role        | May                                                         |
| ----------- | ----------------------------------------------------------- |
| Editor      | Describe a section or a first site, build a page with AI    |
| Participant | Nothing: the field, card and switch are not drawn; api 403s |
| Viewer      | Nothing, as a Participant                                   |

The role is the index's grant on the site; a site kept in this browser only (no grant) is the caller's own.

## A guest

Describing with AI needs an account, so a guest is asked to sign in the moment they press a way in, never after typing
a description (Thomas, 2026-12-29: "Should automatically show the common sign in banner when clicking the describe
button then, not wait till I finish"). Every way in is still drawn for a guest Editor, and its press opens the
platform's one Sign In screen ([Sync and Sign In screens](../../../../liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md),
the workbench's `GateDialog`) naming what asked, in place of the field. One screen at a time, drawn by one door the
site's panels mount, so a way in inside a menu or a sheet steps aside for it (`library/DescribeSignInGate.tsx`):

| Way in                              | Its press, for a guest                                                                                                                                                | Named as           |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| The bar's **Describe** (the wand)   | opens the screen; Describe a New One's flyout stays shut                                                                                                              | Describe a Section |
| Start a Site's **Describe It** card | opens the screen; the start stays as it was                                                                                                                           | Describe a Site    |
| Add Page's **Build with AI** switch | takes Add Page's place (a phone's Pages sheet steps aside too); Not Now puts them back, the title typed so far kept and the switch off; a guest's page is never built | Build with AI      |

Sign In comes back to this very site (the screen's own return path), and Not Now closes it with nothing changed. Until
sign-in has answered, a press does as it does for an account; the api's refusal ("Describing with AI needs an
account. Sign in to use it.", `403`) stays the backstop, and Start a Site still shows it with **Sign In** beside it
should it ever be reached. A signed-in Editor sees no change.

## From a livedesign Wireframe

Start a Site's Start Fresh card, opening its dialog over the start, for a signed-in Editor: their livedesign designs, then one design's wireframe pages
(pages whose kind is `wireframe`; a site whose pages say nothing of their kind offers all of them), and Make the
Site converts the chosen page into the site's home page (`apps/live/components/site/start/wireframe-to-site.ts`).

- **The read** is the same shared cross-app read the Designs section uses
  (`@liveworkspace/connected-content`, [Connected content](../050-connected-content/connected-content.md)): the
  design list through the index (`GET /api/connected/items?kind=design`), its pages (`GET
/api/connected/design-pages`), and the page's elements (`GET /api/connected/wireframe`), each with the person's
  own grant from the index on the design. Nothing new in livedesign, and only designs they can open.
- **The elements** are the page's as livedesign lays its pages out (`elementsOnPage`), each reduced to its box, its
  words and their size (`sm` 14, `md` 18, `lg` 28, a scaled box from its height), at most 400. Pictures come over
  as placeholders with their words: another site's pictures are not the site's to publish.
- **The site** keeps `settings.startedFrom` (the livedesign design's id and name), shown as Started From with Open in
  livedesign. A guest is told to sign in; a failed read says why in the dialog and changes nothing.
