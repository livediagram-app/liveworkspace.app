> **Not in livesites's editor.** A site is drawn in its own frame ([Site editor](../004-interface-design/site-editor.md)), so the editor has no wireframe pages, Prototype or Inspect. The page kind stays in the stored model, for stored tabs, the api and the exports. See [Not in livesites](../002-project-scope/not-in-livesites.md).

# Wireframe pages

A **wireframe page** is the fifth kind of page in Pages mode ([Pages](pages-mode.md) "Page kinds"):
a screen to wireframe on, framed by the **device** it is for. Choosing a device (a phone, a tablet,
a laptop, a desktop monitor, a browser window or a watch) makes the page that device: its sheet is
the device drawn front on, at its real size, and what is on the page lives on its **screen**.
Everything [Pages](pages-mode.md) says of a page applies to a wireframe page except
where this spec says otherwise.

## Domain language

| Term               | Means                                                                                                                                                                                               |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **wireframe page** | A page of kind `wireframe` (`Page.kind`).                                                                                                                                                           |
| **device**         | What the page is framed as (`Page.device`, a `WireframeDeviceId`): one of the devices below. Absent on a wireframe page is the **iPhone**.                                                          |
| **device class**   | A device's family: **phone**, **tablet**, **computer** or **watch**. Layouts and the content gutter follow it.                                                                                      |
| **device frame**   | The device drawn round the screen: its body, bezel, camera, buttons, a laptop's base, a monitor's stand, a browser's toolbar. A view of the page, never elements.                                   |
| **screen**         | The device's display: the rectangle (rounded as the device's is) the page's content lives on, painted with the page's background.                                                                   |
| **system bars**    | The status bar across the top of a phone, tablet or watch screen (the time, signal, Wi-Fi and battery) and the home indicator across its foot. Drawn over the content, as a real screen draws them. |
| **safe area**      | The screen less its system bars (while shown) and the device class's **gutter**: what layouts fill and what snapping offers as the page's margin.                                                   |
| **frame look**     | How the device frame is drawn (`Page.frameLook`): **Theme** (absent: in the tab theme's colours), **Dark**, **Light** or **Outline** (a line drawing, no fill, for a low-fidelity look).            |
| **screen link**    | An element's link to another page of its tab (`ElementLink` kind `page`).                                                                                                                           |
| **back link**      | An element's link back to the screen shown before (`ElementLink` kind `back`), as a phone's back button does.                                                                                       |
| **transition**     | How a screen link or back link changes screens (`transition`): **Instant** (absent), **Slide** or **Dissolve**.                                                                                     |

## The devices

Every size is the device's screen in CSS px (its logical resolution), so a wireframe is drawn at
the size the screen shows it. The device frame adds its own bezel round it.

| Device             | Id               | Class    | Screen (portrait)             | Turns | Frame                                                                                                                                                                                         |
| ------------------ | ---------------- | -------- | ----------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **iPhone**         | `iphone`         | phone    | 393 x 852                     | Yes   | Thin even bezel, deep round corners, the Dynamic Island, side buttons.                                                                                                                        |
| **iPhone Duo**     | `iphone-duo`     | phone    | 626 x 890 (opened: 890 x 626) | Yes   | Apple's book-style foldable, opened: one inner screen, a faint crease down the fold, hinge notches at the frame's edges, its camera under the display (no island). Held landscape by default. |
| **Android Phone**  | `android`        | phone    | 412 x 915                     | Yes   | Thin bezel, gentler corners, a punch-hole camera, side buttons.                                                                                                                               |
| **iPad**           | `ipad`           | tablet   | 820 x 1180                    | Yes   | An even bezel with the camera in it, rounded corners.                                                                                                                                         |
| **Android Tablet** | `android-tablet` | tablet   | 800 x 1280                    | Yes   | A wider bezel with the camera in it.                                                                                                                                                          |
| **Laptop**         | `laptop`         | computer | 1440 x 900                    | No    | A lid with a camera in its top bezel, on a base wider than the lid.                                                                                                                           |
| **Desktop**        | `desktop`        | computer | 1920 x 1080                   | No    | A monitor with a chin, on a neck and foot.                                                                                                                                                    |
| **Browser**        | `browser`        | computer | 1440 x 900                    | No    | A browser window: traffic lights, back and forward, the address bar, a menu.                                                                                                                  |
| **Watch**          | `watch`          | watch    | 198 x 242                     | No    | A rounded case with its crown, the band's ends above and below.                                                                                                                               |

The **page size** of a wireframe page is its device: the page's rect is the whole device frame,
the screen inset within it. A turned phone or tablet is landscape: the screen's sides swap and the
frame turns with it (the iPhone's Dynamic Island and the Android camera then sit at the left).

- The page label reads `<name or Page n> · <device> · Wireframe` (`iPhone`, `iPad · Landscape`).
- A stored wireframe page with no device, or one this build does not know, is read as the iPhone;
  a `frameLook` it does not know as Theme; an orientation on a device that does not turn as portrait.
- **Frame looks**: **Theme** draws the device in the tab theme's colours (its element stroke as the
  device's edge, the bezel that colour near black, buttons and stands it darkened, a browser's
  toolbar the canvas washed with it and its address field the element fill), so a frame changes with
  the theme; **Dark** is graphite, **Light** silver with white bezels, **Outline** lines in slate.
  The device tiles draw each device in the page's look.
- **The finish**: under a hand-drawn finish ([Finish](../008-canvas/finish.md): **Sketch**, **Marker**)
  the frame is drawn by hand too, as a line drawing in the look's ink (the theme's colour for Theme,
  graphite for Dark, grey for Light and Outline): Sketch's doubled pencil strokes, Marker's felt-tip.
  Flexible and Professional draw it as above. The screen, its content's clip and the system bars
  stay as they are.
- **The device is the page's for good**: chosen as the page is added (Choose a Device, or the + that
  adds another like the last), never changed afterwards; a different device is a new page.
- **Re-fitting**: turning it, or turning its system bars on or off, keeps the content and re-fits it
  into the new safe area as a change of page size does ([Pages](pages-mode.md) "Sizes"): content that still fits
  stays its size, centred; content that does not is scaled down as one.
- Laying loose content out into pages never makes a wireframe page.

## The screen

- **Background**: the page's background paints the screen alone: the Background swatches,
  gradients, patterns (a **Grid** pattern reads as a layout grid), pictures and the
  **Animated** backgrounds ([Pages](pages-mode.md) "Animated backgrounds"), moving inside the screen
  and still as it opens in an export. The plain paper is white (the dark canvas theme's sheet colour in the dark editor).
- **Clipping**: what is on the page is cut off at the screen's edge and its rounded corners, never
  drawn over the bezel; a press on the bezel is a press on the canvas.
- **System bars** (phones, tablets, the watch): on by default. The status bar shows **9:41** (the
  watch **10:09**), signal, Wi-Fi and battery (the watch the time alone), in ink that reads on the
  screen's background (white on a dark one). The home indicator is a short rounded bar centred at
  the screen's foot. A phone turned landscape shows no status bar (as phones hide it) but keeps
  the home indicator. **System Bars** (the Frame popover) turns them off on that page.
- **Browser toolbar**: a browser page's toolbar is part of the frame, above the screen: the traffic
  lights, back and forward, a reload, the address field (a lock and the page's address) and a
  menu. The address is `example.com` on an unnamed page and `example.com/<the page's name, in lower
case with dashes>` on a named one, so naming the page names the screen (at most 40
  characters of it, never ending in a dash).
- **Safe area**: the screen less the shown system bars, then a gutter each side: phone 16 px, tablet
  24, computer 32, watch 12. Snapping offers the screen's edges and centre lines in place of the
  sheet's, and the safe area in place of the margin.

## Choosing the device

- **More screens**: a wireframe tab holds only wireframe pages ([Pages](pages-mode.md) "One kind a
  tab"), of any devices. The **+** after the last page adds another screen like the last; the button
  under it, **Add a Screen of Another Device**, opens **Choose a Device** as a list, a row per device
  under its family, and adds a screen in the device pressed ([Pages](pages-mode.md) "A screen of
  another device"). Contents' footer offers the same pair.
- A new wireframe page takes the device and frame look of the page it is like (the +), or of the last
  wireframe page when the device was just chosen (its device the one chosen); on the plain paper, with
  its system bars shown.
- **Beside the cog**: a wireframe page's title bar holds, for someone who may edit it, a **Frame**
  button (the device's glyph, and on a desktop the word **Frame** beside it; its accessible name and
  tooltip say the device too, **Frame: iPhone**) opening the **Frame popover** anchored to it. On a
  phone it is the **Frame** row of the page's Appearance ([Pages](pages-mode.md) "On a phone"):
  - **Device**: the page's device, its miniature, name and screen size, shown, not changed.
  - **Orientation**: **Portrait** / **Landscape**, while the device turns.
  - **Look**: the frame's look, **Theme**, **Dark**, **Light**, **Outline**.
  - **System Bars**: a switch, while the device has them ("The status bar and home indicator").

  Each choice is one undoable page edit, synced to everyone. The page's **Layouts** and
  **Background** sit beside it in its title bar ([Pages](pages-mode.md) "Beside the cog"). The Layouts popover offers no **Change
  Theme** on a wireframe page (its screens are drawn in wireframe greys), and a wireframe page never
  shows the in-page **Start From a Layout** card: its screen stays clear, its layouts are the
  button's.

- **The label** above the page names it and its device (`iPhone · Wireframe`), never "Page n": the
  page navigator under the page says which it is.
- **Framing**: going to a wireframe page fits the whole device to the screen, zooming in past 100%
  (up to 250%) where it is small, so a watch fills the view as a phone does.

- **The page panel**: a wireframe page's panel holds **Device** (the same sections as the Frame popover),
  its one tab; its Background and Layouts are beside its cog.

## Export

- A wireframe page exports as its whole device: the frame, the screen with its content clipped to
  it, and the system bars over it. PNG and SVG are **transparent** outside the device's outline (a
  device mockup is placed over other things); a PDF page stays white. Page thumbnails,
  the Minimap and agents' previews draw the frame too.

## Clickable prototypes

The stored links, their checks, and how agents read and write them. Any element on a wireframe page can link to another screen of the same tab.

### Screen links

- A **screen link** is an element link of kind `page`: `{ kind: "page", pageId, transition? }`. `pageId` names a
  page of the element's own tab; a link never reaches another tab's page (a tab or element link does that).
- A **back link** is `{ kind: "back", transition? }`: it goes to the screen shown before, and on the first screen
  shown it does nothing.
- **Transition**: `instant` (the same as absent), `slide` (the new screen slides in from the right; a back link's
  slides in from the left) or `dissolve` (the new screen fades in over the old). Under reduced motion every
  transition is instant.
- They are element links like the others: one per element, any element kind that takes a link (an arrow
  included), set and cleared the same way, and stored on the element as an additive field. An older build
  reads an element with one as an element with a link it does not know, and draws it unchanged.
- A screen link on an element that is not on a wireframe page is kept and does nothing.
- **On a copied page** (Duplicate, Bulk Create) a link to another screen still goes to that screen, so a copy of Cart
  goes on to the same Checkout; a link to the page it was copied from goes to the copy, as an element link within the
  page does.

### A link to a deleted page

Deleting a page leaves the links to it in place, so undoing the delete brings them back whole. A screen link
whose page is not on the tab is **broken**: it reads as broken everywhere it shows (what agents read) and never stops the tab loading, drawing, saving or
exporting. Linking the element again, or clearing its link, mends it.

## Share roles

A wireframe page is a page: an **Editor** chooses its device, orientation, frame look and system
bars, places layouts and edits what is on it; a **Participant** may change what is on it as on any
page and never the device; a **Viewer** sees it, never the Frame button, the popover or the
panel. Every control is gated on the session's `can` (`can.editPages` for the device), as every
page control is.

**Screen links** are content on an element: an **Editor** sets, changes and clears them on any element; a
**Participant** on what it added itself, as it changes anything else about what it added (the participant
content rule, never on someone else's element); a **Viewer** never.

## Collaboration and agents

- The device, orientation, frame look and system bars sync like any page field; everyone sees the
  same frame.
- The `wireframe` kind, `Page.device`, `Page.frameLook` and `Page.systemBars` are part of the schema the api validates.
  No agent adds or changes a wireframe page ([No drawn
  elements](../024-agents/site-for-agents.md#no-drawn-elements)).
- Screen links are an element's `link` field; a malformed one (no `pageId`, an unknown transition) is refused naming
  the field.

## Non-goals

- Links to another tab's screens, hover or timed triggers, and animated parts within a screen (a prototype
  goes from screen to screen on a press).
- A device catalogue per model year, or custom screen sizes (a blank page in Fit to Content
  is the free-size page).
- Device photography or brand marks on the frame; the frames are drawn, generic and theme-neutral.
- Responsive re-layout of content when a device changes (it is re-fitted, not re-flowed).
