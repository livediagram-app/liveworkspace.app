'use client';

// The editor chrome follows the active tab's theme (livediagram/docs/specs/011-theme/canvas-and-theme-dialog.md): the
// hook is @liveworkspace/workbench's, handed the accent stroke this editor's theme catalogue resolves.
import {
  themeAccentPair,
  useEditorAccentStroke,
} from '@liveworkspace/workbench/hooks/ui/useEditorAccent';
import { getTheme } from '@/lib/themes';

export function useEditorAccent(themeId: string | undefined): void {
  // Both halves, named: a stroke read in the viewer's appearance here would be memoised on the id alone and miss a
  // System appearance flipping under the open editor (Work Tracker 1942).
  const { light, dark } = themeAccentPair(themeId, (id, half) => getTheme(id, half).elementStroke);
  useEditorAccentStroke(light, dark);
}
