'use client';

import { useShortcutsEnabled as useSharedShortcutsEnabled } from '@liveworkspace/workbench/hooks/ui/useShortcutsEnabled';

// The per-device shortcuts switch (docs/specs/007-editor/editor-app.md), under this editor's key.
export const useShortcutsEnabled = () =>
  useSharedShortcutsEnabled('liveknowledge:v2:shortcuts-enabled');
