// Bulk Create's page edits (docs/specs/007-editor/bulk-create.md "2. Fields", "A run"): a field set on the template,
// and a run's pages added after it. Each is one tab edit (one undo step, synced to everyone); the pure edits are the
// design package's (bulk-create.ts).
import {
  bulkFieldSet,
  pagesOf,
  withBulkPages,
  type BulkPlan,
  type Element,
  type Tab,
} from '@livedesign/design';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';

export type BulkCreateEdits = {
  // A template element connected to a column, or disconnected (null). False when refused (a locked template).
  setBulkField: (pageId: string, elementId: string, column: string | null) => boolean;
  // A run's pages and their elements, after the template; the view goes to the first. False when the pages changed
  // since the run was planned, so nothing is lost under it.
  addBulkPages: (plan: BulkPlan, made: readonly Element[][]) => boolean;
};

export function bulkCreateEdits({
  tabId,
  tab,
  commitTab,
  onGoTo,
  mayEdit,
}: {
  tabId: string;
  tab: Tab;
  commitTab: (change: (tab: Tab) => Tab | null) => void;
  onGoTo: (pageId: string) => void;
  mayEdit: () => boolean;
}): BulkCreateEdits {
  return {
    setBulkField: (pageId, elementId, column) => {
      if (!mayEdit()) return false;
      const out = bulkFieldSet(tab, pageId, elementId, column);
      if (!('tab' in out)) {
        debugLog('[bulk] field refused', { tabId, pageId, why: out.refused });
        return false;
      }
      commitTab((t) => {
        const next = bulkFieldSet(t, pageId, elementId, column);
        return 'tab' in next && next.tab !== t ? next.tab : null;
      });
      debugLog('[bulk] field set', { tabId, pageId, connected: column !== null });
      return true;
    },
    addBulkPages: (plan, made) => {
      if (!mayEdit() || plan.made.length === 0) return false;
      const planned = new Set(plan.made.map((m) => m.id));
      const base = plan.pages.filter((p) => !planned.has(p.id)).map((p) => p.id);
      const same = (t: Tab) => {
        const ids = pagesOf(t).map((p) => p.id);
        return ids.length === base.length && ids.every((id, i) => id === base[i]);
      };
      if (!same(tab)) {
        debugLog('[bulk] refused: pages changed', { tabId });
        return false;
      }
      commitTab((t) => (same(t) ? withBulkPages(t, plan, made) : null));
      onGoTo(plan.made[0]!.id);
      return true;
    },
  };
}
