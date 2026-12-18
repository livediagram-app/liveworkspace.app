// @vitest-environment jsdom

// The Theme Palette every colour menu offers (useColourPalette, useThemeColours) is the active theme's colours in
// the PAINTED appearance. With the setting on System, an OS that flips at sunset repaints the page through the
// Appearance store, and the palette has to follow it with no reload (Work Tracker 1942): a palette resolved in
// the old half kept the light theme's swatches in a dark page.
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAppearanceSetting, resetAppearanceForTests } from '@livediagram/ui';
import { EditorContext } from '@/app/document/[id]/EditorContext';
import { useThemeColours } from '@/components/colour/useThemeColours';
import { getTheme, themePresetColors } from '@/lib/themes';
import { useColourPalette } from './useColourPalette';

let dark = false;
const listeners = new Set<() => void>();

beforeEach(() => {
  dark = false;
  listeners.clear();
  window.localStorage.clear();
  window.matchMedia = vi.fn((query: string) => ({
    media: query,
    get matches() {
      return dark;
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  })) as unknown as typeof window.matchMedia;
  resetAppearanceForTests();
});

afterEach(() => {
  resetAppearanceForTests();
  document.documentElement.classList.remove('dark');
});

/** The OS turns dark (or light): the media query flips and says so. */
const osFlips = (next: boolean) =>
  act(() => {
    dark = next;
    listeners.forEach((l) => l());
  });

const wrapper = ({ children }: { children: ReactNode }) => (
  <EditorContext.Provider value={{ tabs: [], activeTab: { theme: 'forest' } } as never}>
    {children}
  </EditorContext.Provider>
);

const half = (appearance: 'light' | 'dark') => themePresetColors(getTheme('forest', appearance));

describe('the Theme Palette under a System appearance', () => {
  it('the two halves differ, so the test can tell them apart', () => {
    expect(half('dark')).not.toEqual(half('light'));
  });

  it('follows an OS flip both ways, repeatedly, with no reload', () => {
    const palette = renderHook(() => useColourPalette(), { wrapper });
    const options = renderHook(() => useThemeColours(), { wrapper });
    expect(getAppearanceSetting()).toBe('system');
    expect(palette.result.current.swatches.presets).toEqual(half('light'));
    for (let i = 0; i < 2; i++) {
      osFlips(true);
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(getAppearanceSetting()).toBe('system');
      expect(palette.result.current.swatches.presets).toEqual(half('dark'));
      expect(options.result.current.map((o) => o.colour.toLowerCase())).toContain(
        half('dark')[0]!.toLowerCase(),
      );
      osFlips(false);
      expect(palette.result.current.swatches.presets).toEqual(half('light'));
    }
  });
});
