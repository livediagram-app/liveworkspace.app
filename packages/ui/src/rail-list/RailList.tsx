'use client';

// A rail of groups with the chosen one's list beside it, and an optional foot under both: the app switcher's card
// (liveworkspace/docs/specs/010-site/site-switcher.md "The card") and the Explorer's Which Apps
// (liveworkspace/docs/specs/004-index/one-explorer.md "Which Apps, by category"). What a row and a list hold is the
// host's; which group shows, how the pointer and the focus choose it, and the arrow keys are here.

import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { arrowControl, controlIn, isPlainKey, moveInRows, rowsIn } from './rows';
import { StackedLists, type ListGroup } from './StackedLists';

/** How long a mouse rests on a rail row before its group shows, so one on its way to the list can cross another row. */
export const RAIL_HOVER_MS = 120;

export function RailList<G extends ListGroup>({
  groups,
  shown,
  onShow,
  railLabel,
  head,
  row,
  list,
  foot,
  className = '',
  railClassName = '',
  listClassName = '',
}: {
  groups: readonly G[];
  // The id of the group whose list shows.
  shown: string;
  onShow: (id: string) => void;
  railLabel: string;
  // Above the groups in the rail (Which Apps' All Apps).
  head?: ReactNode;
  row: (group: G, isShown: boolean) => ReactNode;
  list: (group: G) => ReactNode;
  foot?: ReactNode;
  className?: string;
  railClassName?: string;
  listClassName?: string;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const beside = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLDivElement>(null);
  // The column the foot was reached from, so Up goes back to it.
  const cameFrom = useRef(rail);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const settle = () => clearTimeout(timer.current);
  useEffect(() => settle, []);
  const show = (id: string) => {
    settle();
    if (id !== shown) onShow(id);
  };
  const onRest = (e: PointerEvent, id: string) => {
    settle();
    if (e.pointerType !== 'touch') timer.current = setTimeout(() => show(id), RAIL_HOVER_MS);
  };

  const targetOf = (from: HTMLElement, key: string): HTMLElement | null => {
    const foots = rowsIn(under.current);
    if (under.current?.contains(from)) {
      if (key === 'ArrowUp') return controlIn(rowsIn(cameFrom.current.current).at(-1));
      if (key === 'ArrowDown') return controlIn(rowsIn(rail.current)[0]);
      return key === 'ArrowLeft'
        ? controlIn(
            rail.current?.querySelector<HTMLElement>(`[data-rail-group="${shown}"]`) ?? undefined,
          )
        : null;
    }
    const column = rail.current?.contains(from) ? rail : beside;
    const rows = rowsIn(column.current);
    if (key === 'Home') return controlIn(rows[0], from.dataset['arrow']);
    if (key === 'End') return controlIn(rows.at(-1), from.dataset['arrow']);
    if (column === rail && key === 'ArrowRight') {
      // A row's own group, whichever the pointer is showing.
      const own = from.closest<HTMLElement>('[data-rail-group]')?.dataset['railGroup'];
      if (own) flushSync(() => show(own));
      return controlIn(rowsIn(beside.current)[0]);
    }
    if (column === beside && key === 'ArrowLeft')
      return controlIn(
        rail.current?.querySelector<HTMLElement>(`[data-rail-group="${shown}"]`) ?? undefined,
        'name',
      );
    cameFrom.current = column;
    return moveInRows([...rows, ...foots], from, key);
  };
  // On the way down, so a menu around it (useMenu, whose arrows walk every item in one line) leaves these keys alone.
  const onKeyDownCapture = (e: KeyboardEvent) => {
    const from = arrowControl(e.target);
    if (!from || !isPlainKey(e)) return;
    const to = targetOf(from, e.key);
    if (!to) return;
    e.preventDefault();
    to.focus({ preventScroll: true });
    to.scrollIntoView?.({ block: 'nearest' });
  };

  return (
    <div onKeyDownCapture={onKeyDownCapture}>
      <div className={`grid ${className}`}>
        <div ref={rail} role="group" aria-label={railLabel} className={`min-w-0 ${railClassName}`}>
          {head}
          {groups.map((group) => (
            <div
              key={group.id}
              data-rail-group={group.id}
              data-arrow-row=""
              onPointerEnter={(e) => onRest(e, group.id)}
              onPointerLeave={settle}
              onFocus={() => show(group.id)}
              onClick={() => show(group.id)}
            >
              {row(group, group.id === shown)}
            </div>
          ))}
        </div>
        <div ref={beside} className={`min-w-0 ${listClassName}`}>
          <StackedLists
            groups={groups}
            shown={shown}
            list={list}
            listProps={(group) => ({ role: 'group', 'aria-label': group.name })}
          />
        </div>
      </div>
      {foot ? <div ref={under}>{foot}</div> : null}
    </div>
  );
}
