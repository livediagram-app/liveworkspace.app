// A template's page kind (docs/specs/007-editor/start-diagramming.md "Page type"): what the start screen's page type
// switch filters by.
import type { PageKind } from '@liveknowledge/document';
import type { TemplateKind } from './templates';

// Every listed template's page kind: the kind of the pages it opens on. Written out rather than worked out from the
// pages (templateCanvasOverrides builds them), so the start screen's filter never draws the builders into the
// editor's first load; template-page-kinds.test.ts checks each against the pages the template really makes.
const PAGE_KIND_OF: Readonly<Partial<Record<TemplateKind, PageKind>>> = {
  blank: 'article',
  'blank-article': 'article',
  'working-backwards': 'article',
  article: 'article',
  'meeting-notes': 'article',
  'lesson-plan': 'article',
  'business-proposal': 'article',
  'design-doc': 'article',
  'status-report': 'article',
  'cover-letter': 'article',
  'product-one-pager': 'article',
  'research-report': 'article',
  newsletter: 'article',
  'case-study': 'article',
  'onboarding-handbook': 'article',
  'standard-operating-procedure': 'article',
};

/** The kind of page a template opens on, or null for one that makes no page of its own (Blank Tab, the blank). */
export function templatePageKind(kind: TemplateKind): PageKind | null {
  return PAGE_KIND_OF[kind] ?? null;
}
