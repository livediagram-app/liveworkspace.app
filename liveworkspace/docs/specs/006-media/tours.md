# Tours

Each app has an intro video, its **tour**: about five or six minutes of the product at work, a title card between its
steps, with music. Every landing page offers its own tour in its hero, and liveworkspace.app offers the platform's in
its tour band and each app's in its apps section, where the app's tour plays as a muted preview.
This spec covers where the files live, the route that serves them, the shared player and where each site shows it.
The videos themselves are made outside the repository (their recipes are kept with the source footage).

## The tours

One tour per site, its chapters taken from the steps of the composition that rendered it (each step's start, to a
tenth of a second; the intro before the first step and the "Even more" burst and end cards after the last are not
chapters). The list is `TOURS` in `@liveworkspace/marketing-site/lib/tours`.

| Site              | File                        | Length | Chapters                                                                                                                                                                                                 |
| ----------------- | --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| livediagram.app   | `livediagram-intro-6.mp4`   | 4:53   | Templates, Shapes, Shape Pen, Ready-made diagrams, Theming, Present, Walkthroughs, Work together, Any device, Teams, Import and export, Build with AI, Ask, Automations                                  |
| liveplanner.app   | `liveplanner-intro-2.mp4`   | 6:02   | Describe a plan, Cards, Custom fields, Stand-ups, Timeline, Sheets, Forms, Dashboards, Work together, Any device, Automations, Build with AI, Ask, Import, Teams                                         |
| livedocuments.app | `livedocuments-intro-3.mp4` | 5:59   | Templates, Describe a slide, Styles, Builds and animations, Work together, Word import, Tidy, Present, Walkthroughs, Ask, Build with AI, Export, Automations, Any device, Teams                          |
| livedesign.app    | `livedesign-intro-2.mp4`    | 5:21   | Templates, Logos, Wireframes, Inspect, Photos, 3D models, Finishes, AI in 3D, 3D printing, Work together, Build with AI, Walkthroughs, Any device, Teams                                                 |
| livehuddle.app    | `livehuddle-intro-3.mp4`    | 5:35   | Spaces, A living world, Your character, Walk and sit, Proximity audio, Plans on the wall, Take the stage, Knock first, Play together, Celebrate, Build, Wrap up, Automations, Any device, Teams          |
| liveknowledge.app | `liveknowledge-intro-2.mp4` | 4:58   | Describe to set up, Import from Notion, Writing, Live embeds, Page health, Required reading, Ask, Ask across apps, Build with AI, Insights, Publish, Automations, Any device, Teams                      |
| liveworkspace.app | `liveworkspace-intro-3.mp4` | 4:56   | livediagram, liveplanner, livedocuments, livedesign, livehuddle, liveknowledge, Work flows between them, Work together, live, One account, Build with AI, Build with CLI, Private by design, Open source |

A file's name carries its version (`-intro-<n>`), so a new cut is a new file and a new row, never a changed file
under an old name: that is what lets the route cache them for a year.

## Where the files live

**The videos** are in the media service's bucket (`liveworkspace-media`, staging's `liveworkspace-media-staging`)
under `tours/<file>`: the 1080p cut with music, which starts playing before it has all arrived (its index is at
the front), and is fetched a range at a time as it plays. Beside each app's cut is its **muted copy**,
`tours/<name>-720p-muted.mp4` (720p, no sound track, its index at the front too), which liveworkspace.app's apps
section plays as the app's preview ("On liveworkspace.app's apps" below); the platform's own tour has none, as nothing
previews it. They are not in the repository: the videos would add well over a gigabyte to its history for good, and
each is over the 25 MiB a static asset may be. They are put there once per new cut, by hand, with
`liveworkspace/apps/media/scripts/upload-tours.sh <folder> [--staging]` from a folder that holds only the final cut
of each tour and each app's muted copy, flat (`<name>.mp4` and `<name>-720p-muted.mp4`, never older versions); it
puts every file the list names and skips none, and refuses to start if any is missing.

**The posters** are in each site's own `public/tour-poster.webp`: a 960 x 540 still from the tour's best step (never
its title or end cards, which every tour shares, and never a moment with a menu open), about 20 to 35 KB, so the
hero's card paints with the page and never waits on another origin. liveworkspace.app keeps a copy of each app's in
`public/tour-posters/<app>.webp` for its apps section, byte for byte the app's own (a test holds them equal). liveworkspace.app's tour band, which follows the theme, also has `public/tour-poster-light.webp` for
the light theme: the tour's own light app window, cut from the same frame, so the band never shows a dark block on a
light page (Work Tracker 1688).

## The route

`GET /api/media/tours/<file>` (and `HEAD`) on the media service, with no key: the one public read besides a shared
walkthrough. `<file>` is a lowercase name ending `.mp4` (letters, digits and hyphens); anything else, or a file the
bucket does not hold, is `404`. A muted copy's name (`<name>-720p-muted.mp4`) is such a name, served the same way. The answer is the file, or the byte range a video element asks for (`Range:
bytes=a-b` or `bytes=a-`, as a shared walkthrough's: `206` with `Content-Range`, a range starting past the end `416`),
with `Content-Type: video/mp4`, `Accept-Ranges: bytes`, its ETag, and `Cache-Control: public, max-age=31536000,
immutable`. With `MEDIA_ENABLED` off it is `404`, and without a bucket `503`, as every media route.

A page asks liveworkspace.app's origin as seen from its host (`workspaceOriginFor`: staging's from a staging site), so
staging's sites play staging's copies.

## The player

A tour plays in the shared `VideoDialog` (`@liveworkspace/ui`), centred over the page under its illustrated header,
the **Tour** art (`@liveworkspace/ui/dialog-hero-art/tour`), with the tour's poster (the site's own, or on
liveworkspace.app's apps section the app's copy) until its first frame: the title "<app> tour", the line under it its length and
"Sound on", then Help, Full Screen and Close in one pill, Full Screen between the two (close-button.md "Maximise, inside the pill"). Under the video, its **chapters** as a row of buttons that wraps (never a scrollbar; 44px tall on a phone), each its start and name (on a short screen the video shrinks, letterboxed, so it never covers them); pressing one jumps there and plays, and the one playing carries the accent edge
as the video moves. The video starts as the dialog opens, with sound, since the visitor pressed play; it shows the
poster until its first frame. Nothing about the video loads before that press: the page holds only the poster.

- **Loading:** a spinner over the poster from 400 ms after the press until the first frame, never a black box. If
  no first frame has come 12 seconds after the press (a request that never got going), the spinner gives way to "This
  tour is taking a while to start" and Try Again, which loads it again; it keeps loading under the message, and its
  first frame clears it. A wait never goes on without a way out.
- **Error:** if the file cannot be played (offline, not yet uploaded, a network failure), the video gives way to "This
  tour won't play right now" and Try Again, which reloads it; the dialog stays, Close still closes it.
- **Closing** (Close, Escape, the backdrop, or leaving the page) pauses it, lets go of the file (no more of it loads
  and nothing of it plays on) and returns focus to the card that opened it. Opening it again in the same visit carries on where it stopped, unless the card that opens it names a chapter
  (the front door's band does), which starts it there.
- **The connection is the player's:** a browser streams every video on the page from liveworkspace.app over the same
  connection, and a video that holds its file keeps its share of it even when paused, so a page holding several can
  leave a new tour's request waiting forever (Work Tracker 1761: the second tour opened never loaded until a refresh).
  So while a tour's player is open it is the only video with a file: every preview on the page lets its file go (and
  picks up where it stopped when the player closes), and a closed player has let go of its own. A tour that had played
  to its end opens again from the start.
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

| Site              | Wide screens                                                                                                                                                                               | Below that                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| livediagram.app   | The fan's middle card, standing a little proud of the row; the deal never swaps it                                                                                                         | The same, the middle of the phone's three |
| livedocuments.app | The fan's middle card, a page among the pages; the deal never swaps it                                                                                                                     | The same                                  |
| liveplanner.app   | From `xl`, a card in the wall's To Do lane, where the template card at its foot was                                                                                                        | The fan's middle card                     |
| livedesign.app    | From `xl`, the moodboard's top-right card, where a template card was                                                                                                                       | The fan's middle card                     |
| livehuddle.app    | A shared screen beside the calls to action, as tall as they are, in the editor's share look                                                                                                | The same, wrapping under the buttons      |
| liveknowledge.app | A third card in the drawing, in its look (dark outline, lime shadow), at the platform's lower right                                                                                        | Just under the drawing, the same card     |
| liveworkspace.app | A "See it in five minutes" link on the promises' row, down to a tour band right after the hero, in the page's theme: the poster large, the chapters beside it, each opening the tour there | The same, the band stacked                |

## On liveworkspace.app's apps

On liveworkspace.app's front door, each app's section in **The apps** ([site](../010-site/site.md) "The front door"
item 2) shows that app's tour (`components/landing/AppTour.tsx`), so a visitor sees each app really working before they
choose one:

- **The preview** is the app's muted copy playing inline, in the tour's own 16:9 box (reserved, so nothing shifts as
  it paints), rounded and ringed like the tour band's poster, on the app's poster (`/tour-posters/<app>.webp`, a lazy
  image under the video). It is a `<video muted playsinline loop preload="none">` given its file (built as the
  player's address is, from the page's host, so staging plays staging's) only when its section first comes on screen,
  starting at the tour's first chapter; it plays while on screen; off screen, and while any tour's player on the page is open, it lets its file go
  ("The player" above), and carries on from where it stopped when it is back. With reduced motion, or with Save-Data on
  (the preview streams about 1.5 Mbit/s while on screen), it never loads or plays: the poster stays. A small Pause button at its upper right stops and starts the preview (a moving picture longer
  than five seconds can be paused), and a preview the visitor paused stays paused. The preview is a `<figure>`: the video is
  named "<app> tour preview" and described by the figure's caption, the app's line on what the tour shows (the
  `label` in `Apps.tsx`), kept for screen readers and the page's Markdown rather than shown.
- **Watch with sound:** a pill at the preview's upper left (clear of the captions the cut shows along its foot), "Watch the tour" with a play disc and the length (below `sm` the disc and the length alone, the Pause button a size smaller), is the
  shared `TourTrigger` laid over the whole preview, so a press anywhere on it (but the Pause button) opens the shared
  player with sound and chapters, named "Watch the <app> tour, <length>". The preview lets its file go while the player is open
  and carries on when it closes.
- **In words:** under the preview, the tour's transcript disclosure (the shared `TourTranscript`, its summary "Read the
  tour: what the <length> video shows") and the tour's `VideoObject`, with the app's poster as its thumbnail and each
  chapter's address the app's section (`#<app>`). So the page's HTML, and its Markdown for agents, name each tour,
  its length, its chapters and its words. On a wide screen (from `lg`, the copy beside the preview) the summary sits
  under the preview, the copy is centred on the preview and the summary together, and the open words run in a row of
  their own under both columns, so opening them never moves the copy and leaves no gap beside them; closing them puts
  the section back as it was (Work Tracker 1855). Below `lg` the section is one column and the words open in place.

## Transcripts and captions

The tours have music and no voice-over, so what a tour says is the words it shows on screen: the opening words, each
step's title and caption, and the closing cards. Those words are written down from the composition that renders the
cut (Work Tracker 1690), never typed by hand, so a re-render cannot leave them behind:

- **The transcript.** `packages/marketing-site/scripts/tour-transcript.ts <comp.html> <name>.mp4 [--music
<MUSIC.txt>]` opens the composition in a headless browser, steps it through its length every tenth of a second
  and writes each line it shows, when it shows it, to `src/lib/tour-transcripts/<name>.json` (its file, its length,
  the music's title and artist from the cut's credits, and the cues, each `start`, `end`, `kind` (intro, title,
  caption or outro) and `text`). Run it for each new cut, beside the render; `upload-tours.sh` refuses a cut whose
  transcript is missing, and a test holds each tour's chapters to the titles its transcript shows there and its
  length to the cut's.
- **On the page.** Under each tour, in the page's HTML (so its Markdown for agents and any tool that reads the page
  has it): a closed disclosure, "Read the tour: what the <length> video shows" (the shared `TourTranscript`), holding
  the music and the words, chapter by chapter, from Opening to Closing. On liveworkspace.app it is the tour band's
  last row, and under each app's preview in its apps section; on each product's landing page it is a slim row right under the hero that holds the tour's card.
  Its colours follow the theme.
- **Captions.** The player gives the video an English captions track (WebVTT, made in the browser from the same
  transcript when the player opens, its own small chunk), off until the viewer turns it on in the video's own
  controls: a `[Music: …]` line first, then each line as it shows.
- **Structured data.** The same row carries the tour's `VideoObject` (name, description, poster, upload date,
  duration, the file's address, the transcript, and each chapter as a `Clip` with its start and end). The upload date is
  a full ISO 8601 datetime with an offset (`2026-12-12T00:00:00+00:00`), never a bare date, which Google flags as
  invalid and as missing a time zone; `toSchemaDateTime` in `tour-transcript.ts` builds it from the tour's `published` day.

## Telemetry

Each site reports its tour in its own name, as the `Intro` category: each product in its own vocabulary
(`telemetry-schema.ts`), liveworkspace.app among its own events (`PLATFORM_OWN_TELEMETRY_EVENTS`). The shared player
says when (`TourTelemetry` in `@liveworkspace/marketing-site/components/tour/tour-telemetry`); each site binds the
events with them written out (a product's `@<app>/ui` `INTRO_TELEMETRY`, the site's `lib/explorer/telemetry.ts`), and
each marketing app's layout hands them to the player (`components/IntroTelemetry.tsx`). On liveworkspace.app only the
tour band is bound, so the front door's events count its own tour alone: the apps section's tours send nothing, and
its muted previews never count as a play (only the player's start is `Intro·Played`). Unbound, nothing is sent; a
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
