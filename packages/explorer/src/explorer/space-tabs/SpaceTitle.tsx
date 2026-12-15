'use client';

// A space's name at the top of its page (one-explorer.md "A team's page", "A space's tabs"): the page's heading on the
// space's own page; inside one of its folders, where the folder's name is the heading, a button that opens the space
// (one-explorer.md "A folder keeps its space's head", Work Tracker 1836), drawn the same so nothing moves.

import type { ReactNode } from 'react';
import { FOCUS_RING } from '../../ui/classes';

const NAME =
  'm-0 min-w-0 truncate text-2xl font-semibold tracking-tight text-slate-900 max-sm:text-xl dark:text-slate-100';

export function SpaceTitle({
  name,
  onOpen,
}: {
  name: string;
  /** Opens the space: given inside a folder, where the name is no heading. */
  onOpen: (() => void) | null;
}): ReactNode {
  if (!onOpen)
    return (
      <h1 className={NAME}>
        <bdi>{name}</bdi>
      </h1>
    );
  return (
    <p className={NAME} data-space-title="">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${name}`}
        className={`max-w-full cursor-pointer truncate rounded-md align-bottom decoration-slate-300 decoration-2 underline-offset-4 transition-colors hover:underline dark:decoration-slate-600 ${FOCUS_RING}`}
      >
        <bdi>{name}</bdi>
      </button>
    </p>
  );
}

/** A space's badge as a press target beside its name in a folder: the mouse's alone, out of the keyboard's way and
 *  unnamed, since the name beside it is the same control for the keyboard and a screen reader. */
export function OpenSpaceMark({ onOpen, children }: { onOpen: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      onClick={onOpen}
      data-space-open=""
      className="shrink-0 cursor-pointer rounded-2xl transition-opacity hover:opacity-90"
    >
      {children}
    </button>
  );
}
