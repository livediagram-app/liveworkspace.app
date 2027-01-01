// Placing a file and replacing one (liveworkspace/docs/specs/004-index/linked-files.md "Placing one", "Selected"), for every
// editor the file can go in: each hands in how it adds an element and how big a file lands where. A file is looked up
// before it is placed, so what is left of it is known if it ever goes; everything of the editor's is read once that is
// done, so an edit made meanwhile is never undone by it. One undo step each.
import { useCallback, useMemo } from 'react';
import {
  replaceLinkedFile as replaced,
  withLinkedFile,
  type LinkedFile,
} from '@liveworkspace/element-model/linked-file';
import { workbench } from '../../bindings';
import { useLatest } from '../../hooks/ui/useLatest';
import { knownLinkedFile } from './linked-file-face';

type Point = { x: number; y: number };
type Size = { width: number; height: number };
export type LinkedFileSizeAt = (file: LinkedFile, at: Point) => Size;

// An image element, as much of one as this writes.
type Picture = {
  type: 'image';
  width: number;
  height: number;
  imageId: string | null;
  locked?: boolean;
  linkedFile?: LinkedFile;
};

export type LinkedFilePlacing = {
  /** Puts a file on the canvas, its middle at `at`, or where the editor places things. Absent where nothing can be. */
  placeLinkedFile: ((file: LinkedFile, at?: Point) => void) | undefined;
  /** Shows another file in an element, in place of what it showed. */
  replaceLinkedFile: (elementId: string, file: LinkedFile) => void;
  /** The size a file lands at; absent with `placeLinkedFile`. */
  linkedFileSizeAt: LinkedFileSizeAt | undefined;
};

export function useLinkedFilePlacing<E extends Picture>(deps: {
  // Whether nothing can be added now.
  blocked: boolean;
  // Where one chosen rather than dropped goes: the middle of the view, or an article's caret.
  spot: () => Point;
  sizeAt: LinkedFileSizeAt;
  // An empty image element of the editor's.
  make: (x: number, y: number) => E;
  // The editor's own add, which centres what it is given on the point, selects it and makes one undo step.
  add: (x: number, y: number, make: (x: number, y: number) => E) => void;
  // A change to one image element, as a picture swap is made (a lock holds its place, not its picture).
  change: (elementId: string, map: (el: E) => E) => void;
}): LinkedFilePlacing {
  const latest = useLatest(deps);
  const placeLinkedFile = useCallback(
    (file: LinkedFile, at?: Point) => {
      void knownLinkedFile(file).then((known) => {
        const { blocked, spot, sizeAt, make, add } = latest.current;
        if (blocked) return;
        const point = at ?? spot();
        add(point.x, point.y, (x, y) => withLinkedFile(make(x, y), known, sizeAt(known, point)));
        workbench.track('Element', 'Added', 'LinkedFile');
      });
    },
    [latest],
  );
  const replaceLinkedFile = useCallback(
    (elementId: string, file: LinkedFile) => {
      latest.current.change(elementId, (el) =>
        el.locked ? withLinkedFile(el, file) : replaced(el, file),
      );
      workbench.track('Element', 'Changed', 'LinkedFile');
    },
    [latest],
  );
  const linkedFileSizeAt = useCallback<LinkedFileSizeAt>(
    (file, at) => latest.current.sizeAt(file, at),
    [latest],
  );
  const { blocked } = deps;
  return useMemo(
    () => ({
      placeLinkedFile: blocked ? undefined : placeLinkedFile,
      replaceLinkedFile,
      linkedFileSizeAt: blocked ? undefined : linkedFileSizeAt,
    }),
    [blocked, placeLinkedFile, replaceLinkedFile, linkedFileSizeAt],
  );
}
