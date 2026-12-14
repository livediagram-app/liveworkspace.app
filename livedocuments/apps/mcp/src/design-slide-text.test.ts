import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { DESIGN_SLIDE_LAYOUTS, type DesignSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Design (Work Tracker 1736): each Design slide's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real framework's
// length, most longer than the samples and from other walks of life. Every word given lands on the slide, and
// every text fits its box at the size it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  bullets?: string[];
  body?: string[];
  figures?: string[];
};

const REAL: Record<DesignSlideLayoutId, Text> = {
  'slide-priority-matrix': {
    title: 'Fix the boiler and the gutters before the winter',
    subtitle:
      'Twelve repairs the residents raised, placed by the difference each makes and what it costs.',
    body: [
      'ELM COURT REPAIRS · WINTER 2027',
      'RAISED BY',
      'Forty residents at the October meeting',
      'CHEAP',
      'COSTLY',
      'BIG DIFFERENCE',
      'SMALL DIFFERENCE',
      'DO NOW',
      'Before the first frost',
      'Bleed the radiators',
      'Clear the gutters',
      'PLAN FOR',
      'Budget in the spring',
      'New boiler',
      'Lift repairs',
      'WHEN WE CAN',
      'If there is time spare',
      'Repaint the hall',
      'Bike racks',
      'NOT THIS YEAR',
      'Park it for now',
      'Roof garden',
      'Second lift',
    ],
  },
  'slide-sweet-spot': {
    title: 'Only the Riverside site is close, cheap and ready',
    subtitle: 'Each of the other sites gives us two of the three, and one only one.',
    body: [
      'WHERE THE NEW CLINIC GOES',
      'patients live within a mile of it',
      'Close',
      'A short bus ride for most patients',
      'Affordable',
      'Rent inside the trust’s budget',
      'Ready',
      'Open by spring with a light refit',
      'RIVERSIDE',
    ],
    figures: ['12,400'],
  },
  'slide-hub-spokes': {
    title: 'The shared calendar keeps every volunteer on the same page',
    body: [
      'FOOD BANK · ONE CALENDAR',
      'The calendar',
      'Every shift, delivery and collection in one place',
      'Drivers',
      'Pick their rounds a week ahead',
      'Warehouse',
      'Plans deliveries around the drivers',
      'Shop partners',
      'Book their collection slots',
      'Coordinators',
      'Spot gaps in the rota early',
      'Trustees',
      'See how busy each week was',
    ],
  },
  'slide-spectrum-scale': {
    title: 'Our lessons sit between strict drills and pure free play',
    body: [
      'HOW WE TEACH MUSIC',
      '← ALL BY THE BOOK',
      'ALL BY EAR →',
      'Exam drills',
      'Scales and set pieces for the grade',
      'Method books',
      'One lesson after another, in order',
      'Group lessons',
      'Pieces chosen by the teacher',
      'Our school',
      'Pieces the pupils choose, with theory',
      'WE SIT HERE',
      'Jam sessions',
      'No notation, no structure',
      'Each step to the right leaves more to the pupil; only the last drops theory altogether.',
    ],
  },
  'slide-pillars': {
    title: 'A library everyone in the town feels at home in',
    body: [
      'LIBRARY STRATEGY · 2027 TO 2030',
      'Open',
      'Longer evening hours',
      'Free wifi and printing',
      'Welcoming',
      'Rooms for local groups',
      'Staff who know names',
      'Useful',
      'Help with forms online',
      'A seed and tool library',
      'BEDROCK',
      'Run with the town council · Paid for by the town',
    ],
  },
  'slide-formula': {
    title: 'Three habits that, together, give you a lasting garden',
    body: [
      'THE ALLOTMENT RECIPE',
      'Compost',
      'Feeds the soil all year',
      'Rotation',
      'A new bed every season',
      'Mulch',
      'Keeps the weeds away',
      'Good soil',
      'Crops that come back year after year',
    ],
  },
  'slide-structure': {
    title: 'Three departments, each with one person in charge of it',
    body: [
      'HOW THE THEATRE IS RUN',
      'Grace Bello',
      'Artistic director',
      'Stage',
      'Tom Hughes',
      'Set and lighting',
      'Sound and wardrobe',
      'Front of house',
      'Nia Patel',
      'Box office',
      'Bar and café',
      'Learning',
      'Sam Kerr',
      'School visits',
      'Youth theatre',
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

describe('the Design slides filled through the MCP', () => {
  it('has realistic words for every Design layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(DESIGN_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of DESIGN_SLIDE_LAYOUTS) {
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
      // No picture frames: every part of a Design slide is words an agent writes.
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
