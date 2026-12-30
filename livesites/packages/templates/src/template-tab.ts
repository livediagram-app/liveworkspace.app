// Template tabs for the authoring paths outside the editor (docs/specs/015-api/mcp-server.md §4.5,
// docs/specs/024-agents/edit-operations.md): the MCP's `template` argument and a changeset's
// `replace` body. Here rather than in @livesites/design because the catalogue lives here and
// this package already imports the design one (the reverse would be a cycle).

import { buildTab, stampTabKind, type Tab } from '@livesites/design';
import { buildTemplate, templateTabs } from './build-template';
import { TEMPLATES, templateKindOf, type TemplateKind } from './templates';
import { templateCanvasOverrides } from './template-canvas-overrides';
import { isBlankTemplate } from './template-modes';

// The templates an agent may build: the catalogue's (templateCatalogue).
const AGENT_TEMPLATES = TEMPLATES.filter((t) => !t.hidden);
const AGENT_KINDS: ReadonlySet<string> = new Set(AGENT_TEMPLATES.map((t) => t.kind));

// A template argument resolved against the catalogue; null for an unknown kind, so the
// caller can answer with the valid kinds and the model corrects itself without another round trip.
export function resolveTemplate(kind: string): TemplateKind | null {
  const resolved = templateKindOf(kind);
  return resolved && AGENT_KINDS.has(resolved) ? resolved : null;
}

export const validTemplateKinds = () => AGENT_TEMPLATES.map((t) => t.kind).join(', ');

// A template tab: the curated scaffold at its hand-tuned coordinates (layout deliberately NOT run,
// that is the point of a template), themed by buildTab like any other elements, plus the template's
// canvas overrides and the templateChosen flag the editor's Quick Start reads. stampTabKind fills
// the tab's kind
// (docs/specs/003-system-architecture/domain-language.md), so a tab minted here is indistinguishable from
// one the editor commits.
export function buildTemplateTab(
  tabId: string,
  name: string,
  kind: TemplateKind,
  themeId?: string,
): Tab {
  return stampTabKind({
    ...buildTab(tabId, name, buildTemplate(kind, 0, 0), 'preserve', themeId),
    templateChosen: true,
    ...templateCanvasOverrides(kind),
  });
}

// A template on a tab that already exists (a changeset's `replace`, docs/specs/024-agents/edit-operations.md): the
// tab keeps its id, name, theme and every field the template leaves alone, and takes the template's elements and the
// fields it lands with (templateChosen and its canvas overrides: its pages and look), as the editor's start lands
// it. A template's pages take the tab's old writing with them when it brings none of its own.
export function templateOntoTab(tab: Tab, kind: TemplateKind, themeId?: string): Tab {
  const made = buildTemplateTab(tab.id, tab.name, kind, themeId);
  const fields: Record<string, unknown> = { templateChosen: true };
  for (const key of Object.keys(templateCanvasOverrides(kind))) {
    fields[key] = made[key as keyof Tab];
  }
  const next: Tab = { ...tab, ...fields, elements: made.elements };
  if ('pages' in fields && !('articles' in fields))
    delete (next as { articles?: unknown }).articles;
  return next;
}

// Every tab a template makes: the first takes `first`'s id and name, the rest a fresh id each and the template's
// names. A template of one tab makes exactly buildTemplateTab's.
// The name a template's first tab takes where an agent or the api makes it: the name given, unless it is one of the
// template's later tabs (the agent naming the tab it wanted, which the template makes anyway), when the first keeps its
// template name, so no two tabs share one. With no name given, the template's own first name, else Tab 1.
export function templateTabName(given: string | undefined, kind: TemplateKind): string {
  const [first, ...later] = templateTabs(kind).map((d) => d.name);
  if (given === undefined || !given.trim()) return first ?? 'Tab 1';
  const key = given.trim().toLowerCase();
  return first && later.some((n) => n?.trim().toLowerCase() === key) ? first : given;
}

export function buildTemplateTabs(
  first: { id: string; name: string },
  kind: TemplateKind,
  newId: () => string,
  themeId?: string,
): Tab[] {
  const defs = templateTabs(kind);
  const ids = defs.map((_, i) => (i === 0 ? first.id : newId()));
  return defs.map((def, i) =>
    stampTabKind({
      ...buildTab(
        ids[i]!,
        i === 0 ? first.name : (def.name ?? first.name),
        def.build(0, 0),
        'preserve',
        themeId,
      ),
      templateChosen: true,
      ...templateCanvasOverrides(kind),
    }),
  );
}

// The name a template gives the tab it fills, from a start, /new and the index's template door alike
// (liveworkspace/docs/specs/004-index/kits.md "The apps' door"): the template's title, whatever the tab was called
// before. A blank template gives none, so the tab keeps its name.
export function templateTitleTabName(kind: TemplateKind): string | null {
  if (isBlankTemplate(kind)) return null;
  return TEMPLATES.find((t) => t.kind === kind)?.title ?? null;
}
