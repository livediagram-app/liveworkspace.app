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

import {
  IN_EVERY_APP_SECTION,
  type ShortcutSection,
} from '@liveworkspace/workbench/lib/shortcut-sections';

// livesites's own keys (docs/specs/004-interface-design/site-editor.md "Keyboard"): the site's (useSiteKeys), then
// getting around the canvas. A site tab has no canvas tools and no elements, so the fork's tool, shape, align and
// element keys are off there (useEditorKeyboardShortcuts) and not listed.
export const SHORTCUT_SECTIONS: readonly ShortcutSection[] = [
  IN_EVERY_APP_SECTION,
  {
    heading: 'Site',
    rows: [
      { keys: ['Enter'], label: 'Type Into the Selected Words' },
      { keys: ['Escape'], label: 'Step Out: Words, Then Section, Then Nothing' },
      { keys: ['Del', '/  ⌫'], label: 'Delete the Selected Section' },
      { keys: ['⌥', '↑'], label: 'Move the Section Up' },
      { keys: ['⌥', '↓'], label: 'Move the Section Down' },
      { keys: ['⌘', 'D'], label: 'Duplicate the Section' },
      { keys: ['⇧', 'S'], label: 'Shuffle the Look' },
      { keys: ['C'], label: 'Comment on the Section (or Start Comment Mode)' },
    ],
  },
  {
    heading: 'Navigate',
    rows: [
      { keys: ['⌘', '+'], label: 'Zoom In' },
      { keys: ['⌘', '-'], label: 'Zoom Out' },
      { keys: ['⌘', '0'], label: 'Reset Zoom to 100%' },
      { keys: ['⇧', '1'], label: 'Zoom to Fit' },
      { keys: ['Space', 'drag'], label: 'Pan the Canvas' },
      { keys: ['Z'], label: 'Zen Mode (focus)' },
      { keys: ['F6'], label: 'Next Region  (Shift: previous)' },
    ],
  },
];
