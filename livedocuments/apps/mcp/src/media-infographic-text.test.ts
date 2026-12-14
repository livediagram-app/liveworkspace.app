import { describe, expect, it, vi } from 'vitest';
// The resvg WASM renderer cannot load in plain node (see tools.test.ts); the Pages tools never render.
vi.mock('./image-result', () => ({ imageResult: () => ({ content: [] }) }));

import type { PageChange } from '@livedocuments/api-schema';
import { shrinkTextToBox, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges, pageSummaries } from '@livedocuments/edit-operations';
import { PAGE_LAYOUTS } from '@livedocuments/templates';
import { connectTestClient } from './mcp-test-client';

// docs/specs/007-editor/pages-mode.md "Media infographics" (Work Tracker 1743): each new or rebuilt Media infographic's text slots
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
  poster: {
    title: 'Slow down. Kids about.',
    subtitle: 'Twenty is plenty on every street around Brook Lane School, from Monday.',
    body: ['Ashford Road Safety Partnership', 'ashford.gov.uk/20mph', '#TwentyIsPlenty'],
  },
  'behind-the-scenes': {
    title: 'How a loaf leaves our bakery by 6am',
    subtitle: 'Every loaf is shaped by hand, overnight, two streets from the shop.',
    body: [
      'Cobble Lane Bakery · Night shift',
      'Four steps',
      '1 · Mixing, at 10pm',
      'Proving',
      'Twelve hours, slowly',
      'Shaping',
      'By hand, one by one',
      'Baking',
      'Stone oven, 240°C',
    ],
    figures: ['2', '3', '4'],
  },
  event: {
    title: 'Harvest Barn Dance and Supper',
    subtitle:
      'A caller, a live band and a hog roast in the big barn. No dancing experience needed.',
    body: [
      'FRI',
      'SEPT',
      'Come and dance',
      'When',
      '7pm to 11pm',
      'Where',
      'Long Barn',
      'Tickets',
      '£15 each',
      'Book by 5 September: longbarnfarm.co.uk/dance',
    ],
    figures: ['26'],
  },
  'product-shot': {
    title: 'Trailhead 30 Backpack',
    body: [
      'Northpeak Outdoor · Autumn range',
      'Just in',
      'A 30 litre pack with a padded back, a rain cover and a pocket for everything.',
      'Holds',
      '30 litres',
      'Weighs',
      '1.1 kg',
      'Guarantee',
      'For life',
      'northpeak.co.uk/trailhead · Free returns',
    ],
    figures: ['£85'],
  },
  'photo-gallery': {
    title: 'Our year in pictures',
    body: [
      'Marsh Lane Allotments',
      '2027',
      'Members’ favourite',
      'First frost on the leeks',
      'Jo Barker, plot 14',
      'Spring',
      'Broad beans in flower',
      'Sam Patel, plot 3',
      'Summer',
      'The great courgette glut',
      'Ruth Okafor, plot 22',
      'Autumn',
      'Apple day in the orchard',
      'Ben Hughes, aged 9',
    ],
  },
  'captioned-photo': {
    title: 'The mill wheel turns again',
    subtitle:
      'Silent since 1958, the wheel at Abbey Mill was rebuilt by volunteers over three winters.',
    body: [
      'Abbey Mill Trust · Restoration',
      'Running from April',
      'Photo: Priya Desai, February 2027',
      'What you are looking at',
      'The oak paddles',
      'Forty-eight, each cut by hand.',
      'The iron axle',
      'The original, from 1832.',
      'The new sluice gate',
      'It sets how fast the wheel turns.',
    ],
    figures: ['1', '2', '3', '1', '2', '3'],
  },
  'video-feature': {
    title: 'Bleed a radiator in ten minutes',
    subtitle: 'Cold at the top and warm at the bottom? All it takes is a radiator key and a cloth.',
    body: [
      'Warm Homes Project · How-to',
      '10 minute video',
      'What it covers',
      'Turn the heating off',
      'Find the bleed valve',
      'Let the air out',
      'Check the boiler pressure',
      'Watch free: warmhomes.org/bleed',
    ],
    figures: ['0:00', '1:30', '3:45', '7:20'],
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
// Travel and Coming Soon, kept from before, have their own checks; these are the seven built for Work Tracker 1743.
const MEDIA = PAGE_LAYOUTS.filter((l) => l.category === 'media' && l.id in REAL);

describe('the Media infographics filled through the MCP', () => {
  it('has realistic words for every new and rebuilt Media layout', () => {
    expect(MEDIA.map((l) => l.id).sort()).toEqual(Object.keys(REAL).sort());
  });

  for (const layout of MEDIA) {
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
