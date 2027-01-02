# Device preview

Which screen the canvas draws a page on, chosen from one **device selector** at the far left of the site toolbar
(Thomas, 2026-12-20: "Desktop/ Tablet / Phone should be a single selector with a dropdown, a bit like selection mode,
far left of palette, and include more options like portrait, widescreen etc, custom etc and other popular devices
(including Iphone Duo)"). A site still has three breakpoints, Desktop, Tablet and Phone, for its overrides
([The site model](../030-site/site-model.md) "Breakpoints and overrides"); a device is a width and a height the frame
is drawn at, and the breakpoint it falls in is the one shown and edited.

## The selector

- **The trigger** is the palette's dropdown (`PaletteDropdown`, the selection mode's control in livediagram and
  livedesign), on the strip's tint: the device's glyph and its name alone ("iPhone SE", never "iPhone SE 375": Thomas, 2026-12-20), then the caret. On a
  tablet's crowded bar and on a phone it shows the glyph alone, named in its hover card and to a screen reader
  ("Device: iPhone 17, 402 by 874, Phone").
- **The menu** is never one long list (Thomas, 2026-12-28: "no gigantic lists"): at its top the three breakpoints,
  **Desktop**, **Tablet** and **Phone**, as tiles (glyph over name, the key that picks it, 1, 2 or 3, in a corner), the
  one shown pressed; under them only that breakpoint's devices ("Phone Devices"), each its glyph and its name with no
  size, the device shown marked. A press on a tile shows that breakpoint's default device and lists its others. A
  device is listed under the breakpoint its width falls in at the orientation shown, so turning to Landscape can move
  a phone into Tablet: the menu says truthfully which breakpoint each one edits (the widths each covers are
  site-model.md's, not printed). Sizes are shown only where they are typed, in Custom's fields; a screen reader still
  hears the size in the trigger's name.
- **Custom** closes the list: chosen, the menu's foot holds **Width** and **Height** fields (320 to 3840 wide, 320 to
  4000 tall), applied as typed, kept in this browser.
- **The foot** holds **Portrait** and **Landscape**, a segmented pair. A desktop screen has no portrait, so on one the
  pair is disabled with its reason ("A desktop screen has one orientation."). Custom shows its fields instead.
- **Keys and the palette.** **1**, **2** and **3** show Desktop 1440, iPad Pro 11" and iPhone 17, the three defaults,
  in portrait; pressing the key of the breakpoint already shown does nothing, so a person on a Galaxy S25 who presses 3
  stays on it. The command palette keeps **Show Desktop**, **Show Tablet** and **Show Phone**, the same three. In the
  open menu the arrow keys move through the rows, Home and End go to the first and last, Enter or Space picks one and
  Escape closes it, handing focus back to the trigger.
- **Remembered** per person per site in this browser (`livesites:frame:<site id>`: the device, its orientation and the
  custom size). A phone opens on iPhone 17 unless it remembers a phone.
- **Every role** may choose a device: a Viewer's bar holds the selector and Preview Dark alone.

## The frame

- The frame is drawn at the device's width, as tall as the page. Every named device has its body round it ("The device
  round the page" below), and the device is the fold: what its screen shows is what a visitor sees before scrolling.
- **Custom** has no body: a plain sheet, its height marked as the **fold**, a quiet dashed line across the frame with its
  number just inside the right edge ("874"). A page shorter than it shows no fold.
- The line over the frame names the page and the device, no size: "Home · iPhone SE".
- **Every change of device fits it** (Thomas, 2026-12-20: "when I change the screen size in the top left
  control, always zoom to width"): picking a device, turning it, typing Custom's width or height and the keys 1, 2
  and 3 all run the canvas's Fit (`SiteCanvas`, keyed on the frame's width and height). The whole body shows, its width
  between the Pages sidebar and the right panel's lane and its height between the top chrome and the corner controls;
  Custom's sheet and a phone's own editor fit the width alone. Never over 100%.
- Container queries on the page's root (`BREAKPOINT_MAX_WIDTH`) lay the page out for the breakpoint its width falls
  in, exactly as a published page does at that width, so a 1032 px iPad Pro 13" draws Desktop's layout and a 744 px
  iPad mini Tablet's.

## The device round the page

The owner, 2026: "if we switch to a specific device type, like an iPhone, if it actually looked like an iPhone on the
outside." Of the designs drawn they picked **Moves With You**: the true device stays put on the canvas and the page
slides through it.

- **Which devices:** all eighteen named ones, each its own body, so an iPhone and an Android phone never look alike.
  Plain Desktop, Tablet and Phone are devices too (Desktop, iPad Pro 11", iPhone 17) and show theirs. Custom has none.
- **Ours, and close to the real thing.** The measures are best readings, drawn by eye and from public sizes, not maker
  data. The laptop and the monitors are our own generic bodies. No logo, no mark, no copied picture.
- **A new device is one row** in `DEVICE_BODIES` (its screen, edges, radius, metal, camera and buttons) and one in `DEVICES`.
- **The page is never changed by it.** The screen is exactly the device's size, the body is drawn outside it, and nothing
  of it reaches the site, its published pages or its exports: they are byte for byte the same with any device shown.
- **Two finishes**, by the editor's theme: silver in light, graphite in dark. The site's own theme changes nothing on it.

### The strip under the camera

On a real phone held upright, a browser starts a page under the camera and the phone's own status bar. The owner, 2027:
at the top of a page "the camera pill covers the site's own name", so every site looks broken at the first glance.

- **A device whose camera is cut into its screen** (a pill, a notch or a hole) has, upright, a **strip** across the top
  of its screen: from the screen's top edge to 11 px under the camera's foot, 62 px on iPhone 17. It is worked out from
  the row's camera, so a new device has its own. A camera in the body's edge, none at all, and a device on its side have
  no strip.
- **At the page's start the page's top rests at the strip's foot**, so the camera covers none of it. A scroll slides the
  page up through the strip and under the camera.
- **It is plain**: the background the page has at its top, a gradient's nearest colour or a picture's tint, and no clock,
  battery or signal.
- **A screenful is the screen less its strip**: what a visitor's browser shows at once. Previous and Next Screen step by
  it, "Screen 3 of 7" counts by it, a page shorter than it fills it, and what is brought on screen comes clear of the
  strip.
- **The strip is no part of the page.** The page's place on the canvas is the same for every device, so a pin and a
  person's cursor land on the same spot whichever device each person shows. A press on the strip at the page's start is
  a press on the bare canvas.

### The device stays, the page moves

- A scroll up or down moves the page alone; the body keeps its place on the canvas. At the page's start and its end the
  page stops in the screen, its start at the strip's foot, and past them it stretches and springs back with the body, as a page does without one.
- A pan to the side takes the body with the page.
- It is held at every zoom, under 40% too. A body zoomed larger than the canvas is held by its top, and comes up with
  the page at the page's end, so the last words can always be reached.
- The page outside the screen is **dimmed** and can still be pressed, with a faint hairline round it, so a white page
  still reads as one sheet sliding behind the device. The selected section is never dimmed, even where
  it runs past the screen.
- **Pressing the dimmed page** selects what was pressed and brings it on screen in the 240 ms glide, or at once under
  reduced motion: the whole of it by the shortest way, or the part pressed of something taller than the screen.
- A page shorter than the screen fills it down from the strip, in the site's own background.
- **Screen 3 of 7**, in the canvas's bottom left and 45 px high, says which screenful shows, with Previous Screen and
  Next Screen. It shows only on a page longer than the screen.

### Selecting under the body

- The body takes no press and is hidden from a screen reader. A press on the camera, or in a corner of the screen, is a
  press on the page beneath.
- **The camera** is solid black at rest. While the pointer is on it, or what is hovered, focused or selected reaches
  under it, it is a dashed outline the page shows through.
- **The selection's outline** follows the screen's corners on the page's first and last sections; square elsewhere, and
  at the page's start under a strip, whose foot is square.

### What is over what

The page, the dimming, the body, then comments' pins, an item's controls, the Add Section line, the section's toolbar
and people's cursors. The toolbar always wins over the body, and at the page's very top it stands above the body, never
on it. The line that names the page and the device stands over the body on a small ground of its own, as the page passes
behind it.

### On a phone's editor

The editor on a phone has no room for a body: a slim ring, 10 px on screen for every device, sits inside the 12 px
margin and goes round the whole page, which is as long as it is. No scroll inside a scroll, no stand, base, camera or
stepper, and the page is exactly as wide as without it.

### Preview

[Preview](site-editor.md#preview) opens on the device the editor shows, in the same body at its exact screen size,
scaled down to fit the window and never up. The page's own window is the screen less the strip, its width unchanged, so
the layout and the breakpoint are the device's; the strip is always there, in the page's background at its top. Its bar's Desktop, Tablet and Phone show the editor's device in its own
breakpoint and the others' default devices; **Full Window** drops the body and gives the page the window. A device
picked in the editor beside it shows there too. Changing it never loads the page again, so the scroll is kept. The
camera stays solid there. Custom keeps its plain width, and a Preview opened on a phone has no body.

### The measures

CSS px of the device itself. Edges are top, right, bottom, left, the metal band included; r is the screen's corner
radius and the body's is r plus the edge unless given. Upright; turned, top, right, bottom, left become right, bottom,
left, top and the camera lands on the left. The strip is upright only. Laptops and monitors don't turn. The buttons' places are in the rows.

| Device                 | Edges              | r                               | Metal | Camera and marks                                     | Strip |
| ---------------------- | ------------------ | ------------------------------- | ----- | ---------------------------------------------------- | ----- |
| iPhone 17              | 15                 | 62                              | 4.5   | pill 125 × 37, 14 down                               | 62    |
| iPhone 17 Pro Max      | 15, 15.5, 15, 15.5 | 62                              | 5.5   | pill 125 × 37, 14 down                               | 62    |
| iPhone 17e             | 21                 | 47                              | 5     | notch 162 × 33                                       | 44    |
| iPhone SE              | 110, 28, 110, 28   | 2, body 62                      | 4     | home button r 36, earpiece                           | none  |
| iPhone Duo, Folded     | 14, 14, 14, 24     | 54                              | 5     | pill 112 × 34, 13 down; hinge left                   | 58    |
| Pixel 10               | 22                 | 46                              | 6     | hole 25, 16 down                                     | 52    |
| Galaxy Z Fold7, Folded | 21, 18, 21, 28     | 20, body 30                     | 5     | hole 22, 15 down; hinge left                         | 48    |
| Galaxy S25             | 11, 12.5, 11, 12.5 | 30                              | 4.5   | hole 19, 13 down                                     | 43    |
| iPad Pro 13" and 11"   | 44                 | 26                              | 4     | dot in the right edge                                | none  |
| iPad                   | 56                 | 22                              | 5     | dot in the right edge                                | none  |
| iPad mini              | 60                 | 22                              | 5     | dot in the top edge                                  | none  |
| Galaxy Z Fold7, Open   | 21, 20.5, 21, 20.5 | 16, body 28                     | 4.5   | hole 20, 15 down, 75% across; fold down the middle   | 46    |
| iPhone Duo, Open       | 20                 | 42                              | 5     | none; fold across the middle                         | none  |
| Laptop                 | 24, 18, 30, 18     | 10, 10, 0, 0, body 24, 24, 4, 4 | 4     | dot in the top edge; base 30 tall, 86 past each side | none  |
| Desktop                | 18, 18, 44, 18     | 5, body 20                      | 4     | dot in the top edge; neck 250 × 150, foot 470        | none  |
| Widescreen             | 16, 16, 26, 16     | 4, body 16                      | 4     | neck 180 × 170, foot 600                             | none  |
| Ultrawide              | 16, 16, 26, 16     | 4, body 16                      | 4     | neck 200 × 170, foot 860                             | none  |

## The devices

Sizes are CSS px (points), portrait, width × height. Apple's sizes are from the Human Interface Guidelines' Layout
specifications (Apple removed the table on 2026-09-09; its last copy is Apple's own data, archived 2026-06-16:
`web.archive.org/web/20260616160055id_/https://developer.apple.com/tutorials/data/site/human-interface-guidelines/layout.json`)
and the device's apple.com specs page; Google's from Chrome DevTools' device presets
(`ChromeDevTools/devtools-frontend`, `front_end/models/emulation/EmulatedDevices.ts`) and store.google.com's specs;
Samsung's from samsung.com's specs (pixels) at the scale noted. `DEVICES` in `apps/live/components/site/devices.ts`
holds them; each band lists its devices widest first, as here.

| Band (portrait) | Device                   | Size        | Source and note                                                                                     |
| --------------- | ------------------------ | ----------- | --------------------------------------------------------------------------------------------------- |
| Desktop         | Ultrawide                | 2560 × 1080 | A nominal 21:9 monitor; StatCounter (desktop, November 2026) does not rank it                       |
| Desktop         | Widescreen               | 1920 × 1080 | StatCounter desktop: 32% of screens, the most common                                                |
| Desktop         | **Desktop** (key 1)      | 1440 × 900  | The common desktop and laptop CSS width (site-model.md); nominal                                    |
| Desktop         | Laptop                   | 1280 × 800  | Nominal; StatCounter ranks 1280 × 720 at 4.6%                                                       |
| Desktop         | iPad Pro 13"             | 1032 × 1376 | HIG; apple.com/ipad-pro/specs (2064 × 2752 @2x). Portrait is Desktop: 1032 is over Tablet's 1023    |
| Tablet          | **iPad Pro 11"** (key 2) | 834 × 1210  | HIG; apple.com/ipad-pro/specs (1668 × 2420 @2x)                                                     |
| Tablet          | iPad                     | 820 × 1180  | HIG; iPad (A16) and iPad Air 11" alike (1640 × 2360 @2x)                                            |
| Tablet          | Galaxy Z Fold7, Open     | 750 × 832   | samsung.com (1968 × 2184) at Chrome's Fold scale 2.625; approximate, Samsung gives no CSS size      |
| Tablet          | iPad mini                | 744 × 1133  | HIG "8.3-inch"; iPad mini (A17 Pro) (1488 × 2266 @2x)                                               |
| Tablet          | iPhone Duo, Open         | 669 × 951   | apple.com/iphone-duo/specs (inner 7.6", 1878 × 2670); points from iosref.com and Apple's design kit |
| Phone           | iPhone Duo, Folded       | 466 × 678   | apple.com/iphone-duo/specs (outer 5.4", 1398 × 2034) at @3x                                         |
| Phone           | iPhone 17 Pro Max        | 440 × 956   | HIG; apple.com/iphone-17-pro/specs (1320 × 2868 @3x)                                                |
| Phone           | Pixel 10                 | 412 × 924   | Chrome DevTools "Pixel 10"; store.google.com (1080 × 2424 at 2.625)                                 |
| Phone           | Galaxy Z Fold7, Folded   | 411 × 960   | samsung.com (1080 × 2520) at 2.625; approximate                                                     |
| Phone           | **iPhone 17** (key 3)    | 402 × 874   | HIG; apple.com/iphone-17/specs (1206 × 2622 @3x); the best-selling phone of 2026 (site-model.md)    |
| Phone           | iPhone 17e               | 390 × 844   | HIG; apple.com/iphone-17e/specs (1170 × 2532 @3x)                                                   |
| Phone           | iPhone SE                | 375 × 667   | HIG "4.7-inch" (750 × 1334 @2x); the smallest iPhone still in use                                   |
| Phone           | Galaxy S25               | 360 × 780   | samsung.com (1080 × 2340) at @3x                                                                    |

Apple writes the Duo's inner display as 1878-by-2670 where its other iPhones are height first, which reads like a
swap; the open phone is wider than tall (164.6 mm by 117.8 mm), so its natural orientation is **Landscape**, 951 × 669.
Opening a folded Duo changes the app's size, so it is two devices: Folded and Open.

## Telemetry

`UI / Changed / SiteFrameDesktop`, `SiteFrameTablet` or `SiteFramePhone` when the breakpoint shown changes, by any
way; `UI / Changed / SiteDevice` when the device changes within a breakpoint; `UI / Changed / SiteDeviceLandscape`
and `SiteDevicePortrait` on a turn; `UI / Changed / SiteDeviceCustom` when Custom is chosen.
