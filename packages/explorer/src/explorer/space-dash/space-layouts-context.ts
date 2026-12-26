// The host's side of the space dashboards' layouts (one-explorer.md "One set of widgets"), apart from the hook so the
// Explorer's shell, in its first load, carries no layout code (site.md "Performance and limits").

import { createContext } from 'react';
import type { SpaceLayouts } from '@liveworkspace/settings/space-layouts';
import type { SpaceColumns } from './space-layout';

/** The host's side: the account's layouts (null while unread) and a write of one space's (null: Reset). */
export type SpaceLayoutsHost = {
  layouts: SpaceLayouts | null;
  /** Answers whether it was kept. */
  save: (space: string, columns: SpaceColumns | null) => Promise<boolean>;
};

export const SpaceLayoutsContext = createContext<SpaceLayoutsHost | null>(null);
