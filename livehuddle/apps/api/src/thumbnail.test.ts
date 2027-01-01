import { describeDrawing } from '@liveworkspace/api-core/testing/drawing-suite';
import { drawingDb, resetDrawing, stored } from '@liveworkspace/api-core/testing/drawing-kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DARK_CANVAS_BACKGROUND_COLOR,
  DEFAULT_BACKGROUND_COLOR,
  PEN_INK,
  penColourHex,
} from '@livehuddle/document';
import type { DocumentDTO, DocumentEnv } from './types';

// A canvas drawn for liveworkspace's previews (liveworkspace/docs/specs/006-media/previews.md): the platform stores and serves it, so
// these pin only the drawing. The tab body and its count stamp come through the db layer, mocked here;
// renderElementsToSvg stays real, it's pure.

vi.mock(
  './db',
  async () => (await import('@liveworkspace/api-core/testing/drawing-kit')).drawingDb,
);
// The images' bytes come from the media service (src/media.ts); here, from a stub each test arranges.
vi.mock(
  './media',
  async () => (await import('@liveworkspace/api-core/testing/drawing-kit')).drawingMedia,
);

import { drawDocument } from './thumbnail';

// A deploy with the media service, so a drawing inlines its images.
const ENV = { MEDIA_KEY: 'k' } as unknown as DocumentEnv;

function draw(
  doc: DocumentDTO,
  opts: { tabId?: string | null; community?: boolean; defer?: (p: Promise<unknown>) => void } = {},
): Promise<string | null> {
  return drawDocument(
    ENV,
    doc,
    opts.tabId ?? null,
    opts.defer ? { defer: opts.defer } : {},
    opts.community ?? false,
  );
}

function liveDoc(over: Partial<DocumentDTO> = {}): DocumentDTO {
  return {
    id: 'd1',
    ownerId: 'o1',
    name: 'Document',
    tabs: [],
    shareable: false,
    shareCode: null,
    folderId: null,
    presentation: null,
    teamId: null,
    source: null,
    savedAt: 1000,
    createdAt: 0,
    ownerName: null,
    ownerColor: null,
    // No recorded creation intent (docs/specs/013-workspace/default-folders.md).
    opensIn: null,
    tabKind: null,
    templateFamily: null,
    ...over,
  };
}

describeDrawing({
  draw: (env, item, tabId, opts, community) =>
    drawDocument(env as DocumentEnv, item as DocumentDTO, tabId, opts, community),
  item: liveDoc(),
  shape: 'signpost',
  labelled: 'chair',
  penColourHex,
  PEN_INK,
  counts: true,
  images: true,
  pages: 'every',
  charcoal: '#0d121a',
  appearances: { dark: DARK_CANVAS_BACKGROUND_COLOR, light: DEFAULT_BACKGROUND_COLOR },
  community: {
    // A stored Comment Panel is a retired element (docs/specs/002-project-scope/not-in-livehuddle.md "Retired
    // elements"): even the owner's drawing shows its placeholder, never its thread.
    owner: 'Comment Panel',
    hidden: 'Secret launch plan',
  },
});

// A one-shape first tab, in the on-disk `tabs.data` shape (body minus

beforeEach(resetDrawing);

describe('drawDocument', () => {
  // Plan left livehuddle for liveplanner: a stored Board or Form tab reads as a Diagram tab without its Plan board
  // or its form (dropRetiredPlan), so it has nothing to draw.
  it('draws nothing for a former Board or Form tab', async () => {
    const board = {
      id: 'b1',
      type: 'shape',
      shape: 'plan-board',
      x: 0,
      y: 0,
      width: 1400,
      height: 720,
    };
    drawingDb.getTabBody.mockResolvedValue(
      stored(JSON.stringify({ kind: 'board', elements: [board] })),
    );
    expect(await draw(liveDoc())).not.toContain('plan-board');
    const form = { v: 1, heading: 'Contact Us', sections: [] };
    drawingDb.getTabBody.mockResolvedValue(
      stored(JSON.stringify({ kind: 'form', elements: [], form }), null),
    );
    expect(await draw(liveDoc())).toBeNull();
  });
});
