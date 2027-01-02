# The image viewer

One full-screen viewer for pictures, shared by every app (`@liveworkspace/ui/image-viewer`). It opens a picture over
whatever is on the screen, a card's panel included, and closing it leaves that exactly as it was. liveplanner opens
it from any picture on an open card (liveplanner/docs/specs/026-plan/plan-board.md "Viewing a card's pictures"). The
Explorer's [file viewer](./file-viewer.md) shows an image file with the same stage, zoom and gestures, built from this
viewer's parts ("The parts").

## What it shows

- **The stage**: the whole screen, an opaque dark ground (slate 950, so nothing behind it shows through) in both light and dark appearance, as every
  photo viewer is: a picture is judged against a neutral dark surround, and the chrome over it stays legible on any
  picture. The picture is **fit to the screen** (never drawn larger than its own pixels), centred, with room kept
  for the top bar.
- **The top bar**, over the stage's top edge on a soft dark fade: the picture's **name** (one line, cut with an
  ellipsis) and, when the viewer holds more than one picture, its place ("2 of 5"); then, on the right, **Zoom Out**,
  the zoom as a percentage of the fitted size (pressing it goes back to fit), **Zoom In**, **Download**, **Open in New
  Tab**, then **Help** and **Close** in one pill, the dark tone of the Help and close pill
  ([close-button.md](../022-interface-design/close-button.md#help-and-the-close-one-well) "Help and the close, one
  well"), its Help the host's article on its pictures. A phone keeps the name, the place, Download, Open in New Tab,
  Help and Close: it zooms with its fingers.
- **Previous** and **Next**: round buttons at the stage's left and right edges, over the picture, shown when the
  viewer holds more than one picture. The first picture has no Previous and the last no Next: the list does not wrap.
- **While a picture loads**: a spinner at the stage's centre; once it has loaded it fades in (200 ms, none with
  reduced motion). A picture that can't be shown (it failed to load, or its loader answered none) shows a picture
  glyph and "This image can't be shown" in its place; its neighbours still work, and Download and Open in New Tab
  stay (the original may still be readable where the display copy was not).

## Moving through the pictures

- **Previous and next** walk the pictures in the order the host gives them: the buttons, **←** and **→**, **Home**
  and **End** for the first and last, and, on a touch screen, a **swipe** left or right across the stage when the
  picture is not zoomed. Each move announces the new picture's name and place to screen readers.
- Moving to another picture resets the zoom to fit.
- The pictures either side of the one shown are loaded ahead, so a move shows the next one at once.

## Zoom and pan

- **Fit** is 100%. Zoom runs from 100% to 800% of the fitted size.
- **Zoom In** and **Zoom Out** (and **+** / **=** and **-** on the keyboard) step by half again (×1.5) about the
  stage's centre; **0** goes back to fit.
- **Double-click** (or double-tap) zooms to 250% about the point pressed, and back to fit when zoomed.
- **Pinch** (two fingers, or a trackpad pinch, which arrives as a wheel with Control held) zooms about the point
  between the fingers. A plain wheel or two-finger scroll pans a zoomed picture and does nothing to a fitted one.
- **Pan**: a zoomed picture is dragged with one finger or the mouse. It is held so its edges never come inside the
  stage's edges on a side where it is larger than the stage, and stays centred on a side where it is smaller.

## Closing

- **Close**, **Escape**, a press on the stage outside the picture, and, on a touch screen, a **swipe down** on an
  unzoomed picture (the picture follows the finger and the ground fades; past 96 px, or a quick flick, it closes,
  else it springs back) close the viewer, and only the viewer. On a touch screen the browser's **Back** closes it
  too (the shared rule of each editor's docs/specs/007-editor/editor-app.md "Back closes a sheet that holds work").
- **Escape closes the top layer alone.** The viewer is a modal drawn over any dialog beneath it (its panel is the
  last in the page), so a dialog under it hears its Escape and ignores it; a second Escape then reaches the dialog.
  A press inside the viewer never reaches the panel behind it.
- Whatever opened it stays as it was: the viewer is drawn over it, never in place of it, so a card's tab, scroll
  and unsaved typing are kept.

## Actions and access

- **Download** saves the original picture under its name; **Open in New Tab** opens the original in a new browser
  tab. Each is offered only when the host hands the viewer that action: the host decides from the picture's share
  (what the person may read), and fetches the original through the same checked route it shows the picture by, never
  a raw storage address. A picture someone may see they may save, as before; a host whose share forbids it hands no
  action and the button is not drawn.

## Accessibility

- The viewer is a modal dialog (`role="dialog"`, `aria-modal`) named by the picture's name; its picture keeps the
  alt text the host gives (the name when it gives none).
- Focus moves into the viewer as it opens (the viewer itself, so no tooltip pops) and is kept there (Tab cycles its
  controls); closing hands it back to the control that opened it, or the modal underneath when that control has
  gone.
- Every control is a labelled button at least 44 px on a touch screen; the place ("2 of 5") is a live region.
- Reduced motion: no fade, no spring; a swipe down closes without following the finger.

## Cost

- **Nothing on first load.** The package's `image-viewer` entry is a lazy panel: its code is its own chunk, fetched
  the first time a picture is pressed (or ahead, when a pointer comes over one).
- The viewer asks for a picture only while it is shown or next to the one shown, and gives every address it was
  handed back to the host when it has done with it.

## The contract

A host hands the viewer a list of pictures, which one to show first, and how to close:

| Prop            | Meaning                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `images`        | The pictures, in order (below).                                                                        |
| `start`         | The index shown first (clamped into the list).                                                         |
| `onClose`       | Called once, by any way of closing.                                                                    |
| `help`          | The host app's help link in its `header` look, its article on these pictures; the bar's pill holds it. |
| `onIndexChange` | Optional: told the index each time the picture shown changes (telemetry, keeping a list in step).      |

Each picture:

| Field          | Meaning                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------- |
| `key`          | Stable and unique in the list (the picture's id).                                                              |
| `name`         | What it is called: the top bar's title and the dialog's name ("Screenshot", "mock-v2.png").                    |
| `alt`          | The picture's alt text; the name when absent.                                                                  |
| `src`          | A URL, or a loader answering one (null: it can't be shown). The loader is told an AbortSignal for a move away. |
| `renews`       | Optional: its loader's address runs out, so one that won't load is asked for once more (`again`) first.        |
| `release`      | Optional: given back each URL a loader answered, once the viewer has done with it.                             |
| `download`     | Optional: saves the original. Absent: no Download.                                                             |
| `openInNewTab` | Optional: opens the original in a new tab. Absent: no Open in New Tab.                                         |

The viewer keeps no state of its own between openings, holds no app's names, and needs no provider: an app mounts
it while it is open and drops it when `onClose` runs.

## The parts

`@liveworkspace/ui/viewer-parts` holds what the viewer is made of, for a viewer with bars of its own (the file viewer):
the modal (over everything, its focus, its Escape, its keys), the stage (one picture, its zoom, pan, pinch, swipes and
fade), the zoom's state, and the Previous and Next buttons. A rule of this page about any of them holds in both viewers.
A host of the stage says where the picture's room is, and may draw its own loading and can't-be-shown faces.
