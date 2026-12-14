import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { AGENDA_SLIDE_LAYOUTS, type AgendaSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Agenda (Work Tracker 1729): each Agenda slide's text slots
// filled through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real
// meeting's, event's or course's length, some longer than the samples. Every word given lands on the slide, and every
// text fits its box at the size it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
};

const REAL: Record<AgendaSlideLayoutId, Text> = {
  'slide-agenda': {
    title: 'Our plan for the next hour',
    subtitle: 'Fifty minutes of talk, ten for your questions at the end.',
    body: [
      'AGENDA',
      'Why riders are leaving',
      'Six months of cancellations, by route and reason',
      '10 min',
      'The new weekend timetable',
      'Every twenty minutes on the four busiest routes',
      '15 min',
      'Paying with a phone',
      'Tap on, tap off, capped at the day ticket',
      '15 min',
      'What we need from the council',
      'Two more buses and the bus lane on Mill Road',
      '10 min',
    ],
    figures: ['01', '02', '03', '04'],
  },
  'slide-schedule': {
    title: 'Saturday at the festival',
    body: [
      'HEBDEN BRIDGE BOOK FESTIVAL',
      'SATURDAY 12 JUNE',
      'MORNING',
      'Registration and pastries',
      'Writing your first novel after fifty',
      'Margaret Oyelaran-Whitfield · Town hall',
      'Poetry for people who hate poetry',
      'Daniel Ferreira · Picture house',
      'Children’s story hour',
      'Ages four to eight · Library',
      'AFTERNOON',
      'Lunch at the market stalls',
      'Crime fiction panel: why we love a body in the library',
      'Four authors · Town hall',
      'Book signing with all of today’s writers',
      'Every author · The marquee',
      'Closing drinks by the canal',
    ],
    figures: ['09:30', '10:00', '11:15', '12:00', '13:00', '14:00', '15:30', '17:00'],
  },
  'slide-meeting-agenda': {
    title: 'Kitchen refit: weekly site meeting',
    body: [
      'GREEN LANE CAFÉ · WEDNESDAY 3 MARCH',
      '40 MINUTES',
      'Item',
      'Lead',
      'Needs',
      'Time',
      'Choose the extraction hood supplier',
      'SO',
      'Sunita',
      'DECIDE',
      '15 min',
      'Electrical inspection dates',
      'JB',
      'Jamal',
      'DISCUSS',
      '10 min',
      'Budget so far against the quote',
      'EW',
      'Eleanor',
      'UPDATE',
      '5 min',
      'Who does what before Friday',
      'TK',
      'Tomasz',
      'AGREE',
      '8 min',
    ],
    figures: ['1', '2', '3', '4'],
  },
  'slide-objectives': {
    title: 'By the end of this workshop you will be able to',
    body: [
      'LEARNING OUTCOMES',
      'Write a grant application funders read',
      'Open with the need, then the outcome, then the cost.',
      'Build a budget that adds up',
      'Staff, materials and overheads, with a contingency line.',
      'Explain your impact in numbers',
      'Choose two measures and say how you will collect them every quarter.',
    ],
  },
  'slide-contents': {
    title: 'Contents',
    subtitle: 'Annual report 2026 · Northfield Housing Association',
    body: [
      'Chair’s welcome',
      'A year of repairs, new homes and listening to tenants',
      'Homes we built',
      'One hundred and twelve new homes across three sites',
      'Repairs and maintenance',
      'Response times, the damp programme and what is next',
      'Our tenants',
      'Survey results and the tenant panel’s priorities',
      'Money',
      'Where the rent goes, and the accounts in brief',
      'Looking ahead',
      'The 2027 plan and how to have your say',
    ],
    figures: ['01', '02', '03', '04', '05', '06'],
  },
  'slide-time-plan': {
    title: 'How we will spend the afternoon',
    body: [
      'VOLUNTEER INDUCTION · COMMUNITY HALL',
      '120 MINUTES',
      '20 min',
      'Welcome and tea',
      'Meet the coordinators and the other new volunteers',
      '50 min',
      'Safeguarding training',
      'The policy, what to look out for and who to tell, with three real cases',
      '30 min',
      'Shadow a shift',
      'Pair up with someone on the food bank desk',
      '20 min',
      'Questions',
      'Rotas, expenses and anything else',
    ],
  },
  'slide-programme': {
    title: 'Your first three days as a hospital volunteer',
    body: [
      'ST MARY’S VOLUNTEER PROGRAMME',
      'DAY 1',
      'Monday 8 March',
      'Welcome and safety',
      'Badges, lockers and a tour of the wards',
      'Fire safety and infection control',
      'Lunch with your buddy',
      'DAY 2',
      'Tuesday 9 March',
      'On the wards',
      'Helping at mealtimes',
      'Talking with patients who have dementia',
      'Your first shift, side by side',
      'DAY 3',
      'Wednesday 10 March',
      'Finding your role',
      'Choose your ward and your hours',
      'Meet the volunteer coordinator',
      'Your certificate and a thank-you tea',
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

describe('the Agenda slides filled through the MCP', () => {
  it('has realistic words for every Agenda layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(AGENDA_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of AGENDA_SLIDE_LAYOUTS) {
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
        // Every slot named: none left reading the layout's sample.
        expect(out.content[0]?.text, layout.id).not.toMatch(/sample/i);
      }
      const els = api.tab().elements;
      const labels = els.flatMap((el) =>
        'label' in el && typeof el.label === 'string' ? [el.label] : [],
      );
      // Each word given, on both slides (16:9 and 4:3), whole: no sample left in its place, nothing cut short.
      const given = words(text);
      for (const w of new Set(given)) {
        const times = given.filter((g) => g === w).length;
        expect(labels.filter((l) => l === w).length, w).toBe(times * 2);
      }
      for (const el of texts(els)) {
        // Fits: the text is already at a size where its wrapped lines fit its box.
        expect(shrinkTextToBox(el), el.label).toBe(el);
      }
    });
  }
});
