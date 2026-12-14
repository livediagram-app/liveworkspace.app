import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import {
  excalidrawBuilder,
  excalidrawFile,
  excalidrawText,
} from '@livediagram/board-scene/excalidraw/fixtures';
import { drawioFile } from '@livediagram/drawio-import/build-test-file';
import { MAX_ELEMENTS_PER_TAB, resolveGraphInput } from '@livediagram/document';

// The draw.io importer, answering as a test asks when it asks; the real one otherwise.
const drawio = vi.hoisted(() => ({ answer: null as unknown }));
vi.mock('@livediagram/drawio-import/import', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@livediagram/drawio-import/import')>();
  return {
    importDrawio: (...args: Parameters<typeof actual.importDrawio>) =>
      drawio.answer === null ? actual.importDrawio(...args) : Promise.resolve(drawio.answer),
  };
});

// The Excalidraw reader's scene, given a title when a test asks.
const scene = vi.hoisted(() => ({ title: null as null | string }));
vi.mock('@livediagram/board-scene/excalidraw/scene', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@livediagram/board-scene/excalidraw/scene')>();
  return {
    ...actual,
    excalidrawToBoardScene: (...args: Parameters<typeof actual.excalidrawToBoardScene>) => {
      const out = actual.excalidrawToBoardScene(...args);
      return scene.title === null ? out : { ...out, title: scene.title };
    },
  };
});

import {
  DRAWIO_TOO_LARGE,
  IMPORT_DRAWIO_MAX_INFLATED_BYTES,
  importedTabs,
  sniffImportFormat,
  type ImportOptions,
} from './import-tabs';

// The one conversion import_document and `document import` run (docs/specs/024-agents/mcp-export-history-import.md
// "import_document", docs/specs/015-api/cli.md `document import`): the format read from the text, the editor's own
// importers, and each front door's own next step for a picture.

const drawioFixture = (name: string) =>
  readFileSync(join(__dirname, '../../../packages/drawio-import/src/__fixtures__', name), 'utf8');

function options(extra: Partial<ImportOptions> = {}): ImportOptions {
  let n = 0;
  return { mintId: () => `id-${++n}`, picturesNext: 'add it.', ...extra };
}

const read = (text: string, format: Parameters<typeof importedTabs>[1], extra = {}) =>
  importedTabs(text, format, 't1', options(extra));

describe('sniffImportFormat', () => {
  it('reads the format from how the text opens', () => {
    expect(sniffImportFormat('  {"type":"excalidraw","elements":[]}')).toBe('excalidraw');
    expect(sniffImportFormat('<mxfile host="x">')).toBe('drawio');
    expect(sniffImportFormat('{"version":"24.0.0","pages":[]}')).toBe('drawio');
    expect(sniffImportFormat('@startuml\nA -> B\n@enduml')).toBe('plantuml');
    expect(sniffImportFormat('flowchart LR\n  A --> B')).toBe('mermaid');
  });
});

describe('importedTabs', () => {
  it('reads Mermaid on the graph path, titled or not', async () => {
    const titled = await read('---\ntitle: Checkout\n---\nflowchart LR\n A[Cart] --> B', 'mermaid');
    expect(titled).toMatchObject({ ok: true, title: 'Checkout', notes: [] });
    if (!titled.ok) throw new Error('read');
    expect(titled.tabs).toHaveLength(1);
    expect(titled.tabs[0]!.id).toBe('t1');
    expect(JSON.stringify(titled.tabs[0]!.elements)).toContain('Cart');
    expect(await read('flowchart LR\n A --> B', 'mermaid')).toMatchObject({
      ok: true,
      title: null,
    });
    const bad = await read('pie title Pets\n "Dogs" : 3', 'mermaid');
    expect(bad).toEqual({ ok: false, error: expect.stringMatching(/^Could not read the Mermaid/) });
  });

  it('keeps the notes a caller’s graph input adds', async () => {
    const graphInput: ImportOptions['graphInput'] = (args) => ({
      ...resolveGraphInput(args),
      notes: ['an icon left off'],
    });
    expect(await read('flowchart LR\n A --> B', 'mermaid', { graphInput })).toMatchObject({
      notes: ['an icon left off'],
    });
    const uml = await read('@startuml\nA -> B: hi\n@enduml', 'plantuml', { graphInput });
    expect(uml).toMatchObject({ ok: true, title: null, notes: ['an icon left off'] });
  });

  it('reads PlantUML, titled by its title or its sequence’s, its skipped lines noted', async () => {
    const seq = await read(
      '@startuml\ntitle Login\nUser -> Api: sign in\n== later ==\n@enduml',
      'plantuml',
    );
    expect(seq).toMatchObject({
      ok: true,
      title: 'Login',
      notes: [
        'Lines livediagram does not draw from PlantUML yet, skipped: “== later ==” (1 in all).',
      ],
    });
    const cls = await read('@startuml\ntitle Shop\nclass Order\n@enduml', 'plantuml');
    expect(cls).toMatchObject({ ok: true, title: 'Shop' });
    expect(await read('@startuml\n@enduml', 'plantuml')).toEqual({
      ok: false,
      error: 'Could not read the PlantUML: The PlantUML text holds no diagram.',
    });
    const refused = await read('@startuml\nA -> B\n@enduml', 'plantuml', {
      graphInput: () => ({ error: 'too many nodes' }),
    });
    expect(refused).toEqual({ ok: false, error: 'Could not read the PlantUML: too many nodes' });
  });

  it('lands Excalidraw as a whiteboard that opens in Draw, its pictures noted in the caller’s words', async () => {
    const b = excalidrawBuilder();
    const text = excalidrawText(
      [b.image('f1'), b.text(''), b.rectangle({ backgroundColor: '#ffc9c9' })],
      { type: 'excalidraw', files: excalidrawFile('f1') },
    );
    const out = await read(text, 'excalidraw');
    expect(out).toMatchObject({ ok: true, title: null });
    if (!out.ok) throw new Error('read');
    expect(out.tabs[0]).toMatchObject({ id: 't1', opensIn: 'draw', templateChosen: true });
    expect(out.tabs[0]).not.toHaveProperty('name', 'Excalidraw');
    expect(out.notes[0]).toBe('1 picture lands as an empty picture frame: add it.');
    expect(out.notes).toContain('Left out (1): Empty text boxes were skipped.');
    const two = excalidrawText([b.image('f1'), b.image('f2')], {
      type: 'excalidraw',
      files: { ...excalidrawFile('f1'), ...excalidrawFile('f2') },
    });
    expect(await read(two, 'excalidraw')).toMatchObject({
      notes: ['2 pictures land as an empty picture frame: add it.'],
    });
    // A board scene with a title (another reader's: Excalidraw's own files carry none) names the document.
    scene.title = ' Sketch ';
    try {
      const titled = await read(
        excalidrawText([b.rectangle({})], { type: 'excalidraw' }),
        'excalidraw',
      );
      expect(titled).toMatchObject({ ok: true, title: 'Sketch', notes: [] });
    } finally {
      scene.title = null;
    }
  });

  it('refuses Excalidraw it cannot read, or past what a tab holds', async () => {
    expect(await read('{"type":"excalidraw","elements":[', 'excalidraw')).toEqual({
      ok: false,
      error: "Could not read the Excalidraw file: This Excalidraw scene isn't valid JSON.",
    });
    const b = excalidrawBuilder();
    const many = Array.from({ length: MAX_ELEMENTS_PER_TAB + 1 }, (_, i) =>
      b.rectangle({ x: i, y: 0 }),
    );
    expect(await read(excalidrawText(many), 'excalidraw')).toEqual({
      ok: false,
      error: expect.stringContaining('elements a tab can hold'),
    });
  });

  it('makes a tab of each draw.io page, the first on the id asked for', async () => {
    const out = await read(drawioFixture('multi-page.compressed.drawio'), 'drawio');
    if (!out.ok) throw new Error('read');
    expect(out.tabs.map((t) => [t.id, t.name, t.elements.length])).toEqual([
      ['t1', 'Overview', 9],
      [expect.stringMatching(/^id-/), 'Detail', 8],
      [expect.stringMatching(/^id-/), 'Scratch', 0],
    ]);
    expect(out.notes).toContain('Each of the file’s 3 pages became a tab, in the file’s order.');
    const one = await read(drawioFile(3, true), 'drawio');
    expect(one).toMatchObject({ ok: true, title: 'Pipeline' });
    if (!one.ok) throw new Error('read');
    expect(one.notes.some((n) => n.startsWith('Each of'))).toBe(false);
    const pictures = await read(drawioFixture('cloud-architecture.drawio'), 'drawio');
    expect(pictures).toMatchObject({
      notes: expect.arrayContaining(['1 picture lands as an empty picture frame: add it.']),
    });
  });

  it('refuses a draw.io file it cannot read, or one that inflates past the budget', async () => {
    expect(await read('<mxfile></mxfile>', 'drawio')).toEqual({
      ok: false,
      error: 'Could not read the draw.io file: This draw.io file has no pages.',
    });
    const spaces = new Uint8Array(IMPORT_DRAWIO_MAX_INFLATED_BYTES + 1).fill(0x20);
    const bomb = drawioFile(1, false).replace(
      /<mxGraphModel[\s\S]*<\/mxGraphModel>/,
      deflateRawSync(spaces).toString('base64'),
    );
    expect(await read(bomb, 'drawio')).toEqual({ ok: false, error: DRAWIO_TOO_LARGE });
  });

  it('names an unnamed page by its place, keeps its layers and background, and refuses a file of no pages', async () => {
    const page = {
      tabId: 't1',
      name: ' ',
      elements: [],
      layers: [{ id: 'l' }],
      backgroundColor: '#fff',
    };
    const empty = { images: [], report: { notes: [] }, meta: {} };
    drawio.answer = { ok: true, ...empty, pages: [page] };
    try {
      const out = await read('<mxfile/>', 'drawio');
      expect(out).toMatchObject({
        ok: true,
        title: null,
        tabs: [{ id: 't1', name: 'Page 1', layers: [{ id: 'l' }], backgroundColor: '#fff' }],
      });
      drawio.answer = { ok: true, ...empty, pages: [] };
      expect(await read('<mxfile/>', 'drawio')).toEqual({
        ok: false,
        error: 'The draw.io file has no pages to import.',
      });
    } finally {
      drawio.answer = null;
    }
  });
});
