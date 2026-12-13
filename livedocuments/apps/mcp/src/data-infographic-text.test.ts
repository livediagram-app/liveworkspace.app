import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Layouts", Data infographics (Work Tracker 1744): each Data infographic's text
// slots filled through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real
// document's length, some longer than the samples, on an A4 page and a 4:5 post, as each layout's whenToUse asks for
// them. Every word given lands on the page, and every text fits its box at the size it is drawn: none spills, none is
// cut. A chart's figures are its data, set on the chart afterwards: a text fill never changes them.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
};

const REAL: Record<string, Text> = {
  'big-number': {
    title: 'meals served by our volunteers this year, more than in any year since we opened.',
    body: [
      'Eastfield Community Kitchen · Impact report',
      'Meals served',
      '▲ 22% on last year',
      'Meals a month, thousands',
      'Busiest day',
      'Friday',
      'Volunteers',
      'Families',
      'Source: kitchen sign-in sheets, January to December 2027.',
    ],
    figures: ['2027', '48,600', '310', '1,150'],
  },
  'chart-story': {
    title: 'Opening on Sundays brought in the most new members of the year',
    subtitle: 'New members a month, before and after the pool opened on Sundays from September.',
    body: [
      'Westgate Leisure Centre · Membership review',
      'Sunday opening trial',
      'more new members in November than in August, the month before Sundays',
      'Source: membership system, June to November 2027.',
    ],
    figures: ['Q4 2027', '3.1×'],
  },
  'trend-story': {
    title: 'Waiting times fell every month after the new triage desk opened',
    subtitle: 'Minutes from arrival to first assessment, 2027 against the same months of 2026.',
    body: [
      'St Mary’s Urgent Care · Patient report',
      'Since January',
      'What moved it',
      'Feb',
      'Triage desk opened',
      'A nurse sees everyone within ten minutes of arriving.',
      'May',
      'Online check-in',
      'Patients tell us their symptoms before they come in.',
      'Aug',
      'Evening clinic',
      'A second doctor from 6pm to 10pm on weekdays.',
      'Source: St Mary’s patient administration system, January 2026 to September 2027.',
    ],
    figures: ['2027', '−37%'],
  },
  ranking: {
    title: 'Riverside answers its calls faster than any other branch',
    subtitle:
      'Its team moved every call to one shared queue in the spring, so nobody waits for one person.',
    body: [
      'Harbour Building Society · Branch league table',
      'Service review',
      'Calls answered within a minute, %',
      'Average',
      'This year’s goal',
      'Best mover',
      'Northgate',
      'Source: telephony reports, April to September 2027.',
    ],
    figures: ['2027', '71%', '80%'],
  },
  'market-share': {
    title: 'Cycling is now how most of our staff get to work',
    subtitle: 'How staff travel to the Brookside campus, against the same survey in 2026.',
    body: [
      'Brookside University · Travel survey',
      'Autumn 2027',
      'Most popular',
      'cycle',
      'Source: staff travel survey of 1,840 people, October 2027.',
    ],
    figures: ['41%'],
  },
  pictogram: {
    title: 'adults in the borough say they feel safe walking home after dark.',
    body: [
      'Kingsmead Council · Residents survey',
      'Autumn 2027',
      'Feeling safe',
      'By age group',
      '18 to 34',
      '35 to 64',
      '65 and over',
      'Source: residents survey of 2,100 adults, September 2027.',
    ],
    figures: ['6 in 10', '67%', '61%', '52%'],
  },
  'kpi-dashboard': {
    title: 'Three of our four service measures are on track this month',
    subtitle: 'November against October, each with its last six months.',
    body: [
      'Larchwood Housing · Monthly scorecard',
      'November 2027',
      'Measure',
      'Now',
      'Last six months',
      'First-time fixes',
      'Target 85%',
      'On track',
      '▲ 2 pts on Oct',
      'Calls answered',
      'Target 90%',
      'On track',
      '▲ 5% on Oct',
      'Rent collected',
      'Target 95%',
      'On track',
      '▲ 1 pt on Oct',
      'Homes let in 3 weeks',
      'Target 75%',
      'Behind',
      '▼ 4 pts on Oct',
      'Source: housing management system, June to November 2027.',
    ],
    figures: ['88%', '93%', '97%', '68%'],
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
const DATA = PAGE_LAYOUTS.filter((l) => l.category === 'data');

describe('the Data infographics filled through the MCP', () => {
  it('has realistic words for every Data layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(DATA.map((l) => l.id).sort());
  });

  for (const layout of DATA) {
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
        expect(shrinkTextToBox(el), `${el.label} ${el.width}x${el.height} ${el.textScale}`).toBe(
          el,
        );
      }
    });
  }
});
