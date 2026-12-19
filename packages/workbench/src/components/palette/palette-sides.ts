'use client';

import {
  readLocalStorageValue,
  useLocalStorageValue,
  writeLocalStorageValue,
} from '../../hooks/ui/useLocalStorageValue';

// A palette category's sides, remembered on this device (docs/specs/008-canvas/canvas-and-palette.md "Icons category",
// "Shapes category"): which side a gallery with a side switch (Icons, Shapes) opens on, kept in this browser so it
// reopens on the side last used, in every mode and every palette. A convenience: a refused or cleared storage only
// means it opens on its first side (useLocalStorageValue reads and writes inside try/catch). One store per gallery,
// made once at module scope.

export type PaletteSides<S extends string> = {
  /** The storage key the side is kept under. */
  key: string;
  /** Whether a stored value names one of the sides. */
  isSide: (value: string | null) => value is S;
  /** The side last picked, the first side until then. Re-renders when any palette turns it. */
  useSide: () => S;
  /** The same, read once outside render (a cache keyed by side, a strip leaving). */
  readSide: () => S;
  /** Turns the gallery to a side, for every palette showing it. */
  setSide: (side: S) => void;
};

export function createPaletteSides<S extends string>(
  key: string,
  sides: readonly S[],
): PaletteSides<S> {
  const first = sides[0];
  if (first === undefined) throw new Error(`palette sides ${key} has no sides`);
  const isSide = (value: string | null): value is S => sides.includes(value as S);
  return {
    key,
    isSide,
    useSide: function useSide() {
      const stored = useLocalStorageValue(key);
      return isSide(stored) ? stored : first;
    },
    readSide: () => {
      const stored = readLocalStorageValue(key);
      return isSide(stored) ? stored : first;
    },
    setSide: (side) => writeLocalStorageValue(key, side),
  };
}
