# The image viewer: blueprint

Derived from [image-viewer.md](../image-viewer.md). The spec decides; this file adds engineering precision. Paths are
relative to the repository root.

## Files

| File                                                  | Role                                                                                                                                                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/ui/src/image-viewer/index.ts`               | The `@liveworkspace/ui/image-viewer` entry: `LazyImageViewer` (`lazyPanel('ImageViewer', …)`, so the viewer's code is its own chunk) and the contract's types. Imports nothing else.                                            |
| `packages/ui/src/image-viewer/types.ts`               | `ViewerImage`, `ImageViewerProps`: the contract (spec "The contract").                                                                                                                                                          |
| `packages/ui/src/image-viewer/ImageViewer.tsx`        | The viewer: which picture is shown, the keys, the neighbours' preload, the place announcement, and the parts below put together.                                                                                                |
| `packages/ui/src/image-viewer/ViewerModal.tsx`        | `ViewerModal`: `Portal`, the root (`role="dialog"`, `aria-modal`, `data-dialog-panel`), focus trap, Escape, Back, events stopped. `useViewerKeys(root, onKey)`: the other keys while it is the top modal. `isTopViewer`.        |
| `packages/ui/src/image-viewer/ViewerTopBar.tsx`       | The name, the place, the zoom buttons and percentage, Download, Open in New Tab, and the dark Help and close pill.                                                                                                              |
| `packages/ui/src/image-viewer/ViewerArrow.tsx`        | `ViewerArrow`: Previous or Next.                                                                                                                                                                                                |
| `packages/ui/src/image-viewer/ViewerStage.tsx`        | One picture: loading spinner (or the host's `loadingFace`), fade-in, the can't-be-shown face (or the host's, told by `onMissing`), the zoom transform, the press-outside close. `roomClassName` places the room. `useRoomSize`. |
| `packages/ui/src/image-viewer/use-zoom-view.ts`       | `useZoomView(key, roomSize)`: the view, its steps and the picture's own size, kept for the picture shown.                                                                                                                       |
| `packages/ui/src/image-viewer/use-viewer-source.ts`   | `useViewerSource(image)`: a picture's URL state (`loading`, `shown`, `missing`), aborting, releasing and, for one that `renews`, asking once more; `preloadViewerImage(image)` for the neighbours.                              |
| `packages/ui/src/image-viewer/use-viewer-gestures.ts` | Pointer and wheel handling over the stage: pan, pinch, double-press, swipe left, right and down.                                                                                                                                |
| `packages/ui/src/image-viewer/zoom.ts`                | Pure: `fitSize`, `clampScale`, `zoomAbout`, `clampPan`, `stepScale`, `swipeOf`, the constants.                                                                                                                                  |
| `packages/ui/src/image-viewer/parts.ts`               | `@liveworkspace/ui/viewer-parts`: the parts above for `packages/file-viewer`, imported by its lazy chunk alone.                                                                                                                 |

## Constants (`zoom.ts`)

| Name                    | Value | Why                                                                                     |
| ----------------------- | ----- | --------------------------------------------------------------------------------------- |
| `ZOOM_MIN`              | 1     | Fit; never smaller than the screen.                                                     |
| `ZOOM_MAX`              | 8     | 800% of fit: enough to read a screenshot's small text on a phone; the spec's range.     |
| `ZOOM_STEP`             | 1.5   | Zoom In and Out, and the keys.                                                          |
| `ZOOM_DOUBLE`           | 2.5   | A double-press's zoom.                                                                  |
| `WHEEL_ZOOM_RATE`       | 0.01  | A Control-wheel (trackpad pinch) `deltaY` of 100 is about ×2.7 (`exp(-deltaY * rate)`). |
| `SWIPE_MIN_PX`          | 48    | A horizontal swipe that moves; shorter is a press.                                      |
| `SWIPE_CLOSE_PX`        | 96    | A swipe down past this closes (spec).                                                   |
| `SWIPE_FLICK_PX_PER_MS` | 0.5   | A quicker swipe down closes however short (past `SWIPE_MIN_PX / 2`).                    |
| `DOUBLE_PRESS_MS`       | 300   | Two presses within this, 24 px apart at most, are a double-press.                       |
| `STAGE_INSET_TOP_PX`    | 56    | The top bar's room above the fitted picture.                                            |
| `STAGE_INSET_PX`        | 16    | The room on the other three sides (64 at `sm` and up, for the arrows).                  |

## Layering

- The root renders through `Portal` into `document.body` at `z-[var(--z-modal)]`; mounted after the dialog under it,
  it is drawn over it and is the last `[data-dialog-panel]` and `[aria-modal="true"]` in the page, so the shared
  `Dialog`'s `isTopDialog` and `useFocusTrap`'s `topModal` read it as the top layer: the dialog under it ignores its
  Escape and leaves focus alone.
- The root resets the contexts a dialog above it in the React tree would hand down: `DialogDismissContext` (null, so
  `DialogCloseButton` closes at once rather than through the card's sheet), `DialogInlineContext` (false) and
  `DialogPhoneSheetContext` (false).
- React events inside the viewer bubble through the React tree to whatever rendered it; the root stops
  `pointerdown`, `click`, `keydown`, `contextmenu`, `dragstart` and `wheel` from leaving it, so a press never reaches
  the card's own handlers.
- Escape is `useEscape` in the capture phase (claimed with `preventDefault`), asked at each press (`when`) whether the
  viewer is the top modal, so a dialog opened over it hears its own; the other keys are one document `keydown` listener with the same check, skipping a press with a modifier
  (Control, Meta or Alt) and one typed in a field.
- On a coarse pointer, `useBackCloses(true, close)` gives the viewer its own history entry.

## Behaviour

- Index: `clamp(start, 0, images.length - 1)`; `go(i)` clamps, resets the view to `{ scale: 1, x: 0, y: 0 }`,
  calls `onIndexChange`, and announces "{name}, {i + 1} of {n}" in a polite live region (only the place when there
  is one picture: nothing).
- An empty `images` closes at once (`onClose` in an effect) and draws nothing.
- `useViewerSource`: a string `src` is shown as is; a loader is called with a fresh `AbortController`'s signal,
  aborted when the picture changes or the viewer closes; its URL is handed to `release` on the same occasions (or at
  once when it lands after). The `<img>` reports `load` (state `ready`: opacity 1 over 200 ms; a zoom by a button, a key or a double-press eases its transform over the same, while a finger, the mouse or the wheel moves it directly) or `error` (state
  `missing`).
- The neighbours (`i - 1`, `i + 1`) are preloaded once the shown picture is `ready`: their loader is called and its
  URL released straight away (the host's cache keeps the bytes).
- Zoom: the picture's box is `fitSize(natural, stage)` (contain, never above natural size), centred; the view is a
  CSS transform `translate(x, y) scale(scale)` from its centre. `zoomAbout(view, next, point)` keeps `point`
  (relative to the stage's centre) fixed: `x' = p.x - (p.x - x) * next / scale`; `clampPan` holds
  `|x| <= max(0, (box.w * scale - stage.w) / 2)`, the same for y.
- Gestures (`use-viewer-gestures.ts`, pointer events with `touch-action: none` on the stage):
  - one pointer, zoomed: drag pans;
  - one pointer, fitted, touch: horizontal travel past `SWIPE_MIN_PX` (and more horizontal than vertical) moves;
    vertical travel down follows the finger (`translateY`, the ground's opacity `1 - dy / 400`), past
    `SWIPE_CLOSE_PX` or a flick closes, else it springs back (`transition` 200 ms, none with reduced motion);
  - two pointers: pinch, `scale * dist / startDist` about the midpoint;
  - double-press: `ZOOM_DOUBLE` about the point, or back to fit;
  - wheel with `ctrlKey`: zoom about the pointer by `exp(-deltaY * WHEEL_ZOOM_RATE)`; without, a zoomed picture pans
    by `-deltaX, -deltaY`. The listener is non-passive (`preventDefault`).
  - A press that ends where it began (under 6 px) on the stage outside the picture's box closes.
- Keys: ← → move, Home End, + = zoom in, - zoom out, 0 fit, Escape close.

## Presentation

- Root: `fixed inset-0 flex flex-col bg-slate-950 text-white`, `animate-fade-in`; dark in both appearances
  (spec), so its classes carry no `dark:` pair.
- Top bar: `absolute inset-x-0 top-0 h-14` on `bg-gradient-to-b from-slate-950/80 to-transparent`; buttons
  `size-10` (`pointer-coarse:size-11`), `rounded-full`, `text-white/85 hover:bg-white/10`, focus
  `focus-visible:ring-2 focus-visible:ring-white/70`; the percentage `tabular-nums text-[12px]`.
- Arrows: `size-11 rounded-full bg-slate-900/60 ring-1 ring-white/15 backdrop-blur`, `left-3`/`right-3` (`sm:left-4`),
  vertically centred.
- Missing: the image glyph (24 px) over "This image can't be shown" (`text-[13px] text-white/70`).
- Icons: `lucideChevronLeft`, `lucideChevronRight`, `lucidePlus`, `lucideMinus`, `lucideDownload`,
  `lucideExternalLink`, `lucideImage`.

## Accessibility

- Root: `role="dialog"`, `aria-modal="true"`, `aria-label={image.name}`, `tabIndex={-1}`; `useFocusTrap(root, true,
'container')`, which hands focus back to the opener on unmount.
- The `<img>`: `alt={image.alt ?? image.name}`, `draggable={false}`.
- The place: `aria-live="polite"`, `sr-only` beside the visible "2 of 5" (which is `aria-hidden`).
- Buttons: "Previous Image", "Next Image", "Zoom In", "Zoom Out", "Fit to Screen" (the percentage), "Download",
  "Open in New Tab", "Close"; each with a tooltip on a fine pointer.

## Errors and edge cases

- A picture that `renews` whose `<img>` errors: its loader is called once more with `again` true and the picture shown
  from the new URL; an error after that is `missing`.
- A loader that throws is `missing`, as one answering null.
- A loader landing after a move or close: its URL is released at once, never shown.
- Download or Open in New Tab that rejects: nothing shown in the viewer (the host says why, as it does elsewhere).
- A list that shrinks while open (the host re-renders with fewer): the index clamps to the new last.

## Observability

- `console.warn('[image-viewer] image failed', key)` once per picture that ends `missing` (no URL in the line).
- A host tracks its own opening; the viewer emits no telemetry of its own (it names no app).

## Testing

- `zoom.test.ts`: fit (portrait, landscape, smaller than the stage), clamp, `zoomAbout` keeping the point,
  `clampPan` both ways, `stepScale`, `swipeOf` (move, close, flick, short press).
- `ImageViewer.test.tsx` (jsdom): opens on `start` with "2 of 3" and the dialog's name; next and previous by button
  and arrow keys, Home and End, no wrap; Escape closes it and a `Dialog` underneath stays open, then a second Escape
  closes the dialog; Close and a press outside the picture close; focus starts in the viewer and returns to the
  opener; the loader's spinner, fade and the can't-be-shown face; a URL released on move and close; Download and
  Open in New Tab drawn only when handed; `+`, `-`, `0` zoom and reset on a move; the lazy entry draws it.
- `use-viewer-gestures.test.tsx` (a measured 1000 x 600 room): fit, double-press, pan held inside the stage, pinch,
  Control-wheel and plain wheel, a short pull springing back.
- `viewer-parts.test.tsx`: the stage with a host's room, loading face and `onMissing`; an address asked for again once;
  a slider keeps the viewer's keys out of a field's rule; `useZoomView` starting at fit for another picture.
- `lazy-entry.test.ts`: the entry imports the lazy panel and the types alone, the viewer only through `import()`.

## Defaults ledger

- IMV1: a swipe down closes past 96 px or on a flick (DEFAULTS.md).
- IMV2: Back closes the viewer on a coarse pointer only, as a phone sheet's (DEFAULTS.md).
