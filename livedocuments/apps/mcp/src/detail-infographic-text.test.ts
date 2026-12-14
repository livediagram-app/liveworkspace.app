import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Detail infographics" (Work Tracker 1748): each Detail infographic's text slots
// filled through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real
// document's length, some longer than the samples, on an A4 page and a 4:5 post, as each layout's whenToUse asks for
// them. Every word given lands on the page (a stat row's numbers in its stats, a feature grid's in its table), and
// every text fits its box at the size it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
  table?: string[][];
};

const REAL: Record<string, Text> = {
  'pricing-tiers': {
    title: 'Most members choose Anytime',
    subtitle: 'Gym, pool and classes whenever we are open, with no joining fee from April.',
    body: [
      'Northgate Leisure Centre · Memberships',
      'Prices a month from April',
      'Anytime',
      'Everything, seven days a week',
      'Gym and pool, 6am to 10pm',
      'Unlimited group classes',
      'Two guest passes a month',
      'MOST CHOSEN',
      'Off-peak',
      'Weekdays before four',
      'Gym and pool',
      'Daytime classes',
      'Free parking',
      'Family',
      'Two adults, three children',
      'All of Anytime',
      'Children’s swimming',
      'Holiday clubs',
      'Prices from 1 April 2027 · cancel with a month’s notice · northgateleisure.org.uk',
    ],
    figures: ['£38', '£24', '£65'],
  },
  'feature-matrix': {
    title: 'Team has everything a growing firm needs',
    subtitle: 'Invoices, payroll and expenses in one place, for one price per person each month.',
    body: [
      'Ledgerly · Plans for small firms',
      'Prices from June',
      'OUR PICK',
      'Prices a month per person, excluding VAT. Cancel at any time.',
    ],
    table: [
      ['', 'Starter', 'Team', 'Business'],
      ['Unlimited invoices', '✓', '✓', '✓'],
      ['Bank feeds', '✗', '✓', '✓'],
      ['Payroll', '✗', '✓', '✓'],
      ['Expense claims', '✗', '✓', '✓'],
      ['Several currencies', '✗', '✗', '✓'],
      ['A named adviser', '✗', '✗', '✓'],
      ['A month', '£0', '£12', '£30'],
    ],
  },
  versus: {
    title: 'The electric van wins on all but the range',
    subtitle: 'For a florist’s deliveries around town, about 60 miles a day, five days a week.',
    body: [
      'Bloom & Stem · Our next van',
      'Leasing in 2027',
      'Diesel van',
      'Electric van',
      'Range on a full tank',
      'Fuel a year',
      'Every year',
      'Servicing',
      'Every two',
      '£12.50 a day',
      'Clean air zone',
      'Free to enter',
      'Wakes the street',
      'Noise at 6am',
      'Barely a hum',
      'Over five years of leasing, the electric van saves about £9,000 and keeps us in the zone.',
    ],
    figures: ['1 : 4', '410 miles', '180 miles', '£3,900', '£1,100'],
  },
  swot: {
    title: 'The weekend market is our chance; the lease is our risk',
    subtitle: 'Where the cooperative stands before we take the second unit on Mill Lane.',
    body: [
      'Valley Growers Cooperative · Planning day',
      'Autumn 2027',
      'Helpful',
      'Harmful',
      'S',
      'Inside',
      'Strengths',
      'Forty growers, all organic',
      'A box scheme that sells out',
      'Volunteers who stay for years',
      'W',
      'Inside',
      'Weaknesses',
      'One van for every delivery',
      'Accounts kept by one person',
      'Little cash left in winter',
      'O',
      'Outside',
      'Opportunities',
      'A weekend market on Mill Lane',
      'Schools asking for weekly fruit',
      'A council grant for local food',
      'T',
      'Outside',
      'Threats',
      'A supermarket opening nearby',
      'Rents rising across the valley',
      'A dry summer cutting the harvest',
    ],
  },
  persona: {
    title: 'Priya Shah',
    subtitle: 'Practice manager, Elmwood Dental Surgery',
    body: [
      'Ledgerly · Who we build for',
      'Persona 2 of 3',
      'I spend every month end chasing receipts instead of running the practice.',
      'Goals',
      'Close the month in a day',
      'Payroll right first time',
      'Spot a cost before it grows',
      'Frustrations',
      'Receipts in four inboxes',
      'Payroll typed in twice',
      'Reports nobody else can read',
      'years at the practice',
      '6 hrs',
      'of month-end work',
      'staff on the payroll',
    ],
    figures: ['“', '12', '23'],
  },
  'spec-sheet': {
    title: 'The Harbour Kayak 390',
    subtitle: 'A touring kayak for sheltered coasts, lakes and long days on the water.',
    body: [
      'Fernside Paddlesports · Touring kayaks',
      'Season 2027',
      'Weight',
      '23 kg without seat',
      'Length',
      '3.9 metres',
      'Width',
      '64 centimetres',
      'Storage',
      'Two sealed hatches',
      'Hull',
      'Rotomoulded plastic',
      'Seat',
      'Padded, adjustable',
      'Colours',
      'Sea green or sunset',
      'Price',
      'MAX LOAD',
      'paddler and kit together',
    ],
    figures: ['£1,149', '150 kg'],
  },
  'pros-cons': {
    title: 'Should the library open on Sundays?',
    subtitle: 'Eight staff, one building, and a town asking for weekend hours.',
    body: [
      'Market Harwood Library · Staff meeting',
      'Decide by 14 March',
      'Our call: yes, for one summer',
      'More of the town can use us, as long as the rota stays fair to everyone on it.',
      '4 for',
      'Working families',
      'Most can only come at weekends',
      'Busier study rooms',
      'Students asked for Sunday hours',
      'Events with room',
      'Sunday talks without clashes',
      'Funding case',
      'Visitor numbers count towards grants',
      '3 against',
      'Overtime costs',
      'Sunday rates for two staff',
      'Fewer rest days',
      'A six-day rota for some of us',
      'Heating bills',
      'The building warm for one more day',
      'Trial from June · we look at the numbers together in September',
    ],
  },
};

const counter = (prefix: string) => {
  let n = 0;
  return () => `${prefix}-${++n}`;
};

// An API that applies the pages the MCP sends, as the document's room does, and keeps the tab it made.
function applyingApi() {
  let tab: Tab = { id: 't1', name: 'Pages', elements: [] };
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
      document: { id: 'd1', name: 'Doc', tabs: [{ id: 't1', name: 'Pages', orderIndex: 0 }] },
    });
  };
  return { handler, tab: () => tab };
}

const words = (t: Text) => [t.title, t.subtitle ?? [], t.body ?? [], t.figures ?? []].flat();
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');
// Every word on the page: each element's label, and a stat row's figures and captions.
const onPage = (els: Element[]) =>
  els.flatMap((el) => [
    ...('label' in el && typeof el.label === 'string' ? [el.label] : []),
    ...('stats' in el && Array.isArray(el.stats)
      ? (el.stats as { value: string; caption: string }[]).flatMap((s) => [s.value, s.caption])
      : []),
  ]);
const DETAIL = PAGE_LAYOUTS.filter((l) => l.category === 'detail');

describe('the Detail infographics filled through the MCP', () => {
  it('has realistic words for every Detail layout', () => {
    expect(DETAIL.map((l) => l.id).sort()).toEqual(Object.keys(REAL).sort());
  });

  for (const layout of DETAIL) {
    it(`${layout.id}: every slot takes its words and every text fits its box`, async () => {
      const api = applyingApi();
      const client = await connectTestClient(api.handler);
      const text = REAL[layout.id]!;
      for (const size of ['a4', 'social'] as const) {
        const out = (await client.callTool({
          name: 'change_pages',
          arguments: {
            documentId: 'd1',
            changes: [{ op: 'add', kind: 'infographic', size, layout: layout.id, text }],
          },
        })) as { isError?: boolean; content: { text: string }[] };
        expect(out.isError, out.content[0]?.text).toBeFalsy();
        expect(out.content[0]?.text, layout.id).not.toMatch(/not placed/i);
      }
      const els = api.tab().elements;
      const labels = onPage(els);
      // Each word given, on both pages (A4 and a 4:5 post), whole: no sample left in its place, nothing cut short.
      for (const w of new Set(words(text))) {
        const given = words(text).filter((x) => x === w).length;
        expect(labels.filter((l) => l === w).length, w).toBe(2 * given);
      }
      if (text.table) {
        const tables = els.filter((el) => el.type === 'table');
        expect(tables).toHaveLength(2);
        for (const t of tables) expect(t.type === 'table' && t.cells).toEqual(text.table);
      }
      for (const el of texts(els)) {
        // Fits: the text is already at a size where its wrapped lines fit its box.
        expect(shrinkTextToBox(el), `${el.label} ${el.width}x${el.height} ${el.textScale}`).toBe(
          el,
        );
      }
    });
  }
});
