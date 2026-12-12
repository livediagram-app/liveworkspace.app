import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { HIGHLIGHTS_SLIDE_LAYOUTS, type HighlightsSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Highlights (Work Tracker 1731): each Highlights slide's text
// slots filled through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real
// talk's length, most longer than the samples. Every word given lands on the slide, and every text fits its box at the size
// it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
};

const REAL: Record<HighlightsSlideLayoutId, Text> = {
  'slide-hero-number': {
    title: 'Two new plans for whole trusts, and far fewer schools leaving in their first year.',
    subtitle: 'Trust-wide plans are now 38% of revenue, up from 12% a year ago.',
    body: [
      'ANNUAL RECURRING REVENUE · 2026–27 SCHOOL YEAR',
      '▲ 48% ON LAST YEAR',
      'from £8.4m in the 2025–26 school year',
      'WHY IT GREW',
      'Source: Brightpath finance system, figures to 31 July 2027',
      'Board meeting · 14 September 2027',
    ],
    figures: ['£12.4m'],
  },
  'slide-pull-quote': {
    title:
      'The first week I used it, I finished the warehouse rota in twenty minutes instead of a whole Sunday afternoon at the kitchen table.',
    body: [
      'Siobhán Ní Bhriain-Okonkwo',
      'Operations Manager, Riverside Community Food Bank',
      'Volunteer survey, spring 2027',
    ],
    figures: ['“'],
  },
  'slide-customer-story': {
    title:
      '“Our nurses used to spend the first hour of every shift on handover notes. Now it takes ten minutes, and nothing gets missed.”',
    body: [
      'CUSTOMER STORY · ST AIDAN’S HOSPITAL TRUST',
      'Dr Rebecca Haldane-Mensah',
      'Director of Nursing, St Aidan’s',
      'less time on handover each shift',
      'fewer missed medication notes',
    ],
    figures: ['83%', '1 in 4'],
  },
  'slide-key-takeaway': {
    title:
      'Customers who book a setup call in their first week renew at twice the rate of those who don’t.',
    body: [
      'THE ONE THING',
      'So what',
      'From March every new account has a setup call booked on day one, before the welcome email.',
      'Part 3 of 4 · Customer success',
    ],
  },
  'slide-announcement': {
    title: 'Same-day delivery in Leeds',
    subtitle:
      'Order by 2pm and it arrives before 9pm, from every one of our forty-two partner shops in the city.',
    body: [
      'NEW',
      'Who it is for',
      'Every customer with a Leeds postcode',
      'Price',
      '£2.99 an order, free over £40',
      'Starts',
      'Monday 4 October 2027',
    ],
  },
  'slide-trusted-by': {
    title: 'councils, charities and schools plan their volunteers on Rotaly',
    body: [
      'USED ACROSS THE UK',
      '4.9 OUT OF 5',
      'from 3,400 reviews on app stores',
      'Leeds City Council',
      'British Red Cross Yorkshire',
      'Northumbria Schools Trust',
      'Age Concern Wirral',
      'St Mungo’s',
      'Bristol Food Network',
    ],
    figures: ['12,500'],
  },
  'slide-before-after': {
    title: 'A new hip now means three nights in hospital, not eight',
    body: [
      'ORTHOPAEDICS · ROYAL INFIRMARY',
      'BEFORE · NIGHTS IN HOSPITAL',
      '2024: bed rest first, and physiotherapy from the third day',
      'AFTER · NIGHTS IN HOSPITAL',
      '2027: walking the same evening, home with a physio plan',
    ],
    figures: ['8', '→', '3'],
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

describe('the Highlights slides filled through the MCP', () => {
  it('has realistic words for every Highlights layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(HIGHLIGHTS_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of HIGHLIGHTS_SLIDE_LAYOUTS) {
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
