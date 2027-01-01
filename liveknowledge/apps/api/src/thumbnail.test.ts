import { describeDrawing } from '@liveworkspace/api-core/testing/drawing-suite';
import { drawingDb, resetDrawing, stored } from '@liveworkspace/api-core/testing/drawing-kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_KNOWLEDGE_STYLE,
  KNOWLEDGE_LIGHT_GROUND,
  LIME_ACCENT,
  PEN_INK,
  knowledgeLightGround,
  knowledgeThemeAccent,
  penColourHex,
  type KnowledgeStyle,
} from '@liveknowledge/document';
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

import { drawDocument, firstPageHasElements } from './thumbnail';

// A deploy with the media service, so a drawing inlines its images.
const ENV = { MEDIA_KEY: 'k' } as unknown as DocumentEnv;

const draw = (doc: DocumentDTO, tabId: string | null = null) => drawDocument(ENV, doc, tabId);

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
    knowledgeSettings: { reviewEvery: 90 },
    knowledgeStyle: DEFAULT_KNOWLEDGE_STYLE,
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

beforeEach(resetDrawing);

describe('drawDocument', () => {
  it('draws a page of writing with no elements, a knowledgebase page, and nothing for one with no words', async () => {
    const page = { id: 'p1', kind: 'article', flow: 'art-1' };
    const title = (text: string) => ({
      id: 't',
      type: 'paragraph',
      style: 'title',
      runs: [{ text }],
    });
    drawingDb.getTabBody.mockResolvedValue(
      stored(
        JSON.stringify({
          elements: [],
          pages: [page],
          articles: { 'art-1': { blocks: [title('Start Here')] } },
        }),
      ),
    );
    expect(await draw(liveDoc())).toContain('<svg');
    drawingDb.getTabBody.mockResolvedValue(
      stored(
        JSON.stringify({
          elements: [],
          pages: [page],
          articles: { 'art-1': { blocks: [title(' ')] } },
        }),
      ),
    );
    expect(await draw(liveDoc())).toBeNull();
  });

  it('counts a page of writing as something to show on a Community card', async () => {
    const title = { id: 't', type: 'paragraph', style: 'title', runs: [{ text: 'Start Here' }] };
    drawingDb.getTabBody.mockResolvedValue(
      stored(JSON.stringify({ elements: [], articles: { 'art-1': { blocks: [title] } } })),
    );
    expect(await firstPageHasElements(ENV, 'd1')).toBe(true);
    drawingDb.getTabBody.mockResolvedValue(stored(JSON.stringify({ elements: [] })));
    expect(await firstPageHasElements(ENV, 'd1')).toBe(false);
  });
});

// A knowledgebase previews in its Knowledgebase Style (docs/specs/030-knowledgebase/page-surface.md "Knowledgebase
// Style"; liveworkspace/docs/specs/006-media/previews.md "The export door"): no tab stores a style, so the drawing
// reads it from the document.
describe('a drawing in the Knowledgebase Style', () => {
  const page = { id: 'p1', kind: 'article', flow: 'art-1' };
  const WRITING = JSON.stringify({
    elements: [],
    pages: [page],
    articles: {
      'art-1': {
        blocks: [
          { id: 't', type: 'paragraph', style: 'title', runs: [{ text: 'Team Handbook' }] },
          { id: 'h', type: 'paragraph', style: 'h1', runs: [{ text: 'How We Work' }] },
          {
            id: 'b',
            type: 'paragraph',
            runs: [{ text: 'Write it down once, where everyone looks.' }],
          },
        ],
      },
    },
  });
  const drawIn = async (knowledgeStyle: KnowledgeStyle) => {
    drawingDb.getTabBody.mockResolvedValue(stored(WRITING));
    return (await draw(liveDoc({ knowledgeStyle })))!;
  };

  it('draws each look in its own ground, accent and typeface', async () => {
    const everyday = await drawIn(DEFAULT_KNOWLEDGE_STYLE);
    const steel: KnowledgeStyle = {
      ...DEFAULT_KNOWLEDGE_STYLE,
      theme: 'steel',
      headingFont: 'lora',
      bodyFont: 'lora',
    };
    const styled = await drawIn(steel);
    // The ground: white paper under the product's own theme, the theme's pale wash under another.
    expect(everyday).toContain(`fill="${KNOWLEDGE_LIGHT_GROUND}"`);
    expect(styled).toContain(`fill="${knowledgeLightGround('steel')}"`);
    expect(knowledgeLightGround('steel')).not.toBe(KNOWLEDGE_LIGHT_GROUND);
    // The heading in the writing's accent: lime, then the theme's own.
    expect(everyday).toContain(LIME_ACCENT);
    expect(styled).not.toContain(LIME_ACCENT);
    expect(styled.toLowerCase()).toContain(knowledgeThemeAccent('steel').toLowerCase());
    // The typeface, by its family's stack: a Worker's picture cannot load a web font, so it falls back to serif.
    expect(styled).toMatch(/font-family="[^"]*Lora[^"]*serif/);
    expect(everyday).not.toMatch(/Lora/);
  });

  it('draws a picked accent over the theme’s own', async () => {
    const out = await drawIn({ ...DEFAULT_KNOWLEDGE_STYLE, theme: 'ocean', accent: '#7c3aed' });
    expect(out).toContain('#7c3aed');
  });

  it('draws the Everyday look for a document that carries no style', async () => {
    drawingDb.getTabBody.mockResolvedValue(stored(WRITING));
    const out = (await drawDocument(ENV, { id: 'd1', name: 'Document' }, null))!;
    expect(out).toContain(LIME_ACCENT);
  });
});
