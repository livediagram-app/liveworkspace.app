import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Design infographics" (Work Tracker 1747): each Design infographic's text slots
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
  'effort-impact': {
    title: 'Fix the booking form first, leave the app for next year',
    subtitle:
      'Thirty-six ideas from the staff away day, sorted by how much they help visitors and how much work they take.',
    body: [
      'Westfield Leisure Centre · Staff ideas',
      'Spring review',
      'Less work',
      'More work',
      'More good',
      'Less good',
      'Quick wins',
      'Start this month',
      'A shorter online booking form',
      'Opening times on every door',
      'Big bets',
      'Plan and fund them',
      'A new changing village',
      'Solar panels on the sports hall',
      'Fill-ins',
      'When the diary allows',
      'Repaint the reception desk',
      'New lockers for the squash courts',
      'Money pits',
      'Not this year',
      'A members’ phone app',
      'A climbing wall in the old pool',
      'Ideas in',
      'Quick wins',
      'Decided',
      'Thursday 18 March',
    ],
    figures: ['36', '2'],
  },
  venn: {
    title: 'Find the volunteering role that keeps you coming back',
    subtitle:
      'Where what you love doing, what you are good at and what the charity most needs all meet.',
    body: [
      'Greenway Volunteer Centre',
      'Choosing a role',
      'What you love doing',
      'Hours pass without you noticing',
      'What you are good at',
      'People already ask you to help with it',
      'What the charity needs',
      'Roles open this season',
      'YOUR ROLE',
      'volunteers who matched this way were still with us a year later',
    ],
    figures: ['4 in 5'],
  },
  spectrum: {
    title: 'Parents and staff now plan the curriculum together',
    subtitle:
      'Five ways a school can involve its parents, from sending a letter home to handing them the decision.',
    body: [
      'Oakfield Primary School',
      'How we involve parents',
      'The school decides',
      'Parents decide',
      'Inform',
      'A letter home once the plan is made',
      'Consult',
      'A survey, then the staff decide',
      'Involve',
      'Parents help shape the choices',
      'Collaborate',
      'Parents and staff plan it side by side',
      'WE SIT HERE',
      'Parents decide',
      'A vote at the parents’ evening',
      'Next step',
      'A parents’ panel for every new topic from September 2027',
    ],
  },
  'org-chart': {
    title: 'Who runs the Riverside Book Festival',
    subtitle:
      'One director, three teams and nine volunteers. Any of us can help you on the festival weekend.',
    body: [
      'Riverside Book Festival',
      'Team for 2027',
      'Margaret Okonkwo',
      'Festival director',
      'Programme',
      'Led by Samuel Fitzgerald',
      'Venues',
      'Led by Aisha Rahman',
      'Visitors',
      'Led by Oliver Brennan',
      'Lucy Hargreaves',
      'Author bookings',
      'Rafael Moreno',
      'Children’s events',
      'Hana Sato',
      'Book signings',
      'Daniel Price',
      'Main marquee',
      'Ella Thompson',
      'Sound and lighting',
      'Kwame Asante',
      'Tickets and box office',
      'Isla Murray',
      'Information desk',
      'Ben Carter',
      'Access and parking',
      'Volunteers',
      'Festival weekend',
      'Fri 9 to Sun 11 July',
      'Meet at',
      'The main gate',
    ],
    figures: ['12'],
  },
  'hub-spokes': {
    title: 'Everything in the village runs through the community hall',
    subtitle:
      'Six groups rely on the hall every week, and each one brings new neighbours through its doors.',
    body: [
      'Little Haddon Village Hall',
      'Annual report 2026',
      'The village hall',
      'Little Haddon, since 1921',
      'Toddler group',
      'Songs and play every Monday morning',
      'Parish council',
      'Monthly meetings, open to everyone',
      'Lunch club',
      'A hot meal for older neighbours on Wednesdays',
      'Youth club',
      'Games and homework help on Fridays',
      'Film night',
      'A new film on the last Saturday of the month',
      'Repair café',
      'Bring anything broken, first Sunday',
      'Visits a year',
      'Groups',
      'Open',
      'Every day',
    ],
    figures: ['18,500', '6'],
  },
  pillars: {
    title: 'How we will make every visit to the surgery easier',
    subtitle:
      'Three things the practice will do every week, resting on the one thing we never let slip.',
    body: [
      'Millbrook Medical Practice',
      'Patient plan 2027 to 2029',
      'Our aim by 2029',
      'Every patient seen by the right person within a week',
      'Quicker booking',
      'Online appointments open at 7am',
      'A call-back within two hours',
      'The right person',
      'Pharmacists for medicines questions',
      'Physios without a referral',
      'Care at home',
      'Visits for anyone who cannot travel',
      'Video calls for check-ups',
      'Built on',
      'Kind, safe care from a team that knows you by name',
    ],
  },
  pyramid: {
    title: 'What makes a volunteer stay, from the ground up',
    subtitle:
      'Five things our longest-serving volunteers told us they need, each resting on the one below it.',
    body: [
      'Coastal Rescue Trust · Volunteer team',
      'Volunteer care guide',
      'Pride',
      'Knowing their work saves lives at sea',
      'Growth',
      'New skills and qualifications each year',
      'Belonging',
      'A crew who know and look out for them',
      'Confidence',
      'Training before every new kind of shout',
      'Safety',
      'The right kit, checked before every launch',
      'Start at the bottom',
      'From interviews with 240 volunteers over three years',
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
const DESIGN = PAGE_LAYOUTS.filter((l) => l.category === 'design');

describe('the Design infographics filled through the MCP', () => {
  it('has realistic words for every Design layout', () => {
    expect(DESIGN.map((l) => l.id).sort()).toEqual(Object.keys(REAL).sort());
  });

  for (const layout of DESIGN) {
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
      // Two pages built through the MCP; Sweet Spot tries each size and width against every wrap: slower than one build.
    }, 30_000);
  }
});
