// An explicit blank starts blank (docs/specs/007-editor/start-diagramming.md "When it shows"): a site made by
// Skip or Start Blank (`/new?blank=1`) opens with its tab's start already closed, so someone who asked for nothing gets
// nothing over the site.
import { dismissEmptyCard } from '@liveworkspace/workbench/components/canvas/empty-card-dismissed';
import { startClosedKey } from './start-closed-key';

export function closeStartForBlank(tabId: string): void {
  dismissEmptyCard(startClosedKey(tabId, 'pages'));
}
