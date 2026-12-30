// The editor's code that loads on demand (docs/specs/016-platform/web-performance.md), in one place so each
// surface's dynamic import and the prefetch below name the same module: surfaces someone opens (the Explorer, search),
// fetched once the opened site has rendered and the page is idle, so a first open does not wait.

export const loadExplorerPanel = () => import('@/components/panels/Explorer');
export const loadEditorSearchPanel = () =>
  import('@/components/panels/EditorSearchPanel').then((m) => m.EditorSearchPanel);

export const EDITOR_SURFACE_CODE = [loadExplorerPanel, loadEditorSearchPanel] as const;
