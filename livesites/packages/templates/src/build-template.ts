// Per-template element builders. Each builder is pure: it takes a
// centre (cx, cy) and returns a fresh array of Element. Sizing
// constants live inline so each template is self-describing. See
// docs/specs/008-canvas/canvas-and-palette.md for the picker UX; the editor applies its theme recolour on
// top (apps/live/lib/template-builders.ts), and the MCP
// materialises these directly (docs/specs/015-api/mcp-server.md §4.5).

import { buildWireframeFlow, isWireframeFlowKind } from './template-builders-wireframe-flows';
import { fitTextWidths, settleChips, type Element } from '@livesites/design';
import type { TemplateKind } from './templates';

// Build the elements for a given template, centred on the supplied canvas
// point. Each template is intentionally small and editable; users grow them.
// The output lands settled (docs/specs/009-elements/blueprints/badge.md "Settling"): a builder sizes a step
// after making it, so its number is set to half the disc here, as a stored board reads back, and a
// preview or an agent's create shows what the editor will. Every title, caption and hint is then as wide as its words
// (docs/specs/008-canvas/canvas-and-palette.md "Text sized to its words"), so Zoom to Fit frames the content.
export function buildTemplate(kind: TemplateKind, cx: number, cy: number): Element[] {
  return fitTextWidths(settleChips([], buildUnsettled(kind, cx, cy), { attachLoose: false }));
}

function buildUnsettled(kind: TemplateKind, cx: number, cy: number): Element[] {
  // The flows are data: each screen on its own page.
  if (isWireframeFlowKind(kind)) return buildWireframeFlow(kind);
  // Blank Tab is truly blank, and a blank of a device is its one empty page (blank-page-templates.ts): no seeded
  // element. `cx` and `cy` are where a drawn-on-the-canvas template would centre; no livesites template is one.
  void cx;
  void cy;
  return [];
}

// A template's tabs: every Pages template
// makes one, named null so it keeps the name the caller gives a new tab. The shape stays a list so the callers that
// make a template's tabs (the editor, the api, the MCP) need not change. Its elements are buildTemplate's.
export type TemplateTabDef = {
  name: string | null;
  build: (cx: number, cy: number) => Element[];
};

export function templateTabs(kind: TemplateKind): TemplateTabDef[] {
  return [{ name: null, build: (cx: number, cy: number) => buildTemplate(kind, cx, cy) }];
}
