# Tours

Each app has a short intro video, its **tour**: about two minutes of the product at work, a title card between its
steps, with music. Every landing page offers its own tour in its hero, and liveworkspace.app offers the platform's.
This spec covers where the files live, the route that serves them, the shared player and what each hero does with it.
The videos themselves are made outside the repository (their recipes are kept with the source footage).

## The tours

One tour per site, its chapters taken from the steps of the composition that rendered it (each step's start, to a
tenth of a second; the intro before the first step and the "Even more" burst and end cards after the last are not
chapters). The list is `TOURS` in `@liveworkspace/marketing-site/lib/tours`.

| Site              | File                                                                                                                                                                      | Length                                | Chapters                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| livediagram.app   | `livediagram-intro-5.mp4`                                                                                                                                                 | 2:35                                  | Templates, Shapes, Shape Pen, Share, Any device, Theming, Import and export, Build with AI, Automations, Teams |
| liveplanner.app   | `liveplanner-intro-1.mp4`                                                                                                                                                 | 2:16                                  | Templates, Cards, Custom fields, Automations, Inbox, Forms, Sheets, Dashboards, Any device                     |
| livedocuments.app | `livedocuments-intro-2.mp4`                                                                                                                                               | 2:10                                  | Templates, Editing, Built-in AI, Tab Style, Live together, Infographics, Present, Export, Any device           |
| livedesign.app    | `livedesign-intro-1.mp4`                                                                                                                                                  | 1:31                                  | Templates, 3D printing, Photos, Wireframes, Export, Any device                                                 |
| livehuddle.app    | A shared screen beside the calls to action, as tall as they are, in the editor's share look                                                                               | The same, wrapping under the buttons  |
| liveknowledge.app | A third card in the drawing, in its look (dark outline, lime shadow), at the platform's lower right                                                                       | Just under the drawing, the same card |
| liveworkspace.app | A "See it in two minutes" link on the promises' row, down to a dark tour band right after the hero: the poster large, the chapters beside it, each opening the tour there | The same, the band stacked            |

A file's name carries its version (`-intro-<n>`), so a new cut is a new file and a new row, never a changed file
under an old name: that is what lets the route cache them for a year.

## Where the files live

**The videos** are in the media service's bucket (`liveworkspace-media`, staging's `liveworkspace-media-staging`)
under `tours/<file>`: the 1080p cut with music, which starts playing before it has all arrived (its index is at
the front), and is fetched a range at a time as it plays. They are not in the repository: seven videos would add
over 400 MB to its history for good, and the largest is over the 25 MiB a static asset may be. They are put there
once per new cut, by hand, with `liveworkspace/apps/media/scripts/upload-tours.sh <folder> [--staging]` from a folder
that holds only the final cut of each tour, flat (`<name>.mp4`, never older versions); it puts every file the list
names and skips none.

**The posters** are in each site's own `public/tour-poster.webp`: a 960 x 540 still from the tour's best step (never
its end card, which every tour shares), about 20 to 35 KB, so the hero's card paints with the page and never waits on
another origin.

## The route

`GET /api/media/tours/<file>` (and `HEAD`) on the media service, with no key: the one public read besides a shared
walkthrough. `<file>` is a lowercase name ending `.mp4` (letters, digits and hyphens); anything else, or a file the
bucket does not hold, is `404`. The answer is the file, or the byte range a video element asks for (`Range:
bytes=a-b` or `bytes=a-`, as a shared walkthrough's: `206` with `Content-Range`, a range starting past the end `416`),
with `Content-Type: video/mp4`, `Accept-Ranges: bytes`, its ETag, and `Cache-Control: public, max-age=31536000,
immutable`. With `MEDIA_ENABLED` off it is `404`, and without a bucket `503`, as every media route.

A page asks liveworkspace.app's origin as seen from its host (`workspaceOriginFor`: staging's from a staging site), so
staging's sites play staging's copies.

## The player

A tour plays in the shared `VideoDialog` (`@liveworkspace/ui`), centred over the page under its illustrated header,
the **Tour** art (`@liveworkspace/ui/dialog-hero-art/tour`): the title "<app> tour", the line under it its length and
"Sound on", Full Screen and Close. Under the video, its **chapters** as a row of buttons that wraps (never a scrollbar; 44px tall on a phone), each its start and name; pressing one jumps there and plays, and the one playing carries the accent edge
as the video moves. The video starts as the dialog opens, with sound, since the visitor pressed play; it shows the
poster until its first frame. Nothing about the video loads before that press: the page holds only the poster.

- **Loading:** a spinner over the poster from 400 ms after the press until the first frame, never a black box.
- **Error:** if the file cannot be played (offline, not yet uploaded, a network failure), the video gives way to "This
  tour won't play right now" and Try Again, which reloads it; the dialog stays, Close still closes it.
- **Closing** (Close, Escape, the backdrop, or leaving the page) pauses it, lets go of the file (no more of it loads
  and nothing of it plays on) and returns focus to the card that opened it. Opening it again in the same visit carries on where it stopped, unless the card that opens it names a chapter
  (the front door's band does), which starts it there.
- **One video, one sound:** the page only ever holds the one video it shows. Pausing it silences the tour, and opening,
  closing and opening it again never leaves another copy playing where nobody can see or stop it. The video is given
  its file and told to start only once it is on the page: a copy drawn and then dropped before it got there (the page
  changed while the player was first being drawn) never loads or plays (Work Tracker 1686: one dropped that way played
  on, unheard of until the pause, and only a refresh stopped it).
- **Full screen:** the marketing sites' `Permissions-Policy` allows `fullscreen=(self)` for it (it denied every
  powerful feature before).

## The tour card

What opens it is the shared `TourTrigger` (`@liveworkspace/marketing-site/components/tour/TourTrigger`), a real
`<button>` (`aria-haspopup="dialog"`, named "Watch the <app> tour, <length>") that holds the dialog, loading the
player's code only when pressed. Inside it each hero draws its own card, round the shared `TourPoster`: the poster
(lazy, its 16:9 box reserved so nothing shifts), a round play disc in the middle and the length in a chip at its
corner. Hovering or focusing it lifts it as the hero's other cards lift; reduced motion keeps it still.

## In each hero

The tour joins each hero as one more of the things it already shows, in that hero's own look, and is in the first
screen at every width (on liveworkspace.app its link is, and the band follows the hero). Each product's `019-marketing/marketing-site.md` "Hero" holds the detail.

| Site              | Wide screens                                                                                                                                                              | Below that                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| livediagram.app   | The fan's middle card, standing a little proud of the row; the deal never swaps it                                                                                        | The same, the middle of the phone's three |
| livedocuments.app | The fan's middle card, a page among the pages; the deal never swaps it                                                                                                    | The same                                  |
| liveplanner.app   | From `xl`, a card in the wall's To Do lane, where the template card at its foot was                                                                                       | The fan's middle card                     |
| livedesign.app    | From `xl`, the moodboard's top-right card, where a template card was                                                                                                      | The fan's middle card                     |
| livehuddle.app    | A shared screen beside the calls to action, as tall as they are, in the editor's share look                                                                               | The same, wrapping under the buttons      |
| liveknowledge.app | A third card in the drawing, in its look (dark outline, lime shadow), at the platform's lower right                                                                       | Just under the drawing, the same card     |
| liveworkspace.app | A "See it in two minutes" link on the promises' row, down to a dark tour band right after the hero: the poster large, the chapters beside it, each opening the tour there | The same, the band stacked                |

## Telemetry

Each site reports its tour in its own name, as the `Intro` category: each product in its own vocabulary
(`telemetry-schema.ts`), liveworkspace.app among its own events (`PLATFORM_OWN_TELEMETRY_EVENTS`). The shared player
says when (`TourTelemetry` in `@liveworkspace/marketing-site/components/tour/tour-telemetry`); each site binds the
events with them written out (a product's `@<app>/ui` `INTRO_TELEMETRY`, the site's `lib/explorer/telemetry.ts`), and
each marketing app's layout hands them to the player (`components/IntroTelemetry.tsx`). Unbound, nothing is sent; a
person's opt-out and the build gate hold as for every event.

| Event                    | When                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `Intro·Opened·Card`      | A tour card (or the front door band's poster) pressed: somebody chose to watch     |
| `Intro·Opened·Chapter`   | One of the front door band's chapters pressed                                      |
| `Intro·Played`           | The video started, once an opening                                                 |
| `Intro·Selected·Chapter` | A chapter jumped to in the player                                                  |
| `Intro·Ended`            | Watched to the last frame, once an opening                                         |
| `Intro·Closed`           | The player shut after the video started and before it ended                        |
| `Intro·Refused`          | It could not play (an error, or a source the video could not use), once an opening |

Never a time watched, a person or an id. Each product's dashboard shows them on its Pages tab as the **Intro Video**
stack (opened, started, chapters, watched to the end, closed early, failed), and the All Apps view has a **Front Door
Tour** tab for liveworkspace.app's own.
