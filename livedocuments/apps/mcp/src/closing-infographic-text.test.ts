import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Closing infographics" (Work Tracker 1749): each Closing infographic's text
// slots filled through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real
// document's length, some longer than the samples, on an A4 page and a 4:5 post, as each layout's whenToUse asks for
// them. Every word given lands on the page and every text fits its box at the size it is drawn: none spills, none is
// cut.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
};

const REAL: Record<string, Text> = {
  'in-summary': {
    title: 'Shorter waits brought patients back to the evening clinic',
    subtitle: 'What six months of later opening hours did for 2,300 patients at one surgery.',
    body: [
      'Oakfield Surgery · Evening clinic review',
      'March 2027',
      'In summary',
      'Fewer missed visits',
      'Missed appointments fell by a third after 6pm',
      'Working patients came',
      'Most evening bookings came from people in work',
      'Staff kept it up',
      'Nine in ten staff want the late shift to stay',
      'The full review and its figures are on the surgery noticeboard',
    ],
    figures: ['01', '02', '03'],
  },
  'next-steps': {
    title: 'Four things before the new kitchen opens to the public',
    subtitle: 'Who does what, and by when, so the café can open its doors in September.',
    body: [
      'Millbrook Community Café · Trustees',
      'Agreed 2 May',
      'By',
      'Action and owner',
      '16 May',
      'Get the food hygiene inspection booked',
      'Ruth Allen · kitchen',
      '30 May',
      'Order the tables, chairs and the new counter',
      'Dev Mistry · fit-out',
      '13 June',
      'Recruit and train eight weekend volunteers',
      'Kate Lowe · volunteers',
      '27 June',
      'Print the opening menu and the price list',
      'Sam Ortiz · design',
      'Trustees meet again on Tuesday 3 June, 7pm, in the hall',
    ],
  },
  'call-to-action': {
    title: 'Plant one tree on the riverbank this winter',
    subtitle: 'Volunteers plant with a ranger beside them, two hours on a Saturday morning.',
    body: [
      'Greener Weir · Planting season',
      'Starts November',
      'Book a slot at greenerweir.org',
      'Slots close on 31 October · 600 saplings are ready',
      'How it works',
      'Book a Saturday',
      'Two minutes online, all ages are welcome',
      'Bring your boots',
      'Gloves, spades and tea are all provided',
      'Plant with a ranger',
      'Each tree is tagged with your name on it',
    ],
    figures: ['1', '2', '3'],
  },
  'thank-you': {
    title: 'Thank you',
    body: [
      'Eastgate Youth Club · Summer fundraiser',
      'September 2027',
      'To the 380 families and twelve local shops who gave this summer. Here is what you did.',
      'raised for the new minibus',
      'trips for young people',
      'hours given by volunteers',
      'With special thanks to',
      'Corner House Café',
      'Eastgate Lions',
      'Brook Lane School',
      'Park Road Pharmacy',
      'The Bike Workshop',
      'Eastgate Cricket Club',
      'RP',
      'Rosa Patel',
      'Youth club manager',
    ],
    figures: ['£18,950', '64', '1,200'],
  },
  contact: {
    title: 'Ask us anything about your water supply',
    subtitle: 'Bills, leaks or pressure: one team answers, and we reply within a working day.',
    body: [
      'Vale Water · Customer services',
      'Open seven days',
      'Call us',
      'Every day 8am to 8pm, and around the clock for leaks',
      'Email',
      'help@valewater.co.uk',
      'We answer within one working day',
      'Online',
      'valewater.co.uk/account',
      'Pay a bill or send a reading',
      'Visit',
      '3 Station Road, Kelby',
      'Monday to Friday, 9am to 5pm',
      'Text',
      'For meter readings',
      'No water or a burst pipe? Call 0800 222 333 at any hour',
    ],
    figures: ['0345 600 7000', '07700 900 456'],
  },
  resources: {
    title: 'Where to go next with your first allotment year',
    subtitle: 'Everything from the course, and four places to keep growing. All of it free.',
    body: [
      'Kelby Growers · Beginners course',
      'Week 8 of 8',
      'Start here',
      'Planner',
      'The month by month sowing planner',
      'Pin it in the shed and tick each sowing off.',
      'kelbygrowers.org/planner',
      'Video',
      'Digging a new bed without hurting your back',
      'kelbygrowers.org/dig',
      'Guide',
      'Twelve pests and what to do about them',
      'kelbygrowers.org/pests',
      'Swap',
      'The seed swap shelf at the library',
      'kelbylibrary.org.uk',
      'Club',
      'Plot visits on the last Sunday each month',
      'kelbygrowers.org/visits',
      'Stuck on a plot? A mentor answers at help@kelbygrowers.org',
    ],
  },
  team: {
    title: 'The six people who run the clinic day to day',
    subtitle: 'Find us at reception, or leave a message on the patient line.',
    body: [
      'Oakfield Surgery · Practice team',
      'Ask any of us',
      'Dr Hana Ito',
      'Lead doctor',
      'Ask about',
      'Long-term care plans',
      'Paul Grant',
      'Practice manager',
      'Ask about',
      'Complaints and feedback',
      'Ines Moreau',
      'Head nurse',
      'Ask about',
      'Vaccines and checks',
      'Leo Brandt',
      'Reception lead',
      'Ask about',
      'Booking and repeats',
      'Ama Owusu',
      'Pharmacist',
      'Ask about',
      'Medicines and doses',
      'Ravi Nair',
      'Care coordinator',
      'Ask about',
      'Home visits and carers',
      'Reception is open 8am to 6:30pm, Monday to Friday',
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
const CLOSING = PAGE_LAYOUTS.filter((l) => l.category === 'closing');

describe('the Closing infographics filled through the MCP', () => {
  it('has realistic words for every Closing layout', () => {
    expect(CLOSING.map((l) => l.id).sort()).toEqual(Object.keys(REAL).sort());
  });

  for (const layout of CLOSING) {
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
      for (const el of texts(els)) {
        // Fits: the text is already at a size where its wrapped lines fit its box.
        expect(shrinkTextToBox(el), `${el.label} ${el.width}x${el.height} ${el.textScale}`).toBe(
          el,
        );
      }
    });
  }
});
