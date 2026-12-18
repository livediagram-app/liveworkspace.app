'use client';

import type { IconMode } from '@liveworkspace/model-core/icon-mode';
import {
  readLocalStorageValue,
  useLocalStorageValue,
  writeLocalStorageValue,
} from '../../hooks/ui/useLocalStorageValue';

// How the Icons panel drops a new glyph (livediagram/docs/specs/004-interface-design/iconography.md "Acts as a
// shape"): as an icon, or acting as a shape. Remembered per person in this browser, read and written inside try/catch
// (useLocalStorageValue), so a refused or cleared storage only means icons drop as icons.
export const ICON_DROP_MODE_KEY = 'palette:icon-drop-mode';

const modeOf = (stored: string | null): IconMode => (stored === 'shape' ? 'shape' : 'icon');

/** The drop mode, for the panel's switch: re-renders when it changes anywhere. */
export function useIconDropMode(): IconMode {
  return modeOf(useLocalStorageValue(ICON_DROP_MODE_KEY));
}

/** The drop mode, read where an icon is created. */
export function readIconDropMode(): IconMode {
  return modeOf(readLocalStorageValue(ICON_DROP_MODE_KEY));
}

/** Sets how new icons drop, for every palette showing the switch. */
export function setIconDropMode(mode: IconMode): void {
  writeLocalStorageValue(ICON_DROP_MODE_KEY, mode);
}
