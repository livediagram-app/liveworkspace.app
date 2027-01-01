import { describeDrawing } from '@liveworkspace/api-core/testing/drawing-suite';
import { drawingDb, PNG, resetDrawing, stored } from '@liveworkspace/api-core/testing/drawing-kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PEN_INK, penColourHex } from '@livedesign/design';
import type { DesignDTO, DesignEnv } from './types';

// A design drawn for liveworkspace's previews (liveworkspace/docs/specs/006-media/previews.md): the platform stores and serves it, so
// these pin only the drawing. The tab body and its count stamp come through the db layer, mocked here;
// renderElementsToSvg stays real, it's pure.

vi.mock(
  './db',
  async () => (await import('@liveworkspace/api-core/testing/drawing-kit')).drawingDb,
);
// The component library (docs/specs/009-elements/components.md): the mains a drawing's instances use.
const library = vi.hoisted(() => ({ readComponentsById: vi.fn(async () => [] as unknown[]) }));
vi.mock('./db/components', () => library);
// The images' bytes come from the media service (src/media.ts); here, from a stub each test arranges.
vi.mock(
  './media',
  async () => (await import('@liveworkspace/api-core/testing/drawing-kit')).drawingMedia,
);

import { drawDesign } from './thumbnail';

// A deploy with the media service, so a drawing inlines its images.
const ENV = { MEDIA_KEY: 'k' } as unknown as DesignEnv;

function draw(
  doc: DesignDTO,
  opts: { tabId?: string | null; defer?: (p: Promise<unknown>) => void } = {},
): Promise<string | null> {
  return drawDesign(ENV, doc, opts.tabId ?? null, opts.defer ? { defer: opts.defer } : {});
}

function liveDoc(over: Partial<DesignDTO> = {}): DesignDTO {
  return {
    id: 'd1',
    ownerId: 'o1',
    name: 'Document',
    tabs: [],
    shareable: false,
    shareCode: null,
    folderId: null,
    teamId: null,
    source: null,
    savedAt: 1000,
    createdAt: 0,
    ownerName: null,
    ownerColor: null,
    // No recorded creation intent (docs/specs/013-workspace/default-folders.md).
    opensIn: null,
    tabKind: null,
    ...over,
  };
}

describeDrawing({
  draw: (env, item, tabId, opts) => drawDesign(env as DesignEnv, item as DesignDTO, tabId, opts),
  item: liveDoc(),
  shape: 'square',
  labelled: 'square',
  penColourHex,
  PEN_INK,
  counts: true,
  images: true,
  pages: 'first',
  charcoal: '<rect x="1" y="1" width="98" height="78"',
  appearances: null,
  community: null,
});

// A one-shape first tab, in the on-disk `tabs.data` shape (body minus
// id + name — see db/tabs.ts upsertTab).
const TAB_DATA = JSON.stringify({
  elements: [{ id: 'e1', type: 'shape', shape: 'square', x: 0, y: 0, width: 100, height: 80 }],
});

beforeEach(resetDrawing);

describe('drawDesign', () => {
  it("draws an instance as its main's elements, reading only the mains the tab uses", async () => {
    const data = JSON.stringify({
      elements: [
        {
          id: 'i1',
          type: 'shape',
          shape: 'instance',
          componentId: 'c1',
          x: 0,
          y: 0,
          width: 200,
          height: 80,
        },
      ],
    });
    drawingDb.getTabBody.mockResolvedValue(stored(data));
    library.readComponentsById.mockResolvedValueOnce([
      {
        id: 'c1',
        name: 'Nav',
        width: 100,
        height: 40,
        elements: [
          {
            id: 'e1',
            type: 'shape',
            shape: 'square',
            x: 0,
            y: 0,
            width: 100,
            height: 40,
            label: 'Main nav',
          },
        ],
        updatedAt: 1,
      },
    ]);
    expect(await draw(liveDoc())).toContain('Main nav');
    expect(library.readComponentsById).toHaveBeenCalledWith(ENV, ['c1']);
    library.readComponentsById.mockClear();
    drawingDb.getTabBody.mockResolvedValue(stored(TAB_DATA));
    await draw(liveDoc());
    expect(library.readComponentsById).not.toHaveBeenCalled();
  });
});

// docs/specs/031-photo/photo-store.md "Previews", docs/specs/032-model/model-pages.md "Exports and other views".
describe('a drawing of a tab with no elements', () => {
  const PREVIEW = 'e'.repeat(22);
  const page = (kind: string) => [{ id: 'p1', orientation: 'portrait', size: kind, kind }];
  const photo = {
    pages: page('photo'),
    photos: { p1: { width: 40, height: 30, rev: 1, preview: PREVIEW, layers: [{ id: 'l1' }] } },
    elements: [],
  };

  it("draws a photo page as its preview, among the blobs the tab's own id holds", async () => {
    drawingDb.getTabBody.mockResolvedValue(stored(JSON.stringify(photo), 0));
    const asked: unknown[][] = [];
    const env = {
      DESIGN_DB: {
        prepare: () => ({
          bind: (...args: unknown[]) => ({
            all: async () => {
              asked.push(args);
              return { results: args[0] === 't1' ? [{ blob_id: PREVIEW }] : [] };
            },
          }),
        }),
      },
      PHOTO_BLOBS: { get: async () => ({ ...PNG, httpMetadata: { contentType: 'image/webp' } }) },
    } as unknown as DesignEnv;
    const out = await drawDesign(env, liveDoc(), null);
    expect(asked.map(([tabId]) => tabId)).toEqual(['t1']);
    expect(out).toContain('data:image/webp;base64,AQIDBA==');
  });

  it('draws a model page', async () => {
    const box = { id: 'a', kind: 'box', size: [10, 10, 10], at: [0, 0, 0], turn: [0, 0, 0] };
    const models = { p1: { parts: [{ ...box, colour: '#3b82f6' }] } };
    drawingDb.getTabBody.mockResolvedValue(
      stored(JSON.stringify({ pages: page('model'), models, elements: [] }), 0),
    );
    expect(await draw(liveDoc())).toMatch(/^<svg /);
  });
});
