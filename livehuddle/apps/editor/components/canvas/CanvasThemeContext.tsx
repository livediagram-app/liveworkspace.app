'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { ThemeDefinition } from '@livehuddle/document';

// The active tab's theme, for the few element faces that dress themselves in it with no colour
// stored on the element: the empty image placeholder (docs/specs/009-elements/images.md
// "Placeholder rendering"). Null outside the editor canvas (a preview tile, a test): those draw
// the neutral look. The canvas's surface is the shared one
// (@liveworkspace/workbench/components/canvas/CanvasSurfaceContext); this context stays here because
// livehuddle's themes hold a floor (`carpet`) the shared theme type does not.
const CanvasThemeContext = createContext<ThemeDefinition | null>(null);

export function CanvasThemeProvider({
  theme,
  children,
}: {
  theme: ThemeDefinition | null;
  children: ReactNode;
}) {
  return <CanvasThemeContext.Provider value={theme}>{children}</CanvasThemeContext.Provider>;
}

export function useCanvasTheme(): ThemeDefinition | null {
  return useContext(CanvasThemeContext);
}
