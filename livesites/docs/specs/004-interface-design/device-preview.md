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

- The frame is drawn at the device's width, as tall as the page. The device's height is marked on it as the **fold**:
  a quiet dashed line across the frame at that height with its number just inside the frame's right edge ("874"), what a visitor
  sees before scrolling. A page shorter than the device shows no fold.
- The line over the frame names the page and the device, no size: "Home · iPhone SE".
- **Every change of device zooms to its width** (Thomas, 2026-12-20: "when I change the screen size in the top left
  control, always zoom to width"): picking a device, turning it, typing Custom's width or height and the keys 1, 2
  and 3 all run the canvas's Fit (`SiteCanvas`, keyed on the frame's width and height), so the frame's whole width
  shows between the Pages sidebar and the right panel's lane with its margins and its top sits under the top chrome.
  Never over 100%: a phone is drawn at its own size and centred, not enlarged.
- Container queries on the page's root (`BREAKPOINT_MAX_WIDTH`) lay the page out for the breakpoint its width falls
  in, exactly as a published page does at that width, so a 1032 px iPad Pro 13" draws Desktop's layout and a 744 px
  iPad mini Tablet's.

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
