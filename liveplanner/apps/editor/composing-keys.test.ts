import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkComposingKeys } from '@liveworkspace/style-guards/composing-keys';

// A key that confirms a word is the input method's (docs/specs/004-interface-design/design-principles.md): a text
// field's Enter and Escape stand aside while a Japanese or Chinese writer composes a word, through isComposingKey.
// The rule is every editor's (packages/style-guards/src/composing-keys.ts); this runs it over this editor's folders.
// A file allowed below acts on Enter or Escape somewhere that is not a text field.

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PACKAGES = '../../../packages';
const DIRS = [
  'app',
  'components',
  'hooks',
  'lib',
  // The shared packages every editor renders (@liveworkspace/*) are held to the rule here too.
  ...readdirSync(new URL(PACKAGES, import.meta.url))
    .map((name) => `${PACKAGES}/${name}/src`)
    .filter((dir) => existsSync(new URL(dir, import.meta.url))),
];
const ALLOW = new Set([
  // The document's shortcut listener, which leaves a key typed into a field alone.
  'hooks/canvas/useEditorKeyboardShortcuts.ts',
  // Its option fields are DraftText, which keeps an input method's keys from every caller.
  'components/forms/builder/OptionsEditor.tsx',
  // The comment box asks isComposingKey before it hands the mention list a key.
  'hooks/ui/useMentionAutocomplete.ts',
  // Keys off a field: a list of people, and an Inbox card's own.
  'components/plan/PersonPicker.tsx',
  'components/inbox-card/inbox-card-keys.ts',
  // A window listener that lets go of the keys as soon as a word composes.
  'components/plan/fresh-title-keys.ts',
  // Date fields, which no input method composes into.
  'components/plan/DateTimeInput.tsx',
  `${PACKAGES}/ui/src/DateInput.tsx`,
  // Document listeners, which check isComposing themselves or leave a field's keys alone.
  `${PACKAGES}/ui/src/voice-input/useVoiceInput.ts`,
  `${PACKAGES}/workbench/src/components/start/useStartEscape.ts`,
  `${PACKAGES}/workbench/src/components/palette/ToolbarStripPopover.tsx`,
]);

describe("a key that confirms a word is the input method's", () => {
  it('leaves Enter and Escape to a composing input method in every text field of the editor', () => {
    expect(checkComposingKeys({ root: ROOT, dirs: DIRS }, ALLOW)).toEqual([]);
  });
});
