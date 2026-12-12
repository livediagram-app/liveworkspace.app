import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Layouts", Intro (Work Tracker 1739): each Intro infographic's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real document's
// length, some longer than the samples, on an A4 page and a 4:5 post. Every word given lands on the page, and every
// text fits its box at the size it is drawn: none spills, none is cut.
type Text = { title: string; subtitle?: string; body?: string[]; figures?: string[] };

const REAL: Record<string, Text> = {
  title: {
    title: 'A practical guide to running safe school trips',
    subtitle:
      'Planning, consent forms, risk checks and what to do on the day if something goes wrong.',
    body: [
      'Westfield Academy Trust · Staff handbook',
      'Revised September 2027',
      'Written by',
      'Mr Daniel Oyelaran-Hughes',
      'For',
      'Trip leaders and helpers',
      'Read time',
      '20 minutes',
    ],
  },
  'section-divider': {
    title: 'Managing money as a small charity',
    subtitle: 'Budgets, restricted funds and the reports your trustees need each quarter.',
    body: [
      'The trustee handbook',
      'Part 3 of 4',
      'In this handbook',
      'Your role as a trustee',
      'Running good meetings',
      'Managing money',
      'Staff and volunteers',
    ],
    figures: ['03', '01', 'p. 4', '02', 'p. 12', '03', 'p. 20', '04', 'p. 31'],
  },
  'report-cover': {
    title: 'A year of cleaner rivers across the north',
    subtitle: 'How volunteers tested 1,200 sites and what the results mean for swimmers.',
    body: [
      'Riverwatch North',
      'Impact report',
      'sites tested by volunteers',
      'new bathing waters',
      'people trained to sample',
      'Figures for the year to 31 March 2027 · riverwatch.org.uk',
    ],
    figures: ['2027', '1,200', '6', '3,450'],
  },
  'magazine-cover': {
    title: 'TERRA',
    body: [
      'Issue 22 · Spring 2027',
      'Rewilding',
      'Why beavers are back',
      'Seed banks',
      'The vaults saving wheat',
      'Also inside',
      'Night skies and city bats',
      'Cover story',
      'The farmers growing food in the desert',
    ],
    figures: ['£7.99'],
  },
  'proposal-cover': {
    title: 'A new website and online shop for Bramble Bakery',
    subtitle: 'Scope, timeline and cost for a ten-week build, with training for the shop team.',
    body: [
      'Northlight Digital',
      'Private',
      'Proposal',
      'Prepared for',
      'Rosa Delgado',
      'Owner, Bramble Bakery',
      'Prepared by',
      'Tom Ashworth',
      'Director, Northlight',
      'Date',
      '2 March 2027',
      'Valid for 30 days',
      'Reference',
      'First draft',
    ],
    figures: ['ND-118'],
  },
  'question-cover': {
    title: 'Why does a train ticket cost more than flying?',
    body: [
      'A Railfuture explainer',
      'Inside',
      'The track',
      'Who pays to run and repair the line',
      'The tax',
      'Why fuel for planes is not taxed',
      'The fix',
      'What other countries have changed',
      'Source: Railfuture fares survey, 2027',
    ],
    figures: ['1', '2', '3'],
  },
  foreword: {
    title: 'Our volunteers kept the doors open every day.',
    subtitle:
      'When the flood closed half the high street, the food bank never missed a day. Ninety volunteers took turns through the winter, and the town gave more than ever.\n\nThis report thanks them, and sets out what we need for the year ahead.',
    body: ['Foreword', 'Revd Margaret Osei-Bonsu', 'Chair of Trustees, Hope Food Bank'],
  },
  'programme-cover': {
    title: 'Teach for tomorrow',
    subtitle: 'A day of talks and workshops for teachers on AI, wellbeing and the new curriculum.',
    body: [
      'North East Teaching Conference 2027',
      "What's on",
      'Morning · Main hall',
      'Keynote and talks on AI in class',
      'Afternoon · Studios',
      'Workshops on wellbeing and planning',
      'Evening · Foyer',
      'Drinks with the speakers',
      'Keynote · 09:15',
      'Professor Aisha Rahman',
      'What great teaching looks like now',
      'When',
      'Saturday 12 June',
      'Where',
      'Sage Gateshead',
      'Programme',
      '18 talks, 6 workshops',
    ],
  },
  'carousel-cover': {
    title: '5 money',
    body: [
      '@moneysense',
      'SAVE THIS POST',
      'habits for',
      'your first',
      'job',
      'Number 3 saves most people £600 a year.',
      'Swipe for all 5',
    ],
    figures: ['1 / 6'],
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
const INTRO = PAGE_LAYOUTS.filter((l) => l.category === 'intro');

describe('the Intro infographics filled through the MCP', () => {
  it('has realistic words for every Intro layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(INTRO.map((l) => l.id).sort());
  });

  for (const layout of INTRO) {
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
      }
      const els = api.tab().elements;
      const labels = els.flatMap((el) =>
        'label' in el && typeof el.label === 'string' ? [el.label] : [],
      );
      // Each word given, on both pages (A4 and a 4:5 post), whole: no sample left in its place, nothing cut short.
      for (const w of new Set(words(text))) {
        const given = words(text).filter((x) => x === w).length;
        expect(labels.filter((l) => l === w).length, w).toBe(2 * given);
      }
      for (const el of texts(els)) {
        // Fits: the text is already at a size where its wrapped lines fit its box.
        expect(shrinkTextToBox(el), el.label).toBe(el);
      }
    });
  }
});
