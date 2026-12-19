'use client';

import { useMemo } from 'react';
import { PhoneChoiceGrid } from '@liveworkspace/workbench/components/chrome/phone-apps/PhoneChoiceGrid';
import { EDITOR_MODES, editorModeLabel, type EditorMode } from '@livediagram/document';
import { EDITOR_MODE_ICONS } from '@livediagram/ui';
import { MODE_TINT } from './mode-menu-copy';

// The mode switch in the phone's Apps drawer (docs/specs/007-editor/editor-modes.md "The mode switch", and
// liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md "The app's section"): on a phone the top row no longer holds
// the mode chip, so the drawer leads with the three modes side by side, the current one marked. The shared
// PhoneChoiceGrid, which the palette's Selection mode under it draws too (Work Tracker 1989): one press switches, as a
// row of the mode menu does, and closes the drawer first so the new mode shows.
export function PhoneModePicker({
  mode,
  onChange,
}: {
  mode: EditorMode;
  onChange: (mode: EditorMode) => void;
}) {
  const choices = useMemo(
    () =>
      EDITOR_MODES.map((option) => {
        const Icon = EDITOR_MODE_ICONS[option];
        return {
          id: option,
          label: editorModeLabel(option),
          icon: <Icon size={14} aria-hidden />,
          tint: MODE_TINT[option],
        };
      }),
    [],
  );
  return (
    <PhoneChoiceGrid
      label="Editor mode"
      choices={choices}
      value={mode}
      onChoose={onChange}
      attrs={{ 'data-phone-mode-picker': '' }}
    />
  );
}
