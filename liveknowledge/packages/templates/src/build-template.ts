// Per-template element builders. Each builder is pure and returns a fresh array of Element. See
// docs/specs/008-canvas/canvas-and-palette.md for the picker UX; the editor applies its theme recolour on
// top (apps/editor/lib/template-builders.ts), and the MCP worker
// materialises these directly (docs/specs/015-api/mcp-server.md §4.5).

import { fitTextWidths, settleChips, type Element } from '@liveknowledge/document';
import type { TemplateKind } from './templates';
import { articleTemplateElements } from './article-templates';

// Build the elements for a given template. The centre is kept in the signature for the callers that place a
// template; the written templates sit in their writing, wherever it is. Each is small and editable; users grow them.
// The output lands settled (docs/specs/009-elements/blueprints/badge.md "Settling"): a builder sizes a step
// after making it, so its number is set to half the disc here, as a stored board reads back, and a
// preview or an agent's create shows what the editor will. Every title, caption and hint is then as wide as its words
// (docs/specs/008-canvas/canvas-and-palette.md "Text sized to its words"), so Zoom to Fit frames the content.
export function buildTemplate(kind: TemplateKind, _cx: number, _cy: number): Element[] {
  return fitTextWidths(settleChips([], buildUnsettled(kind), { attachLoose: false }));
}

function buildUnsettled(kind: TemplateKind): Element[] {
  switch (kind) {
    // The written templates with charts carry them as elements, each in its zone of the writing.
    case 'status-report':
    case 'research-report':
    case 'case-study':
      return articleTemplateElements(kind);
    // Blank Tab is truly blank, and an article's writing and page are tab data (templateCanvasOverrides), not
    // elements, as are the other written templates' (article-templates.ts).
    default:
      return [];
  }
}

// A template's tabs: every Pages template
// makes one, named null so it keeps the name the caller gives a new tab. The shape stays a list so the callers that
// make a template's tabs (the editor, the api, the MCP worker) need not change. Its elements are buildTemplate's.
export type TemplateTabDef = {
  name: string | null;
  build: (cx: number, cy: number) => Element[];
};

export function templateTabs(kind: TemplateKind): TemplateTabDef[] {
  return [{ name: null, build: (cx: number, cy: number) => buildTemplate(kind, cx, cy) }];
}
