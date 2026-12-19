import {
  EDITOR_MODES,
  editorModeDescription,
  editorModeLabel,
  nextEditorMode,
  type EditorMode,
} from '@livediagram/document';
import { EDITOR_MODE_ICONS } from '@livediagram/ui';
import type { SwitchOption } from '@liveworkspace/workbench/components/primitives/SwitchMenu';
import { SwitchMenuChip } from '@liveworkspace/workbench/components/primitives/SwitchMenuChip';
import { EDITOR_MODE_KEYSHORTCUT, type EditorModeSwitchProps } from './editor-mode-copy';
import { MODE_TINT } from './mode-menu-copy';
import { ModePreview } from './ModePreview';

// The mode switch (docs/specs/007-editor/editor-modes.md "The mode switch"): the shared switch chip (workbench's
// SwitchMenuChip) over the editor's modes, showing the current mode's glyph, its name and a chevron, that opens the
// switch menu DOWNWARD, hanging from the chip's left edge: a list of the modes and a preview of one (ModePreview). The
// palette's Icons category picks its side with the same chip (Work Tracker 1980).
//
// Two forms: `compact`, the top chrome's chip beside the menu button (EditorModeSwitch), named "Editor mode", its
// label dropped where `iconOnly` (a phone); else a start panel's full-width rail row, named "Tab mode", so the two
// never share a name while both show.

// Every mode as a row of the switch menu, built once.
const MODE_OPTIONS: readonly SwitchOption<EditorMode>[] = EDITOR_MODES.map((mode) => ({
  id: mode,
  label: editorModeLabel(mode),
  description: editorModeDescription(mode),
  Icon: EDITOR_MODE_ICONS[mode],
  tint: MODE_TINT[mode],
}));

export function ModeMenuChip({
  mode,
  onChange,
  compact = false,
  iconOnly = false,
  named = false,
}: EditorModeSwitchProps & { compact?: boolean; iconOnly?: boolean; named?: boolean }) {
  const keyLeadsTo = nextEditorMode(mode, 1, EDITOR_MODES);
  return (
    <SwitchMenuChip
      value={mode}
      options={MODE_OPTIONS}
      onChange={onChange}
      // The rail's is named for the tab it sets; the top chrome's for the editor.
      name={`${compact ? 'Editor' : 'Tab'} mode: ${editorModeLabel(mode)}`}
      menuLabel="Editor mode"
      compact={compact}
      iconOnly={iconOnly}
      named={named}
      keyShortcut={EDITOR_MODE_KEYSHORTCUT}
      renderPreview={(shown) => <ModePreview mode={shown} keyLeads={shown === keyLeadsTo} />}
      menuTourId="editor-mode-menu"
    />
  );
}
