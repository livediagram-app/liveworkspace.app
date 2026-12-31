'use client';

import { createThemeSwatch } from '@liveworkspace/workbench/components/primitives/ThemeSwatch';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { tabBackgroundStyle } from '@/lib/canvas-backgrounds';

// The preview inside a theme card, shared by the editors, over this one's Appearance and canvas backdrop.
export const ThemeSwatch = createThemeSwatch({ useAppearance, tabBackgroundStyle });
