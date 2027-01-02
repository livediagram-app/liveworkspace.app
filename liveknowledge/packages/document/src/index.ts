// Shared domain types for documents. Consumed by the editor app's canvas, the api's workers and any other code that
// handles document data. See docs/specs/006-document/document-structure.md and docs/specs/008-canvas/canvas-and-palette.md.

// What every document product shares (@liveworkspace/document-model): the element types and their factories, themes,
// layers, validation, the stored-data repairs and the SVG export. Named exports below take the place of the shared
// ones they bind or widen.
export * from '@liveworkspace/document-model';
export { isBoxed, type BoxedElement, type Element } from './element-union';
export { createElementAction, elementActions, type ElementAction } from './element-action';
export type {
  ArticleNoteElement,
  FreehandElement,
  ImageElement,
  LinkCardElement,
  ShapeElement,
  StickyElement,
  TableElement,
  TextElement,
  VideoElement,
} from './element-types';
export { isValidTab } from './validate';
export { migrateIncomingTab, migrateStoredTab } from './stored-tab';
export { tabToJsonText, type ExportedTabEnvelope } from './export-tab-text';
// The grid over this product's own elements (the shared grid is generic over any element union).
export type ElementGrid = SharedElementGrid<Element>;
export type ElementIndex = SharedElementIndex<Element>;
import type { ElementIndex as SharedElementIndex } from '@liveworkspace/element-model/geometry';
import type { ElementGrid as SharedElementGrid } from '@liveworkspace/element-model/element-grid';
import type { Element } from './element-union';
export { liveEmbedOf, type LiveEmbedOf } from './live-embed-of';
export type { PageApproval, PageApprovalState, Tab, TabKnowledge } from './tab-type';
export * from './page';
export * from './page-cover';
export * from './page-icon';
export * from './page-labels';
export * from './page-lock';
export * from './page-content';
export * from './page-ink';
export * from './text-contrast';
export * from './paginate';
export * from './tab-writing';
export * from '@liveworkspace/article/article-flow-ops';
export * from '@liveworkspace/article/article-peer-ops';
export * from './article-pages';
export * from './knowledgebase-page';
export * from './page-title';
export * from './page-draft';
export * from './page-draft-held';
export * from './page-tree';
export * from './article-page-links';
export * from './knowledgebase-export';
export * from './continuous-page-estimate';
export * from './continuous-page-width';
export * from './speaking-time';
export * from './article-style';
export * from './article-zones';
export * from './article-picture-placed';
export * from './page-meta-row';
export * from './article-notes';
export * from './article-note-anchors';
export * from './article-intake';
export * from './article-sent-embed';
export * from '@liveworkspace/article/front-matter';
export * from './page-pictures';
export * from './article-markdown-export';
export * from './page-default-background';
export * from './page-theme-fills';
export * from './pages-edits';
export * from './pages-background-copy';
export * from '@liveworkspace/document-model/tab-new-page-background';
export * from './youtube';
export * from './collab-index-rows';
// The whole-document `liveknowledge.document` envelope and the per-tab JSON and Markdown export (the editor and the
// CLI's pull files).
export * from './document-envelope';
export * from './knowledge-settings';
export * from './knowledge-style';
export * from './knowledge-accent';
// The style's accents, its ground and a tab drawn in it: shared by the editor's exports and the api's preview.
export * from './knowledge-style-view';
export * from './chart-ink';

// Every stored field per element type (docs/specs/024-agents/blueprints/edit-operations.md).
export * from './page-looks';
export * from './continuous-article';
// What a save changed, merged over the stored tab by id (docs/specs/012-collaboration/collab-race-hardening.md).
export * from './tab-save-changes';
export * from './participant-content';
export * from './participant-article';

// Slide decks (docs/specs/012-collaboration/presentation-mode.md): the Slide / Deck types plus the pure resolution
// helpers a presentation is built from. Kept here rather than in apps/editor
// because the api and the MCP worker can answer the same questions.
export * from './slide-deck';
export * from './slide-builds';
export * from './slide-deck-pages';
export * from './slide-notes';
export * from './slide-notes-merge';
export * from './slide-deck-patch';
export * from './svg-render-pages';
export * from './article-layout-estimate';
export * from './version-changes';
