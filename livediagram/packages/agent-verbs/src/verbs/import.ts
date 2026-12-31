// `document import` (docs/specs/015-api/cli.md "Commands"): the MCP's import_document from the terminal. A new document
// from a Mermaid, PlantUML, Excalidraw or draw.io file, read on the machine by the one conversion the MCP runs
// (../import-tabs.ts, loaded only when the command runs, so the importers never weigh on the CLI's start), then made by
// POST /api/documents as `document create` makes one. What could not be carried over is said, one `Note:` line each.

import { z } from 'zod';
import { creationIntentOf, type DocumentResponse } from '@livediagram/api-schema';
import { truncateName } from '@livediagram/document';
import { ownSpaceName } from '@liveworkspace/agent-verbs/spaces';
import { defineVerb, VerbRefusal, type VerbContext } from '../define';
import { readLibraries } from '../find-documents';
import { folderChoices, resolveFolderRef, type FolderChoice } from '../folders';
import {
  IMPORT_DEFAULT_NAME,
  IMPORT_FORMATS,
  IMPORT_TEXT_MAX_CHARS,
} from '../mcp/export-history-import';

const HINT =
  'a .mmd, .puml, .excalidraw or .drawio file, or --format: livediagram document import --help';

/** What a picture the file carried, landed as an empty frame, needs next, through this CLI. */
export const CLI_PICTURES_NEXT =
  'add the picture with livediagram image add <file>, then set the frame’s imageId with livediagram element set.';

// Said when the default folder the api filed it in is not among the person's folders as read.
const UNNAMED_DEFAULT_FOLDER = 'your default folder';

function refuse(message: string): never {
  throw new VerbRefusal({ status: 400, code: 'invalid_value', message, hint: HINT });
}

// The folder a document was filed in, as a path: the one --folder named, else read back from where the api put it.
async function folderLabel(
  ctx: VerbContext,
  asked: FolderChoice | null,
  filed: string | null | undefined,
): Promise<string> {
  if (asked) return asked.path;
  // At the top of their own space, by its name.
  if (!filed) return ownSpaceName(ctx.api);
  const found = folderChoices(await readLibraries(ctx.api)).find((c) => c.id === filed);
  return found?.path ?? UNNAMED_DEFAULT_FOLDER;
}

const REF_LENGTH = 8;

export const documentImport = defineVerb({
  id: 'document.import',
  summary: 'Import a Mermaid, PlantUML, Excalidraw or draw.io file as a new document',
  description:
    'Makes a new document from a diagram drawn in another tool, read by the same importers as the editor’s Import and the MCP’s import_document: Mermaid or PlantUML text, an Excalidraw file (keeps its colours, opens in Draw) or a draw.io file (each page a tab). The format is read from the text unless --format names it. Prints its ref, name and link, then a Note: line for each thing it could not carry over.',
  behaviour: 'write',
  input: z.object({
    file: z.string().min(1).describe('The file to import, or - for stdin'),
    format: z
      .enum(IMPORT_FORMATS)
      .optional()
      .describe('mermaid, excalidraw, drawio or plantuml; read from the text when left out'),
    name: z
      .string()
      .min(1)
      .optional()
      .describe('The new document’s name; the file’s own title, else "Imported diagram"'),
    folder: z
      .string()
      .min(1)
      .optional()
      .describe('A folder (name, id prefix, from folder ls); the default folder when left out'),
  }),
  output: z.object({
    text: z.string(),
    id: z.string(),
    name: z.string(),
    format: z.enum(IMPORT_FORMATS),
    tabCount: z.number(),
    elementCount: z.number(),
    folder: z.string(),
    url: z.string(),
    notes: z.array(z.string()),
  }),
  run: async (ctx, input) => {
    const named = input.file === '-' ? 'stdin' : input.file;
    const text = await ctx.readInput(input.file);
    if (text.trim() === '') refuse(`${named} is empty: nothing to import`);
    if (text.length > IMPORT_TEXT_MAX_CHARS)
      refuse(
        `${named} is ${text.length.toLocaleString('en-GB')} characters, past the ${IMPORT_TEXT_MAX_CHARS.toLocaleString('en-GB')} one import reads; split it, or import it in the livediagram editor`,
      );
    // The folder is resolved before anything is read or written, so a wrong one costs nothing.
    const asked =
      input.folder === undefined
        ? null
        : resolveFolderRef(folderChoices(await readLibraries(ctx.api)), input.folder, '--folder');
    const { importedTabs, sniffImportFormat } = await import('../import-tabs');
    const format = input.format ?? sniffImportFormat(text);
    ctx.log(`import ${format}`);
    const tabId = ctx.newId();
    const read = await importedTabs(text, format, tabId, {
      mintId: ctx.newId,
      picturesNext: CLI_PICTURES_NEXT,
    });
    if (!read.ok) refuse(read.error);
    const name = truncateName(input.name ?? read.title ?? IMPORT_DEFAULT_NAME);
    // One tab takes the document's name; a draw.io file's tabs keep their pages' names.
    const [first, ...rest] = read.tabs;
    const tab = rest.length === 0 ? { ...first!, name } : first!;
    const tabs = [tab, ...rest];
    const id = ctx.newId();
    const { document } = await ctx.api.json<DocumentResponse>('/documents', {
      method: 'POST',
      body: JSON.stringify({
        id,
        name,
        tabs,
        source: 'cli',
        intent: creationIntentOf(tab, null),
        ...(asked ? { folderId: asked.id, ...(asked.teamId ? { teamId: asked.teamId } : {}) } : {}),
      }),
    });
    const folder = await folderLabel(ctx, asked, document.folderId);
    const url = `${ctx.host}/document/${document.id}`;
    const count = tabs.length;
    return {
      id: document.id,
      name: document.name,
      format,
      tabCount: count,
      elementCount: tabs.reduce((n, t) => n + t.elements.length, 0),
      folder,
      url,
      notes: read.notes,
      text: `+ document ${document.id.slice(0, REF_LENGTH)} ${JSON.stringify(document.name)} · ${count} tab${count === 1 ? '' : 's'} · from ${format} · in ${folder} · ${url}`,
    };
  },
  text: ({ text, notes }) => [text, ...notes.map((note) => `Note: ${note}`)],
  quiet: ({ id }) => [id],
  cli: {
    positionals: ['file'],
    examples: [
      'livediagram document import board.excalidraw --name "Whiteboard"',
      'livediagram document import network.drawio --folder Infra',
    ],
    prints:
      '+ document <ref> "<name>" · <n> tabs · from <format> · in <folder> · <link>, then a Note: line each',
  },
});
