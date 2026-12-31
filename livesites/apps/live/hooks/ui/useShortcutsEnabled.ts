'use client';

import { useShortcutsEnabled as useSharedShortcutsEnabled } from '@liveworkspace/workbench/hooks/ui/useShortcutsEnabled';

// The per-device shortcuts switch (docs/specs/007-editor/live-app.md), under this editor's key.
export const useShortcutsEnabled = () =>
  useSharedShortcutsEnabled('livesites:v2:shortcuts-enabled');
