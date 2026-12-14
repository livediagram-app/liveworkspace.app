# Template quality

Status: shipped (Work Tracker 1723)

Every livedocuments template scores **at least 8.5 out of 10** on the shared
[template quality guide](../../../../liveworkspace/docs/specs/022-interface-design/template-quality.md): five criteria
(First screen, Economy, Layout, Content, Finish), two points each, scored from a screenshot of the template as the
editor opens it on a 1440x900 desktop, in light and dark. This spec adds what is particular to livedocuments'
templates, which are pages rather than boards: a deck of slides, a printed sheet, a written document of several pages,
a stack of flashcards. Each template's own content is in [Canvas and palette](canvas-and-palette.md) "Templates", and
the design, typeface and finish each wears in the [style guide](../011-theme/style-guide.md) "Templates".

## How a template is looked at

- Through the real path: `/new?template=<kind>` on the router, as a person picking it from the gallery, in the app's
  own port block. The template opens on its first page, fitted to the screen.
- **Every page is looked at**, not just the first: a deck's slides, a document's pages and a stack's cards, each shot
  in turn from the pages strip and laid side by side on one sheet. A document is scored as a whole: page 2 of a status
  report is what its reader turns to.
- The **opening zoom** is recorded, but a page is judged at its own size: an A4 page fits a laptop near 56%, a slide
  near 55%, a poster on A3 near 40%, and that is the size a person sees it at. Body text must read at that zoom.
- The six blanks (Blank, Blank Illustration, Blank Slide Deck, Blank Article, Blank Infographic, Blank Flashcards) are
  not scored: they are empty on purpose.

## Pictures

A template carries no picture bytes, so every picture it shows is **drawn from shapes**, never left as an empty frame:

- An empty image frame opens as the editor's "No image yet" face. It was the largest thing on a group card's cover, a
  recipe's dish page and a poster, and it read as unfinished on every one.
- A person is the **sample portrait** (`template-sample-portrait.ts`): a sky backdrop with a head and shoulders, in a
  round frame or a square one. A founder on a slide, a résumé's photo, a carousel's avatar and a quote's speaker wear it.
- A scene is a **sample picture** (`template-sample-pictures.ts`): a small scene built from shapes in the picture's own
  colours, locked against the theme as a photo's are. Four scenes cover the templates: a group photo (Group Card's
  cover, Year in Review's thanks), a dish from above (Recipe Card), a night market (Event Poster) and a studio at work
  (Year in Review's cover).
- A caption under a picture describes the picture ("The team at the summer offsite, June 2026"), never an instruction
  to add one.

## Words a reader sees first

- A header or footer **names the document in words**, never with `{name}`: a new document is "Untitled Project Brief"
  until someone names it, so a `{name}` header made "Untitled" the first word on the page. `{date}` and `{page}` stay
  tokens: they are right from the first open.
- A description says what the template shows: Quarterly Review's goals are progress bars against target, so its
  description says so, not rings.

## Pages that fill and flow

- A **printed sheet fills its page**: a drawing that sat in three quarters of an A3 sheet (Storyboard) is drawn at
  1.25 its old size, and the floor plan is drawn at 100 px to the metre, so the plan and its key fill four fifths of
  the sheet. Its captions read at the sheet's fitted zoom.
- A **written document flows without holes**. A table or a chart that does not fit at the foot of a page moves whole
  to the next one and leaves a gap; a heading or a caption left at the foot of a page is orphaned from what it
  introduces. The order of a document's sections is chosen so each page ends full: Status Report gives its numbers and
  spend chart before the workstreams table, Case Study puts its results first, the Newsletter's events list (which
  breaks between lines) comes before its table.
- **One-page documents stay on one page**: Working Backwards' press release fits its first page, as Amazon's rule has
  it, with one heading, a list and two quotes; the FAQs follow the page break.

## Designs behind words

- A written document or a flashcard wears a design drawn **at the page's edges**, or none: a side rail or edge bands
  for a document, plain paper for a letter, edge bands, a soft wash, a glow or waves for a card. A texture or a pattern drawn behind the words (paper
  grain, noise, linen, a grid's filled cells, soft shadows, a dot field) read as smudges over the writing and its
  tables, and corner accents covered a footer's page number.
- A **sheet drawn for white stays white in dark**: a poster's or a résumé's design is on a locked white sheet, so its
  navy and slate ink do not vanish on a dark theme's paper.

## Flashcards

A cue card is read at arm's length in the middle of a sentence, so a template's cards set their words at the article's
**Large** size (18 px), its paragraphs set wide apart: at Normal a card's two lines sat in its top third.

## Charts

- A chart's bars carry their own names under them and their values over them, so a bar chart in a template shows **no
  legend**: it only repeated the names. A label is short enough to stay whole under its bar ("Audio", not
  "Audiobooks", which the axis cut).
- A comparison is drawn as one: Case Study's before and after is six bars in two colours, not two near-flat lines a
  third of the way up a chart from zero.

## Build badges

A slide built line by line showed each line's build badge on the line's top-left corner, over its first letters.
The badge now sits just outside the element's corner, to its left ([Presentation mode](../012-collaboration/presentation-mode.md)
"Setting builds up").

## Keeping it there

`packages/templates/src/template-quality.test.ts` pins what a screenshot showed:

- no template ships an empty image frame;
- no template's header or footer carries `{name}`;
- every written template and flashcard stack wears an edge design, never one drawn behind its words;
- a template's flashcards set their words at the Large size;
- a template's bar chart shows no legend.
