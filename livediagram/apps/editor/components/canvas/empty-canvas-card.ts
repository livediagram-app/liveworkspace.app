// Whether the empty-canvas card shows (docs/specs/007-editor/new-document-route.md "The empty-canvas hint"): while
// the active tab has no elements, outside zen and embed, with no draw tool armed, in Diagram or
// Workshop. Draw's dock is its own hint (docs/specs/023-draw-mode/draw-mode.md). The sign-in nudge has no say: it sits
// at the foot of the canvas, clear of the card. Only once the tab's content has loaded (`tabReady`, per-tab-storage.md
// "No start over a loading tab"): a tab not loaded yet shows the tab loader.
import type { EditorMode } from '@livediagram/document';

const CARD_MODES: ReadonlySet<EditorMode> = new Set(['diagram', 'workshop']);

export function showsEmptyCanvasCard(at: {
  hydrated: boolean;
  // The active tab's load state is 'ready' (deriveTabLoadState).
  tabReady: boolean;
  zen: boolean;
  embed: boolean;
  drawToolArmed: boolean;
  mode: EditorMode;
  elementCount: number;
}): boolean {
  return (
    at.hydrated &&
    at.tabReady &&
    !at.zen &&
    !at.embed &&
    !at.drawToolArmed &&
    CARD_MODES.has(at.mode) &&
    at.elementCount === 0
  );
}
