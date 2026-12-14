import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { DETAIL_SLIDE_LAYOUTS, type DetailSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Detail (Work Tracker 1737): each Detail slide's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with real figures and words of a
// real decision's length, most longer than the samples and from other walks of life. Every word given lands on the slide, and
// every text fits its box at the size it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  bullets?: string[];
  body?: string[];
  figures?: string[];
  table?: string[][];
};

const REAL: Record<DetailSlideLayoutId, Text> = {
  'slide-options-compared': {
    title: 'Rebuild the old hall: it costs more now and far less to run',
    body: [
      'PARISH COUNCIL · THE VILLAGE HALL',
      'OUR PICK',
      'Patch and repair',
      'Rebuild on site',
      'Share the school',
      'Upfront cost',
      'Running cost',
      'Over £6k a year',
      'Under £2k a year',
      '£1k a year',
      'Room for us',
      'As it is now',
      'Twice the space',
      'Evenings only',
      'Ready by',
      'This spring',
      'Autumn 2028',
      'September',
    ],
    figures: ['£40k', '£610k', '£15k'],
  },
  'slide-head-to-head': {
    title: 'The heat pump wins on four counts; the boiler is cheaper to fit',
    body: [
      'GAS BOILER VS HEAT PUMP · A THREE-BED HOUSE',
      'Gas boiler',
      'Heat pump',
      '1 win',
      '4 wins',
      '£1,240',
      'Yearly bill',
      '£980',
      'Carbon a year',
      '£3,000',
      'Cost to fit',
      '£7,500 after the grant',
      '15 years',
      'Lifespan',
      '20 years or more',
      'Exposed to them',
      'Gas prices',
      'Not at all',
    ],
    figures: ['4.1 tonnes', '0.9 tonnes'],
  },
  'slide-feature-matrix': {
    title: 'The Family ticket covers everything most visitors do',
    subtitle: 'Two adults and up to three children, every day of the summer holidays.',
    body: ['MUSEUM TICKETS COMPARED', 'Prices for a whole summer, booked online before July.'],
    table: [
      ['', 'Day', 'Family', 'Member'],
      ['All galleries', '✓', '✓', '✓'],
      ['Dinosaur hall', '✗', '✓', '✓'],
      ['Planetarium shows', '✗', '✓', '✓'],
      ['Members’ evenings', '✗', '✗', '✓'],
      ['Price', '£18', '£45', '£60 a year'],
    ],
  },
  'slide-pricing-plans': {
    title: 'Most families pick Weekly: a fresh box every Friday, delivered free',
    body: [
      'VEG BOX · PRICE PER BOX',
      'Fortnightly',
      'A couple who cook at weekends',
      'Seasonal vegetables',
      'Free delivery',
      'Skip any week',
      'BEST VALUE',
      'Weekly',
      'A family of four or five',
      'Fruit and vegetables',
      'Eggs from the farm',
      'A recipe card',
      'Office',
      'Teams of ten to forty',
      'Fruit for the kitchen',
      'Delivered on Monday',
      'One invoice a month',
    ],
    figures: ['£14', '£22', '£35'],
  },
  'slide-swot': {
    title: 'Our members are our strength; the new gym is the danger',
    body: [
      'RIVERSIDE SWIMMING CLUB · REVIEW 2027',
      'GOOD',
      'BAD',
      'NOW',
      'AHEAD',
      'Strengths',
      'Loyal members, some for decades',
      'Coaches with national badges',
      'A pool in the town centre',
      'S',
      'Weaknesses',
      'An ageing changing block',
      'Few lessons after school',
      'W',
      'Opportunities',
      'A school swimming contract',
      'Grants for open-water training',
      'O',
      'Threats',
      'A new gym with a pool',
      'Energy bills for the heating',
      'T',
    ],
  },
  'slide-persona': {
    title: 'Margaret Osei',
    subtitle: 'Retired teacher and weekly library volunteer',
    body: [
      'PERSONA · WHO THE NEW CATALOGUE IS FOR',
      '“I just want to find a large-print book without asking at the desk.”',
      'WHAT SHE WANTS',
      'Reserve books from home and collect them on Tuesday',
      'WHAT GETS IN THE WAY',
      'Small type, and passwords she forgets between visits',
      'WHAT SHE NEEDS',
      'Big buttons, a library card number and no password',
      'Aged 72 · visits every week · uses her grandson’s old tablet',
    ],
  },
  'slide-spec-sheet': {
    title: 'The Harbour Room',
    subtitle: 'A waterfront hall for weddings, dinners and talks of up to 180 guests.',
    body: [
      'VENUE DETAILS',
      'seated for dinner, with a dance floor',
      'SIZE',
      '22 m by 14 m, with a terrace',
      'STANDING',
      '300 guests',
      'ACCESS',
      'Step-free, a lift to every floor',
      'CATERING',
      'Our own kitchen, or yours',
      'SOUND',
      'PA, two mics and a projector',
      'PARKING',
      'Sixty spaces, free after 6 pm',
      'LATEST FINISH',
      'Midnight, music off at 11.30 pm',
      'HIRE',
      'From £1,800 an evening',
    ],
    figures: ['180'],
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

const words = (t: Text) =>
  [t.title, t.subtitle ?? [], t.bullets ?? [], t.body ?? [], t.figures ?? []].flat();
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');

describe('the Detail slides filled through the MCP', () => {
  it('has realistic words for every Detail layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(DETAIL_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of DETAIL_SLIDE_LAYOUTS) {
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
        // Every slot the layout has was given words: nothing is left holding its sample.
        const { lines = [] } = JSON.parse(out.content[0]?.text ?? '{}') as { lines?: string[] };
        expect(lines).toEqual(
          expect.not.arrayContaining([expect.stringMatching(/sample|not placed/i)]),
        );
      }
      const els = api.tab().elements;
      // No picture frames but the persona's portrait: every other part of a Detail slide is words an agent writes.
      expect(els.filter((el) => el.type === 'image')).toHaveLength(
        layout.id === 'slide-persona' ? 2 : 0,
      );
      // The feature grid's table takes every cell given, on both slides.
      if (text.table) {
        const tables = els.filter((el) => el.type === 'table');
        expect(tables.map((t) => (t.type === 'table' ? t.cells : []))).toEqual([
          text.table,
          text.table,
        ]);
      }
      const labels = els.flatMap((el) =>
        'label' in el && typeof el.label === 'string' ? [el.label] : [],
      );
      // Each word given, on both slides (16:9 and 4:3), whole: no sample left in its place, nothing cut short.
      const given = words(text);
      for (const w of given) {
        const times = given.filter((g) => g === w).length;
        expect(labels.filter((l) => l === w).length, w).toBe(2 * times);
      }
      for (const el of texts(els)) {
        // Fits: the text is already at a size where its wrapped lines fit its box.
        expect(shrinkTextToBox(el), el.label).toBe(el);
      }
    });
  }
});
