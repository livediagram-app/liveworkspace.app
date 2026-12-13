import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { POSTER_SLIDE_LAYOUTS, type PosterSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Media, "Posters and social graphics" (Work Tracker 1765): each
// poster slide's text slots filled through the MCP, as an agent fills them (change_pages with a layout and its text),
// with words from other walks of life, most longer than the samples. Every word given lands on the slide, and every
// text fits its box at the size it is drawn: none spills, none is cut. Social Post's side words (the series' name, the
// account, the count and what comes next) sit beside its square on a 16:9 slide only: a 4:3 slide has no room for them.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
};

const REAL: Record<PosterSlideLayoutId, Text> = {
  'slide-poster-headline': {
    title: 'Every child leaves school able to swim.',
    subtitle: 'Free lessons at every leisure centre in the borough this summer.',
    body: ['CALDER VALLEY · SWIM SAFE 2027', 'calderswim.org.uk'],
    figures: ['ISSUE 2'],
  },
  'slide-poster-number': {
    title: 'meals cooked from surplus food that would have gone to landfill.',
    subtitle: 'Source: Northside Community Kitchen annual report, 2026',
    body: ['MEALS SERVED THIS YEAR'],
    figures: ['48,000'],
  },
  'slide-poster-picture': {
    title: 'Light on the Water',
    subtitle: 'Opens',
    body: [
      '21 June, 10:00',
      'Gallery',
      'Harbour Arts Centre',
      'Forty photographs of the estuary at dawn',
      'FREE',
    ],
  },
  'slide-quote-card': {
    title: 'The garden gave my mum her Saturdays back, and gave me a reason to visit.',
    body: ['Priya Raman', 'Volunteer since 2024, Eastfield allotments', '@eastfieldgrows'],
    figures: ['“'],
  },
  'slide-poster-launch': {
    title: 'Cartwheel',
    body: [
      'NOW OPEN',
      '12 APRIL',
      'cartwheelbakery.co.uk',
      'A neighbourhood bakery with sourdough out of the oven by seven every morning.',
    ],
  },
  'slide-social-post': {
    title: 'Water your seedlings from below, never from above.',
    subtitle: 'Wet leaves rot; the roots drink what they need from the tray.',
    body: ['WEEK 5 OF 12', 'growwithkai.com', 'SEED SCHOOL', '@growwithkai', 'Next: thinning out'],
    figures: ['05 / 12'],
  },
  'slide-event-card': {
    title: 'Spring Choir Concert',
    subtitle: 'Doors',
    body: [
      'SAVE THE EVENING',
      'Apr',
      'Saturday · 2027',
      'ST MARY’S COMMUNITY CHOIR',
      'Venue',
      'St Mary’s Church, York',
      'Folk songs, a world premiere and tea and cake in the interval.',
      'Tickets at stmaryschoir.org',
    ],
    figures: ['26', '19:00'],
  },
};

// The side words Social Post sets beside its square on a 16:9 slide only.
const SIDE_ONLY = new Set(['SEED SCHOOL', '@growwithkai', 'Next: thinning out', '05 / 12']);

const counter = (prefix: string) => {
  let n = 0;
  return () => `${prefix}-${++n}`;
};

// An API that applies the pages the MCP sends, as the document's room does, and keeps the tab it made.
function applyingApi() {
  let tab: Tab = { id: 't1', name: 'Slides', elements: [] };
  const handler = async (request: Request): Promise<Response> => {
    const path = new URL(request.url).pathname.replace(/^\/api/, '');
    if (path.endsWith('/events')) return new Response(null, { status: 204 });
    if (path.endsWith('/pages')) {
      const { pages } = await request.json<{ pages: PageChange[] }>();
      const out = applyPageChanges(tab, pages, { page: counter('pg'), flow: counter('art') });
      if ('refusal' in out) return Response.json({ error: out.refusal }, { status: 400 });
      tab = out.tab;
      return Response.json({
        tab: { id: 't1', rev: 2 },
        lines: out.lines,
        pages: pageSummaries(out.tab, out.laid),
        articles: [],
        changesetId: null,
      });
    }
    if (/\/tabs\/[^/]+$/.test(path)) return Response.json({ tab: { ...tab, rev: 1 } });
    return Response.json({
      document: { id: 'd1', name: 'Deck', tabs: [{ id: 't1', name: 'Slides', orderIndex: 0 }] },
    });
  };
  return { handler, tab: () => tab };
}

const words = (t: Text) => [t.title, t.subtitle ?? [], t.body ?? [], t.figures ?? []].flat();
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');

describe('the poster slides filled through the MCP', () => {
  it('has realistic words for every poster layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(POSTER_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of POSTER_SLIDE_LAYOUTS) {
    it(`${layout.id}: every slot takes its words and every text fits its box`, async () => {
      const api = applyingApi();
      const client = await connectTestClient(api.handler);
      const text = REAL[layout.id];
      for (const size of ['slide', 'slide-classic'] as const) {
        const out = (await client.callTool({
          name: 'change_pages',
          arguments: {
            documentId: 'd1',
            changes: [{ op: 'add', kind: 'slide', size, layout: layout.id, text }],
          },
        })) as { isError?: boolean; content: { text: string }[] };
        expect(out.isError, out.content[0]?.text).toBeFalsy();
      }
      const els = api.tab().elements;
      // Picture Poster's frame lands empty, for the author's own; no other poster has one.
      const frames = els.filter((el) => el.type === 'image');
      expect(frames.length).toBe(layout.id === 'slide-poster-picture' ? 2 : 0);
      for (const f of frames) expect(f.imageId ?? null).toBeNull();
      const labels = els.flatMap((el) =>
        'label' in el && typeof el.label === 'string' ? [el.label] : [],
      );
      // Each word given, on both slides (16:9 and 4:3; the side words on 16:9 alone), whole: no sample left in its
      // place, nothing cut short.
      for (const w of words(text)) {
        expect(labels.filter((l) => l === w).length, w).toBe(SIDE_ONLY.has(w) ? 1 : 2);
      }
      for (const el of texts(els)) {
        // Fits: the text is already at a size where its wrapped lines fit its box.
        expect(shrinkTextToBox(el), el.label).toBe(el);
      }
    });
  }
});
