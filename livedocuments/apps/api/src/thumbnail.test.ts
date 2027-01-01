import { describeDrawing } from '@liveworkspace/api-core/testing/drawing-suite';
import { vi } from 'vitest';
import { PEN_INK, penColourHex } from '@livedocuments/document';
import type { DocumentDTO, DocumentEnv } from './types';

// A document drawn for liveworkspace's previews (liveworkspace/docs/specs/006-media/previews.md): the platform stores and serves it,
// so these pin only the drawing. The tab body comes through the db layer, mocked here; the renderers stay real,
// they're pure.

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
    ...over,
  };
}

describeDrawing({
  draw: (env, item, tabId) => drawDocument(env as DocumentEnv, item as DocumentDTO, tabId),
  item: liveDoc(),
  shape: 'square',
  labelled: 'square',
  penColourHex,
  PEN_INK,
  counts: false,
  images: true,
  pages: 'first',
  charcoal: null,
  appearances: null,
  community: null,
});

// A one-shape first tab, in the on-disk `tabs.data` shape (body minus
