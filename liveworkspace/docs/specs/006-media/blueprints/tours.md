# Tours: blueprint

Derived from [tours.md](../tours.md). The spec decides; this file adds engineering precision. Paths are relative to
the repository root.

| File                                                                                 | Role                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace/apps/media/src/tours.ts`                                              | `handleTour`: `GET`/`HEAD /api/media/tours/<file>`, `TOUR_FILE`, `tourKey`                                                                                                                         |
| `liveworkspace/apps/media/scripts/upload-tours.sh`                                   | Puts every file `TOURS` names into the bucket (`--staging` for staging's)                                                                                                                          |
| `packages/marketing-site/src/lib/tours.ts`                                           | `TOURS`, `TourSite`, `tourLength`, `tourLabel`, `chapterAt`: plain data, no imports (the button loads it)                                                                                          |
| `packages/marketing-site/src/lib/tour-url.ts`                                        | `tourVideoUrl`: the address, apart so only the lazy player loads the sites list                                                                                                                    |
| `packages/marketing-site/src/components/tour/TourTrigger.tsx`                        | Names the button where the page renders (no client code), then `TourButton`                                                                                                                        |
| `packages/marketing-site/src/components/tour/TourButton.tsx`                         | The client button that holds the dialog, loading `TourDialog` with `import()` on the first press                                                                                                   |
| `packages/marketing-site/src/components/tour/TourDialog.tsx`                         | `VideoDialog` with the Tour art, the chapters row, the loading and error states, the resume point                                                                                                  |
| `packages/marketing-site/src/components/tour/TourPoster.tsx`                         | The poster, its play disc and its length chip                                                                                                                                                      |
| `packages/marketing-site/src/components/tour/tour-telemetry.tsx`                     | `TourTelemetry`, `TourTelemetryProvider`, `useTourTelemetry`: when each `Intro` event happens                                                                                                      |
| `<product>/packages/ui/src/intro-telemetry.ts`                                       | `INTRO_TELEMETRY`: the product's `Intro` events written out over its `siteTrack`                                                                                                                   |
| `<product>/apps/marketing/components/IntroTelemetry.tsx`                             | Hands them to every tour on the site (in the root layout)                                                                                                                                          |
| `liveworkspace/apps/site/lib/explorer/telemetry.ts`                                  | `INTRO_TELEMETRY` in liveworkspace.app's own name, loaded on the first event by `lib/intro-telemetry.ts` (off the home page's first load); `components/landing/IntroTelemetry.tsx` around the band |
| `liveworkspace/apps/site/app/telemetry/_shared/intro-video.ts`                       | The `INTRO_VIDEO` stack on each product's Pages tab                                                                                                                                                |
| `liveworkspace/apps/site/app/telemetry/_all/FrontDoorTour.tsx`, `front-door-tour.ts` | All Apps' Front Door Tour tab                                                                                                                                                                      |
| `packages/ui/src/VideoDialog.tsx`                                                    | Takes `poster`, `videoRef`, `over` (drawn over the video) and `below` (under it); gives the video its file and starts it once on the page, and lets it go on close                                 |
| `packages/ui/src/dialog/hero/art/tour.tsx`                                           | `tourHeroArt`                                                                                                                                                                                      |
| `<product>/apps/marketing/public/tour-poster.webp`                                   | Each site's poster (`liveworkspace/apps/site/public/tour-poster.webp` for the platform's)                                                                                                          |
| `<product>/apps/marketing/public/_headers`, `liveworkspace/apps/site`                | `Permissions-Policy` with `fullscreen=(self)`                                                                                                                                                      |

## Route

- `TOUR_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.mp4$/`; the key is `tours/<file>`.
- Methods other than `GET` and `HEAD` are `404`, as the shared walkthrough door's.
- The size comes from `bucket.head(key)`, so a range is clamped and a `416` decided before the body is read; `HEAD`
  answers from the head alone.
- Ranges reuse `parseRange` from `walkthroughs.ts`.
- Headers: `Content-Type: video/mp4`, `Accept-Ranges: bytes`, `ETag` (the object's `httpEtag`), `X-Content-Type-Options:
nosniff`, `Cache-Control: public, max-age=31536000, immutable`, `Content-Length`, and `Content-Range` on a `206`.
- The route label word is `tours` (`Get.Media.Tours`), never the file name.

## Player

- `TourTrigger` keeps `open` in state and renders `TourDialog` through `React.lazy` inside `Suspense` (no fallback:
  the dialog draws its own spinner), so the landing page's first-load JS gains only the button.
- `TourTrigger`'s `at` (a chapter's start) passes through `TourButton` to `TourDialog`'s `startAt`, which wins over the resume
  point; the button's name gains ", from <time>".
- `TourDialog` keeps the resume point in a module-level `Map<TourSite, number>`, written on close: one visit only,
  nothing stored.
- Loading: a `loading` flag set on open, cleared on `loadeddata`; the spinner shows when it is still set 400 ms on.
- Error: the video's `error` event sets `failed`; Try Again clears it and calls `load()` then `play()`.
- Chapters: buttons in a wrapping row (no scrollbar: the row grows), 44px tall on a phone, `aria-current="true"` on the playing one
  (`chapterAt(chapters, currentTime)`), updated on `timeupdate`.

## Tests

- `liveworkspace/apps/media/src/tours.test.ts`: the whole file, a range, an open range, a range past the end (`416`),
  `HEAD`, a bad name and a missing file (`404`), `POST` (`404`), the cache headers, and `MEDIA_ENABLED` off.
- `packages/marketing-site/src/lib/tours.test.ts`: every site has a tour, chapters ascend from after the intro and
  end before the length, `tourLength`, `tourVideoUrl` for production and staging hosts, `chapterAt`.
- `packages/marketing-site/src/components/tour/TourTrigger.test.tsx`: the button's name and `aria-haspopup`, the dialog
  opening on press with its title, the chapters jumping the video, the error state and Try Again, focus returning.
- Each hero's own test asserts its tour card is there, a button with the tour's name.
