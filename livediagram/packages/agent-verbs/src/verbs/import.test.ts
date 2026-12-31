import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  excalidrawBuilder,
  excalidrawFile,
  excalidrawText,
} from '@livediagram/board-scene/excalidraw/fixtures';
import { drawioFile } from '@livediagram/drawio-import/build-test-file';
import { contextOf, fakeApi, library } from '../testing/fake-api';
import { IMPORT_TEXT_MAX_CHARS } from '../mcp/export-history-import';
import { CLI_PICTURES_NEXT, documentImport } from './import';

// `document import` (docs/specs/015-api/cli.md "Commands"): the MCP's import_document from the terminal, the one
// conversion run on the machine, the document made by POST /api/documents.

type Created = {
  id: string;
  name: string;
  source: string;
  intent: { mode: string };
  folderId?: string;
  teamId?: string;
  tabs: { id: string; name: string; elements: unknown[]; opensIn?: string }[];
};

const MERMAID = '---\ntitle: Checkout\n---\nflowchart LR\n  A[Cart] --> B[Ship]';

const folders = {
  '/folders': {
    folders: [
      { id: 'f0000001-games', name: 'Minigames', parentId: null, teamId: null, ownerId: 'u' },
    ],
  },
};
const team = {
  '/teams': { teams: [{ id: 'team1', name: 'Platform' }] },
  '/teams/team1/library': {
    documents: [],
    folders: [{ id: 'f0000002-infra', name: 'Infra', parentId: null, teamId: 'team1' }],
  },
};

// The api answering a create with the document it made, filed where `filed` says.
function setUp(
  files: Record<string, string>,
  routes: Record<string, unknown> = {},
  filed: string | null = null,
) {
  const created: Created[] = [];
  const api = fakeApi({
    ...library,
    ...routes,
    '/documents': async (request: Request) => {
      if (request.method === 'GET') return Response.json(library['/documents']);
      const body = (await request.json()) as Created;
      created.push(body);
      return Response.json(
        {
          document: {
            id: body.id,
            name: body.name,
            tabs: body.tabs,
            folderId: body.folderId ?? filed,
          },
        },
        { status: 201 },
      );
    },
  });
  const ctx = contextOf(api, [], [], {
    readInput: async (path) => {
      if (!(path in files)) throw new Error(`no input ${path}`);
      return files[path]!;
    },
  });
  return { ctx, created, api };
}

describe('document import', () => {
  it('makes a document from Mermaid, named by its title, filed in My Work, marked as the CLI’s', async () => {
    const { ctx, created, api } = setUp({ 'a.mmd': MERMAID });
    const out = await documentImport.run!(ctx, { file: 'a.mmd' });
    expect(created).toHaveLength(1);
    const [doc] = created;
    expect(doc).toMatchObject({
      id: 'new-2',
      name: 'Checkout',
      source: 'cli',
      intent: { mode: 'diagram' },
    });
    expect(doc!.folderId).toBeUndefined();
    expect(doc!.tabs).toHaveLength(1);
    expect(doc!.tabs[0]).toMatchObject({ id: 'new-1', name: 'Checkout' });
    expect(out).toMatchObject({
      id: 'new-2',
      name: 'Checkout',
      format: 'mermaid',
      tabCount: 1,
      elementCount: doc!.tabs[0]!.elements.length,
      folder: 'My Work',
      url: 'https://www.livediagram.app/document/new-2',
      notes: [],
    });
    expect(documentImport.text!(out)).toEqual([
      '+ document new-2 "Checkout" · 1 tab · from mermaid · in My Work · https://www.livediagram.app/document/new-2',
    ]);
    expect(documentImport.quiet!(out)).toEqual(['new-2']);
    expect(api.calls).toEqual(['/documents', '/teams']);
  });

  it('lands an Excalidraw drawing in Draw under the name given, its pictures noted with the CLI’s next step', async () => {
    const b = excalidrawBuilder();
    const text = excalidrawText([b.image('f1'), b.rectangle({ backgroundColor: '#ffc9c9' })], {
      type: 'excalidraw',
      files: excalidrawFile('f1'),
    });
    const logs: string[] = [];
    const { ctx, created } = setUp({ '-': text });
    const out = await documentImport.run!(
      { ...ctx, log: (line) => void logs.push(line) },
      { file: '-', name: 'Sketch' },
    );
    expect(created[0]!.intent.mode).toBe('draw');
    expect(created[0]!.tabs[0]).toMatchObject({ name: 'Sketch', opensIn: 'draw' });
    expect(logs).toContain('import excalidraw');
    const note = `1 picture lands as an empty picture frame: ${CLI_PICTURES_NEXT}`;
    expect(out.notes).toEqual([note]);
    expect(documentImport.text!(out)).toEqual([
      '+ document new-4 "Sketch" · 1 tab · from excalidraw · in My Work · https://www.livediagram.app/document/new-4',
      `Note: ${note}`,
    ]);
  });

  it('makes a tab of each draw.io page, and names the default folder the api filed it in', async () => {
    const { ctx, created } = setUp({ 'p.drawio': drawioFile(2, true) }, folders, 'f0000001-games');
    const out = await documentImport.run!(ctx, { file: 'p.drawio', format: 'drawio' });
    expect(created[0]!.name).toBe('Pipeline');
    expect(out).toMatchObject({ format: 'drawio', tabCount: 1, folder: 'Minigames' });
    const multi = readFileSync(
      join(__dirname, '../../../drawio-import/src/__fixtures__/multi-page.drawio'),
      'utf8',
    );
    const pages = setUp({ 'm.drawio': multi });
    const many = await documentImport.run!(pages.ctx, { file: 'm.drawio' });
    expect(pages.created[0]!.tabs.map((t) => t.name)).toEqual(['Overview', 'Detail', 'Scratch']);
    expect(many.notes).toContain('Each of the file’s 3 pages became a tab, in the file’s order.');
    expect(documentImport.text!(many)[0]).toContain(' · 3 tabs · from drawio · ');
    const untitled = setUp({ 'u.mmd': 'flowchart LR\n A --> B' });
    expect((await documentImport.run!(untitled.ctx, { file: 'u.mmd' })).name).toBe(
      'Imported diagram',
    );
    const lost = setUp({ 'p.drawio': drawioFile(2, true) }, folders, 'gone');
    expect((await documentImport.run!(lost.ctx, { file: 'p.drawio' })).folder).toBe(
      'your default folder',
    );
  });

  it('files it in the folder --folder names, a team’s with its team', async () => {
    const mine = setUp({ 'a.mmd': MERMAID }, folders);
    const out = await documentImport.run!(mine.ctx, { file: 'a.mmd', folder: 'minigames' });
    expect(mine.created[0]).toMatchObject({ folderId: 'f0000001-games' });
    expect(mine.created[0]!.teamId).toBeUndefined();
    expect(out.folder).toBe('Minigames');
    const theirs = setUp({ 'a.mmd': MERMAID }, { ...folders, ...team });
    const filed = await documentImport.run!(theirs.ctx, { file: 'a.mmd', folder: 'Infra' });
    expect(theirs.created[0]).toMatchObject({ folderId: 'f0000002-infra', teamId: 'team1' });
    expect(filed.folder).toBe('Infra');
  });

  it('refuses a folder it cannot find before reading the file', async () => {
    const { ctx, created } = setUp({ 'a.mmd': MERMAID }, folders);
    await expect(
      documentImport.run!(ctx, { file: 'a.mmd', folder: 'Nowhere' }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
    });
    expect(created).toEqual([]);
  });

  it('refuses an empty file, one past the limit, and one it cannot read, writing nothing', async () => {
    const { ctx, created } = setUp({
      '-': '  \n',
      'big.mmd': 'x'.repeat(IMPORT_TEXT_MAX_CHARS + 1),
      'bad.excalidraw': '{"type":"excalidraw","elements":[',
      'mind.puml': '@startmindmap\n* root\n@endmindmap',
    });
    await expect(documentImport.run!(ctx, { file: '-' })).rejects.toMatchObject({
      status: 400,
      code: 'invalid_value',
      message: 'stdin is empty: nothing to import',
      hint: expect.stringContaining('--format'),
    });
    await expect(documentImport.run!(ctx, { file: 'big.mmd' })).rejects.toMatchObject({
      message: expect.stringContaining('big.mmd is 2,000,001 characters, past the 2,000,000'),
    });
    await expect(documentImport.run!(ctx, { file: 'bad.excalidraw' })).rejects.toMatchObject({
      message: "Could not read the Excalidraw file: This Excalidraw scene isn't valid JSON.",
    });
    await expect(documentImport.run!(ctx, { file: 'mind.puml' })).rejects.toMatchObject({
      message: expect.stringContaining('Could not read the PlantUML: PlantUML @startmindmap'),
    });
    expect(created).toEqual([]);
  });
});
