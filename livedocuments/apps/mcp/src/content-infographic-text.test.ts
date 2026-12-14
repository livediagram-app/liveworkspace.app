import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Layouts", Content (Work Tracker 1741): each Content infographic's text slots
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
  'top-tips': {
    title: 'Six ways to save on heating',
    subtitle: 'Small changes our tenants say made the biggest difference last winter.',
    body: [
      'Hillside Housing · Winter guide',
      'Six tips',
      'If you do one thing',
      'Turn it down by one degree',
      'A degree lower on the thermostat cuts about a tenth off the bill.',
      'Bleed your radiators',
      'Cold at the top means trapped air.',
      'Close curtains at dusk',
      'Thick curtains keep the heat in.',
      'Heat the rooms you use',
      'Turn spare-room valves down to 2.',
      'Set a timer, not a dial',
      'Warm the house just before you wake.',
      'Dry washing outside',
      'Indoor drying makes damp and cold.',
      'Free advice',
      'Thursdays, 10am',
      'Ask at',
      'The office',
      'Grants',
      'Call us',
    ],
    figures: ['1', '2', '3', '4', '5', '6'],
  },
  questions: {
    title: 'Your new GP appointments, answered',
    subtitle: 'What patients have asked us most since the booking system changed in May.',
    body: [
      'Elmfield Surgery · Patient update',
      'From 1 May',
      'Most asked',
      'How do I book an appointment now?',
      'Fill in the short form on our website from 8am, or call and we will fill it in with you.',
      'Can I still see my own doctor?',
      'Yes. Say so on the form and we will book you with them when we can.',
      'What if it is urgent?',
      'Call us from 8am. For an emergency, call 999 at once.',
      'Can someone book for me?',
      'Yes, a carer or family member can fill in the form for you.',
      'How soon will I hear back?',
      'By the end of the next working day, by text or a call.',
      'Phone',
      'Website',
      'elmfield.nhs.uk',
      'Open',
      '8am to 6:30pm',
    ],
    figures: ['01632 960 444'],
  },
  'explain-myths-facts': {
    title: 'Five recycling myths, and what is true',
    subtitle: 'What our crews hear on their rounds, checked against what the plant can take.',
    body: [
      'Greenway Council · Recycling',
      'Resident guide',
      'What people say',
      'What really happens',
      'It all ends up in landfill anyway',
      'Nine in ten items we collect are sorted and sold on.',
      'Pizza boxes can always go in',
      'Clean ones can; greasy ones go in the food bin.',
      'Lids must come off bottles',
      'Put them back on, so they get sorted too.',
      'Black plastic is fine',
      'The scanners cannot see it, so it goes in the black bin.',
      'One wrong item spoils the lorry',
      'Small slips are picked out; bags of rubbish are not.',
      'Source: Greenway sorting plant figures, 2026.',
    ],
  },
  'explain-glossary': {
    title: 'Pension words, in plain English',
    subtitle: 'The words on your pension statement, and what each one means for you.',
    body: [
      'Brightwell Pensions · New members',
      'Eight words to know',
      'A',
      'Annual allowance',
      'The most you can pay in each year with tax relief.',
      'Annuity',
      'A yearly income for life, bought with your pot.',
      'D',
      'Drawdown',
      'Starting here',
      'Taking money from your pot while the rest stays invested.',
      'E',
      'Employer contribution',
      'What your employer pays in on top of you.',
      'L',
      'Lump sum',
      'Money you take out at once, a quarter of it tax free.',
      'P',
      'Pot',
      'All the money saved in your pension so far.',
      'S',
      'State pension',
      'The pension the government pays from your state pension age.',
      'T',
      'Transfer',
      'Moving an old pension into this one.',
    ],
  },
  values: {
    title: 'Five things we stand for, every day',
    subtitle: 'What each looks like on a busy ward, and what it never looks like.',
    body: [
      'Riverside Hospital · Ward 7',
      'Agreed by the team',
      'We do',
      'We never',
      'Kindness',
      'Learn every patient’s name and use it',
      'Talk about a patient in front of them',
      'Honesty',
      'Tell families what we know, and what we do not',
      'Promise a time we cannot keep',
      'Teamwork',
      'Offer a hand before we are asked',
      'Leave a colleague alone at a busy bed',
      'Calm',
      'Lower our voices when the ward is busy',
      'Let a rush make us careless',
      'Learning',
      'Talk through every mistake openly',
      'Blame one person for a team’s mistake',
    ],
    figures: ['01', '02', '03', '04', '05'],
  },
  'key-ideas': {
    title: 'Three money ideas worth keeping',
    subtitle: 'From Priya Shah’s talk on why small money habits beat big resolutions.',
    body: [
      'Notes from the talk · Northfield Library, 4 June',
      'Pay yourself first',
      'Move a little to savings on payday, before the bills, so you never miss it.',
      'Give every pound a job',
      'Plan the month on paper: bills, food, fun and saving, so nothing is left to chance.',
      'Wait a day before you buy',
      'Most things you want today you will not want tomorrow. Waiting costs nothing.',
      'In one line',
      'Save first, plan the rest and sleep on every buy.',
    ],
    figures: ['1', '2', '3'],
  },
  explainer: {
    title: 'Why your water bill is going up in April',
    subtitle: 'Bills rise each spring. Here is what this year’s change means for a typical home.',
    body: [
      'Valley Water · Explained',
      'February 2027',
      'Each spring the regulator sets how much water companies may charge for the next year, to pay for pipes, treatment works and repairs.',
      'From 1 April the average bill rises by £4 a month. Most of it pays for fixing leaks and keeping sewage out of rivers.',
      'If you are on a meter you pay for what you use, so a shorter shower still makes a difference. Help is there if you need it.',
      '“Most of the rise pays for fixing leaks.”',
      'In short',
      'Average bill',
      'Up £4 a month',
      'Leaks fixed',
      '1,200 a year',
      'Help to pay',
      'Ask us',
      'Source: Ofwat price review, December 2026.',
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
const CONTENT = PAGE_LAYOUTS.filter((l) => l.category === 'content');

describe('the Content infographics filled through the MCP', () => {
  it('has realistic words for every Content layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(CONTENT.map((l) => l.id).sort());
  });

  for (const layout of CONTENT) {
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
