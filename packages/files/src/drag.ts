// A file dragged out of an app's Explorer panel, or the site's Explorer, onto an app's canvas or page
// (liveworkspace/docs/specs/004-index/one-explorer.md "Dragging a file into an app").
//
// The Explorer's drag is the browser's own (HTML5): no callback prop, the editor just handles `dragover` and `drop` on
// its canvas. While the drag is over it only the types can be read, so `hasFileDrag` is what `dragover` asks; what is
// being dragged is read at the drop, with `readFileDrag`. The drag allows `copyMove`: set `dropEffect = 'copy'` on
// `dragover` and call `preventDefault()` on both, or the browser refuses the drop. The same drag also carries the
// Explorer's own `application/x-liveworkspace-item`, for its folders and Trash; an editor ignores it.

import { isFileGroup, type FileGroup } from './kinds';

export const FILE_DRAG_MIME = 'application/x-liveworkspace-file';

/** What a dragged file says of itself: enough to place it before it is read. */
export type FileDrag = {
  id: string;
  name: string;
  group: FileGroup;
  /** An image's or a video's own size. */
  width?: number;
  height?: number;
};

// The browser's DataTransfer, as much as is used of it: this package is read in Workers too, which have none.
type Transfer = {
  readonly types: readonly string[];
  getData(type: string): string;
  setData(type: string, data: string): void;
};

/** Whether a drag over a target is a file of the Explorer's: all that can be known before the drop. */
export const hasFileDrag = (transfer: Pick<Transfer, 'types'> | null): boolean =>
  transfer !== null && Array.from(transfer.types).includes(FILE_DRAG_MIME);

export function writeFileDrag(transfer: Transfer, file: FileDrag): void {
  const { id, name, group, width, height } = file;
  transfer.setData(FILE_DRAG_MIME, JSON.stringify({ id, name, group, width, height }));
}

const side = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;

/** The file a drop carried, or null when it carried none, or nothing of ours. */
export function readFileDrag(transfer: Transfer | null): FileDrag | null {
  if (!transfer || !hasFileDrag(transfer)) return null;
  try {
    const read = JSON.parse(transfer.getData(FILE_DRAG_MIME)) as Partial<FileDrag> | null;
    if (!read || typeof read.id !== 'string' || !read.id || typeof read.name !== 'string')
      return null;
    const width = side(read.width);
    const height = side(read.height);
    return {
      id: read.id,
      name: read.name,
      group: isFileGroup(read.group) ? read.group : 'other',
      ...(width && height ? { width, height } : {}),
    };
  } catch {
    return null;
  }
}
