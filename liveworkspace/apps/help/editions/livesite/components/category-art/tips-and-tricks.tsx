import { TipsAndTricksArt as Scene } from '@liveworkspace/help-site/art/scenes/tips-and-tricks';

// Tips and Tricks: the shared scene (liveworkspace/docs/specs/017-help/help-centre.md "Category art"), with livesite's commands
// (the Command Palette article: the Format Painter, Fit to Screen, zen mode) and the adding keys (Keyboard
// Shortcuts: T a Text, F a Frame, R a Rectangle).
export function TipsAndTricksArt() {
  return (
    <Scene
      commands={[
        { name: 'Format Painter' },
        { name: 'Fit to Screen', keys: '⇧ 1' },
        { name: 'Enter zen mode', keys: 'Z' },
      ]}
      shortcuts={[
        { key: 'T', name: 'Text' },
        { key: 'F', name: 'Frame' },
        { key: 'R', name: 'Rectangle' },
      ]}
    />
  );
}
