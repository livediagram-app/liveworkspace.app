'use client';

// RailList's phone form: a bar of tabs over the chosen group's list, whatever stands above them (`head`), and Up and Down
// from one line of controls to the next, the bar counting as one.

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { arrowControl, isPlainKey, moveInRows, rowsIn } from './rows';
import { StackedLists, type ListGroup } from './StackedLists';
import { TabBar, tabId, tabPanelId } from './TabBar';

export function TabbedLists<G extends ListGroup>({
  groups,
  shown,
  onShow,
  label,
  idBase,
  inMenu = false,
  head,
  list,
  barClassName = '',
}: {
  groups: readonly G[];
  shown: string;
  onShow: (id: string) => void;
  label: string;
  idBase: string;
  inMenu?: boolean;
  head?: ReactNode;
  list: (group: G) => ReactNode;
  barClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onKeyDownCapture = (e: KeyboardEvent) => {
    const from = arrowControl(e.target);
    const to = from && isPlainKey(e) ? moveInRows(rowsIn(ref.current), from, e.key) : null;
    if (!to) return;
    e.preventDefault();
    to.focus({ preventScroll: true });
    to.scrollIntoView?.({ block: 'nearest' });
  };
  return (
    <div ref={ref} onKeyDownCapture={onKeyDownCapture}>
      {head}
      <TabBar
        tabs={groups}
        value={shown}
        onChange={onShow}
        label={label}
        idBase={idBase}
        inMenu={inMenu}
        className={barClassName}
      />
      <StackedLists
        groups={groups}
        shown={shown}
        list={list}
        listProps={({ id, name }) =>
          inMenu
            ? { role: 'group', 'aria-label': name }
            : {
                role: 'tabpanel',
                id: tabPanelId(idBase, id),
                'aria-labelledby': tabId(idBase, id),
              }
        }
      />
    </div>
  );
}
