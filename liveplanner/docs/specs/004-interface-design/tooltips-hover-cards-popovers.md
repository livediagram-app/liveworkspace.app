# Tooltips, hover cards and popovers

Status: shipped

## What

Three kinds of floating content sit beside a control. Each has one name, and the name means one thing
in code, copy and specs.

| Concept        | Carries                               | Opens                                                      | Interactive |
| -------------- | ------------------------------------- | ---------------------------------------------------------- | ----------- |
| **Tooltip**    | The control's name, on one line       | After an **800 ms** hover; **instantly** on keyboard focus | No          |
| **Hover card** | One line saying what the control does | After an **800 ms** hover; **instantly** on keyboard focus | No          |
| **Preview**    | A picture of what the control opens   | After a **600 ms** hover; **instantly** on keyboard focus  | No          |
| **Popover**    | Controls: menus, pickers, forms       | On click or tap                                            | Yes         |

Tooltips, hover cards and previews are the three kinds of **hint**: content that appears because a control was
hovered or focused, and that goes away when it no longer is. A popover is not a hint. It opens because
someone asked for it, it takes clicks, and it stays until it is closed.

A hint never holds a control. Anything someone has to press lives in a popover or on the page.

## Which one

- **Tooltip** when the only thing to say is what the control is called. An icon button, a swatch, a
  palette tile whose caption is shortened or hidden, text cut short by an ellipsis. The tooltip says
  the name the control already carries for assistive technology.
- **Hover card** when the control needs explaining: what the action does, why it is disabled, what a
  badge means, a shortcut. It says so in one line.
- **Popover** when the floating content has anything to press.

A control has at most one hint.

## One line, one look

A tooltip and a hover card differ in what they say, never in how they look (Work Tracker 2205).

- **One line by default.** A hint says one thing: its name, or one sentence on what it does. "Learn more about how it
  works", never "Style" over "Read how it works".
- **A title over a description only where one line can't explain the control** (`HoverCard`'s `titled`): a person and
  what they are doing, an item and where it is, a state and what to do about it, or why an icon with no name on screen
  is off. A new one needs the same kind of reason.
- **Shortening keeps what people need.** Why a control is disabled and its keyboard shortcut stay in the line. The
  control's accessible name never changes with its hint, and a description left off the screen stays its accessible
  description.
- **Every help icon says "Learn more about how it works"**, whatever its article; its accessible name still names the
  article ("Learn about Import").
- **One look.** One card: a border, 8 px corners, a soft shadow, small text, the same padding, a small pointer towards
  the control, 8 px away from it. White with dark text in light mode; the dark card surface (slate 800) with light text
  in dark mode, never a bright box. A modal header's help icon and its X show the same card.
- **One timing.** The same 800 ms wait, warm-up and fade for both.
- **Fits its content.** A hint is as wide as its words and its padding. Past 16 rem (or the screen, less 8 px each side)
  the words wrap. A wrapped hint takes the width of its longest line. No hint takes a width of its own; only a preview, which frames a picture, has one.
- **Hints that cannot use the components wear the same card**: one that follows the pointer or marks a place on a
  canvas, a grid or a chart takes its classes from `@liveworkspace/ui` (`HINT_TEXT_SURFACE`, `HINT_CARD_SURFACE`).

### When a control gets no tooltip

A tooltip costs something: it opens over the page, sometimes over the very control someone was reaching for next,
and it says nothing a person who can see the control did not already know. A control gets one only when its name
is not on screen **and** its glyph does not already say it. Never on:

- **A control showing its own text**: a labelled button, a tab, a menu item, a chip, a row with its name, a link.
  The text is the name; a tooltip repeating it only covers what sits next to it.
- **A universal glyph**: close (an X), back, more (an ellipsis), a chevron that expands, collapses or steps
  next and previous, a search field's magnifier, a drag handle, a checkbox or switch beside its label.
- **A control whose context names it**: a colour swatch in a labelled colour row, a field's clear button,
  the add button at the foot of a list titled above it.
- **Something not pressable**, unless its text is cut short by an ellipsis (the tooltip then carries the full text).

Keep one on an icon-only control whose glyph needs its name: editor tools, formatting buttons, view switches,
palette tiles with no caption, an icon whose meaning is the product's own. Each removed tooltip leaves the
control's `aria-label` in place; screen readers lose nothing.

A guard backs this up: a Tooltip whose control already shows the label's words, not cut short, stays shut on
hover and focus alike, so a tooltip left on a labelled control by mistake still never opens.

## Tooltip

- **Opens after an 800 ms hover.** A pointer passing over a toolbar on its way somewhere else, or pausing
  briefly before a click, does not light it up. A pointer resting on a control is asking what it is.
- **Never while a button is held.** A drag across a toolbar or a palette opens no tooltip on the way.
- **Never takes a press.** A tooltip lets the pointer through: a click where it sits lands on the control
  beneath it, never on the tooltip. Moving onto it is leaving the control, so it closes. Hover cards and
  previews stay hoverable; a tooltip only repeats a name the control already carries (its `aria-label`).
- **Warm-up.** Once a tooltip has opened, the next one opens at once while the pointer moves along a
  row of controls, for as long as it arrives within **500 ms** of the last tooltip closing. Scanning a
  toolbar reads each name without paying the wait each time.
- **Opens instantly on keyboard focus.** Focus that is not keyboard-visible (a click, a dialog
  focusing its first control) does not open it.
- **A tap is not a hover.** After a touch, phones and emulators send the control under the finger a mouse
  `pointerenter` of their own. A mouse event within **1 s** of a touch is that echo and opens nothing: a
  phone that taps Join in a dialog must not find the Settings tooltip up when the dialog closes over it.
- **The name only**, on one line where it fits, in the interface's small text. It may wrap; it never
  truncates.
- **The one card** ("One line, one look").
- **Never the only carrier of meaning.** The control keeps an accessible name, from its visible text
  or its `aria-label`, and the tooltip says the same words. On non-interactive text, such as a clipped
  name or a figure, the same words are in the project as visually hidden text.

## Hover card

- **Opens as a tooltip does**: after the same 800 ms hover, at once on keyboard-visible focus, never while a button is
  held. Tooltips and hover cards share one warm-up, so a row that mixes them reads at one pace.
- **One line**: its description, or its title when it has none. `titled` shows the bold title over the description, for
  the cases "One line, one look" allows.
- **Its description is the control's accessible description** (`aria-describedby`), shown or not, so a screen
  reader hears what the card says; the title is the name the control already carries.
- **The one card** ("One line, one look").
- **Words alone let the pointer through.** A card of words takes no pointer events, as a
  tooltip does: a click where it sits lands on the control beneath. A footer card can sit over its neighbours (the
  Settings card over the zoom cluster), and must never eat their click. A card with an action under its words (a
  "Sync Knowledgebase" button) stays hoverable, so the action can be reached.
- **Not on focus handed back.** A dialog or popover that closes (Escape, its close button, a click outside) hands
  focus back to the control that opened it. That focus is placed by code, not chosen, so the control's card stays
  shut; Tab onto it again and it opens (Work Tracker 1797).
- **Quiet while the control's own popover is open** (the Explorer, a cluster button, a palette group), since it
  would sit over what it names: the card is `disabled`, never unwrapped. Unwrapping re-parented the control, which
  remounted it and dropped a keyboard user's focus to the page as the popover opened.

### On canvas elements, sparingly

The Behaviour and Collaborate elements sit on a canvas people are working
across, so a card that opens on every pass gets in the way. On them a hover
card is kept **only where it says something the face cannot**:

- an **icon-only control** (a comment's delete);
- **a person** (an avatar's name card);
- something the face deliberately **does not draw** (where a Portal leads, since
  the ring carries no caption);
- a control whose press is **not what it looks like** (a dot-vote tally, where a
  click takes your dot back).

Never on a **labelled button** (Reset Answers, Pick, Hide: the label is the whole
story), never on a vote arrow or a chip, and never over a **whole element** (a
card over a whole element opens every time the pointer crosses it). Anything worth saying
about a removed one lives in the element's help article and its accessible
name.

## Preview

- **A picture of what the control opens**, for a row whose own text does not show it: a project's
  snapshot in the Explorer's [Details view](../013-workspace/explorer-details-view.md). The picture and
  a caption naming it, nothing to press.
- **Opens after a 600 ms hover**, longer than a tooltip: a pointer moving down a table passes many
  rows, and a picture is a bigger thing to put in its way. **Instantly** on keyboard-visible focus.
- **Warm-up.** Once a preview has opened, the next opens at once while the pointer moves along the
  rows, for as long as it arrives within **500 ms** of the last preview closing. Tooltips and previews
  keep their own warm-ups.
- **The hover card's surface**, wider (20 rem) with a small inset, so the picture sits in a frame.
- Touch: a row with visible text takes no long-press hint, so a preview never shows on touch.

## Behaviour shared by all hints

These meet WCAG 2.2 AA, including 1.4.13 Content on Hover or Focus.

- **Dismissible.** Escape closes an open hint without moving the pointer or focus. The keypress is not
  consumed: a menu or dialog listening for Escape closes on the same press. A dismissed hint stays
  closed until the pointer leaves and returns, or focus leaves and returns.
- **Hoverable.** The pointer can move from the control onto a hover card with an action, or a preview, without it
  closing. A short grace
  period covers the gap between the two. Leaving both closes it.
- **Persistent.** A hint stays open while the pointer is over the control or the hint, or while the
  control has keyboard focus. It has no timeout.
- **Pressing closes it.** A press on the control closes its hint and cancels a pending one, so a click
  never leaves a name hanging over the menu it opened. It stays closed until the pointer moves on, even
  where the press remounts the control under a still pointer (a toggle that hands itself to another strip): a hint
  never reopens on the spot it was pressed shut.
- **One at a time.** Opening a hint closes any other.
- **No layout shift.** A hint floats in a layer above the page. Showing it moves nothing.
- **Placement.** Above the control by preference; below, right or left when there is no room, kept
  inside the viewport. A control that sits right under its own heading (Home's What You Can Make tiles) prefers
  below, then above, so its tooltip never covers the heading (`Tooltip`'s `below`). The pointer tracks the control's centre when the hint slides to stay on screen.
- **Motion.** A hint fades in as a small fade (see [Motion](./motion.md)), and not at all under reduced
  motion. The wait before a tooltip or a preview is an intent timer, not motion, and does not count against the
  motion budget.
- **Dark-aware.** Every hint follows the app's appearance, not the operating system's native tooltip style.
- **Dark mode uses the dark chrome's colours.** In dark mode a hint is never a lighter card on the
  dark chrome: it takes the colours of the editor's dark menus and cards under the
  [Steel palette](./color-scheme.md). Every hint is the dark card surface
  (slate 800) with light text and a dark border (slate 700). Its text meets 4.5:1 in both appearances.

## Anchored overlays stay on screen

Every overlay hung from something on the page (a tooltip, a hover card, the line under a linked chart, a link's
card, a cell's hint, a small popover or dropdown) stays wholly on screen, 8 px clear of its edges, on a phone as on a
desktop:

- **Across, it slides.** An overlay hung from an element's left edge near the right of the screen moves left as far as
  it overflows, never past the left edge; one centred on its control slides the same way.
- **Down, it flips.** One below its anchor that would run off the foot of the screen opens above it, the same gap
  away, when it fits there; one above that would run off the top opens below. Otherwise it slides in.
- **Never wider than the screen.** Its widest is the screen less 8 px each side; longer text truncates or wraps inside.
- **Measured once per open.** It is placed as it opens or shows (a hover, a selection, another cell), never per frame
  or per pointer move. A hint that follows a moving control keeps its own follow loop (see the blueprint).
- **One helper.** `@liveworkspace/ui` places every one (`keepOnScreen`, `useKeepOnScreen`); the menus' own clamp and
  the hints' placement use the same arithmetic.

## Touch

Touch has no hover, so **a tooltip never shows on touch**, by tap or by long press: on a phone or tablet it can
only get in the way of the next tap. A **long press** (500 ms, the editor's long-press length) on a control shows its
hover card when **no other label is visible**: an icon button with no text, a palette tile whose caption is
hidden. A control that shows its own text needs no hint on touch, and its long press is left alone.

- The hint shows while the finger stays down and lingers **1.5 s** after it lifts.
- A long press that showed a hint does not also press the control.
- Moving the finger more than 10 px before the hint shows cancels it, so drags and scrolls are
  untouched.
- A tap never shows a hint. On a device none of whose pointers can hover (a phone, a tablet with no trackpad), no
  mouse event opens one either, however late it comes: they are all echoes of taps. A tapped tab pill moves the
  presence avatars beside it under the finger, and the browser's own mouse move over them is no hover, so their
  hover card must not open and stay.
- A tap anywhere outside an open hint and its control closes the hint.

## On-screen keyboard

A touch screen's keyboard covers the bottom of the screen, but a popover, menu, floating panel or bottom sheet is placed
against the whole window, so a field in one low on the screen (a Sheet chart's **Range** in a slot's picker) went
under the keyboard the moment it was tapped. Every floating surface stays in view while the keyboard opens and closes:

- While a text field inside a floating surface (`[data-anchored-popover]`, `[data-floating-panel]`,
  `[data-bottom-sheet]`, `[data-menu-surface]`, `role="dialog"`, `role="menu"`, or failing those the field's nearest
  fixed ancestor short of a whole-screen layer) has focus on a touch screen, every change of the visible area
  (`visualViewport` resize and scroll, focus in and out) checks it again, after the frame's own placement.
- A surface still arriving (a sheet sliding up, a popover fading in) is checked once its animation ends, never
  mid-way: measured mid-slide, a phone's column sheet whose name field took focus as it rose was lifted by the
  distance it still had to travel and came to rest above the screen. A looping animation is not waited for.
- The surface moves into the visible area, 8 px clear of its edges (the keyboard's: a sheet docked at the foot of the
  screen stays flush there while no keyboard is up): all of it when it fits there, else just far enough
  to show the field, never past the surface's top. A surface capped at the room its placement had, so that it scrolls,
  first grows to its content's height or the visible area's, whichever is less, and so moves up whole rather than
  cutting a line under its top edge; one still taller then scrolls the field into its own view. It gets its own cap
  back when the field lets go.
- It moves by a `translateY` put in front of its own transform, so its placement is untouched; when the field lets go
  of focus or the keyboard goes, it returns to where its placement puts it.
- A panel anchored to a control (`AnchoredPopover`) never shrinks below 160 px of room on its side (or its own height,
  when less), however little the window leaves it, so a keyboard that shrinks the window cannot squeeze it to nothing.
- An anchored panel whose control leaves the page while it is open (redrawn as another element) keeps the place it
  had and never falls to the screen's top left corner; it is placed again once it is hung from a control in the page.
- An anchored panel focuses its first control on opening. One whose first control is a text field it should not
  raise a keyboard for on a touch screen (a search) may ask to focus the panel itself instead
  (`initialFocus: 'panel'`): focus is inside it, for Escape and assistive technology, and no keyboard rises.
  One whose control sits in a row that must not move (a field widget's "+n" in a board header) may ask to move the focus in, and
  back to its control on closing, without scrolling anything (`preventScroll`), so the row stays where it was.
- While focus is in a popover (an anchored panel, a confirm popover), Tab and Shift+Tab wrap at its ends. It is drawn
  at the end of the page, outside the dialog it opened over, so Tab past its last control would otherwise fall to the
  page and on to the editor behind the dialog. Escape closes it and hands focus back to its control. Focus outside it
  (a field driving the list it shows) keeps its own Tab.
- A modal `Dialog` first fits itself to the visible area (editor-app.md "A dialog stays above the on-screen keyboard"),
  so it fits there and the move above has nothing left to do.
- Under a mouse nothing listens: no keyboard rises over the page.
- The canvas's own fields (a label being typed) pan the canvas instead, on a tablet as on a phone
  ([Mobile chrome](../007-editor/editor-app.md)).

Where it lives: `../packages/workbench/src/hooks/ui/useFloatingKeyboardAvoidance.ts`, mounted once for every page by
`../packages/workbench/src/components/providers/KeyboardAvoidanceBoot.tsx` in the root layout.

## Native `title`

The browser's own `title` tooltip is not used for hints. It waits on the browser's own timer, never
appears on keyboard focus or touch, cannot be dismissed, and ignores dark mode. Every hint is a
Tooltip or a hover card.

`title` stays only where it is not a hint:

- `<iframe title>`: the frame's accessible name, required by WCAG 4.1.2.
- `<abbr title>`: the expansion of an abbreviation.
- SVG `<title>` inside exported or standalone SVG projects: the image's accessible name.

A lint rule rejects `title` on any other element, so the exceptions stay the exceptions.

## Telemetry

None. Hints change no one's workflow, and hovering is not an action worth counting.

## Where it lives

- `@liveworkspace/ui` owns `Tooltip` and `HoverCard`, used by every app (through `@liveplanner/ui`, which re-exports it).
- The shared lint config (`@liveworkspace/oxlint-config`) holds the native-`title` rule.
- `@liveworkspace/ui` owns keeping an anchored overlay on screen (`keepOnScreen`, `useKeepOnScreen`).
- Popovers keep their own homes (`packages/ui` popover positioning, the editor's menus and pickers);
  this spec only fixes what the word means. A popover that is a menu follows [Menus](./menus.md).
