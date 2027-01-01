# Brand kit

A document can wear a **brand kit**: the logos, colours and heading and body faces a person or a team saved once
(Work Tracker 1649; the kit itself, where it is kept and who edits it, is the platform's:
[brand-kit.md](../../../../liveworkspace/docs/specs/003-accounts/brand-kit.md)). Before it, every deck was restyled by
hand. The approved design (owner, 2026-12-09, option A of the canvas linked from the PR) puts it at the top of Tab
Style.

## Which kit a document offers

- **A team's document** offers the team's kit first, then the person's own. An unnamed team kit is called after its
  team (the name the person's token carries for it), as the kit editor calls it.
- **Any other** (in the person's [own space](../../../../liveworkspace/docs/specs/003-accounts/own-space.md), or shared
  with them) offers the person's own kit.
- A guest, an Offline document opened without an account, and someone with no kit at all see no Brand card and no
  Brand group anywhere.

The kits are read once per page from liveworkspace's account API through this app's router
(`/api/workspace/account/brand-kit`, `/api/workspace/account/teams/<id>/brand-kit`) with the person's token, when Tab
Style or a picker first needs them, and kept for the page's life (`apps/editor/lib/brand-kit/`); a read that fails offers no kit
and is tried again the next time Tab Style opens.

## The Brand card

Tab Style's home (Page Design) starts with a **Brand** card, above Design and Background, for whoever may style the
tab (an Editor; Tab Style is not offered to a Participant or a Viewer, so neither is this). It is the one card in the
dialog with the kit's own look:

- **Not worn**: the kit's mark (its logo for the dialog's half, else its first two letters on its primary colour) and
  a strip of its colours, a small **Brand** eyebrow, the kit's name, and a line naming whose kit it is and its faces
  ("Team kit · Space Grotesk over Inter"). With two kits on offer, a **kit switch** (a menu of both, "Brand kit")
  picks which one the card offers; the choice holds while the dialog is open. Then the card's one button, **Apply
  Brand Kit**.
- **Worn** (the tab's theme is the kit's colours and its font the kit's body face): "Wearing <name>", the line
  "Colours, <heading> and <body>, logo on title slides." (the last part only while the title slide has the logo), the
  **Logo on Title Slides** switch where the tab has slides and the kit a logo, and **Undo** while the apply was this
  opening's last change.

On a phone the same card leads the Tab Style sheet, stacked: the mark, the eyebrow and name, its swatches, then Apply
Brand Kit full width (from `sm` up it is as wide as its words).

## What applying changes

**Apply Brand Kit** is one undo step on the tab (and lands for everyone at once):

1. **Colours**: the tab takes the kit's theme, exactly as picking a theme does (elements, backdrop and pages follow
   it). The kit's theme is named by its colours, `kit-<primary>-<accent>-<light>-<dark>` (six lower-case hex digits
   each, `@liveworkspace/element-model/kit-theme`), so every reader of the tab (the editor, the exports, the MCP, a
   collaborator without the kit) draws it with no kit in hand. Primary is the first colour with that role, else the
   first colour; Accent likewise, else Primary; Light Ground else white; Dark Ground else ink. Its boxes are a wash of
   Primary on the light ground with Primary lines and Dark Ground text; its dark half is derived as every theme's is
   ([light-and-dark.md](light-and-dark.md)). It is listed in no theme picker; the Colours row names it **Brand Kit**.
2. **Fonts**: the tab's font becomes the body face; every heading on the tab's pages (a text whose words draw at
   36 px or more) takes the heading face; every article on the tab takes the heading and body faces and the kit's
   accent.
3. **The logo** (below), on a deck's title slide.

A tab already wearing the kit is offered Apply again only after something changed it (the button reads **Apply
Brand Kit** whenever the tab's theme or font is not the kit's).

### The logo

On a slide deck, applying the kit puts its logo on the **title slide** (the tab's first page): an image element of
its own (id `brand-logo-<page id>`) in the page's top left, 32 px in from its edges, 56 px tall and as wide as the
logo's shape makes it (at most a third of the page). The light-pages logo on a light page, the dark-pages logo on a
dark one, each falling back to the other. In a document kept in the cloud the logo is uploaded through the editor's
image upload as it is applied (the gallery keeps one copy however often it is applied) and placed by its gallery id;
an Offline document keeps it inline. Applying again moves and redraws the logo rather than adding a second.
Unlike any other picture it is drawn with no white under it ([images.md](../009-elements/images.md) "The white under a
picture"), on screen and in every export, so its transparency shows the slide and a dark-pages logo sits on the dark
page itself.
**Logo on Title Slides** off takes it away, on puts it back, each one undo step. Infographics, cards and articles
get no logo (an article's header is words; a later step).

## Pickers show the brand first

- **The colour picker** (the one picker, [colour-picker.md](../004-interface-design/colour-picker.md)) leads with a
  **Brand** group, "Brand · <name>", wherever the document offers a kit: the kit's colours, each swatch named
  "<name>, <role>" (Teal, Accent) as its tooltip and accessible name. Theme Palette, Standard and Custom Colours
  follow, unchanged; a text colour that fails on its ground still gets its hint.
- **Tab Style › Text** leads with a **Brand Fonts** card above the Typeface grid: "Aa" in the heading face, the kit's
  name and "<heading> headings · <body> body", **In Use** while the tab wears both. One press sets the body and the
  headings, one undo step, as Apply's fonts do.
- **An element's Font** (its menu) and **an article's Style** list the kit's faces first, each marked **Brand** (a
  tile's small Brand tag; an article's menu option "<face> · Brand").

## New documents in a team start branded

When a team's kit has **Start new team documents branded** on, a document made in that team (from New in the team's
space, `/new?team=<id>`) is created wearing the kit: every tab it starts with has the kit applied before it is first
saved (`apps/editor/lib/brand-kit/start-branded.ts`), so it opens branded and nothing needs undoing. The create waits at most 2.5
seconds for the kit; a slower or failed read makes the document as it would have been. A blank one opens on its Start screen already wearing the kit, and the template picked
there lands in it too (`apps/editor/lib/brand-kit/template-brand.ts`): the template's tabs take the kit's theme over
their own, its fonts, and a deck's title slide its logo, in the same step as the template. The same holds for any tab
wearing a kit when a template is picked on it. Anyone can still change it. A
personal document, or one kept Offline, never starts branded; its Tab Style offers the person's kit.

## AI page building

Describe a Page ([describe-a-page.md](../007-editor/describe-a-page.md)) and Describe a Document
([describe-a-document.md](../007-editor/describe-a-document.md)) draft in the kit the tab wears (Work Tracker 1662):

- **Which kit.** The kit whose theme the tab wears, among those the document offers this person (the read Tab Style
  makes, asked as the dialog opens). A tab wearing no kit, and a person who can't read the kit the tab wears (someone
  outside the team: the theme names its colours, so the pages still draw in them), draft as before: the pages take
  the tab's theme and font as every new page does, and nothing more.
- **Faces.** Every drafted text that draws at 36 px or more (a heading, as Apply's fonts count one) takes the kit's
  heading face; every other drafted text the body face (it follows the tab's font, which is the body face while the
  tab wears the kit, else it is given the body face). A drafted article (Describe an Article, a card, a whole
  article) takes the heading and body faces and the kit's accent, as Apply gives every article. Only what the draft
  made is touched: the tab's other pages keep the faces they have.
- **A drafted deck's title slide.** Describe a Document on a deck's blank tab makes its title slide, which carries the
  kit's logo exactly as Apply Brand Kit places it (below, "The logo"): the light-pages or dark-pages logo by how the
  slide draws, uploaded as Apply's is before the pages land, and left off when it can't be placed. Describe a Page
  adds its slide after the page here, and a build onto a deck that has pages goes after them, so neither makes a title
  slide: the deck's own stays as it is.
- **A blank tab's Look.** On a blank tab wearing the kit, the outline's Look gives the pages its finish and page
  designs, and the kit is applied over it in the same edit, so the colours and faces are the kit's. A blank slide that
  holds only the kit's logo (a team deck started branded) is still the blank page the build takes the place of.
- **One edit, for everyone.** The kit's faces and the logo land in the draft's one edit (one Undo takes it all
  away), so every peer sees the same pages; a draft made again on a tab a peer changed meanwhile takes the same kit
  and the same placed logo (`apps/editor/lib/brand-kit/draft-brand.ts`).
- **Agents** read the kit's theme in the [style guide](style-guide.md#brand-kits) (its Brand Kits section):
  `tab_style` takes a `kit-…` theme id like any built-in one, so an agent handed a kit's colours can dress a tab in
  them.

## Share roles

| Role        | Brand card, Apply, Logo switch | Brand group and Brand faces in pickers |
| ----------- | ------------------------------ | -------------------------------------- |
| Editor      | yes                            | yes                                    |
| Participant | no (no Tab Style)              | yes, where they pick a colour or face  |
| Viewer      | no                             | no (no pickers)                        |

## Telemetry

`Tab·Changed·BrandKit` when a kit is applied (from the card, or a new team document starting branded),
`Tab·Changed·BrandFonts` from the Brand Fonts card, `Tab·Changed·BrandLogo` for the logo switch. Never the kit's
name, colours or faces.
