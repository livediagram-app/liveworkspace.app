// A diagram drawn in another tool, read as tabs (docs/specs/024-agents/mcp-export-history-import.md "import_document",
// docs/specs/015-api/cli.md `document import`): the one conversion the MCP's import_document and the CLI's
// `document import` run, pure. The format is read from the text, then the editor's own importer runs: Mermaid the graph
// path create_document takes (resolveGraphInput, buildGraphTab); Excalidraw the reader and the board scene landing the
// editor's Import runs (@livediagram/board-scene), as a whiteboard tab at the origin; draw.io the editor's importer
// (@livediagram/drawio-import), one tab per page; PlantUML the editor's reader (readPlantUml), its graph the graph path
// Mermaid takes. Each caller names its own next step for a picture (the MCP's upload_image, the CLI's image add).
import {
  buildGraphTab,
  plantUmlNotes,
  readPlantUml,
  resolveGraphInput,
  truncateName,
  type Tab,
} from '@livediagram/document';
import { readExcalidrawEnvelope } from '@livediagram/board-scene/excalidraw/envelope';
import { excalidrawToBoardScene } from '@livediagram/board-scene/excalidraw/scene';
import { landBoardScene } from '@livediagram/board-scene/land';
import type { BoardSceneReport } from '@livediagram/board-scene/report';
import { sniffDrawio } from '@livediagram/drawio-import/envelope';
import { importDrawio } from '@livediagram/drawio-import/import';
import { drawioSceneReport } from '@livediagram/drawio-import/report';
import { IMPORT_DEFAULT_NAME, type ImportFormat } from './mcp/export-history-import';

export {
  IMPORT_DEFAULT_NAME,
  IMPORT_FORMATS,
  IMPORT_TEXT_MAX_CHARS,
  type ImportFormat,
} from './mcp/export-history-import';

/**
 * What one draw.io import may inflate (its compressed pages), in bytes: a Worker has far less memory than the browser
 * tab the editor's 100 MB allows for, and 2,000,000 characters of compressed text rarely inflate past a few MB.
 */
export const IMPORT_DRAWIO_MAX_INFLATED_BYTES = 16 * 1024 * 1024;

export const DRAWIO_TOO_LARGE =
  'Could not read the draw.io file: it inflates past what one import reads here (16 MB). Split its pages into ' +
  'smaller files, or import it in the livediagram editor (Import, draw.io), which reads up to 50 MB.';

/** The format a text is in, read from how it opens: draw.io's own sniff first (its XML, a .drawio.svg, its JSON). */
export function sniffImportFormat(text: string): ImportFormat {
  if (sniffDrawio({ kind: 'text', text }) !== null) return 'drawio';
  const head = text.slice(0, 4096);
  if (/^\s*\{/.test(head)) return 'excalidraw';
  if (/^\s*@start(?:uml|mindmap|wbs|gantt)\b/i.test(head)) return 'plantuml';
  return 'mermaid';
}

/** The text read as tabs (the first named for now; the caller names it), or the words that say what to change. */
export type ImportedTabs =
  { ok: true; tabs: Tab[]; title: string | null; notes: string[] } | { ok: false; error: string };

type GraphArgs = Parameters<typeof resolveGraphInput>[0];

export type ImportOptions = {
  /** A fresh id for each element the landing makes and each tab past the first. */
  mintId: () => string;
  /**
   * What a picture the file carried, landed as an empty frame, needs next, as a sentence: the caller's own steps (the
   * MCP's upload_image, the CLI's image add).
   */
  picturesNext: string;
  /** The graph input's own checks; the MCP adds its icon notes. resolveGraphInput when left out. */
  graphInput?: (args: GraphArgs) => ReturnType<typeof resolveGraphInput>;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Pictures a file carried, which land as empty frames: neither front door uploads a file's own pictures.
const pictureNotes = (pictures: number, next: string): string[] =>
  pictures > 0
    ? [`${plural(pictures, 'picture lands', 'pictures land')} as an empty picture frame: ${next}`]
    : [];

// What the landing left out or changed, in the shared import report's words.
const reportNotes = (report: Pick<BoardSceneReport, 'skipped' | 'degraded'>): string[] => [
  ...report.skipped.map((r) => `Left out (${r.count}): ${r.rule.replace(/\.$/, '')}.`),
  ...report.degraded.map((r) => `Changed (${r.count}): ${r.rule.replace(/\.$/, '')}.`),
];

type Read = (text: string, tabId: string, options: Required<ImportOptions>) => ImportedTabs;

const fromMermaid: Read = (text, tabId, { graphInput }) => {
  const input = graphInput({ mermaid: text });
  // A Mermaid read always answers a graph or an error.
  if (!input.graph) return { ok: false, error: input.error! };
  const tab = buildGraphTab(tabId, IMPORT_DEFAULT_NAME, input.graph, undefined);
  return { ok: true, tabs: [tab], title: input.graph.title ?? null, notes: input.notes ?? [] };
};

const fromPlantUml: Read = (text, tabId, { graphInput }) => {
  const read = readPlantUml(text);
  if (!read.ok) return { ok: false, error: `Could not read the PlantUML: ${read.error}` };
  // Through the graph input's own checks, as a graph argument goes.
  const input = graphInput({ graph: read.graph });
  if (!input.graph) return { ok: false, error: `Could not read the PlantUML: ${input.error}` };
  const tab = buildGraphTab(tabId, IMPORT_DEFAULT_NAME, input.graph, undefined);
  const title = read.graph.title ?? read.graph.sequence?.title ?? null;
  return { ok: true, tabs: [tab], title, notes: [...plantUmlNotes(read), ...(input.notes ?? [])] };
};

const fromExcalidraw: Read = (text, tabId, { mintId, picturesNext }) => {
  // The envelope, then the scene, as the editor's reader (excalidraw/read-text.ts) does, without its paste trace.
  const read = readExcalidrawEnvelope(text);
  if (!read.ok) return { ok: false, error: `Could not read the Excalidraw file: ${read.error}` };
  const scene = excalidrawToBoardScene(read.envelope);
  const landed = landBoardScene(scene, {
    profile: 'whiteboard',
    placement: { kind: 'origin' },
    mintId,
  });
  if (!landed.ok) return { ok: false, error: landed.message };
  // The whiteboard profile's patch: Draw mode and the drawing's background pattern.
  const { name: _name, ...patch } = landed.tabPatch;
  const tab: Tab = {
    id: tabId,
    name: IMPORT_DEFAULT_NAME,
    ...patch,
    elements: landed.elements,
    templateChosen: true,
  };
  const notes = [
    ...pictureNotes(landed.imageRequests.length, picturesNext),
    ...reportNotes(landed.report),
  ];
  return { ok: true, tabs: [tab], title: scene.title?.trim() || null, notes };
};

async function fromDrawio(
  text: string,
  tabId: string,
  { mintId, picturesNext }: Required<ImportOptions>,
): Promise<ImportedTabs> {
  const read = await importDrawio(
    { kind: 'text', text },
    {
      tabIdForPage: (index) => (index === 0 ? tabId : mintId()),
      maxInflatedBytes: IMPORT_DRAWIO_MAX_INFLATED_BYTES,
    },
  );
  if (!read.ok) {
    if (read.reason === 'too-large') return { ok: false, error: DRAWIO_TOO_LARGE };
    return { ok: false, error: `Could not read the draw.io file: ${read.error}` };
  }
  if (read.pages.length === 0)
    return { ok: false, error: 'The draw.io file has no pages to import.' };
  const tabs: Tab[] = read.pages.map((page, index) => ({
    id: page.tabId,
    name: truncateName(page.name.trim() || `Page ${index + 1}`),
    elements: page.elements,
    ...(page.layers ? { layers: page.layers } : {}),
    ...(page.backgroundColor ? { backgroundColor: page.backgroundColor } : {}),
    templateChosen: true,
  }));
  const notes = [
    ...(tabs.length > 1
      ? [`Each of the file’s ${tabs.length} pages became a tab, in the file’s order.`]
      : []),
    ...pictureNotes(read.images.length, picturesNext),
    ...reportNotes(drawioSceneReport(read.report, read.pages)),
  ];
  return { ok: true, tabs, title: read.meta.name?.trim() || null, notes };
}

/** The text read as tabs, or the words that say what to change. */
export async function importedTabs(
  text: string,
  format: ImportFormat,
  tabId: string,
  options: ImportOptions,
): Promise<ImportedTabs> {
  const full = { ...options, graphInput: options.graphInput ?? resolveGraphInput };
  switch (format) {
    case 'plantuml':
      return fromPlantUml(text, tabId, full);
    case 'drawio':
      return fromDrawio(text, tabId, full);
    case 'mermaid':
      return fromMermaid(text, tabId, full);
    case 'excalidraw':
      return fromExcalidraw(text, tabId, full);
  }
}
