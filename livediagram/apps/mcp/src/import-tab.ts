// import_document's text to tabs (docs/specs/024-agents/mcp-export-history-import.md "import_document"): the one
// conversion the CLI's `document import` runs too (@livediagram/agent-verbs/import), with the MCP's own icon notes on
// a graph (graph-input-of.ts) and its own next step for a picture the file carried.
import {
  importedTabs as importedTabsOf,
  type ImportedTabs,
  type ImportFormat,
} from '@livediagram/agent-verbs/import';
import { graphInputOf } from './graph-input-of';

export {
  DRAWIO_TOO_LARGE,
  IMPORT_DRAWIO_MAX_INFLATED_BYTES,
  sniffImportFormat,
  type ImportedTabs,
} from '@livediagram/agent-verbs/import';

/** What a picture landed as an empty frame needs next, through this server's tools. */
export const MCP_PICTURES_NEXT =
  'upload the picture with upload_image, then set the frame’s imageId with update_document.';

/** The text read as tabs, or the words that say what to change. */
export function importedTabs(
  text: string,
  format: ImportFormat,
  tabId: string,
  mintId: () => string = () => crypto.randomUUID(),
): Promise<ImportedTabs> {
  return importedTabsOf(text, format, tabId, {
    mintId,
    picturesNext: MCP_PICTURES_NEXT,
    graphInput: graphInputOf,
  });
}
