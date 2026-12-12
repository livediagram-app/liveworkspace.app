# Tours: blueprint

Derived from [tours.md](../tours.md). The spec decides; this file adds engineering precision. Paths are relative to
the repository root.

| File                                                                                 | Role                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/media/src/tours.ts`                                              | `handleTour`: `GET`/`HEAD /api/media/tours/<file>`, `TOUR_FILE`, `tourKey`                                                                                                                                                                                      |
| `liveworkspace/apps/media/scripts/upload-tours.sh`                                   | Puts every file `TOURS` names, and each app's `-720p-muted.mp4`, into the bucket (`--staging` for staging's)                                                                                                                                                    |
| `packages/marketing-site/src/lib/tours.ts`                                           | `TOURS`, `TourSite`, `tourLength`, `tourLabel`, `chapterAt`, `tourPreviewFile`: plain data, no imports (the button loads it)                                                                                                                                    |
| `packages/marketing-site/src/lib/tour-url.ts`                                        | `tourVideoUrl`, `tourPreviewUrl`: the addresses, apart so only the lazy player and preview load the sites list                                                                                                                                                  |
| `packages/marketing-site/src/components/tour/TourTrigger.tsx`                        | Names the button where the page renders (no client code), then `TourButton`                                                                                                                                                                                     |
| `packages/marketing-site/src/components/tour/TourButton.tsx`                         | The client button that holds the dialog, loading `TourDialog` with `import()` on the first press                                                                                                                                                                |
| `packages/marketing-site/src/components/tour/TourDialog.tsx`                         | `VideoDialog` with the Tour art, the chapters row, the loading, slow-start and error states, the resume point; holds `tour-player` while open                                                                                                                   |
| `packages/marketing-site/src/lib/tour-player.ts`                                     | `holdTourPlayer`, `useTourPlayerOpen`: whether a tour's player is open on the page, for the previews to let their files go                                                                                                                                      |
| `packages/marketing-site/src/components/tour/TourPoster.tsx`                         | The poster, its play disc and its length chip                                                                                                                                                                                                                   |
| `packages/marketing-site/src/components/tour/tour-telemetry.tsx`                     | `TourTelemetry`, `TourTelemetryProvider`, `useTourTelemetry`: when each `Intro` event happens                                                                                                                                                                   |
| `<product>/packages/ui/src/intro-telemetry.ts`                                       | `INTRO_TELEMETRY`: the product's `Intro` events written out over its `siteTrack`                                                                                                                                                                                |
| `<product>/apps/marketing/components/IntroTelemetry.tsx`                             | Hands them to every tour on the site (in the root layout)                                                                                                                                                                                                       |
| `liveworkspace/apps/site/lib/explorer/telemetry.ts`                                  | `INTRO_TELEMETRY` in liveworkspace.app's own name, loaded on the first event by `lib/intro-telemetry.ts` (off the home page's first load); `components/landing/IntroTelemetry.tsx` around the band                                                              |
| `liveworkspace/apps/site/app/telemetry/_shared/intro-video.ts`                       | The `INTRO_VIDEO` stack on each product's Pages tab                                                                                                                                                                                                             |
| `liveworkspace/apps/site/app/telemetry/_all/FrontDoorTour.tsx`, `front-door-tour.ts` | All Apps' Front Door Tour tab                                                                                                                                                                                                                                   |
| `packages/ui/src/VideoDialog.tsx`                                                    | Takes `poster`, `videoRef`, `over` (drawn over the video) and `below` (under it); gives the video its file and starts it once on the page, and lets it go on close; the video's box is a column so it shrinks (`object-contain`) rather than spill over `below` |
| `packages/ui/src/dialog/hero/art/tour.tsx`                                           | `tourHeroArt`                                                                                                                                                                                                                                                   |
| `<product>/apps/marketing/public/tour-poster.webp`                                   | Each site's poster (`liveworkspace/apps/site/public/tour-poster.webp` for the platform's)                                                                                                                                                                       |
| `liveworkspace/apps/site/public/tour-posters/<app>.webp`                             | Copies of each app's poster for the front door's apps section (`apps-tours.test.tsx` holds them equal)                                                                                                                                                          |
| `liveworkspace/apps/site/components/landing/AppTour.tsx`                             | An app's tour in its section: the figure, the `TourTrigger` pill over it, the caption, `TourTranscript` with its placement                                                                                                                                      |
| `liveworkspace/apps/site/components/landing/TourPreview.tsx`                         | The client preview: the IntersectionObserver, reduced motion, the lazy `tourPreviewUrl`, the Pause button, letting its file go off screen and while a player is open                                                                                            |
| `<product>/apps/marketing/public/_headers`, `liveworkspace/apps/site`                | `Permissions-Policy` with `fullscreen=(self)`                                                                                                                                                                                                                   |

## Route

- `TOUR_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.mp4$/`; the key is `tours/<file>`.
- Methods other than `GET` and `HEAD` are `404`, as the shared walkthrough door's.
- The size comes from `bucket.head(key)`, so a range is clamped and a `416` decided before the body is read; `HEAD`
  answers from the head alone.
- Ranges reuse `parseRange` from `walkthroughs.ts`.
- Headers: `Content-Type: video/mp4`, `Accept-Ranges: bytes`, `ETag` (the object's `httpEtag`), `X-Content-Type-Options:
nosniff`, `Cache-Control: public, max-age=31536000, immutable`, `Content-Length`, and `Content-Range` on a `206`.
- The route label word is `tours` (`Get.Media.Tours`), never the file name.

## Placement

- `tourVideoJsonLd(site, pageUrl, placement?)` and `TourTranscript`'s `placement`: `{ poster, anchor }`, the poster's
  path on the page's origin and the id each Clip's `url` points at; unset, `/tour-poster.webp` and `tour`.
- `TourTrigger`'s `poster` passes through `TourButton` to `TourDialog` (the video's `poster`); `TourPoster`'s `src`
  does the same for a card; unset, `/tour-poster.webp`.

## Preview

- The `<video muted playsinline loop preload="none">` is in the static HTML with no `src` and no `poster` (a browser
  fetches a poster at once); both are set once the address is known (on the first intersection at 0.35, never under
  `prefers-reduced-motion: reduce`), its `src` ending `#t=<first chapter>`; it fades in on `playing` over the lazy
  poster image, in a box with `aspect-video`.
- The file is set on the element itself (`src` is never a React prop) while it is **live**: on screen, motion allowed and
  no tour player open (`useTourPlayerOpen`). Leaving live keeps `currentTime` as its resume point, pauses, removes `src`
  and calls `load()` (which ends the request and frees the connection's window); coming back sets `src` to
  `<address>#t=<resume point>`. It plays while live and not paused by the visitor.
- Why (Work Tracker 1761): paused media keeps its request open with its buffer full, so on liveworkspace.app's one
  HTTP/2 or HTTP/3 connection the unread bytes fill the connection's flow-control window and every other request to
  the origin (the player's video, even its code chunk) waits until Chrome drops an idle player, or for good while one
  keeps playing.
- It reports nothing: the apps section is outside `IntroTelemetry`, so neither its previews nor its players send an
  `Intro` event.

## Player

- `TourTrigger` keeps `open` in state and renders `TourDialog` through `React.lazy` inside `Suspense` (no fallback:
  the dialog draws its own spinner), so the landing page's first-load JS gains only the button.
- `TourTrigger`'s `at` (a chapter's start) passes through `TourButton` to `TourDialog`'s `startAt`, which wins over the resume
  point; the button's name gains ", from <time>".
- `TourDialog` keeps the resume point in a module-level `Map<TourSite, number>`, written on close: one visit only,
  nothing stored.
- Loading: a `loading` flag set on open, cleared on `loadeddata`; the spinner shows when it is still set 400 ms on, and
  `stalled` (the slow-start message with Try Again) when it is still set 12 s on.
- `TourDialog` calls `holdTourPlayer()` on mount and lets go on unmount; `VideoDialog` removes `src` and calls `load()`
  as the video leaves the page.
- Error: the video's `error` event sets `failed`; Try Again clears it (and `stalled`) and calls `load()` then `play()`.
- Resume: written on close, dropped when the video had ended, so a finished tour opens from the start.
- Chapters: buttons in a wrapping row (no scrollbar: the row grows), 44px tall on a phone, `aria-current="true"` on the playing one
  (`chapterAt(chapters, currentTime)`), updated on `timeupdate`.

## Tests

- `liveworkspace/apps/media/src/tours.test.ts`: the whole file, a range, an open range, a range past the end (`416`),
  `HEAD`, a bad name and a missing file (`404`), `POST` (`404`), the cache headers, and `MEDIA_ENABLED` off.
- `packages/marketing-site/src/lib/tours.test.ts`: every site has a tour, chapters ascend from after the intro and
  end before the length, `tourLength`, `tourVideoUrl` for production and staging hosts, `chapterAt`.
- `packages/marketing-site/src/components/tour/TourTrigger.test.tsx`: the button's name and `aria-haspopup`, the dialog
  opening on press with its title, the chapters jumping the video, the error state and Try Again, the slow start, focus returning, resume, and opening
  one tour after another (each closed one released, the next given its file).
- `liveworkspace/apps/site/components/landing/TourPreview.test.tsx`: the file set on screen from the first chapter,
  let go off screen and while a player is open, and set again from where it stopped.
- Each hero's own test asserts its tour card is there, a button with the tour's name.
- `liveworkspace/apps/site/components/landing/apps-tours.test.tsx`: each app's section holds its tour's button, a
  muted inline looping video's poster, the caption, the transcript and a VideoObject with the app's poster and anchor.
