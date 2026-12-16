// How a Home panel's heading is drawn (home/DashPanel.tsx): Home's own (`home`), or as the space dashboards' cards head
// theirs (`card`, space-dash/DashCard.tsx). The editors' panel asks for `card`, so every widget there has one title row
// (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a mini dashboard", Work Tracker 1868). Its own
// module, so the panel's frame provides it without loading DashPanel.

import { createContext } from 'react';

export type DashHeadingLook = 'home' | 'card';
export const DashHeadingLook = createContext<DashHeadingLook>('home');
