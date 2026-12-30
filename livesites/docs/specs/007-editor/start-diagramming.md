> **Not in livesites's editor.** A new site opens on Start a Site ([Site editor](../004-interface-design/site-editor.md)). The template start for canvas pages is gone. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Template start: Start Building

An empty tab starts from a choice, not a blank page and a modal. Every new tab offers **Start Building**: a wide
panel in the middle of the canvas, its rail of groups beside a grid of the Pages templates, so the templates sit
where the work begins instead of in a step before it. The New Site route asks for nothing first
([New site route](new-site-route.md)), and the site opens on its tab's start.

## The panel

`StartPanel` (`apps/live/components/start/StartPanel.tsx`, this app's binding of the panel every editor shares, `../packages/workbench/src/components/start/StartPanel.tsx`) draws the start; the start says what its groups and cards
are, the panel draws them.

- **Header:** over the app's own band ([The header band](#the-header-band)), a title mark, then the title ("Start Building"), one line under it, the search box, and at its right, centred down the band, the
  **Help** link and **Close** (the circled X every modal wears, [close-button.md](../../../../liveworkspace/docs/specs/022-interface-design/close-button.md)). On a phone the search takes its own row under the title, the help and × staying
  beside the title.
- **Rail:** led by the page type switch over a hairline (wireframe or blank), then **Recommended**, then the groups, each with its glyph and count; long names wrap beside the glyph on a
  wide rail. The chosen group's count sits on a pill tinted with the accent, in the panel's ink: the accent on its own
  tint fell under WCAG AA.
- **Connect File** ([Connected tabs](../../../../liveworkspace/docs/specs/004-index/connected-tabs.md#connecting)):
  the rail's last entry, stuck to its very bottom under a hairline (the shared `ConnectRailEntry`), every app's
  logo fanned where its icon goes (its own too), its name on one line; on a phone the last chip. Chosen, the content area shows the shared Connect list (Recent
  across every app, the role, both ways) in the panel's colours, its code loaded only then (`useConnectStart`); with nothing recent, its Open Explorer goes to the full-page Explorer. A
  press connects the file: the site gains the connected tab, which takes the place of this empty tab unless it is
  the site's only tab, and opens ready. Offered only to a signed-in Editor of a site on the server, outside a
  tab-scoped link, an embed and a workbench.
- **Cards:** each template's preview on a soft plate, its name and its description in full. Choosing a card lands
  the template on the tab at once (`chooseTemplate`), painted in the **tab's theme**: the panel picks no theme, so
  the scaffold takes the colours the tab already wears (its own theme, or the one a new tab inherited from the tab it
  was added beside) rather than the template's built-in ones. The tab's backdrop is left as it is.
- **Search:** the catalogue's own search (`templateMatchesQuery`, as the marketing gallery's), A word of four letters or more also finds a template one typo off one of its words (a letter missing, extra, wrong or two swapped; two typos from eight letters: "wirefrme" finds Wireframe), shared in `@liveworkspace/template-previews/template-search`; shorter words stay exact, and the hero ranks typo-only finds after the exact ones. across the Pages
  templates; matches are grouped under their group, each once, in rail order. Escape clears a search first; with
  nothing to clear it closes the start, as its × does, wherever the focus is in the panel and from the canvas just
  after it opens (the panel's Escape comes before the canvas's while it shows).
- **A title match leads.** A template whose name begins with what was typed (case, punctuation and hyphens ignored,
  as the search's own) is listed first, under **Best Match**, and not again under its group: an exact name before a
  longer one, then in the order the groups list them. With no name beginning so, there is no Best Match and the
  groups lead.
- **The Community joins the search.** A Community tile matches when every
  word of the search is in its title, listed after its group's matching templates, and may lead under Best Match as
  a template would.
- **The start is the whole catalogue.** It holds every listed Pages template; there is no bigger picker behind it.
- **Picking a category** opens it at the top of its cards, never part way down the last one's.
- **Keyboard:** the search is focused on a fine pointer, as the panel opens, unless focus has gone somewhere since: the
  panel's code loads when it is first drawn, so on a busy machine it can arrive after a control was reached or a menu
  opened from the keyboard, and it never takes focus from one. It takes it only from the page itself or the canvas
  (`focusIsFree`, `../packages/workbench/src/lib/focus-is-free.ts`). Up and Down move along the rail, choosing as they go. Down
  in the search box moves to the first card it found. Among the cards the arrow keys move between them: Left and Right
  to the card before and after (across a section's end into the next), Up and Down to the nearest card in the row
  above and below; Up from the first row goes back to the search box while there is a search. Home and End reach the
  first and last card.
- **The search chords reach the editor from the start's search.** The start's search takes focus as a new tab opens,
  and Cmd/Ctrl+K and Cmd/Ctrl+. there did nothing, so the editor's search could not be opened from the keyboard until
  something else was clicked. They are the editor's whatever the box holds, since it has no use of its own for them
  (`passesSearchChords` in `../packages/workbench/src/lib/typing-target.ts`).
- **Undo and redo reach the editor through an empty search.** An undo that takes a tab back to empty (a template
  picked, then undone) brings the start back with its search focused, where Cmd/Ctrl+Z and redo were the text box's
  own and did nothing, so the template could not be redone from the keyboard. While the search is empty those chords
  are the editor's (`data-editor-history` on the box, `passesHistoryChords` in `../packages/workbench/src/lib/typing-target.ts`); once something
  is typed in it they undo the typing, as in any text box.
  A **paste** of canvas content reaches the editor the same way: elements copied from another tab (or an image)
  pasted on a new tab land on the canvas, closing the start, rather than their JSON landing in the search. Pasted
  text still searches.

## Bringing it back

The × starts from a blank canvas: the start stays closed on that tab, for this person in this browser
(`empty-card-dismissed.ts`, `startClosedKey`). On a phone, dragging the sheet's grab handle down closes it too.

While a closed start's tab is still empty, the **palette tray** (the strip that hangs from the palette, [Toolbar
layout](toolbar-layout.md)) reads "Tab 1 is empty" with **Show Templates**, which opens the start again
(`StartAgainTray`). It goes with the emptiness: the first element ends it. It steps aside while an armed tool's
message is up (its Cancel, a modifier hint), as that takes the same place and says what the next click does. The
closed list is shared state: the panel and the tray read the same key and follow each other as it changes.

## Search handed over

A `/new?q=<words>` link (the marketing site's **Build yours**, a gallery search) makes its words the search of the
new site's start, so the templates it meant are the ones shown. They are kept for the browser tab only and read
once (`start-query.ts`).

## Where it is saved

Under the choices, a quiet strip holds the **Sync Site to Server** switch: where this site is saved, with a line that
says what that means, and the switch to move it while it is still empty
([Save Locations → On the start screen](../006-site/save-locations.md#on-the-start-screen)).
It shows only on a fresh site that is the reader's alone; anywhere else the strip is not drawn. The panel draws it
through its `footer`, in the panel's own colours.

## The header band

The header is drawn over the app's own band: its Explorer hero backdrop ([The start header wears the same
theme](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#the-start-header-wears-the-same-theme)), redrawn
at a header's height by the shared `StartHeaderBand`
(`../packages/workbench/src/components/start/StartHeaderBand.tsx`), which the panel asks for with
`useStartHeaderTheme('livesites', palette)`. Which backdrop is whose, the title's face and the textures' measures are
the hero's own theme (`@liveworkspace/explorer/hero-theme`), so the start and the Explorer read as one app.

- **The motif.** **Shape kit**: a quarter disc in the bottom left, a ring rising from the bottom right under the
  corner's buttons (from `sm`), and from `xl` a circle in the gap, selected with its four handles, a triangle beside
  it. The title mark is a circle, a triangle and a square.
- **In the panel's colours.** The band paints in the start palette, never the brand ramp: each of its colours is the
  palette's accent mixed into its card (`start-band-colours.ts`), so it follows the app's light or dark look; a tab's
  theme never reaches it. The ground leans back until the title and the line read at WCAG AA
  (4.5:1) on every patch they can sit over (the paper and its two deeper shades); the line keeps the palette's muted
  where it reads there, else leans toward the ink. The × takes the band's muted.
- **The title.** A title mark leads it: a 36px tile (32px on a phone) in the band's deeper shade, holding the motif as
  one glyph in the accent (`StartTitleMark`). The title is set in the hero's face at 20px (18px on a phone): the heavy
  face, tracked in (`startHeadingFace`).
- **Its height.** From `sm` the header stands 100px tall (owner, 2026-11-10), its row centred in it, so the band has
  room to show its texture and pieces; on a phone it stays compact (below).
- **Where the pieces show.** The texture and the corner pieces at every size; the gap piece only from `xl`, where the
  panel is at its widest; there the line wraps at 30rem, two lines inside the 100px, so it ends short of the piece
  and the two never meet.
- **The search** keeps its own paper and border over the band, lifted by a small shadow, so it still reads as the
  field.
- **On a phone** the band runs up under the grab handle, so the sheet's top is the band's colour, the handle
  standing over it. The header stays as compact as before: the title row with its mark, then the search.
- **Hidden and cheap.** The band is `aria-hidden` and takes no pointer events. It is CSS gradients and a few small
  inline SVGs: no image, font, filter or blur, nothing fetched, painted once. No motion.

## Look

- **The app's colours, never the tab's.** The panel wears the app's own light or dark look (Appearance, not the
  tab's paper), its accent the app's brand colour, whatever theme the tab wears (owner, 2026-11-10: a tab's theme must
  never reach the start, so each app's themed header band stays its own). `useStartPalette` reads only Appearance.
  The tours wear the same palette.
- **Entrance.** The panel rises in with the dialog entrance (`animate-dialog-in`; a fade alone under reduced
  motion), and its cards and rail cascade in after it (`lvd-cascade`).
- **On a phone** the panel is a sheet risen from the bottom (`animate-sheet-up`), full width below the top bar,
  standing on the tab bar, with the grab handle every phone sheet has. The tab bar stays in reach, so the site's
  other tabs and the tab's menu are never hidden behind the start. Where the bar stands is measured, as the toast
  stack measures its floor (`useChromeFloor`).
- **On a short window** (under 500px tall, whatever the pointer: a phone held sideways, or a laptop zoomed to 200%,
  720×450) the panel clears only the palette strip's height (`pt-16`) and lies over the bottom cluster (the overlay
  layer), standing on the tab bar while it shows. With the desktop clearances (8.5rem above, 7rem below) a 450px
  window left the cards 96px, less than one card.

## Tests

- `../packages/workbench/src/components/start/start-band-colours.test.ts`: the band's title and line read at AA on
  every ground, light, dark and themed; a palette that is not plain hex keeps a flat band.
- `../packages/workbench/src/components/start/StartHeaderBand.test.tsx`: each app's band and title mark, hidden from
  screen readers; the gap piece only from `xl`; the band under the grab handle on a phone.
- `../packages/explorer/src/hero/hero-theme.test.ts`: every app its own backdrop, none the All Apps dots; only the
  Typesetter in serif.
- `../packages/templates/src/template-page-kinds.test.ts`: every listed template's page type is the kind of the pages it makes.
- `../packages/workbench/src/components/start/StartKindFilter.test.tsx`: the chip, the menu's rows and check,
  choosing, the keyboard and an outside press.
- `components/start/StartPanel.test.tsx`: Down from the search, Best Match leading, the arrow keys among the cards.
- `../packages/workbench/src/components/start/best-match.test.ts`: which names lead, exact first, lifted out of their groups once.
- `../packages/workbench/src/components/start/start-card-keys.test.ts`: where each arrow, Home and End go in a grid of cards.
- `../packages/community-ui/src/start/start-tiles.test.tsx`: a group's Community cards, a search with them joined
  in, and the badge's colours reading at AA in light and dark (shared by every app's start).
- `components/start/useStartPalette.test.ts`: the panel's colours, the app's own light or dark.
- `../packages/workbench/src/components/start/StartAgainTray.test.tsx` (every editor's one tray), `../packages/workbench/src/components/canvas/empty-card-dismissed.test.ts` (bringing the start
  back).
