import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { MEDIA_SLIDE_LAYOUTS, type MediaSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Media (Work Tracker 1732): each Media slide's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real talk's
// length, most longer than the samples. Every word given lands on the slide, and every text fits its box at the size
// it is drawn: none spills, none is cut. The pictures stay empty frames for the author's own.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
};

const REAL: Record<MediaSlideLayoutId, Text> = {
  'slide-full-bleed-photo': {
    title: 'The night market that saved the high street',
    subtitle: 'Forty stalls, three thousand visitors and not one empty shop window by December.',
    body: ['ALNWICK MARKET SQUARE · NOVEMBER 2027', 'Photo: Northumberland Gazette archive'],
  },
  'slide-photo-words': {
    title: 'The ward where nurses walk four miles a shift',
    subtitle:
      'Supplies sit at the far end of a ninety-metre corridor, so every dressing change starts with a long walk and ends with another.',
    body: [
      'WARD 7 OBSERVATION, WEEK TWO',
      'Where',
      'St Mary’s, Leeds',
      'When',
      'Nights in March',
      'Who',
      'Sister Ruth Okoye',
    ],
  },
  'slide-photo-gallery': {
    title: 'Three schools, one new playground plan',
    body: [
      'PLAYGROUND PROJECT · SPRING TERM',
      '1  Hillside Primary, before the resurfacing',
      '2  St Anne’s, the new climbing wall',
      '3  Brookfield, the quiet garden',
    ],
  },
  'slide-product-shot': {
    title: 'Aero Kettle',
    subtitle:
      'Boils a full litre in ninety seconds and switches itself off the moment it is done, every time.',
    body: ['NEW IN THE HOME RANGE', 'Capacity', 'Boil time', 'Price'],
    figures: ['1.7 l', '90 s', '£64'],
  },
  'slide-screenshot': {
    title: 'Booking a room now takes two taps from your calendar',
    body: ['WHAT CHANGED IN THE NOVEMBER RELEASE'],
  },
  'slide-before-after': {
    title: 'The canal towpath after a year of volunteer weekends',
    body: [
      'CANAL TRUST · LOCK 14 TO LOCK 19',
      'BEFORE',
      'AFTER',
      'tonnes of rubbish cleared by hand',
      'volunteers on Saturday mornings',
      'more walkers a week, by the counter',
    ],
    figures: ['12', '340', '4x'],
  },
  'slide-photo-story': {
    title: 'From the dairy to the cheese counter in three days',
    body: [
      'ONE BATCH OF WENSLEYDALE',
      'Morning milk arrives still warm from the farm next door',
      'Curds cut by hand, pressed and wrapped in cloth overnight',
      'First wheels sliced at the counter on Saturday morning',
    ],
    figures: ['6:30', '14:00', '9:15'],
  },
};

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

describe('the Media slides filled through the MCP', () => {
  it('has realistic words for every Media layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(MEDIA_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of MEDIA_SLIDE_LAYOUTS) {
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
      // Led by a picture: its frames land empty, for the author's own.
      const frames = els.filter((el) => el.type === 'image');
      expect(frames.length).toBeGreaterThan(0);
      for (const f of frames) expect(f.imageId ?? null).toBeNull();
      const labels = els.flatMap((el) =>
        'label' in el && typeof el.label === 'string' ? [el.label] : [],
      );
      // Each word given, on both slides (16:9 and 4:3), whole: no sample left in its place, nothing cut short.
      for (const w of words(text)) {
        expect(labels.filter((l) => l === w).length, w).toBe(2);
      }
      for (const el of texts(els)) {
        // Fits: the text is already at a size where its wrapped lines fit its box.
        expect(shrinkTextToBox(el), el.label).toBe(el);
      }
    });
  }
});
