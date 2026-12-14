import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { CLOSING_SLIDE_LAYOUTS, type ClosingSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Closing (Work Tracker 1738): each Closing slide's text slots
// filled through the MCP, as an agent fills them (change_pages with a layout and its text), with real words of a real
// ending's length, most longer than the samples and from other walks of life. Every word given lands on the slide, and
// every text fits its box at the size it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  bullets?: string[];
  body?: string[];
  figures?: string[];
};

const REAL: Record<ClosingSlideLayoutId, Text> = {
  'slide-takeaways': {
    title: 'The new rota gives every volunteer a weekend off each month',
    subtitle: 'Harbour Food Bank · volunteers’ meeting',
    body: [
      'WHAT TO REMEMBER',
      'Shifts are four hours, never six',
      'We found that nobody stays focused past the fourth hour, so the long Saturday shift is split in two.',
      'Swaps happen in the app',
      'No more phone trees: post a shift you cannot do and anyone on the list can take it.',
      'New faces pair up',
      'Every new volunteer works their first three shifts beside someone who has done a year.',
    ],
    figures: ['1', '2', '3'],
  },
  'slide-the-ask': {
    title: 'Vote yes to fund a second minibus for the Tuesday and Thursday runs',
    subtitle: 'Forty members miss the lunch club every week because the one bus is full by ten.',
    body: [
      'PARISH COUNCIL · BUDGET MEETING 4 MARCH',
      'ONE-OFF COST',
      'RUNNING COST',
      '£3,200 a year',
      'ON THE ROAD BY',
      'The start of June',
      'VOTE TODAY',
    ],
    figures: ['£38,500'],
  },
  'slide-actions-owners': {
    title: 'Five weeks to the open day: what each of us does next',
    body: [
      'ALLOTMENT SOCIETY · AGREED 12 APRIL',
      'TASK',
      'WHO',
      'WHEN',
      'Book the marquee and the tables from the scouts',
      'Gwen Hollis',
      'Price every seedling for the plant stall',
      'Raj and Femi',
      'Ask the bakery to sponsor the cake competition',
      'Committee',
      'Put the posters up in the library and the surgery',
      'Everyone on plot row C',
      'BY FRIDAY',
      '26 APRIL',
      '3 MAY',
      '10 MAY',
    ],
    figures: ['1', '2', '3', '4'],
  },
  'slide-the-team': {
    title: 'Four teachers run the summer reading club, and each knows their corner',
    subtitle: 'Catch any of us at the library desk on Saturday mornings.',
    body: [
      'ST ANNE’S PRIMARY · SUMMER READING',
      'Mrs Adebayo',
      'Year 2 teacher',
      'TALK TO HER ABOUT',
      'Picture books and first chapters',
      'Mr Kowalczyk',
      'Deputy head',
      'TALK TO HIM ABOUT',
      'Sign-up forms and certificates',
      'Ms Lindgren',
      'Librarian',
      'TALK TO HER ABOUT',
      'Borrowing over the holidays',
      'Mr Oyelaran',
      'Year 6 teacher',
      'TALK TO HIM ABOUT',
      'Graphic novels for older readers',
    ],
  },
  'slide-open-questions': {
    title: 'Any questions?',
    subtitle: 'Put your hand up, or write to the clinic at hello@riversidephysio.example',
    body: [
      'Open floor · 20 minutes, tea after',
      'WE OFTEN GET ASKED',
      'Should I rest a sore knee completely, or keep walking on it?',
      'How many weeks before I can run again after a sprain?',
      'Can I do the exercises at home without any equipment?',
    ],
    figures: ['?'],
  },
  'slide-resources-grid': {
    title: 'Everything you need to cook along at home this week',
    body: [
      'AFTER THE CLASS',
      'Tonight’s three recipes, printable',
      'cookschool.example/spring-recipes',
      'Knife skills in eight minutes',
      'cookschool.example/knives',
      'Shopping list for the week',
      'cookschool.example/list',
      'The Thursday cooks’ group chat',
      'cookschool.example/join',
      'RECIPES',
      'VIDEO',
      'CHECKLIST',
      'GROUP',
    ],
  },
  'slide-thank-you': {
    title: 'Thank you all',
    subtitle: 'The slides and the reading list are online tonight.',
    body: [
      'Dr Hannah Achterberg',
      'Senior lecturer in marine biology, University of the North Coast',
      'Write to me',
      'h.achterberg@northcoast.example',
      'Slides',
      'northcoast.example/coral-talk',
      'HA',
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

describe('the Closing slides filled through the MCP', () => {
  it('has realistic words for every Closing layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(CLOSING_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of CLOSING_SLIDE_LAYOUTS) {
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
      // Picture frames only on Team, its four people's faces, on both slides.
      expect(els.filter((el) => el.type === 'image')).toHaveLength(
        layout.id === 'slide-the-team' ? 8 : 0,
      );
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
