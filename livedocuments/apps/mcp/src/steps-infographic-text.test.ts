import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Steps infographics" (Work Tracker 1745): each rebuilt Steps infographic's text slots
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
  process: {
    title: 'From referral to your first appointment',
    subtitle:
      'What happens after your GP refers you to the clinic, and how long each part usually takes.',
    body: [
      'Riverside Health · Physiotherapy',
      'Patient guide',
      'Your GP refers you',
      'Day 1',
      'The letter reaches us the same day, with your notes and what to look at.',
      'We read your notes',
      '3 days',
      'A physiotherapist decides how soon you need to be seen.',
      'We call you',
      'Within 7 days',
      'We offer two or three times; pick the one that suits you.',
      'A short phone check',
      '15 minutes',
      'Some things can be sorted by phone, with exercises sent by email.',
      'You come in',
      'By week 4',
      'Wear something loose, and bring a list of your medicines.',
      'Cost',
      'Booking line',
      'Waiting now',
      '3 weeks',
    ],
    figures: ['1', '2', '3', '4', '5', 'Free', '01632 960 300'],
  },
  'how-to': {
    title: 'Repot a houseplant',
    subtitle:
      'Roots poking out of the bottom? Give it a pot one size up, in spring, in half an hour.',
    body: [
      'Fernleaf Plants · Plant care',
      'Care card',
      'Time',
      '30 minutes',
      'Needs',
      'A bigger pot',
      'Skill',
      'Beginner',
      'Water first',
      'A day before, so the roots slide out.',
      'Ease it out',
      'Tip the pot and tap its base.',
      'Loosen the roots',
      'Tease them apart with your fingers.',
      'Add fresh compost',
      'A layer in the new pot first.',
      'Set it in',
      'Same depth as before, then fill.',
      'Water well',
      'Let it drain, then leave it be.',
      'Tip',
      'Only go up one pot size: too much wet compost rots the roots.',
    ],
    figures: ['1', '2', '3', '4', '5', '6'],
  },
  checklist: {
    title: 'Before you go on holiday',
    subtitle: 'The things our travellers most often wish they had sorted before they left.',
    body: [
      'Sunway Travel · Holiday guide',
      'Print and tick',
      'A month before',
      'Check your passport dates',
      'Six months left, for most.',
      'Buy travel insurance',
      'From the day you book.',
      'Order your currency',
      'Better rates online.',
      'The week before',
      'Print your tickets',
      'And save them offline.',
      'Tell your bank',
      'So cards still work.',
      'Ask a neighbour round',
      'Post and plants.',
      'On the day',
      'Pack your chargers',
      'And an adaptor.',
      'Most forgotten',
      'Turn off the water',
      'At the stopcock.',
      'Lock every window',
      'Upstairs too.',
      'Our 24 hour line',
      'Lost luggage',
      'Report at the desk',
      'Manage your trip',
      'sunway.co.uk/trip',
    ],
    figures: ['0800 765 432'],
  },
  cycle: {
    title: 'A season in the kitchen garden',
    subtitle:
      'The four jobs that come round each year at Marsh Lane, from sowing to the compost heap.',
    body: [
      'Marsh Lane Allotments · Growing guide',
      'New members',
      '12 months',
      'then round again',
      '1  Sow',
      'March to May',
      'Seeds in trays, then out.',
      '2  Grow',
      'June to August',
      'Water, weed and stake.',
      '3  Harvest',
      'July to October',
      'Pick little and often.',
      '4  Rest',
      'November to February',
      'Compost and mulch the beds.',
      'Plots',
      'Forty-two',
      'Work days',
      'Sundays',
      'Seed swap',
      'In March',
    ],
    figures: ['1', '2', '3', '4'],
  },
  funnel: {
    title: 'Where our applicants drop out',
    subtitle: 'Of every hundred people who start an application, nine join. Most stop at the form.',
    body: [
      'Northgate Housing · Recruitment',
      'January to June 2027',
      'Opened the job page',
      '22% go on',
      'Biggest drop',
      'Started the form',
      '40% go on',
      'Invited to interview',
      '55% go on',
      'Joined us',
      'Join in the end',
      'Days to hire',
      'Still here a year on',
    ],
    figures: ['15,000', '3,300', '1,320', '726', '4.8%', '31', '88%'],
  },
  'decision-flow': {
    title: 'Can you work from home today?',
    subtitle: 'Three questions to answer before you stay in, and who to tell if the answer is no.',
    body: [
      'Brightpath Software · People team',
      'Team handbook',
      '1. Is your work done at a desk, with no visitors to meet?',
      'Come in: visits and site work need you there.',
      '2. Does your team have no in-person day planned today?',
      'Come in for the team day, then go home.',
      '3. Do you have a quiet room and a good connection?',
      'Book a desk at the nearest office.',
      'Work from home',
      'Set your status in the calendar, and be on chat from 10 till 4.',
      'Questions?',
      'hr.brightpath.io/home',
      'Office days',
      'Tuesdays',
      'People team',
    ],
    figures: ['020 7946 0321'],
  },
  staircase: {
    title: 'Five levels of first aid',
    subtitle: 'Find where your team is today, then plan the training for the level above it.',
    body: [
      'Northgate Housing · Health and safety',
      'Training guide 2027',
      'Trainer',
      'Teaches the course to others.',
      'Advanced',
      'Handles serious injuries on site.',
      'First aider',
      'Holds the three day certificate.',
      'Our goal for 2027',
      'Emergency aider',
      'A one day course, renewed yearly.',
      'Aware',
      'Knows who to call and where the kit is.',
      'Most teams today',
      'Level 2',
      'Courses',
      'Every month',
      'Book with',
      'Safety team',
    ],
    figures: ['5', '4', '3', '2', '1'],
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
// The seven rebuilt for Work Tracker 1745.
const STEPS = PAGE_LAYOUTS.filter((l) => l.category === 'steps');

describe('the Steps infographics filled through the MCP', () => {
  it('has realistic words for every Steps layout', () => {
    expect(STEPS.map((l) => l.id).sort()).toEqual(Object.keys(REAL).sort());
  });

  for (const layout of STEPS) {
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
