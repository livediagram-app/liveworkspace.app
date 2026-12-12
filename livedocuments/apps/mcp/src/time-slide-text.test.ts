import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { TIME_SLIDE_LAYOUTS, type TimeSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Time (Work Tracker 1735): each Time slide's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with real dates and words of a real
// plan's length, most longer than the samples and from other walks of life. Every word given lands on the slide, and
// every text fits its box at the size it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  bullets?: string[];
  body?: string[];
  figures?: string[];
};

const REAL: Record<TimeSlideLayoutId, Text> = {
  'slide-roadmap-lanes': {
    title: 'Two new wards and a day surgery unit open by winter',
    body: [
      'ST MARY’S HOSPITAL · ESTATES PLAN 2027',
      'January to March',
      'April to June',
      'July to September',
      'October to December',
      'Wards',
      'Inpatient beds',
      'Day surgery',
      'Same-day care',
      'Digital',
      'Records and booking',
      'Ward 7 refit',
      'Ward 9 build',
      'Ward 10 design',
      'Theatre fit-out',
      'Recovery bay',
      'Wi-Fi',
      'Patient app',
      'Bed management',
      'Winter opening',
      '1 November',
      'TODAY',
      'Funded',
      'Proposed',
      'Complete',
    ],
    figures: ['Q1', 'Q2', 'Q3', 'Q4'],
  },
  'slide-milestone-story': {
    title: 'From a market stall to forty-two bakeries',
    body: [
      'THE STORY OF HOLLOW LANE BAKERY',
      'loaves baked every morning across the north',
      'A stall at Kirkgate Market',
      'Sourdough sold out by ten every Saturday.',
      'The first shop opens',
      'A former bank on Briggate, ovens in the vault.',
      'A bakery school',
      'Thirty apprentices a year learn the trade.',
      'Ten shops, one mill',
      'Our own flour, milled from Yorkshire wheat.',
      'Forty-two bakeries',
      'And a cafe in every one of them.',
    ],
    figures: ['18,000', '2014', '2017', '2020', '2023', '2026'],
  },
  'slide-horizons': {
    title: 'Fix the roof first, then the hall, then the garden',
    body: [
      'VILLAGE HALL COMMITTEE · WHAT WE PLAN TO DO',
      'NOW',
      'This winter',
      'Repair the roof',
      'Replace the boiler',
      'Fit a ramp',
      'NEXT',
      'In the spring',
      'New kitchen',
      'Sanded floors',
      'Better lighting',
      'LATER',
      'When funds allow',
      'Community garden',
      'Solar panels',
      'A second room',
    ],
  },
  'slide-gantt-plan': {
    title: 'Planting runs a week late; the opening day holds',
    body: [
      'RIVERSIDE PARK RESTORATION · SPRING',
      '3 Mar',
      '10 Mar',
      '17 Mar',
      '24 Mar',
      '31 Mar',
      '7 Apr',
      'Clearance',
      'Joe Hart',
      'Done',
      'Paths',
      'Mei Lin',
      'On track',
      'Planting',
      'Ruth Bell',
      'A WEEK LATE',
      'Benches',
      'Omar Diaz',
      'On track',
      'Signs',
      'Tess Ward',
      'Not started',
      'Opening day',
      '12 April',
      'TODAY',
    ],
  },
  'slide-countdown': {
    title: 'days until the marathon',
    body: [
      'CITY MARATHON · RACE DAY',
      'Sunday 26 April 2027',
      'Three things to do before you collect your number.',
      '22 MAR',
      'Last long run',
      'Thirty kilometres at an easy pace, then rest.',
      '12 APR',
      'Kit check',
      'Run in the shoes and socks you will race in.',
      '24 APR',
      'Collect your number',
      'At the expo hall, with photo ID, by 6 pm.',
    ],
    figures: ['45'],
  },
  'slide-key-dates': {
    title: 'Applications close on 15 January: get your form in',
    body: [
      'SCHOOL ADMISSIONS 2027 · KEY DATES',
      'OCT',
      'Open evenings',
      'Visit any school from 6 pm to 8 pm.',
      'JAN',
      'Forms due',
      'Apply online through the council.',
      'APR',
      'Offers sent',
      'By email, and by post a day later.',
      'MAY',
      'Reply by',
      'Accept or decline your place online.',
    ],
    figures: ['3', '15', '16', '1'],
  },
  'slide-phase-band': {
    title: 'We are in Construction: the frame goes up in August',
    body: [
      'NEW LIBRARY BUILD · 2026 TO 2028',
      'Planning',
      'Jan to Jun 2026',
      'Permission granted by the council',
      'Design',
      'Jul to Dec 2026',
      'Drawings signed off with the library',
      'Construction',
      'Jan 2027 to Mar 2028',
      'Frame, roof and fit-out on site',
      'WE ARE HERE',
      'Opening',
      'Apr to Jun 2028',
      'Books moved in, doors open in June',
      'Each gate is a sign-off by the council’s building board.',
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

const words = (t: Text) =>
  [t.title, t.subtitle ?? [], t.bullets ?? [], t.body ?? [], t.figures ?? []].flat();
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');

describe('the Time slides filled through the MCP', () => {
  it('has realistic words for every Time layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(TIME_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of TIME_SLIDE_LAYOUTS) {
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
      // No picture frames: every part of a Time slide is words an agent writes.
      expect(els.filter((el) => el.type === 'image')).toEqual([]);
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
