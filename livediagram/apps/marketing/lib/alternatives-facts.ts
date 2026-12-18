// Facts livediagram states on more than one comparison page, written once so the pages cannot drift apart
// (packages/comparisons/README.md "Keep pace with the product").
export const PRICE_US = 'Free, every feature (a few limits rise on paid plans)';
export const COMPARE_VERSIONS =
  'Compare versions: two versions of a tab shown as one picture with what changed drawn on it, from a snapshot or from an AI or agent change.';
export const DRAW_WITH_AI =
  'Draw with AI: describe a diagram and AI draws it, or changes the one on the tab (add a step, rename, regroup into lanes) without redrawing it. The change lands as one undo step you can revert from History, on built-in AI credits or your own key.';
export const NO_ACCOUNT = 'Open a link and start, no account needed, even to create a canvas.';
export const API_AND_MCP =
  'A free REST API and an MCP server, so scripts and AI assistants can read and edit your canvases.';
export const AUTOMATION_PROSE =
  'For automation there is a free REST API with personal tokens and an MCP server that lets AI assistants read and edit your canvases directly, with their changes shown live and undoable as one unit.';
export const THREE_MODES =
  'Three ways to work one tab: Diagram for structure, Draw for freehand whiteboarding, and Workshop for running a session with your team.';

export const IMPORT_EXPORT_US =
  'Excalidraw, draw.io, Visio, Microsoft Whiteboard, Mermaid, PlantUML + Markdown in; PNG, SVG, PDF, JSON, Mermaid + Excalidraw out';
export const PROGRAMMATIC_US = 'REST API and an MCP server for AI tools, both free';

// The catalogue's sizes, as the comparisons write them: alternatives.test.ts holds them to the template and
// theme packages, so one edit here follows a catalogue change on every page.
export const TEMPLATE_COUNT = 94;
export const THEME_COUNT = 25;

// Where Ask AI's answers run: built-in AI is metered in monthly AI credits (packages/subscription tiers), never a
// daily allowance.
export const ASK_AI_SOURCE = 'built-in AI (AI credits) or your own key';
