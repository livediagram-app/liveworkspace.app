import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Layouts", Highlights (Work Tracker 1742): each Highlights infographic's text slots
// filled through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real
// document's length, some longer than the samples, on an A4 page and a 4:5 post, as each layout's whenToUse asks for
// them. Every word given lands on the page, and every text fits its box at the size it is drawn: none spills, none is
// cut.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
};

const REAL: Record<string, Text> = {
  quote: {
    title: 'Every week someone tells me something they have never told anyone. That is the job.',
    subtitle: 'Why Dev has answered the Thursday night phones at the helpline for six years.',
    body: [
      'Northgate Listening Line · Volunteer stories',
      'September 2027',
      'Dev Sharma',
      'Night line volunteer since 2021',
      'Volunteers',
      'Calls answered',
      '18,000 last year',
      'Volunteer with us',
      'northgate.org/listen',
    ],
    figures: ['“', '96'],
  },
  'did-you-know': {
    title: 'hours of TV run on the energy one recycled drinks can saves.',
    subtitle: 'Rinse it, squash it and put it in the blue bin: that is all it takes.',
    body: [
      'Greenway Council · Recycling Week',
      'Fact 2 of 4',
      'Recycling fact',
      'What else it saves',
      'One glass bottle',
      '25 minutes of a computer',
      'One plastic bottle',
      'Six hours of a light bulb',
      'One newspaper',
      'Half an hour of radio',
      'Source: Greenway Council recycling guide, 2027.',
    ],
    figures: ['3'],
  },
  testimonials: {
    title: 'What our members say about the club',
    subtitle: 'From the 96 members who answered our survey after the summer season.',
    body: [
      'Harbour Rowing Club · Members',
      'Summer 2027',
      'I came along knowing nobody and having never held an oar. Six months on I race on Saturdays.',
      'Laura Mills',
      'Member since March',
      'The coaches give the beginners as much time as the crews who win.',
      'Tom Reid',
      'Masters rower',
      'My two teenagers now get up early on Sundays, which I never thought I would see.',
      'Aisha Khan',
      'Parent of two juniors',
      'Would recommend',
      '98 in 100',
      'Taster days',
      'Every Sunday',
      'Your first month',
      '£20',
    ],
    figures: ['“'],
  },
  'key-takeaway': {
    title: 'Customers who get a reply within an hour are twice as likely to buy again.',
    body: [
      'Pebble Home · Customer service review',
      'Key takeaway',
      'So what',
      'We will staff live chat from 8am to 8pm, seven days a week, from March.',
      'The evidence',
      'more repeat orders from customers who heard back within the hour',
      'conversations read across twelve months of email and chat',
      'average wait for a reply to an email last year',
      'Source: Pebble Home support records, January to December 2026.',
    ],
    figures: ['2027', '2.1×', '18,600', '9 hours'],
  },
  announcement: {
    title: 'Our new clinic is open',
    subtitle:
      'From 2 June, physiotherapy and sports massage on the high street, five minutes from the station.',
    body: [
      'Ashby Physio · News',
      'June 2027',
      'Now open',
      'What’s new',
      'Evening appointments',
      'Until 8pm on weekdays, so you need not miss work.',
      'A rehab gym',
      'Space and kit to do your exercises with us watching.',
      'Same-week booking',
      'Most people seen within five working days.',
      'From',
      'Monday 2 June',
      'Where',
      '41 High Street',
      'First visit',
      '£45',
    ],
  },
  'trusted-by': {
    title: 'schools plan their lessons and homework with Classnote every week.',
    body: [
      'Classnote · Planning for teachers',
      'Trusted by',
      '4.7 out of 5',
      'from 1,900 teacher reviews',
      'Among them',
      'Oakfield Primary',
      'St Anne’s Academy',
      'Riverside High School',
      'Hilltop Infants',
      'Kingsway College',
      'Moorland Juniors',
      'Lessons planned',
      '3.4 million',
      'Hours saved',
      '4 a week',
      'Countries',
    ],
    figures: ['2027', '2,300', '9'],
  },
  'employee-spotlight': {
    title: 'Marcus Oyelaran',
    subtitle: 'Warehouse team lead, Leeds',
    body: [
      'Fernway Logistics · Team news',
      'May 2027',
      'Colleague of the month',
      '“When the conveyor broke on our busiest night, Marcus reorganised the whole shift by hand and every order still left on time.”',
      'Nominated by 22 colleagues, among them Priya Shah and Dan Cole.',
      'Three things about Marcus',
      'With us',
      'Eight years',
      'Ask him about',
      'Restoring old bikes',
      'His best advice',
      'Check twice, lift once',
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
const HIGHLIGHTS = PAGE_LAYOUTS.filter((l) => l.category === 'highlights');

describe('the Highlights infographics filled through the MCP', () => {
  it('has realistic words for every Highlights layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(HIGHLIGHTS.map((l) => l.id).sort());
  });

  for (const layout of HIGHLIGHTS) {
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
