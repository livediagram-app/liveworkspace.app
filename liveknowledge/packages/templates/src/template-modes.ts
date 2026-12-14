// The blanks (docs/specs/008-canvas/canvas-and-palette.md "Templates").
import type { TemplateKind } from './templates';

/** The blank (docs/specs/008-canvas/canvas-and-palette.md "Templates"): Blank Page, one empty page to write on. */
export const BLANK_TEMPLATE: TemplateKind = 'blank-article';

// The blanks beyond Blank Page (docs/specs/007-editor/start-diagramming.md "Groups"): liveknowledge has one page kind,
// so none (docs/specs/002-project-scope/not-in-liveknowledge.md).
export const EXTRA_BLANK_TEMPLATES: readonly TemplateKind[] = [];

/** True for the blanks: Blank Page, and Blank Tab (the plain empty tab an agent or a `/new?blank` link makes by
 *  name). Quick-picks on Popular, never on a category shelf or tile. */
export function isBlankTemplate(kind: TemplateKind): boolean {
  return kind === 'blank' || kind === BLANK_TEMPLATE || EXTRA_BLANK_TEMPLATES.includes(kind);
}
