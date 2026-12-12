import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { STEPS_SLIDE_LAYOUTS, type StepsSlideLayoutId } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Slide layouts", Steps (Work Tracker 1734): each Steps slide's text slots filled
// through the MCP, as an agent fills them (change_pages with a layout and its text), with words of a real process's
// length, most longer than the samples and from other walks of life. Every word given lands on the slide, and every
// text fits its box at the size it is drawn: none spills, none is cut.
type Text = {
  title: string;
  subtitle?: string;
  bullets?: string[];
  body?: string[];
  figures?: string[];
};

const REAL: Record<StepsSlideLayoutId, Text> = {
  'slide-four-steps': {
    title: 'How a planning application gets decided within eight weeks',
    body: [
      'CITY COUNCIL · PLANNING DEPARTMENT',
      'START TO DECISION',
      '8 weeks',
      'Validate',
      'An officer checks the drawings and the fee are complete.',
      'WEEK 1',
      'Consult',
      'Neighbours and the highways team have 21 days to comment.',
      'WEEKS 2 TO 4',
      'Assess',
      'The case officer visits the site and writes a report.',
      'WEEKS 5 TO 7',
      'Decide',
      'A senior planner signs it off, or the committee votes.',
      'WEEK 8',
    ],
    figures: ['01', '02', '03', '04'],
  },
  'slide-how-to': {
    title: 'Bleed a radiator that is cold at the top',
    subtitle: 'Fifteen minutes with the heating off and the radiators cool.',
    bullets: [
      'A radiator key from any hardware shop',
      'An old towel and a small bowl',
      'A pressure gauge on the boiler',
    ],
    body: [
      'HOME HEATING · HOW-TO',
      'YOU WILL NEED',
      'Turn the heating off and let it cool',
      'Hot water can spray out of a radiator that is still warm.',
      'Find the bleed valve at the top corner',
      'It is a small square peg in a round housing, opposite the pipe.',
      'Open it a quarter turn with the key',
      'Hold the towel under it; you will hear the air hiss out.',
      'Close it as soon as water drips',
      'Tighten it by hand only, or the seal can split.',
      'Top up the boiler pressure to 1.5 bar',
      'Use the filling loop under the boiler until the needle reads 1.5.',
    ],
    figures: ['01', '02', '03', '04', '05'],
  },
  'slide-funnel-stages': {
    title: 'Most applicants drop out before the interview',
    subtitle: 'Candidates who hear back within two days are twice as likely to attend.',
    body: [
      'Applied online',
      '41% go on',
      'Passed the screening call',
      '▼ 28% ATTEND',
      'Came to interview',
      '55% accept',
      'Accepted an offer',
      'GRADUATE HIRING · 2027 INTAKE',
      'of applicants accepted an offer',
      'Source: applicant tracking system, January to June 2027.',
    ],
    figures: ['3,820', '1,560', '437', '240', '6.3%'],
  },
  'slide-cycle-ring': {
    title: 'Every ward runs the same safety check each month',
    body: [
      'Monthly',
      'repeated on every ward, every month',
      'PATIENT SAFETY · WARD ROUTINE',
      'Audit',
      'Two nurses check twenty records against the falls checklist.',
      'Share',
      'Results go up on the ward board within the week.',
      'Change',
      'The ward picks one thing to do differently this month.',
      'Review',
      'The matron checks the change worked before the next audit.',
    ],
    figures: ['1', '2', '3', '4', '01', '02', '03', '04'],
  },
  'slide-decision-flow': {
    title: 'Two questions tell you which support line to call',
    body: [
      'IT SUPPORT · WHERE TO GO',
      'Is anyone unable to work at all right now?',
      'Has the problem happened on more than one device?',
      'Call the urgent line',
      'Answered within five minutes, day or night',
      'Raise a team ticket',
      'Picked up by the network team the same day',
      'Use the self-service portal',
      'Most fixes found in under ten minutes',
      'YES',
      'NO',
      'YES',
      'NO',
    ],
    figures: ['01', '02'],
  },
  'slide-checklist': {
    title: 'Is the new library ready to open on 3 March?',
    body: [
      'OPENING · ELMWOOD BRANCH LIBRARY',
      'checks done; the fire certificate and the sign are still outstanding',
      'Shelves fitted and stocked',
      'Done 2 February',
      'Staff rota agreed',
      'Done 6 February',
      'Self-service machines working',
      'Done 11 February',
      'Children’s corner painted',
      'Done 14 February',
      'Wi-Fi tested on every floor',
      'Done 18 February',
      'Fire safety certificate issued',
      'DUE 24 FEB',
      'Outside sign installed',
      'DUE 28 FEB',
    ],
    figures: ['5 of 7'],
  },
  'slide-who-does-what': {
    title: 'Four teams touch every order before it reaches the door',
    body: [
      'ONLINE ORDERS · WHO DOES WHAT',
      'Customer',
      'On the website',
      'Warehouse',
      'Picking floor',
      'Courier',
      'Local depot',
      'Support',
      'Phone and chat',
      'Place the order',
      'Any time',
      'Pick and pack it',
      'Within two hours',
      'Deliver to the door',
      'Next working day',
      'Check it arrived',
      'Day after delivery',
    ],
    figures: ['1', '2', '3', '4'],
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

const words = (t: Text) =>
  [t.title, t.subtitle ?? [], t.bullets ?? [], t.body ?? [], t.figures ?? []].flat();
const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');

describe('the Steps slides filled through the MCP', () => {
  it('has realistic words for every Steps layout', () => {
    expect(Object.keys(REAL).sort()).toEqual(STEPS_SLIDE_LAYOUTS.map((l) => l.id).sort());
  });

  for (const layout of STEPS_SLIDE_LAYOUTS) {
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
        // Every slot the layout has was given words: nothing is left holding its sample.
        const { lines = [] } = JSON.parse(out.content[0]?.text ?? '{}') as { lines?: string[] };
        expect(lines).toEqual(
          expect.not.arrayContaining([expect.stringMatching(/sample|not placed/i)]),
        );
      }
      const els = api.tab().elements;
      // No picture frames: every part of a Steps slide is words an agent writes.
      expect(els.filter((el) => el.type === 'image')).toEqual([]);
      const labels = els.flatMap((el) =>
        'label' in el && typeof el.label === 'string' ? [el.label] : [],
      );
      // Each word given, on both slides (16:9 and 4:3), whole: no sample left in its place, nothing cut short.
      const given = words(text);
      for (const w of given) {
        const times = given.filter((g) => g === w).length;
        expect(labels.filter((l) => l === w).length, w).toBe(2 * times);
      }
      for (const el of texts(els)) {
        // Fits: the text is already at a size where its wrapped lines fit its box.
        expect(shrinkTextToBox(el), el.label).toBe(el);
      }
    });
  }
});
