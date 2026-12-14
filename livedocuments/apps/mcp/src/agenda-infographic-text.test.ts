import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Layouts", Agenda (Work Tracker 1740): each Agenda infographic's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real document's
// length, some longer than the samples, on an A4 page and a 4:5 post. Every word given lands on the page, the
// schedule's table takes every row, and every text fits its box at the size it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  body?: string[];
  figures?: string[];
  table?: string[][];
};

const REAL: Record<string, Text> = {
  agenda: {
    title: 'Monday, hour by hour',
    subtitle:
      'Please sign in at the office first. Every session is in the hall unless it says otherwise.',
    body: [
      'Northfield Primary · Training day',
      'Monday 4 September',
      'Arrival, coffee and pastries',
      'Keeping every child safe this year',
      'Helen Adeyemi-Clarke · Safeguarding lead',
      'Reading for pleasure in every class',
      'Tom Whitfield · English lead · Hall',
      'Break',
      'Behaviour: what we agreed in July',
      'Senior leaders · Library',
      'Lunch in the staff room',
      'Planning time in year groups',
      'Your own classroom',
      'Close and drinks in the garden',
      'Wifi',
      'Northfield-staff',
      'First aid',
      'Main office',
      'Fire point',
      'The front field',
    ],
    figures: ['08:15', '09:00', '10:15', '11:00', '11:20', '12:30', '13:15', '15:30'],
  },
  contents: {
    title: 'Contents',
    subtitle: 'How the river trust spent its first full year, chapter by chapter.',
    body: [
      'Calder River Trust · Annual report',
      'Six chapters · 32 pages',
      'Welcome',
      'A letter from our chair, Dr Amira Haddad',
      'The year in numbers',
      'Start here: the twelve figures that sum up the year',
      'Cleaner water',
      'What 1,200 water samples told us',
      'Volunteers',
      'The 400 people who gave their weekends',
      'Our finances',
      'Income, spending and what we hold in reserve',
      'Looking ahead',
      'Our plan for 2028 and how you can help',
    ],
    figures: ['01', '3', '02', '5', '03', '9', '04', '15', '05', '21', '06', '27'],
  },
  'meeting-agenda': {
    title: 'Agree the spring term budget for every department',
    body: [
      'Westfield Academy · Senior leadership team',
      'Tuesday 9 January',
      'When',
      'Where',
      'Room 12 and on Teams',
      'Chair',
      'Mrs Joanna Pemberton',
      'Where the 50 minutes go',
      'Item',
      'Lead',
      'Needs',
      'Min',
      'Notes from the last meeting',
      'JP',
      'Joanna',
      'Agree',
      'Mock exam results for Year 11',
      'RK',
      'Rahul',
      'Update',
      'Spring budget: each department',
      'SB',
      'Sam',
      'Decide',
      'Staff wellbeing survey',
      'LT',
      'Lucy',
      'Discuss',
      'Actions and owners',
      'JP',
      'Joanna',
      'Agree',
      'Before you come',
      'Read the budget summary sent on Friday and bring your department’s list.',
    ],
    figures: [
      '16:00 to 16:50',
      '1',
      '2',
      '3',
      '4',
      '5',
      '1',
      '5',
      '2',
      '10',
      '3',
      '25',
      '4',
      '5',
      '5',
      '5',
    ],
  },
  objectives: {
    title: 'After this first aid course you will be able to',
    body: [
      'Course · Emergency first aid at work',
      'Check a casualty safely',
      'Look for danger, check for a response and open the airway in the right order.',
      'Give CPR with confidence',
      'Thirty compressions, two breaths, and when to use the defibrillator.',
      'Treat bleeding and burns',
      'Stop heavy bleeding, cool a burn and know when to call 999.',
      'For',
      'Anyone named as a first aider',
      'Bring',
      'Comfortable clothes',
      'Length',
      'One day, 6 hours',
    ],
  },
  'course-outline': {
    title: 'Beginners pottery in six weeks',
    subtitle:
      'Thursday evenings at the studio. Each week you take home something you made with your own hands.',
    body: [
      'Hebden Clay Studio · Evening class',
      'Starts 11 April',
      'Meet the clay',
      'Wedging, pinching and your first small pot',
      'Coil building',
      'A coiled vase with a smooth, even wall',
      'On the wheel',
      'Centring the clay and throwing a cylinder',
      'Bowls and cups',
      'Two bowls and a mug with a pulled handle',
      'Trimming',
      'Feet on your bowls and a tidy finish',
      'Glazing day',
      'Dipping, pouring and choosing colours',
      'Length',
      '6 weeks, 15 hours',
      'Format',
      'In the studio',
      'Cost',
    ],
    figures: ['1', '2', '3', '4', '5', '6', '£195'],
  },
  'in-this-issue': {
    title: 'How the night team cut waiting times in A&E',
    subtitle:
      'Six nurses, one whiteboard and a new way of handing over. Patients now wait half as long.',
    body: [
      'Ward Round · Staff magazine',
      'Issue 31 · Autumn 2027',
      'Cover story · page 3',
      'Also in this issue',
      'People',
      'Twenty-two new nurses join the trust this month',
      'Research',
      'What our patient survey told us about food',
      'Awards',
      'Meet the winners of this year’s staff awards',
      'Diary',
      'The winter fair and the carol service',
    ],
    figures: ['7', '10', '14', '18'],
  },
  'event-schedule': {
    title: 'Choose your talks',
    subtitle: 'Two rooms and a workshop space. Every talk in the main theatre is filmed.',
    body: [
      'Northern Libraries Conference · Day 1',
      'Thursday 6 May',
      'Lunch',
      '12:30 in the atrium',
      'Workshops',
      'Book at registration',
      'Wifi',
      'NLC-guest',
    ],
    table: [
      ['Time', 'Main theatre', 'Seminar room', 'Workshop space'],
      ['09:30', 'Libraries as warm spaces', 'Reading groups that last', 'Coding club basics'],
      ['10:30', 'Funding after the cuts', 'Local history online', 'Running a repair café'],
      ['11:30', 'What teenagers borrow', 'Volunteers and the law', 'Story time for babies'],
      ['13:30', 'Open data for councils', 'Mobile libraries today', 'Zine making for adults'],
      ['14:30', 'Panel: the next ten years', 'Meet the authors', 'Planning a festival'],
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
const AGENDA = PAGE_LAYOUTS.filter((l) => l.category === 'agenda');

describe('the Agenda infographics filled through the MCP', () => {
  it('has realistic words for every Agenda layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(AGENDA.map((l) => l.id).sort());
  });

  for (const layout of AGENDA) {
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
      if (text.table) {
        const tables = els.filter((el) => el.type === 'table');
        expect(tables).toHaveLength(2);
        for (const t of tables) expect(t.type === 'table' && t.cells).toEqual(text.table);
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
