import { TipsAndTricksArt as Scene } from '@liveworkspace/help-site/art/scenes/tips-and-tricks';

// Tips and Tricks: the shared scene (liveworkspace/docs/specs/017-help/help-centre.md "Category art"), with commands
// the command palette runs on a site tab (zen mode on Z, Undo on ⌘Z, Keyboard Shortcuts) and three of the site's
// own keys from Settings' Keyboard list (livesites apps/live/components/dialogs/shortcut-sections.ts): ⇧S shuffles
// the look, ⌘D duplicates the selected section, ⌥↑ moves it up. A site tab has no tools on plain keys, so no
// single letter here but Z.
export function TipsAndTricksArt() {
  return (
    <Scene
      commands={[
        { name: 'Enter zen mode', keys: 'Z' },
        { name: 'Undo', keys: '⌘ Z' },
        { name: 'Keyboard Shortcuts' },
      ]}
      shortcuts={[
        { key: '⇧S', name: 'Shuffle', where: 'A new look' },
        { key: '⌘D', name: 'Duplicate', where: 'A section' },
        { key: '⌥↑', name: 'Move Up', where: 'A section' },
      ]}
    />
  );
}
