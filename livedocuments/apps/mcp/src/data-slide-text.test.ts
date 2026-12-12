import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { DATA_SLIDE_LAYOUTS, type DataSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Data (Work Tracker 1733): each Data slide's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with words and figures of a real
// report's length, most longer than the samples. Every word given lands on the slide, and every text fits its box at
// the size it is drawn: none spills, none is cut. Charts stay real chart elements, their data the author's to set.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
  table?: string[][];
};

const REAL: Record<DataSlideLayoutId, Text> = {
  'slide-chart-headline': {
    title: 'Online orders overtook the shop counter in the autumn',
    body: [
      'ORDERS BY MONTH · HOLLY LANE BAKERY',
      'more online orders in November than in June, from the same customers',
      'Source: till and website order records, June to November 2027.',
    ],
    figures: ['2.6×'],
  },
  'slide-trend-benchmark': {
    title: 'Waiting times fell below last winter for the first time',
    body: [
      'A&E WAITS · WINTER 2027 AGAINST WINTER 2026',
      'Median wait in March',
      'March 2027',
      'Seen within four hours',
      'Source: hospital trust weekly returns, October 2026 to March 2028.',
    ],
    figures: ['3:10', '3:58', '78%'],
  },
  'slide-three-numbers': {
    title: 'The library is busier than before it closed for repairs',
    body: [
      'CENTRAL LIBRARY · FIRST TERM AFTER REOPENING',
      'visits each week',
      '▲ 34% ON 2026',
      'counted at the main door since September',
      'books borrowed',
      '▲ 12%',
      'children’s books more than doubled',
      'new members',
      'FIRST IN 5 YEARS',
      'most of them under twenty-five',
      'Source: library management system, September to December 2027.',
    ],
    figures: ['4,820', '61k', '1,350'],
  },
  'slide-goal-scorecard': {
    title: 'Two of our four climate goals are behind schedule',
    body: [
      'COUNCIL CLIMATE PLAN · TO DECEMBER 2027',
      'Goal',
      'So far',
      'Against the target',
      'Status',
      'Homes insulated',
      'out of 3,000',
      'On track',
      'Electric buses',
      'out of 120',
      'Behind',
      'Trees planted',
      'out of 25k',
      'Ahead',
      'Solar on schools',
      'out of 40',
      'At risk',
    ],
    figures: ['2,410', '38', '21k', '12'],
  },
  'slide-ranked-bars': {
    title: 'Riverside answers its calls fastest of all six branches',
    subtitle:
      'It moved two people from the counter to the phones at nine, when most customers ring before work.',
    body: [
      'MINUTES TO ANSWER A CALL · NOVEMBER 2027',
      'Source: phone system reports, November 2027.',
    ],
  },
  'slide-share-of-total': {
    title: 'Repairs now take the largest share of the maintenance budget',
    subtitle: 'Repairs passed new kitchens in the spring, as the older flats came due for work.',
    body: [
      'Repairs',
      'HOUSING MAINTENANCE BUDGET · 2027 TO 2028',
      'Last year',
      'Budget',
      'Jobs',
      'Source: housing association accounts, April 2027 to March 2028.',
    ],
    figures: ['44%', '31%', '£2.8M', '6,200'],
  },
  'slide-figures-table': {
    title: 'Every school raised its reading scores except Northgate',
    body: [
      'Source: county reading assessments, summer terms 2026 and 2027.',
      'KEY STAGE 2 READING · AVERAGE SCALED SCORE',
    ],
    table: [
      ['School', '2026', '2027', 'Target', 'Change'],
      ['Hillside Primary', '101', '104', '103', '+3'],
      ['St Anne’s', '99', '102', '101', '+3'],
      ['Brookfield', '103', '105', '105', '+2'],
      ['Northgate', '100', '98', '102', '−2'],
    ],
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

describe('the Data slides filled through the MCP', () => {
  it('has realistic words for every Data layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(DATA_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of DATA_SLIDE_LAYOUTS) {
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
      // No picture frames: a Data slide is led by its figures and charts, never a picture an agent cannot fill.
      expect(els.filter((el) => el.type === 'image')).toEqual([]);
      if (text.table) {
        const tables = els.filter((el) => el.type === 'table');
        for (const t of tables) expect(t.cells).toEqual(text.table);
      }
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
