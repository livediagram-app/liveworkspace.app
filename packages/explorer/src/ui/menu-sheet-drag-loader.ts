// Fetches the New menu sheet's drag (MenuSheetDrag.tsx). Never rejects: a chunk that fails answers null, and the next
// opening asks again.

import type { ComponentType } from 'react';
import type { MenuSheetDragProps } from './MenuSheetDrag';

export const loadMenuSheetDrag = (): Promise<ComponentType<MenuSheetDragProps> | null> =>
  import('./MenuSheetDrag').then(
    (m) => m.MenuSheetDrag,
    () => null,
  );
