// Which template start an empty tab shows (docs/specs/007-editor/start-diagramming.md "When it shows"): Start
// Diagramming, Start Drawing or Start a Workshop, to someone who can edit, while the tab is
// empty, outside zen and embed, with no draw tool armed. Draw keeps a pen in hand on an empty
// tab, so there an armed pen does not hide it. Only once the tab's content has loaded (`tabReady`): a tab not loaded yet
// is an empty placeholder, and shows the tab loader, never the start (per-tab-storage.md "No start over a loading tab").
import type { EditorMode } from '@livediagram/document';
import type { TemplateStartMode } from './start-template-items';

export function templateStartMode(at: {
  hydrated: boolean;
  // The active tab's load state is 'ready' (deriveTabLoadState): its content has landed, or it was made here.
  tabReady: boolean;
  zen: boolean;
  embed: boolean;
  readOnly: boolean;
  drawToolArmed: boolean;
  mode: EditorMode;
  elementCount: number;
}): TemplateStartMode | null {
  if (!at.hydrated || !at.tabReady || at.zen || at.embed || at.readOnly) return null;
  if (at.drawToolArmed && at.mode !== 'draw') return null;
  if (at.elementCount > 0) return null;
  if (at.mode === 'diagram' || at.mode === 'draw' || at.mode === 'workshop') return at.mode;
  return null;
}
