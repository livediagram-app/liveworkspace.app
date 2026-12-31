// Events of features livesites has no room for on the dashboard (docs/specs/017-telemetry/telemetry.md "Retired
// features"): dropped from the summary the moment it arrives, so no chart, stack, ranking or total ever renders them.
// livesites launched without what the fork had already retired, so nothing it never sent is listed: only what shared
// code or an element kept for old content could still send.

import { isRetiredExplorerEvent } from '../_shared/retired-explorer';
import { isRetiredSignInMethod } from '../_shared/retired-sign-in-methods';
import { isRetiredAgentSignInToken } from '../_shared/retired-agent-sign-in-tokens';
import { isRetiredSignInBannerEvent } from '../_shared/retired-sign-in-banner';

// The isometric view (removed 2026-10-25, docs/specs/008-canvas/canvas-and-palette.md "Retired features"; livediagram
// keeps it): the canvas tool and its help article, and the Isometric background pattern, which no picker offers, so
// picking it, Canvas·Changed·Isometric, is no longer sent.
const ISOMETRIC_VIEW = new Set(['Canvas|Used|Isometric', 'Canvas|Changed|Isometric']);
const ISOMETRIC_HELP_ID = 'isometric-mode';

// The Tab Window (removed 2026-11-10, livesites docs/specs/009-elements/tab-window.md): one added, its tab chosen,
// the tab opened from it, its element tour (offer, start, steps, end and Settings switch, each carrying the
// `TabWindowTour` token as its type or its prefix) and its help article.
const TAB_WINDOW_EVENTS = new Set([
  'Element|Added|TabWindow',
  'Element|Changed|TabWindowTab',
  'UI|Used|TabWindowOpen',
]);
const TAB_WINDOW_HELP_ID = 'tab-windows';

function isRetiredTabWindow(category: string, action: string, type: string | null): boolean {
  if (TAB_WINDOW_EVENTS.has(`${category}|${action}|${type ?? ''}`)) return true;
  if (category === 'UI' && (type ?? '').startsWith('TabWindowTour')) return true;
  return (
    (category === 'Help' || (category === 'UI' && action === 'Opened')) &&
    type === TAB_WINDOW_HELP_ID
  );
}

// The Highlighter tile (removed, docs/specs/008-canvas/highlighter.md "Not in the palette"): with no tile to arm it,
// there is no next stroke to set, so its colour and width settings are no longer sent. Restyling a selected highlight
// keeps the Quick Style panel's own tokens.
const HIGHLIGHTER_SETTINGS_UI = new Set(['Changed|HighlighterColour', 'Changed|HighlighterWidth']);

// The palette's Technology category (removed, livesites/docs/specs/010-palette/technology-icons.md "Not in the
// palette"): no page kind's palette offers it, so its search box and its groups are no longer sent. A Technology mark
// already in a site still counts as Element·Added·TechIcon when it is pasted or duplicated.
const TECHNOLOGY_CATEGORY_UI = new Set(['Searched|TechSearch', 'Opened|TechGroup']);

// Drawing by an agent (removed, livesites/docs/specs/024-agents/site-for-agents.md "No drawn elements"): the MCP tools
// and CLI commands for elements, wireframe pages and components, the element views, and a changeset refused because
// something it touched had changed or was held, which no change an agent can still make answers.
const DRAWING_EVENTS = new Set([
  ...['UpdateSite', 'ChangePages', 'ChangeComponents'].map((tool) => `Mcp|Used|${tool}`),
  ...[
    'TabLint',
    'TabDiff',
    'ElementAdd',
    'ElementSet',
    'ElementRm',
    'ElementMove',
    'ElementConnect',
    'ElementInsert',
    'ElementWrap',
    'ElementDetach',
    'ComponentLs',
    'ComponentMake',
    'ComponentSet',
    'PageLs',
    'PageSet',
    'ChangesetApply',
    'Push',
    'SchemaView',
  ].map((verb) => `Cli|Used|${verb}`),
  ...['Components', 'Outline', 'Graph', 'Layout', 'Show', 'Find', 'Pages', 'Lint'].map(
    (view) => `Agent|Viewed|${view}`,
  ),
]);

function isRetiredDrawing(category: string, action: string, key: string): boolean {
  return (
    DRAWING_EVENTS.has(key) ||
    (category === 'Agent' && (action === 'Conflicted' || action === 'Held'))
  );
}

export function isRetiredEvent(category: string, action: string, type: string | null): boolean {
  const key = `${category}|${action}|${type ?? ''}`;
  if (isRetiredExplorerEvent(category, action, type)) return true;
  if (isRetiredSignInMethod(category, action)) return true;
  if (isRetiredSignInBannerEvent(category, action, type)) return true;
  // An AI tool's and a CLI's tokens (Token·Created·MCP / Cli): the one MCP's consent and device pages on
  // liveworkspace.app count them in liveworkspace's own name (liveworkspace/docs/specs/021-mcp/mcp.md "The app MCPs
  // fold in"), so this app has no AI Tools Connected or CLI Sign-ins chart.
  if (isRetiredAgentSignInToken(category, action, type)) return true;
  if (isRetiredTabWindow(category, action, type)) return true;
  if (isRetiredDrawing(category, action, key)) return true;
  if (ISOMETRIC_VIEW.has(key)) return true;
  if (category === 'UI' && HIGHLIGHTER_SETTINGS_UI.has(`${action}|${type ?? ''}`)) return true;
  if (category === 'UI' && TECHNOLOGY_CATEGORY_UI.has(`${action}|${type ?? ''}`)) return true;
  return (
    (category === 'Help' || (category === 'UI' && action === 'Opened')) &&
    type === ISOMETRIC_HELP_ID
  );
}
