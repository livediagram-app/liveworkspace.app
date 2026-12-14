import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { CONTENT_SLIDE_LAYOUTS, type ContentSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Content (Work Tracker 1730): each Content slide's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real talk's
// length, some longer than the samples. Every word given lands on the slide, and every text fits its box at the size
// it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  bullets?: string[];
  body?: string[];
  figures?: string[];
};

const REAL: Record<ContentSlideLayoutId, Text> = {
  'slide-key-points': {
    title: 'Our warehouse can ship same-day orders by spring',
    subtitle:
      'Three changes on the floor and one in the software make it possible without new staff.',
    bullets: [
      'Pick by zone, not by order',
      'Pack stations beside the dock',
      'Courier collection moved to 6pm',
      'Live stock counts for every shelf',
    ],
    body: [
      'NORTHWIND LOGISTICS · OPERATIONS REVIEW',
      'Pickers stay in one aisle and orders are merged at the end.',
      'Boxes travel twelve metres instead of ninety.',
      'Orders placed by 3pm still make the last van of the day.',
      'No more promising stock that is already on a pallet.',
    ],
  },
  'slide-three-ideas': {
    title: 'What makes a reading lesson stick for seven-year-olds',
    body: [
      'READING RECOVERY PROGRAMME',
      'Read aloud every day',
      'Ten minutes with an adult beats an hour alone, and children ask for it.',
      'Choose the book together',
      'A child who picked the story reads twice as far before stopping.',
      'Talk about the pictures',
      'Pictures carry the meaning while the words are still hard work.',
    ],
    figures: ['01', '02', '03'],
  },
  'slide-statement-support': {
    title: 'Patients who get a text reminder are half as likely to miss their appointment.',
    subtitle: 'Riverside Health trust, 18,000 outpatient bookings, January to June 2027',
    body: [
      'WHAT THE PILOT SHOWED',
      'THE EVIDENCE',
      'Missed appointments fell from 11 in every 100 to 5 across both clinics.',
      'THE REASON',
      'Most people who missed one simply forgot, and said so when asked.',
      'THE ASK',
      'Fund reminders for every clinic from the next financial year.',
    ],
  },
  'slide-questions-answers': {
    title: 'What parents ask about the new school day',
    bullets: [
      'Will the bus times change for everyone?',
      'What happens on early-closing Fridays?',
      'Is breakfast club still free of charge?',
    ],
    body: [
      'SEPTEMBER 2027 TIMETABLE',
      'Yes. Every route leaves fifteen minutes later, and the new times are on the school website.',
      'Lessons end at 1.30pm and clubs run until 3.30pm for anyone who needs them.',
      'It is, for every pupil, and it now opens at 7.45am instead of 8am.',
    ],
  },
  'slide-key-idea': {
    title: 'Net revenue retention',
    subtitle:
      'What this year’s customers pay us now, as a share of what they paid a year ago, after upgrades and losses.',
    body: [
      'A TERM FOR THE BOARD PACK',
      'FOR EXAMPLE',
      'Customers paying £1m last March pay £1.12m today: retention is 112%.',
      'WHY IT MATTERS',
      'Above 100%, the business grows even if we win no one new this year.',
    ],
  },
  'slide-tips': {
    title: 'Five minutes a day to a calmer inbox',
    subtitle: 'From a survey of 400 people who reached inbox zero and stayed there.',
    body: [
      'HABITS THAT LAST',
      'Answer short ones at once',
      'Anything under two minutes never goes back on the pile.',
      'Turn off the unread badge',
      'Check at set times instead of whenever the number moves.',
      'Unsubscribe every Friday',
      'Three newsletters gone a week adds up within a month.',
      'Write subject lines that ask',
      'Say what you need in the subject, and replies come faster.',
    ],
    figures: ['1', '2', '3', '4'],
  },
  'slide-walkthrough': {
    title: 'Reading the new bus timetable at a glance',
    body: [
      'CITY TRANSPORT · ROUTE 42',
      'Route colour',
      'Each line keeps its colour on the map, the stops and the buses themselves.',
      'Peak hours',
      'Shaded rows run every eight minutes on weekdays from 7am to 9am.',
      'Step-free stops',
      'Marked with a ring, where the kerb meets the bus floor.',
    ],
    figures: ['1', '2', '3', '1', '2', '3'],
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

describe('the Content slides filled through the MCP', () => {
  it('has realistic words for every Content layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(CONTENT_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of CONTENT_SLIDE_LAYOUTS) {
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
      const labels = els.flatMap((el) =>
        'label' in el && typeof el.label === 'string' ? [el.label] : [],
      );
      // Each word given, on both slides (16:9 and 4:3), whole: no sample left in its place, nothing cut short.
      const given = words(text);
      for (const w of new Set(given)) {
        expect(labels.filter((l) => l === w).length, w).toBe(
          2 * given.filter((g) => g === w).length,
        );
      }
      for (const el of texts(els)) {
        // Fits: the text is already at a size where its wrapped lines fit its box.
        expect(shrinkTextToBox(el), el.label).toBe(el);
      }
    });
  }
});
