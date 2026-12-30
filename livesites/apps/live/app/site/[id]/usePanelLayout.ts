import { useState } from 'react';

// Zen / focus mode (docs/specs/007-editor/zen-mode.md): hide all the chrome (header, panels, docks) so only the pages
// and the zoom controls remain. Purely a view flag, not persisted, not synced.
export function usePanelLayout() {
  const [zenMode, setZenMode] = useState(false);
  return { zenMode, setZenMode };
}
