'use client';

import type { HTMLAttributes, ReactNode } from 'react';

export type ListGroup = { id: string; name: string };

/** Every group's list in one grid cell, so the cell is as tall as the longest and nothing moves as another is shown. The
 *  rest stay in the markup (their links are still there to read), unseen and out of reach. */
export function StackedLists<G extends ListGroup>({
  groups,
  shown,
  list,
  listProps,
  className = '',
}: {
  groups: readonly G[];
  shown: string;
  list: (group: G) => ReactNode;
  // Each list's own attributes (its role and name).
  listProps?: (group: G) => HTMLAttributes<HTMLDivElement>;
  className?: string;
}) {
  return (
    <div className={`grid ${className}`}>
      {groups.map((group) => (
        <div
          key={group.id}
          data-list-group={group.id}
          inert={group.id !== shown}
          {...listProps?.(group)}
          className={`col-start-1 row-start-1 min-w-0 ${group.id === shown ? '' : 'invisible'}`}
        >
          {list(group)}
        </div>
      ))}
    </div>
  );
}
