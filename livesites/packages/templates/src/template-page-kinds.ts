// A template's page kind (docs/specs/007-editor/start-diagramming.md "Page type"): what the start screen's page type
// switch filters by.
import type { PageKind } from '@livesites/design';
import type { TemplateKind } from './templates';

// Every listed template's page kind: the kind of the pages it opens on. Written out rather than worked out from the
// pages (templateCanvasOverrides builds them), so the start screen's filter never draws the builders into the
// editor's first load; template-page-kinds.test.ts checks each against the pages the template really makes.
const PAGE_KIND_OF: Readonly<Partial<Record<TemplateKind, PageKind>>> = {
  'blank-wireframe-browser': 'wireframe',
  'blank-wireframe-laptop': 'wireframe',
  'blank-wireframe-tablet': 'wireframe',
  'blank-wireframe-phone': 'wireframe',
  'wireframe-website': 'wireframe',
  'wireframe-launch-site': 'wireframe',
  'wireframe-company-site': 'wireframe',
  'wireframe-online-store': 'wireframe',
  'wireframe-portfolio': 'wireframe',
  'wireframe-event-site': 'wireframe',
  'wireframe-blog': 'wireframe',
};

/** The kind of page a template opens on, or null for one that makes no page of its own (Blank Tab, the blank). */
export function templatePageKind(kind: TemplateKind): PageKind | null {
  return PAGE_KIND_OF[kind] ?? null;
}
