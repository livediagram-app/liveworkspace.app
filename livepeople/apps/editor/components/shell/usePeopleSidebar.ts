'use client';

// Whether the people sidebar stands open or as portraits, and how much of the window it takes.
import { useMediaQuery } from '@liveworkspace/ui';
import {
  useLocalStorageValue,
  writeLocalStorageValue,
} from '@liveworkspace/workbench/hooks/ui/useLocalStorageValue';
import { useSidebarWidth } from '@liveworkspace/workbench/hooks/ui/useSidebarWidth';

const KEY = 'livepeople:v1:people-sidebar';
const WIDTH = 248;
const RAIL = 64;

export const foldPeople = (fold: boolean) => writeLocalStorageValue(KEY, fold ? 'rail' : 'open');

export function usePeopleSidebar() {
  const roomy = useMediaQuery('(min-width: 1280px)');
  const chosen = useLocalStorageValue(KEY);
  const sized = useSidebarWidth('livepeople:v1:people-sidebar-width', WIDTH);
  const open = roomy && chosen !== 'rail';
  return { roomy, open, sized, width: open ? sized.width : RAIL };
}
export type PeopleSidebarShown = ReturnType<typeof usePeopleSidebar>;
