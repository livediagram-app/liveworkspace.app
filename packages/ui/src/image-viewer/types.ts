// The image viewer's contract (liveworkspace/docs/specs/006-media/image-viewer.md "The contract"): what a host hands
// it. It names no app, so liveplanner's card and the Explorer's file viewer (Work Tracker 1709) open it the same way.

import type { ReactNode } from 'react';

/** A picture's URL, or a loader answering one (null: it can't be shown). The loader's signal aborts when the viewer
 *  moves away from the picture or closes before it lands; `again` is true when the address it gave stopped working
 *  (only for a picture that `renews`). */
export type ViewerImageSource =
  string | ((signal: AbortSignal, again?: boolean) => Promise<string | null>);

export type ViewerImage = {
  /** Stable and unique in the list (the picture's id). */
  key: string;
  /** What it is called: the top bar's title and the dialog's name ("Screenshot", "mock-v2.png"). */
  name: string;
  /** Its alt text; the name when absent. */
  alt?: string;
  src: ViewerImageSource;
  /** Its loader's address runs out: one that won't load is asked for once more before the picture can't be shown. */
  renews?: boolean;
  /** Given back each URL the loader answered, once the viewer has done with it. */
  release?: (url: string) => void;
  /** Saves the original. Absent: no Download. A host whose share forbids saving leaves it out. */
  download?: () => void | Promise<unknown>;
  /** Opens the original in a new browser tab. Absent: no Open in New Tab. */
  openInNewTab?: () => void | Promise<unknown>;
};

export type ImageViewerProps = {
  /** The pictures, in order. */
  images: readonly ViewerImage[];
  /** The index shown first (clamped into the list). */
  start: number;
  /** Called once, by any way of closing. */
  onClose: () => void;
  /** Told the index each time the picture shown changes. */
  onIndexChange?: (index: number) => void;
  /** Its Help: the host app's help link in its `header` look, which the bar's dark Help and close pill holds. */
  help?: ReactNode;
};
