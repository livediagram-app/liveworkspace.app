# Smooth zoom

A mouse wheel's zoom step, a zoom button and a zoom key ease from the zoom on screen to the new one, instead of
jumping to it (Work Tracker 1684). The steps themselves stay as they were: only the way between them changes. Every
canvas editor gets it from one place, `../packages/workbench/src/lib/smooth-zoom.ts`.

## What eases and what doesn't

- **A mouse wheel's notch with Ctrl or Cmd** eases to the zoom the notch asks for (the same `exp(-deltaY / 200)` step
  as before), keeping the canvas point under the cursor there the whole way, so the board never drifts and never
  jumps at the end.
- **The zoom buttons, the zoom percentage's presets and the zoom keys** (Ctrl or Cmd with `+`, `-` and `0`) ease
  the same way about the middle of the canvas, as they zoomed about it before.
- **A trackpad pinch** (a wheel event in pixels that isn't a notch) and **a touch pinch** follow the fingers at once,
  never eased: easing a gesture that is already continuous would only make it lag behind the fingers.
- **Told apart by the event**, the same test the walk camera uses (livehuddle avatar mode): lines or pages
  (Firefox), or a legacy `wheelDeltaY` in notches of 120 that is not -3 times the pixel delta (Chromium, Safari), or
  Chromium's notch on a scaled screen (a legacy delta of -1.2 times a pixel delta of 25 px or more: 50 and 60 at
  200%, 66.7 and 80 at 150%), is a mouse wheel. Anything unsure counts as a trackpad, so the worst case is today's instant zoom, never a lag.
  `deltaY` is read before `deltaMode`, so Firefox keeps reporting pixels.

## How it eases

- **About 180 ms, ease-out** (cubic), in log scale, so a step in and the step back out feel the same length.
- **The view is the only thing that moves.** Each frame makes one change of the editor's viewport store (zoom and
  offset together), the same change a pinch frame makes: no React state of its own, no element view rendered, no
  document change. A canvas `zoom` gesture is open while it runs, so what waits for the zoom to stand still (the
  settled-zoom readers, the Map) waits for its end.
- **A further notch, press or key while it runs retargets it**: the new step is taken from where the zoom is heading
  (so three quick notches land on the third step, exactly where three instant ones landed), and the ease starts again
  from the zoom on screen now, toward that. Nothing queues and nothing restarts from the old step.
- **Anything else that moves the view** (a pan, a pinch, Fit, following someone) takes over: the ease stops where it
  is. A trackpad pinch or a wheel pan arriving mid-ease first lands the eased step, so no notch is lost.
- **Reduce motion** (the device's setting, or the editor's own Reduce Motion preference) zooms at once, as before.
- **The zoom percentage** reads the store, so it counts through the ease in step with the canvas.
- **A frame of the ease costs what a pinch frame costs, and that is kept small.** An ease is about eleven frames
  where an instant notch was one, so whatever a zoom step renders is paid eleven times. A zoom step renders the
  canvas and the counter-scaled parts only, never an element view: an element view reads the zoom only through a
  selector whose answer flips at a threshold (`useCanvasZoomSelector`), never the zoom itself. livediagram's
  data-linked label (`useDataLabelShown`, asked by every boxed element) read the whole zoom and rendered every element
  view on every step of a pinch or an ease; it now asks only whether the zoom is above `ADORNMENT_MIN_ZOOM`.
- **The store, not the DOM, drives the ease.** Writing the transform straight to the DOM and committing the store at
  the end was weighed and left out. Once no element view renders for a zoom step, a frame's script is the canvas's
  own render (on livediagram's 1,056-element reference board, one notch went from about 5,900 component renders to
  about 30), and what remains is the browser painting the moved layer, which a DOM write pays just the same. A
  DOM-only ease would also leave everything that reads the store (the selection toolbars' layer, the floor pattern,
  the zoom percentage, the counter-scaled grips) a step behind the board until it lands.

## Who follows you

Following sends your view at most ten times a second. The last view of a burst is now always sent when its window
ends (as liveplanner already did), so a follower lands on your final zoom, not on a frame from the middle of an ease. What the window
held back (a view, a cursor, a walking character) names the tab it was made on, so changing tab mid-move never shows
the new tab's view on the old one.

## Where it applies

livediagram, livedesign, livedocuments, livehuddle and liveplanner: the wheel, the buttons and the keys.
liveknowledge: the buttons and the keys; its canvas has no wheel zoom.
