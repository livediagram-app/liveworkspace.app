# Tab Style dialog

**In liveknowledge this dialog is Knowledgebase Style**: the platform's one Tab Style dialog
([Tab Style](../../../../liveworkspace/docs/specs/011-workbench/tab-style.md), `@liveworkspace/workbench`), given this
product's profile. It styles the **whole knowledgebase at once**: there is no per-page and no per-tab style.
[The page surface](../030-knowledgebase/page-surface.md#knowledgebase-style) "Knowledgebase Style" is the rule for
what it offers; this spec is the detail of each part. The headings below follow the platform dialog, so the parts this
product does not offer say so where they would be.

## Why

The looks, the theme browser and the type settings need room, and a knowledgebase's style is chosen deliberately and
rarely. One centred dialog gives them that room.

## Behaviour

- **Opening it.** **Style** in the footer, left of Tools, and the command search, for an Editor only. A Participant
  or a Viewer never reaches it.
- **The dialog.** Titled **Knowledgebase Style**, its line "Pick a look for every page of this knowledgebase."
  (`knowledge-style-words.ts`). It is the centred dialog, a bottom sheet on a phone, and its Fine-tune panels keep the
  home's height, so it does not move as a panel opens. It opens on its **home**: the **Looks** carousel, then the
  **Fine-tune** rows.
- **Previewed, then confirmed.** A pick is previewed at once on this screen only; nothing is saved or sent. Closing
  the dialog (Close, Escape) with a change asks **Apply This Style to the Whole Knowledgebase?**: **Apply to
  Knowledgebase** saves the last pick for everyone as one undo step; **Discard Changes** puts the saved style back.
  Closing with nothing picked asks nothing.
- **The header** is the [dialog hero header](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md) with
  a palette for its mark, the **help icon** and the close at its right. There is no Show Me.
- The code: `components/knowledge-style/KnowledgeStyleDialog.tsx` hands the shared `TabStyleDialog` this product's
  profile (`components/knowledge-style/knowledge-style-profile.tsx`), with the Text and Colours panels drawn here
  (`KnowledgeTextPanel`, `KnowledgeColoursPanel`).

### Looks

A **look** is a shortcut that sets a **theme** and a **typeface** (headings and body alike) at once. It is not
stored: nothing records which look was picked, and the style carries only those ordinary settings. Picking a look
keeps the size, spacing and heading style, and puts the accent back on the theme's own.

The year-round looks are the platform's (`TAB_LOOKS`, `lib/tab-looks.ts`), each cut to what suits writing
(`lib/knowledge-style/knowledge-looks.ts`): a look that names no typeface is set in Inter, and finish, pattern and
page background, which are a canvas's, are not carried. In the carousel's order, after the Mashup card:

| Look        | Theme    | Typeface      |
| ----------- | -------- | ------------- |
| Everyday    | Lime     | Inter         |
| Boardroom   | Steel    | Inter         |
| Spectrum    | Rainbow  | Poppins       |
| Editorial   | Cream    | Lora          |
| Notebook    | Mocha    | Nunito        |
| Midnight    | Midnight | Inter         |
| Daydream    | Pastel   | Nunito        |
| Studio      | Lavender | Roboto Slab   |
| Seaside     | Ocean    | Nunito        |
| Textbook    | Mono     | Lora          |
| Lagoon      | Tropical | Space Grotesk |
| Garden      | Forest   | Poppins       |
| Sketchbook  | Rose     | Nunito        |
| Night Shift | Abyss    | Space Grotesk |
| Workshop    | Sand     | Inter         |
| Billboard   | Sunset   | Poppins       |
| Classroom   | Rainbow  | Nunito        |

- **The card** is a small **page of writing** drawn in the look (a title, a heading, two lines, a link, a quote and
  a small table; `lib/knowledge-style/look-page-preview.ts`), never a diagram, in the viewer's half of its theme
  ([Light and dark halves](light-and-dark.md)). Its name is set in the look's typeface, and its line names the two
  ("Steel, Inter"). The product's own theme is named **Lime**.
- **Selected** while the knowledgebase's theme and both fonts are the look's. A knowledgebase whose headings and body
  are in two fonts wears no look, and no card is selected.
- **Multi-colour looks** (Spectrum, Daydream, Lagoon, Classroom) take their theme's first branch colour as the accent.
- The looks sit in a **carousel**, six to a page (three columns, two on a phone), with arrows and page dots. There is
  no Finish filter: every look reads as the plain finish.

### Seasonal looks

Six more looks are for holidays (`packages/workbench/src/lib/seasonal-looks.ts`), cut to a theme and a typeface the
same way. They never appear among the year-round looks.

- **The Seasonal toggle** on the Looks heading row shows the seasonal looks only, with no Mashup card; pressed again,
  the year-round carousel comes back. It is the viewer's own, for this open of the dialog only, except that the
  dialog opens with it on when the knowledgebase already wears a seasonal look.
- **Always on offer, the current season first**: the seasons are ordered by the next time each one ends, from the
  viewer's local date. The card names its season in a small line above the look's name.

| Season    | Look              | Theme     | Typeface      |
| --------- | ----------------- | --------- | ------------- |
| New Year  | Countdown         | Sparkle   | Abril Fatface |
| Easter    | Egg Hunt          | Spring    | Nunito        |
| Halloween | Haunted           | Pumpkin   | Inter         |
| Christmas | Christmas Morning | Yuletide  | Lora          |
| Christmas | Winter Wonderland | Frost     | Caveat        |
| Christmas | Fireside          | Evergreen | Roboto Slab   |

- **Seasonal themes** are built-in themes with light and dark halves at the same contrast floor as every theme. No
  theme picker lists them and the Mashup never draws them; a knowledgebase wears one only through a seasonal look.

### Mashup

The carousel's first card is **Mashup**: each press rolls a random theme (from the listed themes, never a seasonal
one) and typeface, and previews it. A roll that equals a named look, or the mashup the card already shows, is rolled
again, so a press always changes the preview. Its line names its two ingredients as a look's does. Not stored, like
any look.

### Fine-tune

Below the looks, two rows, each showing its current value: **Text** and **Colours**. Pressing a row opens its panel
**in place** under the shared [back bar](../004-interface-design/back-bar.md) (**Knowledgebase Style** then the
panel's name), sliding in from the right (a fade with reduced motion).

### Apply to All Tabs

Not in liveknowledge: the style always applies to every page of the knowledgebase.

### Eased changes

Options do not preview on hover; a click previews. The page behind the dialog takes the preview at once, under
reduced motion and otherwise.

### Text panel

The knowledgebase's typography ([Fonts](../004-interface-design/fonts.md)), line "The typefaces, size and spacing
every page is written in.": a **sample** (a heading and a line with a link) that follows each choice as it is made,
then the **heading font** and the **body font**, **text size** (Small, Medium, Large), **line spacing** (Compact,
Comfortable, Relaxed) and **heading style** (plain, or with a rule under the largest headings).

### Finish panel

Not in liveknowledge: stroke finishes belong to drawn shapes. A drawing or chart inside a page takes the
knowledgebase's theme with the plain finish.

### Previews

Every preview is a small page of writing in the knowledgebase's style: the look cards, the Colours panel's themes and
the Text panel's sample (`StylePagePreview`, `ThemePagePreview`).

### New Page Background

Not in liveknowledge, nor the Canvas panel it replaced: a knowledgebase page has no page background or surround to
set ([The page surface](../030-knowledgebase/page-surface.md)).

### Colours panel

Line "The theme, and the accent the writing takes.": every listed theme, six to a carousel page, each a small page of
writing in that theme and the knowledgebase's own fonts, named by the theme alone; then the **accent** row, its
swatch opening the one colour picker (the theme's own palette first). The accent colours headings, links, the bar
beside a quote, a table's header and the caret, held to 4.5:1 on the page in both appearances. Picking a theme puts
the accent back on that theme's own.

### Formal themes / per-shape colours

Not in liveknowledge. The mechanism stays in the shared theme engine (`@liveworkspace/element-model/themes`, a
theme's `shapeColors`), and UML, the one Formal theme, is livediagram's alone ([Retired colour
schemes](retired-schemes.md#uml)): no picker, Mashup or agent schema here offers it, and a tab saved on it opens on
Mono.

## Editor chrome follows the active theme

The editor chrome **follows the knowledgebase's theme**. The brand accent and the neutral slate surfaces are Tailwind
v4 CSS variables (`--color-brand-50..950`, `--color-slate-*`), so `useEditorAccent` retargets them for the editor
session by injecting one `<style>` element:

- **Accent (both modes).** The theme's accent is spun into an 11-stop ramp anchored at `600` (a pale accent is
  deepened first so white-on-`600` keeps contrast) and emitted as `html:root { --color-brand-* }`.
- **Dark mode.** The hook also emits `html.dark { --color-slate-600..950 }`, a muted-then-shaded ramp of the theme
  hue, so dark surfaces read as a dark version of the theme. Only the surface stops are retargeted.
- **The tint outranks the base by selector** (`html:root`, `html.dark`), so it wins whatever order the stylesheets
  load in.
- The `<style>` lives in `<head>` so body-portaled UI inherits it, and is written in an insertion effect
  (`useHeadStyle`) in the commit that first draws the editor, so the first frame is already in the theme (Work
  Tracker 1521). A change rewrites it in place. Leaving the editor removes it.

## The app's chrome

In liveknowledge the top row and the footer follow the theme too, with no opt-out
([The page surface](../030-knowledgebase/page-surface.md#knowledgebase-style)). Only the **logo** keeps the product's
own colours, and Share's words, which wear the knowledgebase's visibility.

## Show Me

Not in liveknowledge: the platform's tour walks a tab's finish and canvas, which are not here.

## Telemetry

Applying a style fires one `track('Tab', 'Changed', <kind>)` for each kind of change in it; picking a card names
`Look`, `SeasonalLook` or `Mashup` ([Telemetry](../017-telemetry/telemetry.md)).

## One dialog, this editor's profile

The profile (`knowledge-style-profile.tsx`) decides what the shared dialog shows: Looks (with the Seasonal toggle and
the Mashup card) and Fine-tune with Text and Colours. No Canvas, Finish or New Page Background panel, no Finish
filter, no Apply to All Tabs and no Show Me.

### Articles

Every knowledgebase page is an article, and the writing's style is the knowledgebase's: there is no separate
Article Style and no row leading to one.

## Reuse notes

- `TabStyleDialog`, `LooksCarousel` and `LooksHome` are shared from `@liveworkspace/workbench`
  (`packages/workbench/src/components/dialogs/tab-style/`).
- `ThemeBrowser` (`components/palette/ThemeBrowser.tsx`): the flat, paged theme list the Colours panel shows.
- `PagedCarousel`: the carousel (arrows, page dots) the looks and themes share
  (`packages/workbench/src/components/primitives/PagedCarousel.tsx`). Only the page on show and its two neighbours
  mount their tiles; a page holding keyboard focus stays mounted, and the strip keeps the tallest mounted page's
  height, so mounting a page never moves the layout.
