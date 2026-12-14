import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Time infographics" (Work Tracker 1746): each Time infographic's text slots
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
  timeline: {
    title: 'A hundred years of the Riverside Picture House',
    subtitle:
      'Opened for silent films, saved twice by its neighbours, still showing films every night.',
    body: [
      'Riverside Picture House · Our history',
      'The first picture show',
      'A silent comedy, with a pianist in the pit.',
      'The talkies arrive',
      'Queues round the corner for the first sound film.',
      'Closed for bingo',
      'The screen boarded over for nineteen years.',
      'Bought by the town',
      'Three thousand neighbours raised the deposit.',
      'A second screen',
      'Built in the old stables behind the foyer.',
      'One hundred years',
      'Still open seven nights a week, with a bar.',
    ],
    figures: ['1927 to 2027', '1927', '1931', '1968', '1987', '2009', '2027'],
  },
  roadmap: {
    title: 'Online booking first, then the members’ app',
    subtitle:
      'What the club is building, in the order we will build it. Dates follow once each piece starts.',
    body: [
      'Westgate Tennis Club · Committee plan',
      'No fixed dates',
      'NOW',
      'Being built now',
      'Online court booking',
      'Book and pay for a court from your phone',
      'Floodlight timers',
      'Lights that switch off when courts empty',
      'Membership renewals',
      'Renew online rather than by cheque',
      'NEXT',
      'In the next few months',
      'Coaching sign-up',
      'Junior and adult sessions, booked online',
      'A members’ app',
      'Courts, results and news in one place',
      'Ladder results',
      'Scores entered by the players themselves',
      'LATER',
      'Next year, if funds allow',
      'Padel courts',
      'Covered seating',
      'Solar panels on the clubhouse',
    ],
  },
  'project-plan': {
    title: 'The kitchen is late, but the café still opens on time',
    subtitle:
      'Where each part of the community café stands, week by week, and who is looking after it.',
    body: [
      'St Mark’s Community Café · Church hall',
      'Seven weeks to opening',
      '3 Feb',
      '10 Feb',
      '17 Feb',
      '24 Feb',
      '3 Mar',
      '10 Mar',
      'Licences',
      'Helen Brooks',
      'Kitchen',
      'Tom Akhtar',
      '2 weeks late',
      'Furniture',
      'Grace Lee',
      'Volunteers',
      'Paul Mensah',
      'Publicity',
      'Ruth Daly',
      'Opening',
      'Sat 15 March',
      'TODAY',
      'Done so far',
      'Days to opening',
      'Spent so far',
      '£12,400 of £18,000',
    ],
    figures: ['48%', '29'],
  },
  'days-to-go': {
    title: 'days until the Harbourside Food Festival',
    subtitle: 'Saturday 6 and Sunday 7 September, 10am to 6pm · Along the quay, Whitby harbour',
    body: [
      'Whitby Harbour Trust',
      'Festival countdown',
      'Before the weekend',
      '31 July',
      'Stall applications close',
      'Forty pitches, local producers first',
      '15 Aug',
      'Volunteer briefing',
      'Harbour office, 7pm, tea and biscuits',
      '1 Sept',
      'Road closures begin',
      'Pier Road shut to traffic from 6am',
      'Everything you need: whitbyfoodfestival.org.uk',
    ],
    figures: ['112'],
  },
  'key-dates': {
    title: 'Dates for the summer season',
    subtitle: 'Every match, social and meeting from May to September. Keep it by the fridge.',
    body: [
      'Hartley Green Cricket Club',
      'Summer season 2027',
      'SAT',
      'MAY',
      'Opening match',
      'Against Ferndale, 1pm, teas in the pavilion',
      'SUN',
      'MAY',
      'Juniors’ first training',
      'Under-11s and under-13s, bring a water bottle',
      'SAT',
      'JUNE',
      'Strawberry tea',
      'Families welcome, 3pm on the boundary',
      'FRI',
      'JULY',
      'Annual general meeting',
      'In the clubhouse at 7.30pm, members only',
      'SAT',
      'AUG',
      'Six-a-side tournament',
      'Twelve teams, barbecue from 5pm',
      'SAT',
      'SEPT',
      'End of season dinner',
      'The Plough, tickets from the bar',
      'Fixtures and any changes: hartleygreencc.co.uk/dates',
    ],
    figures: ['1', '9', '19', '16', '14', '25'],
  },
  'month-calendar': {
    title: 'September at the community centre',
    subtitle: 'Something on most weeks, for every age. Most of it is free; book at the front desk.',
    body: [
      'Bramley Community Centre',
      'What’s on in September',
      'MON',
      'TUE',
      'WED',
      'THU',
      'FRI',
      'SAT',
      'SUN',
      'Sat 5',
      'Bike repair workshop',
      '10am to 2pm, free',
      'Wed 9',
      'Talk: local wildlife',
      '7pm, donations',
      'Sat 12',
      'Toddler music morning',
      '9.30am, book a place',
      'Sat 19',
      'Autumn craft fair',
      'All day in the main hall',
      'Sat 26',
      'Ceilidh and supper',
      '7pm, tickets £10',
    ],
  },
  phases: {
    title: 'The new library opens in spring 2028',
    subtitle: 'Turning the old corn exchange into a library and learning centre, in four phases.',
    body: [
      'Market Harwood Library',
      'Corn exchange project',
      'Phase 1',
      'Listen',
      'Jan to Apr 2026',
      'Three thousand survey replies',
      'Phase 2',
      'Design',
      'May to Dec 2026',
      'Plans and planning consent',
      'Phase 3',
      'Restore',
      'Jan 2027 to Jan 2028',
      'Roof, windows and a new lift',
      'WE ARE HERE',
      'Phase 4',
      'Open',
      'Spring 2028',
      'Books, a café and study rooms',
      'Budget',
      'Floor space',
      '2,400 square metres',
      'Opens',
      'Spring 2028',
    ],
    figures: ['£6.8m'],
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
const TIME = PAGE_LAYOUTS.filter((l) => l.category === 'time');

describe('the Time infographics filled through the MCP', () => {
  // Month Calendar reads the clock for the month it draws when none is named.
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 13, 12));
  });
  afterAll(() => {
    vi.useRealTimers();
  });

  it('has realistic words for every Time layout', () => {
    expect(TIME.map((l) => l.id).sort()).toEqual(Object.keys(REAL).sort());
  });

  for (const layout of TIME) {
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

  // Work Tracker 1746 (the editor check): on a square, Key Dates sets two columns, so a longer event name takes two
  // lines; its box holds them, over its line rather than into it.
  it('key-dates: names of two lines on a square fit their room, clear of the lines under them', async () => {
    const api = applyingApi();
    const client = await connectTestClient(api.handler);
    const text = { ...REAL['key-dates']!, body: [...REAL['key-dates']!.body!] };
    text.body[4] = 'Parents’ consultation evening';
    text.body[16] = 'Annual general meeting and committee elections';
    const out = (await client.callTool({
      name: 'change_pages',
      arguments: {
        documentId: 'd1',
        changes: [{ op: 'add', kind: 'infographic', size: 'square', layout: 'key-dates', text }],
      },
    })) as { isError?: boolean; content: { text: string }[] };
    expect(out.isError, out.content[0]?.text).toBeFalsy();
    const ts = texts(api.tab().elements);
    for (const name of [
      'Parents’ consultation evening',
      'Annual general meeting and committee elections',
    ]) {
      const el = ts.find((t) => t.label === name)!;
      expect(el, name).toBeDefined();
      expect(shrinkTextToBox(el), name).toBe(el);
      // The line under the name starts where the name's box ends.
      const under = ts.find((t) => t !== el && Math.abs(t.x - el.x) < 1 && t.y >= el.y + 1)!;
      expect(under.y, name).toBeGreaterThanOrEqual(el.y + el.height - 1);
    }
  });

  // Work Tracker 1746 (decided): a calendar filled for a month the words name draws that month's grid.
  it('month-calendar: filled for September, draws September 2027 from its Wednesday', async () => {
    const api = applyingApi();
    const client = await connectTestClient(api.handler);
    await client.callTool({
      name: 'change_pages',
      arguments: {
        documentId: 'd1',
        changes: [
          {
            op: 'add',
            kind: 'infographic',
            size: 'a4',
            layout: 'month-calendar',
            text: REAL['month-calendar'],
          },
        ],
      },
    });
    const ts = texts(api.tab().elements);
    const days = ts.filter((t) => /^\d{1,2}$/.test(t.label ?? ''));
    expect(days.map((t) => t.label)).toEqual(Array.from({ length: 30 }, (_, i) => String(i + 1)));
    // 1 September 2027 is a Wednesday: under WED.
    const wed = ts.find((t) => t.label === 'WED')!;
    expect(Math.abs(days[0]!.x - wed.x)).toBeLessThan(10);
  });
});
