import { createLazyEngine } from '@liveworkspace/workbench/lib/lazy-engine';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';

// The editor's code that loads on demand (docs/specs/016-platform/web-performance.md), in one place so each
// surface's dynamic import and the prefetch below name the same module.
//
// - Content a board may draw as soon as it opens (Pages and their writing, tables):
//   fetched as the editor mounts, alongside the document request, so a board that has
//   one finds its code already in. A board without one pays nothing on the critical path.
// - Surfaces someone opens (the Explorer, search, tool panels): fetched
//   once the opened document has rendered and the page is idle, so a first open does not wait.

const loadArticleFlows = () =>
  import('@/components/canvas/article/ArticleFlows').then((m) => m.ArticleFlows);
export const loadTableView = () => import('@/components/canvas/TableView').then((m) => m.TableView);
// What the editor draws with a document's pages, drawn as lazy panels (@liveworkspace/ui/lazy-panel) so the warm paint
// can have their code in before it paints (WARM_PAINT_CODE below): then they draw in the paint's own commit. The pages
// and their writing are content, so a failed load throws to the canvas's error boundary as before.
export const ArticleFlows = lazyPanel('ArticleFlows', loadArticleFlows, { onFail: 'throw' });

export const loadExplorerPanel = () => import('@/components/panels/Explorer');
export const loadEditorSearchPanel = () =>
  import('@/components/panels/EditorSearchPanel').then((m) => m.EditorSearchPanel);
// The Learn tours (docs/specs/007-editor/knowledge-tours.md), mounted with the editor; their steps load at a
// press.
export const KnowledgeToursHost = lazyPanel('KnowledgeToursHost', () =>
  import('@/components/tour/KnowledgeToursHost').then((m) => m.KnowledgeToursHost),
);
export const loadToolPanels = () => import('@/components/canvas/tool-panels');

export const DOCUMENT_CONTENT_CODE = [ArticleFlows.preload, loadTableView] as const;

// The Concepts gallery's pictures (docs/specs/010-palette/palette-top-level-categories.md "Concepts is a gallery of
// previews"): their builder and the export's renderer, kept out of the first load and drawn once the category opens.
export const conceptPreviews = createLazyEngine(() => import('@/lib/diagram-previews'));

export const EDITOR_SURFACE_CODE = [
  conceptPreviews.load,
  loadExplorerPanel,
  loadEditorSearchPanel,
  loadToolPanels,
] as const;

// What the warm paint (docs/specs/006-document/offline-mode.md "The code it draws is in first") waits for before it
// paints, at most WARM_PAINT_CODE_WAIT_MS: what it mounts with the canvas (measured on the signed-in export, Work
// Tracker 960). Anything left waiting on its code draws a beat late, behind React's reveal throttle.
export const WARM_PAINT_CODE = [ArticleFlows.preload, KnowledgeToursHost.preload] as const;
