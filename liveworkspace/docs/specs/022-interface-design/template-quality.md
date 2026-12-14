# Template quality

Status: shipped (livediagram, Work Tracker 1721; livedesign, Work Tracker 1724; livehuddle, Work Tracker 1725;
livedocuments, Work Tracker 1723); the other apps follow (Work Tracker 1722 and 1726)

A template is most people's first look at an app, so every template in every app is held to one bar: **at least 8.5
out of 10** on the guide below, scored from a real screenshot of the template as the editor opens it (owner,
2026-12-11: "templates are crucial to people having a good experience on our platform so they must all be world
class"; "Having gigantic templates or with wasteful content or ugly layouts is undesirable"). livediagram's pass is
the reference ([livediagram template quality](../../../../livediagram/docs/specs/008-canvas/template-quality.md)); each
app's own spec adds what its templates are (pages, plans, designs) on top of this one.

## The score

Five criteria, two points each. Score from the screenshot, not the code: what a person sees when the template opens is
what counts.

| Criterion        | 2 (world class)                                                                                                                                                                          | 1 (flawed)                                                                                                      | 0 (failing)                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **First screen** | Opens framed on a 1440x900 desktop with its body text readable at the opening zoom (about 9 screen px or more); the subject fills the view, with no far corner pulling the fit out.      | Fits, but body text is small (zoom near 40% or under) or the view is half empty around a lopsided layout.       | Opens too small to read anything, or parts open off screen.             |
| **Economy**      | Every element earns its place: one title, one short guide line at most, sample content that shows the method once. Its size suits its job (a 2x2 is small, a service blueprint is wide). | Some filler: an instruction said twice, a panel that repeats the title, more sample rows than the method needs. | Gigantic for its job, or padded with content nobody would keep.         |
| **Layout**       | Aligned edges, even gaps, a clear reading order; lines clear of boxes and labels, square bends, no crossings that could be avoided, no text touching a border.                           | One or two slips: an uneven gap, a label on a line, a stray bend, a ragged edge.                                | Overlaps, lines through boxes, text over text, or no discernible order. |
| **Content**      | Realistic and specific (names, numbers, dates that belong together), correct to the method's notation, and it teaches the method by example.                                             | Plausible but generic, or a notation slip.                                                                      | Placeholder words, contradictions, or the wrong method.                 |
| **Finish**       | A clear hierarchy (title, sections, body), colour that means something and stays consistent, readable on its fills in light and dark.                                                    | Hierarchy or colour a little off: too many hues, a weak title, a fill that dims in dark.                        | Unreadable in a theme, clashing colours, or no hierarchy.               |

Half points are allowed (a 1.5 is a near-miss on one detail). **Bands**: 9 to 10, a designer would ship it as the
app's marketing image; 8.5 to 8.9, excellent with one small flaw; 7 to 8.4, good but a flaw a person notices; 5 to 6.9,
weak; under 5, broken.

## The method

1. **Round 0.** Open every template through the editor's real template path, in the app's own port block, on a
   1440x900 desktop, light and dark. Record the opening zoom and score each one with a one-line reason. Keep the scores
   per round in one table.
2. **Improve the weakest first.** Each change names the criterion it lifts.
3. **Rescore from fresh screenshots** every round, never from memory or the code.
4. **Keep the best version.** When a round lowers a template's score, put back its best version and stop changing it.
5. **Stop** when every template is at least 8.5 and a further round raises no score.
6. **Remove or merge** a template only with a strong written reason (it duplicates another, or its method is better
   served by a sibling), and say so in the PR for the owner's review.
7. The PR carries the per-template table (round 0, each round, final), before and after shots of every changed
   template, and the lessons it learned. It stays `not-ready` until the owner has looked at the shots.

## Lessons (from livediagram's pass)

These are the faults that cost the most points in livediagram's round 0 (Work Tracker 1721), and what fixed them. Start
each app's pass by checking its templates for them; most were one fix in shared code, not one per template.

- **Check what lies over the first screen.** A tray, banner or panel that opens over the canvas can hide a template's
  title. livediagram's "Example content" tray hid the title of about 40 templates until the opening fit learned to keep
  content below it. Open each template the way a person does and look at the top edge first.
- **The opening zoom is the first impression.** A template much wider or taller than the screen's shape opens small,
  and a small opening makes every label unreadable however good the drawing. Lay a template out to the screen's
  shape (about 16:10) and to the room the editor's own panels leave (a Map in a corner takes real width). A sitemap
  flowing right instead of down went from 57% to 75%.
- **Supporting panels go where they cost least.** A "run the session" kit, a key or a legend set beside a wide board
  widens the fit for every element on it. Place it beside a tall board and under a wide one, by working out which
  opens the board larger, and keep it no bigger than its content.
- **A face is measured, not assumed.** Text widths estimated for one face clip in another: the hand-lettered face sets
  wider than Inter, so boxes sized for Inter wrapped and lost their second line. Size each one-line box for the face it
  is drawn in, and check hand-lettered templates closely.
- **Lines are the first thing that looks wrong.** A spoke meeting the empty corner of a round node's box, parallel
  lines where a bracket was meant, or a label on another line reads as broken. Anchor on the drawn outline, share one
  trunk between siblings, and keep labels in open space.
- **One guide, once.** Each template says how to use it at most once on the canvas; the rest belongs in its note,
  which is out of the way until asked for.
- **Size follows purpose.** A 2x2 or a column retro wants few, large elements; a C4 container diagram or a service
  blueprint earns more. Judge size against what the method needs to show itself once.
- **Realistic, connected sample content.** One story told through every part of the template (the same product, team
  and dates) is what makes a template feel real.
- **Dark mode is checked, not assumed.** Fills must keep their ink readable on a dark canvas, and a deliberately white
  sheet (a Venn's, a canvas's circle) reads as a card there: decide it on purpose.

## Lessons (from livedesign's pass)

livedesign's templates are designs of pages (Work Tracker 1724,
[livedesign template quality](../../../../livedesign/docs/specs/008-canvas/template-quality.md)). Its round 0 had 35 of
37 under the bar; these lifted them, and each applies wherever an app opens on something it frames:

- **Frame the thing, not its stage.** A 3D model opened on the whole build plate, so a keyring was a chip on a sheet of
  brown. The first view frames what the page holds, with a floor so a small thing still shows its context.
- **A layout family needs a brand to be judged.** Layouts drawn in the theme's pale fill and thin line read as guides
  and placeholders; the same layouts in one made-up brand's own colours read as real work. Check every placeholder is
  replaced, including a slice of one (a name's tail beside its initial).
- **Empty words show a hint.** An empty text the editor draws as "Text" on screen; never place one.
- **Rewritten words need their boxes sized again.** A template that rewrites a layout's words (a flow's own copy) must
  re-measure what was sized for the old words: a chip sized for "Shirts" wraps "Following".
- **A landing that follows late chrome must re-read what it frames.** Content set after the first frame (a sample photo
  arriving) can resize the page; a follow-up that frames the page as it was undoes the right frame, and only some of
  the time, so shoot each template more than once before calling a framing fault a flake.
- **Indicators must not cover words.** A pip centred on a bare label's corner hides its last letter; put it beside.
- **A sheet drawn for white stays white in dark.** A design meant for paper or a light app keeps white pages on the dark
  canvas; then lock what a theme could redraw into a clash (an ink band under white words).
- **A test can pin most of it.** Inside the page, no empty text, chips sized alike for their words, no placeholder, no
  theme fill on a brand: each fault the screenshots caught became a test (`template-quality.test.ts`).

## Lessons (from livehuddle's pass)

livehuddle's templates are Spaces to walk round in 3D (Work Tracker 1725,
[livehuddle template quality](../../../../livehuddle/docs/specs/008-canvas/template-quality.md)). Its round 0 found
faults of a different kind from livediagram's, and they carry to any app whose templates are places or layouts rather
than text.

- **Score the view people actually get, twice.** A Space opens walking, close in on the arrival, and an Editor sees the
  whole of it from Edit. Each view hides the other's faults: the arrival hid a bare half of a room, the plan hid a
  welcome bubble over the character. Shoot both, light and dark.
- **Open floor needs walls.** The worst scores (6/10) were all one fault: a lobby, waiting area or lounge drawn as bare
  ground between closed rooms, so its sofas and desks floated. Making that floor a room of its own, its back wall the
  rooms' front wall and its Door the building's front door, lifted each to 8.5 or more. Look for pieces that stand on
  nothing.
- **A blanket scale-up hides per-template waste.** One shared "make every room a quarter bigger" pass gave some
  templates the space they needed and left others as halls of bare floor. A per-template factor, as small as the
  aisles allow, fixed four templates without touching their layouts; turning the shared pass off broke 60 tests. Shared
  sizing rules want a per-template override from the start.
- **Size a room to what happens in it.** Training rooms, halls and front corridors had grown past their furniture.
  Shrinking the room, then moving the front pieces with it, was cheaper and better than adding filler.
- **Line rooms up.** Rooms of different depths side by side leave a ragged outline that reads as unfinished, and glass
  rooms make it worse because both outlines show. Make neighbours the same depth.
- **The tests are the safety net for layout work.** Every move was checked against the layout rules in code (walkable
  aisles, clear doorways, nothing on anything); about half the first attempts broke one, and the failure named the fix.

## Lessons (from liveknowledge's pass)

liveknowledge's templates are whole knowledgebase structures: a tree of pages, each with a line and headings, never
sample writing (Work Tracker 1726,
[liveknowledge template quality](../../../../liveknowledge/docs/specs/030-knowledgebase/template-quality.md)). Its round
0 had all 32 under the bar, at a mean of 7.6. The faults were shared, so most fixes were in the one piece of code every
structure goes through:

- **A template that opens on a page must open on a way in.** Every structure opened on an empty skeleton of two
  headings, and some on a working page (an Inbox, an on-call rota). The first page is now always a welcome or an
  overview, and it opens with a map of the template (every other top page, linked, with its line), built from the
  template itself, so it is never stale and costs no hand-written copy.
- **Count what opens, not what is stored.** A tree that opens every section shows each page as a row; past the rows the
  sidebar holds (17 on a 900 px screen) the last pages fall below the fold. Judge size by the opened view.
- **Icons are read as a column.** One icon repeated down a section (five briefcases, four alert triangles) and a list
  that mixes dressed and bare rows both read as noise. Give every top row its own icon, and give a section's rows icons
  only when each can have a distinct one; otherwise none.
- **Placeholders hide in plain sight.** "Feature One" and "Feature Two" passed every structural test. A test that
  names the shapes of placeholder words, sections of one child and headings that repeat their page's title catches what
  a reviewer skims past.
- **A light surface needs a decision in dark.** A pale cover band glared on every dark page. Veil light decorations in
  the dark appearance, and check each template in dark from a real screenshot.

## Lessons (from livedocuments' pass)

livedocuments' templates are pages: decks, printed sheets, written documents of several pages and flashcard stacks
(Work Tracker 1723, [livedocuments template quality](../../../../livedocuments/docs/specs/008-canvas/template-quality.md)).
Round 0 had 30 of 38 under the bar, at a mean of 7.8. The faults were again mostly shared:

- **Look at every page, not the first.** A written document's faults were on page 2: a chart or table that did not
  fit moved whole to the next page and left a hole, and a heading or caption was left at the foot of the page before.
  Shoot each page from the pages strip and lay them side by side on one sheet; order a document's sections so each
  page ends full.
- **An empty picture frame is the loudest thing on a page.** "No image yet" was the largest element on a card's cover,
  a poster and a recipe. A template that ships no bytes draws its pictures from shapes: a portrait, or a small scene in
  the picture's own colours, locked against the theme.
- **A token that is right later is wrong now.** A `{name}` header read "Untitled Project Brief" on every new document.
  Write the name in words; keep only tokens that are right from the first open (`{date}`, `{page}`).
- **Texture belongs at the edges.** Paper grain, noise, linen, a grid and soft shadows looked rich on a thumbnail and
  read as smudges behind words and tables at reading size. Written pages wear a rail or bands at the edge.
- **A drawing on a sheet must fill the sheet.** A storyboard in three quarters of its A3 page, or a floor plan in two
  thirds, opens small and leaves its captions unreadable at the fitted zoom. Scale the drawing, not the zoom.
- **Editor chrome is part of the first screen.** A build badge on each line's corner covered the first letter of every
  line of a built slide. When chrome sits over a template's words, move the chrome.
- **A chart's legend that repeats its axis is filler**, and a comparison drawn from zero as two flat lines hides the
  change it is there to show.
