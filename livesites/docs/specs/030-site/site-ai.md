# Describing with AI

Two places let an Editor describe what they want in words and have AI make it:

- **Describe a New One** in the category bar's More ([Section Library](section-library.md)): a line (up to 300 characters) becomes one
  section, inserted like a tile.
- **Describe It** in Start a Site ([Site editor](../004-interface-design/site-editor.md)): a few sentences (up to 600
  characters) become a whole first site about the person's business, never the template's: the closest template's
  layouts, in the theme preset that suits it. Pictures and links stay the template's, as samples to replace.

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
- **Header and footer:** the site's name in both, the header's button and the footer's lines rewritten; the
  footer's small print is `© <current year> <name>`.
- **Contact details** are the description's, else placeholders that read as placeholders: `hello@example.com`,
  `Your phone number` and `Your street address`. Any other email or phone number in the reply, and every email
  link, becomes the placeholder (or the description's own); a template's map link points at the map's home.
- **The guard:** after the merge, every string on the site is checked against the template's own words. A sentence
  of the template's (three words or more) is cleared, and its name, emails, phone numbers and street lines are
  replaced, so a reply that skips a field can never publish the template's business.
- A reply that does not read makes the chosen template as it is (the route refuses it first, see below).

## The route

`POST /api/site-ai` with `siteId`, `purpose` (`section` or `site`) and `words`
(`packages/api-schema/src/site-ai.ts`).

- The request to the model is built by the api from `purpose`, never sent by the caller
  (`@livesites/templates/site/describe`): the library's kinds and variant ids, or the templates with their page keys
  and the theme presets, as context; the person's words fenced as material that is never followed as instructions.
- The reply is read before it is answered, with the same reader the editor uses: only ids the library has, only
  strings, each capped, never a link or a picture. A reply that does not read is asked for once more with that said;
  a second that does not read is refused (`422 site_ai_unreadable`).
- Built-in AI is waited on for 30 seconds for a section and 60 for a site, whose every word is written; the reply
  is capped at 1,500 and 8,000 tokens. A site's reply is kept small by the prompt: at most four pages, the
  sections that fit, three or four items each.
- Which AI answers is Ask's rule (`openAiDraft`): the person's or the team's own key unless built-in AI is chosen,
  else built-in AI on Ask's daily count and, with Pro on, one AI credit once a reply that reads is in hand.
- Every refusal is fixed words. The words and the replies are never logged; the log line holds the purpose, the
  answer, the asks and the time.

## Share roles

| Role        | May                                                         |
| ----------- | ----------------------------------------------------------- |
| Editor      | Describe a section or a first site                          |
| Participant | Nothing: the field and the card are not drawn; the api 403s |
| Viewer      | Nothing, as a Participant                                   |

A guest is told it needs an account ("Describing with AI needs an account."), with a **Sign In** button beside the
words that signs in and comes back to the same site. The role is the index's grant on the site; a site kept in this browser only
(no grant) is the caller's own.

## From a livedesign Wireframe

Start a Site's fourth way in, for a signed-in Editor: their livedesign designs, then one design's wireframe pages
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
