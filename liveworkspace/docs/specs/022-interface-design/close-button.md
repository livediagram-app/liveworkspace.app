# The close button

Every modal and every drawer in every app closes with one button: an X in a 44 px circle at the right of its header,
the one the phone's Apps drawer had first ([phone-apps-drawer.md](../011-workbench/phone-apps-drawer.md)). It is the
same size on a phone and a desktop (owner, Work Tracker 1511): it reads as a button at a glance, and a thumb or a
pointer finds it without aiming.

## What it looks like

- **The circle.** 44 x 44 px, fully round, an 18 px X in its middle. Its well is a faint ink, not a flat grey: on
  white it is the drawer's light slate, on a tinted band (the dialog hero header's, the start panel's) it takes the
  band's hue, and in dark mode it is a faint white. Hover deepens the well a step, a press a step more; a keyboard's
  focus draws the brand ring around it.
- **Over a dark bar** (a video's, livehuddle's Screen, the image viewer's), the same circle in white on a faint white
  well, and with its Help the pill's dark tone (below). Its focus ring is white too, as the brand's would be lost there.
- **On a card in the brand's colour** that a person may take away (the Dashboard's Upgrade to Pro), the dark tone again,
  named for what it does ("Remove from Dashboard").
- **Its name.** "Close", or what it closes where the header says more ("Close Version History", "Close navigation").
  Its tooltip says the same name, after the usual hover delay, never on touch.
- **Where it sits.** Last in the header's row, after the dialog's own controls (a primary button), in one pill with
  the header's Help (below). It centres
  on the title's line without making the header taller: a header's row pulls it up and down by the difference.
- **In a phone sheet** it closes the way a swipe does: the sheet slides out, then the dialog is gone.
- **Inside Tools** ([footer-tools-menu.md](../004-index/footer-tools-menu.md)) a dialog drawn in Tools' body shows no
  close of its own: Tools' band backs out of it.

## Help and the close, one well

Every modal, drawer and tool panel that closes also has a Help, and the two share one control at the right of its
header (Thomas, from the Import dialog): a 44 px pill, the close's well widened to hold both.

- **The pill.** 44 px tall, fully round, the close's well (a faint ink, the band's hue on a tinted band, a faint white
  in dark mode). Help's `?` is its left half, the X its right half, each a 44 px square hit area; a hairline 20 px tall
  sits between them.
- **Hover and press.** The half under the pointer deepens a step, a press a step more. Its lit shape is its half of the
  pill (round at the outer end, square at the hairline), never a circle of its own. While either half is hovered or
  pressed the hairline fades out, so the lit half reads whole, and comes back when the pointer leaves; reduced motion
  shows and hides it at once.
- **Names.** Help's name is its article's ("Learn about Import"); it opens the article in a new tab. Its tooltip is one
  line, the same on every one: "Learn more about how it works" (owner, Work Tracker 2205).
- **One look.** Help's tooltip and the close's are the same card, in light and in dark, with the same wait.
  The close keeps its name ("Close", or what it closes) and tooltip.
- **Order.** The dialog's own controls (a primary button, Show Me, a switch) come first, then the pill, last.
- **Help with no close** (a dialog that closes only from its own buttons) is the pill's left half alone, a full circle.
  A close with no Help is not allowed: a modal, drawer or tool panel that has no article gets one written in the help
  centre, and its Help links it.
- **In a compact panel header**, Help is the compact `?`, not the pill (Thomas, 2026-12-18, of the Map panel: "help icon
  on the map is huge, this is different to modals and should look appropriate"). A compact header is a canvas panel's
  draggable title row (the Map, Layers, Palette, a mode's tool panel: a 10 px title, then reset and minimise as 20 px
  ghost squares) and a popover's slim band hung off its button on a desktop. Neither has a close, and a 44 px pill
  beside a 10 px title outweighs the header. The compact `?` matches those 20 px controls: a bare 13 px `?` in a 20 px
  square, slate 400 (slate 300 in dark), rounded with a slate 100 hover (slate 800 in dark), no well; on a touch screen
  its tap area still grows to 44 px (`touch-target`). The same panel as a drawer on a phone, or with a hero header,
  keeps the pill.
- **Inside Tools** a dialog shows neither: Tools' band backs out of it, and Tools' own header carries Help (a header's
  ⋯ menu, below, stays, on its own in a circle, as the dialog's other controls do).
- **Over a picture or a video** (the image viewer's bar, livehuddle's Screen) the pill takes its dark tone: a faint
  white well (`white/10`), both halves white, hover `white/20` and a press `white/25`, the hairline `white/25`. The
  app's help link takes the tone from the pill, so the host hands in the same link it would anywhere else.

### The ⋯ menu, inside the pill

A header that has a **⋯** menu (more of the dialog's or the card's verbs) as well as Help and the close puts it inside
the pill, between the two: `?`, then ⋯, then X (Thomas, Work Tracker 2012: "Any time in any app we have a ... menu next
to the help and close" pill it "should be the same"). The same on a desktop and a phone, in every app; never a loose ⋯
button beside the pill.

- **When the middle part shows.** Only when the header has a ⋯ menu. A header with none keeps the two-part pill exactly
  as above: same width, same hairline, same hover.
- **The three parts.** Each a 44 px square hit area in the one 44 px pill (so the pill is 134 px wide: three squares and
  two hairlines), the ⋯ an 18 px glyph, the weight of the X. A 20 px hairline sits either side of the ⋯.
- **Hover and press.** Each part's lit shape is its own part of the pill: Help's round at the left end, the X's round at
  the right, the ⋯'s square at both hairlines, never a circle. A hairline fades while a part beside it is lit (both of
  them for the ⋯), so the lit part reads whole, and the hairline beyond it stays.
- **Open.** While its menu is open the ⋯ stays lit (as it is pressed) and both its hairlines stay faded. The menu hangs
  below the pill, its right edge under the ⋯'s, flipped and held on screen as every menu is, above the dialog or the
  phone sheet it came from.
- **Names and keys.** The ⋯ is a real button named for what it holds ("More for WI-12"), with its tooltip, `aria-haspopup`
  and `aria-expanded`, and the shared focus ring; Tab reaches Help, then the ⋯, then the X. Escape closes the open menu
  first and leaves the dialog open; the next Escape closes the dialog.
- **Fewer parts.** With no close the ⋯ ends the pill, rounding its right end; with no Help (not allowed, above) it starts
  it. Inside Tools the ⋯ stays as the dialog's other controls do, a circle of its own.
- **A crowded phone header.** When a header's controls do not fit on a phone, its AI button leaves the row and becomes
  the menu's first row (its sparkle and its name), so what the header is about (a card's status) shows in full.

The ⋯ is `@liveworkspace/ui`'s `HeaderMenuButton`, handed to the pill as `menu` (the dialog hero header takes `menu`
too and passes it on); the menu it opens is the app's own. A guard fails a header that draws the pill and a ⋯ menu
without handing the menu to the pill.

### Maximise, inside the pill

A header with a **Maximise** (or a video's **Full Screen**) as well as Help and the close puts it inside the pill too,
just before the X: `?`, then Maximise, then X (Thomas, Work Tracker 2049: "The Maximise buttons in modal headers should be
in between the help and X, like the ... in cards in liveplanner"). With a ⋯ as well the pill reads `?`, ⋯, Maximise, X:
Maximise sits beside the close, as a window's controls do. Never a loose Maximise square beside the pill.

- **The part.** The ⋯'s twin: a 44 px square hit area between two 20 px hairlines, the maximise glyph (two diagonal
  arrows) at 16 px, so its ink reads the weight of the X. Hover, press, focus, the hairlines' fade, light and dark and
  the dark tone are the ⋯'s exactly (above). Its lit shape is its part of the pill, square at both hairlines.
- **Maximised.** A toggle (a card's Maximise Card) is `aria-pressed`; pressed, its glyph turns to Minimise (the arrows
  pointing in) and its name and tooltip say Minimise Card. A one-way action (a video's Full Screen, which the browser's
  own Escape leaves) has no pressed state.
- **Names and keys.** A real button named for what it does now, with its tooltip (a video's Full Screen has none, owner,
  2026-11-17: the icon says it), and the shared focus ring. Tab reaches Help, then the ⋯, then Maximise, then the X.
- **Fewer parts.** With no close it ends the pill, rounding its right end; with no Help it starts it. Inside Tools it
  stays, as the ⋯ does, a circle of its own. On a phone a card has no Maximise; a video's Full Screen stays.

It is `@liveworkspace/ui`'s `HeaderMaximiseButton`, handed to the pill as `maximise` (the dialog hero header takes
`maximise` too and passes it on). A guard fails a header that draws the pill and a maximise or full-screen glyph without
handing it to the pill, or with it in a hero header's `actions`.

The pill is `@liveworkspace/ui`'s `HeaderCloseWell` (the dialog hero header draws it from its `help` and `onClose`);
Help's half is `HeaderHelpLink`, which each app's help link draws as its `header` look; `tone="dark"` on the pill is the
dark tone; `size="compact"` on the pill (Help alone, no close) is the compact `?`, which Help takes from the pill too.
A guard fails a hero header that
closes with no `help`, a help link handed to a header's `actions` and a close placed beside a Help outside the pill.

Opening Help sends one telemetry event, `UI·Opened·<the article's help telemetry id>`, as every help link does. An app's
own help link sends it itself and hands `HeaderHelpLink` its `onClick`; a shared package's Help passes none, so
`HeaderHelpLink` sends it through `@liveworkspace/ui/help-opened`, which each editor binds at startup through
`configureWorkbench` (its `track` and its help registry's `helpPathTelemetryId`). Unbound, it sends nothing.

## What wears it

Every modal (a dialog over a dimmed page or canvas, a full-screen panel like Version History) and every drawer (the
Apps drawer, the Explorer's phone sections, the help centre's article navigation) on a phone and a desktop:

- the dialog hero header ([dialog-hero-header.md](../004-index/dialog-hero-header.md)) and the plain dialog header;
- the Settings, Automations, Upgrade, Tools and Learn headers;
- the "You're on Pro" card ([subscription.md](../019-subscription/subscription.md) "Back from the checkout"), in one pill
  with its Help, in the dark tone on its ink;
- the start panel where it can be closed, in one pill with its Help;
- tool panels (a mode's panel, a docked or movable panel with a header and a close), in one pill with their Help
  (a compact panel header, with no close, has the compact `?` instead: above);
- the visitor name prompt, the reader (livehuddle), Assign an Action and Chart Data (liveknowledge), the telemetry
  site's stack modal.

## What keeps its own

These are not modals or drawers, and keep the small close that suits them:

- **Popovers** anchored to what opened them: a comment thread, an action, a presentation's element details, Page Info,
  Add a Widget, a page's Layouts. A popover is a light thing over its anchor; a 44 px circle would outweigh it.
- **Search fields' Esc key**: the command search's close is the key that closes it, inside the field's row.
- **Bars and cards in place**: find bars, the Side by Side seam, the prototype bar, the Cited by Ask bar, the
  empty-canvas card, the photo start card, toasts, callouts and notices (their **Dismiss**).
- **A dimmed backdrop**, which closes on a press but is not a button in the header.

A guard fails a file that draws a modal or a drawer and types its own close, so a new one wears this button.
