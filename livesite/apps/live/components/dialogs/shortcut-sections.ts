// The shortcut catalogue the Settings Keyboard category lists (docs/specs/007-editor/live-app.md).
//
// Data only, in its own module so `shortcut-sections.test.ts` can read the
// real rows without importing the settings component: the tests run in the node
// environment, and pulling in React components would drag React and DOM helpers along
// for a list of strings.
//
// The list is the reference users are told to trust ("every binding the
// editor knows"), and it is a hand-kept list beside the hand-kept key maps in
// hooks/canvas/editor-shortcut-keys.ts. The test pins the two together.
//
// It opens with In Every App (Search & Commands, Undo, Redo), the section every liveworkspace editor lists word for
// word (liveworkspace/docs/specs/022-interface-design/action-parity.md "Shortcuts"); only this editor's own keys
// follow it.

import { ALIGN_SHORTCUT_SECTION } from '@liveworkspace/workbench/lib/align-actions';
import {
  IN_EVERY_APP_SECTION,
  type ShortcutSection,
} from '@liveworkspace/workbench/lib/shortcut-sections';

export const SHORTCUT_SECTIONS: readonly ShortcutSection[] = [
  IN_EVERY_APP_SECTION,
  {
    heading: 'Edit',
    rows: [
      { keys: ['⌘', 'X'], label: 'Cut Selection' },
      { keys: ['⌘', 'C'], label: 'Copy Selection' },
      { keys: ['⌘', 'V'], label: 'Paste (offset copy)' },
      { keys: ['⌘', 'D'], label: 'Duplicate Selection' },
      { keys: ['⌘', '⇧', 'L'], label: 'Lock  /  Unlock Selection' },
      { keys: ['⌘', 'A'], label: 'Select All' },
      { keys: ['Del', '/  ⌫'], label: 'Delete Selection' },
      { keys: ['Del', '/  ⌫'], label: 'Delete Page  (its row selected in Contents)' },
      { keys: ['⌘', '⇧', ']'], label: 'Bring to Front' },
      { keys: ['⌘', '⇧', '['], label: 'Send to Back' },
      { keys: ['⌥', '⌘', 'K'], label: 'Make Component' },
      { keys: ['⌥', '⌘', 'B'], label: 'Detach Instance' },
    ],
  },
  // Align and Distribute (docs/specs/008-canvas/align-and-distribute.md "Keys"): from the one list the menus read.
  ALIGN_SHORTCUT_SECTION,
  {
    heading: 'Tools',
    rows: [
      { keys: ['V'], label: 'Select Tool  (or 1)' },
      { keys: ['S'], label: 'Search Elements  (Select where there is no strip)' },
      { keys: ['H'], label: 'Hand Tool' },
      { keys: ['K'], label: 'Laser Pointer' },
      { keys: ['E'], label: 'Eraser (click / drag to delete)' },
      { keys: ['Z'], label: 'Zen Mode (focus)' },
    ],
  },
  {
    heading: 'Add elements',
    rows: [
      { keys: ['R'], label: 'Square' },
      { keys: ['O'], label: 'Circle' },
      { keys: ['D'], label: 'Diamond' },
      { keys: ['C'], label: 'Cylinder' },
      { keys: ['G'], label: 'Parallelogram' },
      { keys: ['T'], label: 'Text' },
      { keys: ['N'], label: 'Note (sticky)' },
      { keys: ['A'], label: 'Arrow' },
      { keys: ['F'], label: 'Frame' },
      { keys: ['9'], label: 'Image' },
      { keys: ['1', '–', '0'], label: 'Number row also picks tools / shapes' },
    ],
  },
  {
    heading: 'Navigate & select',
    rows: [
      { keys: ['⌘', '+'], label: 'Zoom In' },
      { keys: ['⌘', '-'], label: 'Zoom Out' },
      { keys: ['⌘', '0'], label: 'Reset Zoom to 100%' },
      { keys: ['⇧', '1'], label: 'Zoom to Fit' },
      { keys: ['Tab'], label: 'Select Next Element  (Shift: previous)' },
      {
        keys: ['F6'],
        label: 'Next Region: Header, Palette, Canvas, Controls, Tabs  (Shift: previous)',
      },
      { keys: ['Arrow'], label: 'Nudge selection 1 px  (Shift: 10 px)' },
      { keys: ['Shift', 'Click'], label: 'Toggle element in multi-selection' },
      { keys: ['Shift', 'drag'], label: 'Drop a duplicate (original stays put)' },
      { keys: ['Space', 'drag'], label: 'Pan canvas (overrides current tool)' },
      { keys: ['Space'], label: 'Edit label of selected element' },
      { keys: ['Type'], label: 'Replace label of selected element' },
      { keys: ['Escape'], label: 'Cancel current mode, or clear selection' },
      { keys: ['⌘', 'hold'], label: 'Show shortcut badges on palette' },
    ],
  },
];
