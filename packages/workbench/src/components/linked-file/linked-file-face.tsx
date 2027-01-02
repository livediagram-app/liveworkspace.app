'use client';

// A linked file's parts as an editor mounts them (liveworkspace/docs/specs/004-index/linked-files.md): each its own chunk, so
// a board with no file on it loads none of this, and what an editor asks of them without drawing any.
import {
  linkedFileIn,
  linkedFileOf,
  type LinkedFile,
} from '@liveworkspace/element-model/linked-file';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { chooseLinkedFile, openLinkedFile } from './linked-file-desk';
import type { LinkedFileElementProps } from './LinkedFileElement';
import type { ComponentProps } from 'react';
import type { LinkedFileActions as Actions } from './LinkedFileActions';

// The loading block every picture has, while the face's own code comes.
function FaceLoading() {
  return (
    <div className="h-full w-full animate-pulse rounded-md bg-slate-200/60 motion-reduce:animate-none dark:bg-slate-700/50" />
  );
}

export const LinkedFileFace = lazyPanel<LinkedFileElementProps>(
  'LinkedFileElement',
  () => import('./LinkedFileElement').then((m) => m.LinkedFileElement),
  { fallback: FaceLoading },
);

export const LinkedFileActions = lazyPanel<ComponentProps<typeof Actions>>(
  'LinkedFileActions',
  () => import('./LinkedFileActions').then((m) => m.LinkedFileActions),
);

/** What a double-click on an element does when it shows a file: opens it, or, gone, offers another to whoever may choose
 *  one. False for any other element, whose own double-click goes on. */
export function pressLinkedFile(element: { id: string }, canChoose: boolean): boolean {
  const file = linkedFileIn(element);
  if (!file) return false;
  void import('./linked-file-reads').then(({ linkedFileReads }) => {
    const { status } = linkedFileReads.get(file.id);
    if (status === 'here') openLinkedFile(file.id);
    else if (status === 'gone' && canChoose) chooseLinkedFile(element.id);
  });
  return true;
}

// How long a dropped file waits to be looked up before it is placed with what the drag said alone.
const KNOW_MS = 1_000;

/** A dropped file with everything it says of itself now: what the element then keeps. */
export async function knownLinkedFile(file: LinkedFile): Promise<LinkedFile> {
  const late = new Promise<null>((resolve) => setTimeout(() => resolve(null), KNOW_MS));
  const read = await Promise.race([
    import('./linked-file-reads').then((m) => {
      const held = m.linkedFileReads.get(file.id);
      return held.status === 'here' ? held : m.linkedFileReads.read(file.id);
    }),
    late,
  ]).catch(() => null);
  if (read?.status !== 'here') return file;
  return linkedFileOf({ ...read.file, id: file.id, name: read.item.title }) ?? file;
}
