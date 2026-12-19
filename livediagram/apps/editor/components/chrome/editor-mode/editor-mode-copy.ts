import type { EditorMode } from '@livediagram/document';

// What the editor's mode controls show for each editor mode beyond the words, which come from the
// document's one mode catalogue (editorModeLabel / editorModeDescription), and the shortcut that
// moves to the next mode (docs/specs/007-editor/editor-modes.md "The mode switch").

// Shift+D, as `aria-keyshortcuts` spells it and as the interface shows it.
export const EDITOR_MODE_KEYSHORTCUT = 'Shift+D';
export const EDITOR_MODE_KEY_LABEL = '⇧D';

// What both forms of the switch receive from their host.
export type EditorModeSwitchProps = {
  mode: EditorMode;
  onChange: (mode: EditorMode) => void;
};

// The keyboard focus ring on the switch's light chrome surfaces: the shared switch's (workbench's SwitchMenu), brand-600
// on light chrome and brand-400 on dark (WCAG 1.4.11).
export { SWITCH_FOCUS as MODE_SWITCH_FOCUS } from '@liveworkspace/workbench/components/primitives/SwitchMenu';
