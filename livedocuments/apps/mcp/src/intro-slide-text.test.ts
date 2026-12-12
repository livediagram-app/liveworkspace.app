import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { INTRO_SLIDE_LAYOUTS, type IntroSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Intro (Work Tracker 1728): each Intro slide's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real talk's
// length, some longer than the samples. Every word given lands on the slide, and every text fits its box at the size
// it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
};

const REAL: Record<IntroSlideLayoutId, Text> = {
  'slide-cover': {
    title: 'Why our customers leave in the first ninety days',
    subtitle:
      'What the churn data says, the three fixes we tested this spring, and what we ask of you.',
    body: [
      'NORTHWIND LOGISTICS · QUARTERLY BUSINESS REVIEW',
      '3 MARCH 2027',
      'Presented by',
      'Dr Amara Nwosu-Lindqvist',
      'Role',
      'VP Customer Success',
      'Length',
      '40 minutes with questions',
    ],
  },
  'slide-cover-photo': {
    title: 'Rebuilding the Riverside community garden',
    subtitle: 'Two years of volunteers, a new greenhouse and the plan for the orchard beds.',
    body: [
      'FRIENDS OF RIVERSIDE PARK · ANNUAL MEETING',
      'Presented by',
      'Tomás García',
      'Date',
      'Saturday 18 September 2027',
      'Volunteers planting the south beds',
    ],
  },
  'slide-keynote-opener': {
    title: 'Designing for the next billion people online',
    body: [
      'WEB SUMMIT LISBON 2027',
      'Priyanka Raghunathan',
      'Chief Design Officer, Openfield',
      'Altice Arena · 9 November 2027',
    ],
  },
  'slide-speaker-intro': {
    title: 'Dr Jonathan Okonkwo-Bell',
    subtitle: 'Professor of Climate Science, University of Edinburgh',
    body: [
      'ABOUT TODAY’S SPEAKER',
      'Has led field studies on four continents and advised two governments on flood planning; his book on coastal cities came out last spring.',
      'years of fieldwork',
      'papers published',
      'countries advised',
    ],
    figures: ['20', '85', '12'],
  },
  'slide-opening-question': {
    title: 'Which of these do you think costs a small business the most each year?',
    subtitle: 'Hold up one, two or three fingers.',
    body: [
      'A QUICK SHOW OF HANDS',
      'A',
      'Late invoices from customers',
      'B',
      'Staff turnover',
      'C',
      'Software nobody uses',
    ],
  },
  'slide-section-opener': {
    title: 'What we learned from the pilot schools',
    subtitle: 'Six schools, one term, and the three changes the teachers asked for first.',
    body: [
      'READING RECOVERY PROGRAMME 2027',
      'PART 3 OF 4',
      '01  Why reading recovery',
      '02  How the pilot ran',
      '03  What we learned',
      '04  Scaling to every school',
    ],
    figures: ['03'],
  },
  'slide-meeting-purpose': {
    title: 'Choose a supplier for the new warehouse scanners before the March budget closes.',
    subtitle: 'Three quotes are in and each has been trialled for two weeks on the night shift.',
    body: [
      'WHY WE’RE MEETING',
      'Decision',
      'Pick one of three scanner suppliers',
      'Who decides',
      'Operations and Finance leads',
      'Time',
      '30 minutes',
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

describe('the Intro slides filled through the MCP', () => {
  it('has realistic words for every Intro layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(INTRO_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of INTRO_SLIDE_LAYOUTS) {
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
