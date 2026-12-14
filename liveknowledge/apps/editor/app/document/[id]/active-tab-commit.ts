// The update a change to the whole active tab makes (useEditorPages's `commitActiveTab`: Find's Replace, the layer
// ops), as React applies it: the mapper runs on the tab as the commit sees it, after every update queued before it,
// and through the edit lens (lib/page-edit/through-lens.ts), so a page being edited is its draft. Checked on the
// stored tab instead, a Replace in a draft whose words the saved page lacks (a new page) found them, said so, and
// changed nothing (docs/specs/030-knowledgebase/editing.md "Edit mode"). Pure.
import type { Tab } from '@liveknowledge/document';

export function activeTabCommit(
  activeId: string,
  mapTab: (t: Tab) => Tab,
  allow: (before: Tab, after: Tab) => boolean = () => true,
): (tabs: Tab[]) => Tab[] {
  return (tabs) => {
    const at = tabs.findIndex((t) => t.id === activeId);
    if (at < 0) return tabs;
    const tab = tabs[at]!;
    const next = mapTab(tab);
    if (next === tab || !allow(tab, next)) return tabs;
    const out = [...tabs];
    out[at] = next;
    return out;
  };
}
