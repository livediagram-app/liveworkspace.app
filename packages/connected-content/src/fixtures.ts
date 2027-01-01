// Fixed sources, read through the real normalisers (reads-and-publish.md "The api's doors" `CONNECTED_FIXTURES`): the
// answers a local run and the tests draw when no other app is running. Never bound in a deployed Worker. Their words
// belong to one believable studio, never lorem ipsum.
import type { ArticleBlock, ArticleZoneBlock } from '@liveworkspace/article';
import { articleOf } from './articles';
import { zoneFiguresOf } from './figures';
import { fixturePictureSize } from './fixture-pictures';
import { docsPagesOf, docsTree, type TreeRow } from './docs';
import { formOf } from './forms';
import {
  DIAGRAM_TABS,
  MORE_LIST,
  fixtureCardPictureIds,
  fixtureCards,
  fixtureCardsOutline,
  fixtureDeck,
  fixtureDiagram,
  fixtureInfographic,
} from './fixtures-more';
import type { ConnectedReader } from './reader';
import { ReadFailure, type ConnectedArticle, type ListedSource } from './types';
import { contentVersion } from './version';

let n = 0;
const id = () => `fx${++n}`;
const p = (text: string, style?: 'title' | 'h1' | 'h2' | 'quote'): ArticleBlock => ({
  id: id(),
  type: 'paragraph',
  ...(style ? { style } : {}),
  runs: [{ text }],
});
const li = (text: string): ArticleBlock => ({
  id: id(),
  type: 'list',
  list: 'bullet',
  runs: [{ text }],
});

// An A4 page alone, centred on the origin, as livedocuments lays one out; its writing starts inside a 56 px margin.
const PAGE = { x: -397, y: -561.5, margin: 56 };
type FixturePicture = { id: string; alt: string; x?: number; y?: number; w: number; h: number } & {
  credit?: { text: string; sourceUrl: string };
  heroCaption?: { title: string; subtitle: string };
};

/** A zone of pictures in the writing, its block and its image elements standing in it (`y`: where the writing laid it
 *  on the page). */
function zone(
  y: number,
  size: { w: number; h: number },
  pictures: FixturePicture[],
  look: Pick<ArticleZoneBlock, 'wrap' | 'align'> = {},
): { block: ArticleBlock; elements: object[] } {
  const at = { page: 'p1', x: PAGE.margin, y };
  const block: ArticleZoneBlock = {
    id: id(),
    type: 'zone',
    zone: pictures.length > 1 ? 'drawing' : 'object',
    ...look,
    width: size.w,
    height: size.h,
    at,
  };
  const elements = pictures.map((pic) => ({
    id: id(),
    type: 'image',
    imageId: pic.id,
    alt: pic.alt,
    x: PAGE.x + at.x + (pic.x ?? 0),
    y: PAGE.y + at.y + (pic.y ?? 0),
    width: pic.w,
    height: pic.h,
    naturalWidth: fixturePictureSize(pic.id)?.width,
    naturalHeight: fixturePictureSize(pic.id)?.height,
    ...(pic.credit ? { credit: pic.credit } : {}),
    ...(pic.heroCaption ? { heroCaption: pic.heroCaption } : {}),
  }));
  return { block, elements };
}

const tabOf = (blocks: ArticleBlock[], cover?: string, elements: object[] = []) => ({
  id: 'tab',
  name: 'Article',
  pages: [{ id: 'p1', kind: 'article', flow: 'f1', orientation: 'portrait' }],
  articles: { f1: { blocks } },
  // The cover stands above the page, in no zone of the writing.
  elements: [
    ...(cover
      ? [
          {
            id: 'img',
            type: 'image',
            imageId: cover,
            alt: 'Loaves cooling on a rack',
            x: 0,
            y: -2000,
          },
        ]
      : []),
    ...elements,
  ],
});

const RYE = zone(160, { w: 682, h: 455 }, [
  {
    id: 'fx_rye',
    alt: 'Three dark rye loaves cooling on the bench',
    w: 682,
    h: 455,
    heroCaption: {
      title: 'Three days in the making',
      subtitle: 'Dark rye, out of the oven at 6am.',
    },
  },
]);
const BAKER = zone(
  720,
  { w: 240, h: 320 },
  [{ id: 'fx_baker', alt: 'A baker shaping spelt dough on a floured bench', w: 240, h: 320 }],
  { wrap: 'right' },
);
const BUNS = zone(
  1100,
  { w: 420, h: 315 },
  [
    {
      id: 'fx_buns',
      alt: 'A tray of six cardamom buns',
      w: 420,
      h: 315,
      credit: {
        text: '"Cardamom buns" by Mara Okafor, CC BY 4.0',
        sourceUrl: 'https://openverse.org/',
      },
    },
  ],
  { align: 'center' },
);
const OVEN = zone(200, { w: 682, h: 256 }, [
  {
    id: 'fx_oven_door',
    alt: 'The new oven, its door open and glowing',
    x: 0,
    y: 4,
    w: 330,
    h: 248,
  },
  {
    id: 'fx_oven_loaves',
    alt: 'The first loaves out of the new oven',
    x: 352,
    y: 4,
    w: 330,
    h: 248,
  },
]);

const DAY = 86_400_000;
const BASE = Date.UTC(2026, 11, 1, 9);

type FixtureArticle = {
  id: string;
  title: string;
  at: number;
  blocks: ArticleBlock[];
  elements?: object[];
};

const ARTICLES: FixtureArticle[] = [
  {
    id: 'doc_winter_menu',
    title: 'What We Are Baking This Winter',
    at: BASE + 14 * DAY,
    blocks: [
      p('What We Are Baking This Winter', 'title'),
      p(
        'The ovens run hotter in December, and the menu follows. This winter we are leaning into rye, slow ferments and the spices that make a kitchen smell like the season.',
      ),
      RYE.block,
      p('The Loaves', 'h1'),
      BAKER.block,
      p(
        'Our dark rye now rests for three days before it is baked, which gives it a deeper, gentler sourness. The seeded spelt is back by popular demand, and a new chestnut sourdough joins it on Fridays.',
      ),
      li('Dark rye, three-day ferment'),
      li('Seeded spelt, every day'),
      li('Chestnut sourdough, Fridays only'),
      p('The Sweet Things', 'h1'),
      p(
        'Cardamom buns are on every morning until they run out, usually by eleven. The clementine and almond cake is gluten free, and we bake it in small batches so it is never more than a day old.',
      ),
      BUNS.block,
      p('Good bread takes time, and winter gives us more of it.', 'quote'),
      p(
        'Come and say hello. The bench by the window gets the morning sun, and the coffee is on from seven.',
      ),
    ],
    elements: [...RYE.elements, ...BAKER.elements, ...BUNS.elements],
  },
  {
    id: 'doc_new_oven',
    title: 'Meet the New Oven',
    at: BASE + 7 * DAY,
    blocks: [
      p('Meet the New Oven', 'title'),
      p(
        'After eleven years our old deck oven has retired. Its replacement holds four decks of steam-injected stone, which means crisper crusts and room for twice as many loaves before the doors open.',
      ),
      OVEN.block,
      p('Why It Matters', 'h1'),
      p(
        'More room means fewer early sell-outs. It also means we can bake the long-fermented loaves later in the morning, so they are still warm when the lunchtime queue arrives.',
      ),
    ],
    elements: OVEN.elements,
  },
  {
    id: 'doc_classes',
    title: 'Bread Classes Return in January',
    at: BASE,
    blocks: [
      p('Bread Classes Return in January', 'title'),
      p(
        'Saturday morning classes are back. Each one is three hours at the big table, eight people at most, and you take home your own loaf and a jar of our starter.',
      ),
      p('Booking', 'h1'),
      p(
        'Places open on the first of the month. Use the form on our contact page and we will write back within a day.',
      ),
    ],
  },
];

/** The first article's cover: three loaves on a bench, small enough to travel inline in a test or a local run. */
export const FIXTURE_COVER =
  'data:image/png;base64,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';

function fixtureArticles(): ConnectedArticle[] {
  const taken = new Set<string>();
  return ARTICLES.map((a, i) =>
    articleOf(
      { id: a.id, title: a.title, createdAt: a.at, updatedAt: a.at + DAY, author: 'Mara Okafor' },
      tabOf(a.blocks, i === 0 ? 'img_fixture_cover' : undefined, a.elements),
      taken,
    ),
  )
    .filter((a): a is ConnectedArticle => a !== null)
    .map((a) =>
      a.cover?.src.includes('img_fixture_cover')
        ? { ...a, cover: { ...a.cover, src: FIXTURE_COVER } }
        : a,
    );
}

const DOCS: { row: TreeRow; blocks: ArticleBlock[] }[] = [
  {
    row: { tab: 'kb_welcome', title: 'Welcome', depth: 1 },
    blocks: [
      p('Everything you need to order, collect and get the most from Harbour & Hearth.'),
      p('Where to Start', 'h1'),
      p('New here? Read Ordering Ahead first, then browse the guides for allergens and wholesale.'),
    ],
  },
  {
    row: { tab: 'kb_ordering', title: 'Ordering Ahead', depth: 1 },
    blocks: [
      p('Order by 4pm and your bread is baked for you the next morning.'),
      li('Choose your loaves and a collection time'),
      li('Pay when you collect, by card or cash'),
      li('Change or cancel up to 8pm the evening before'),
    ],
  },
  {
    row: { tab: 'kb_collect', title: 'Collecting Your Order', depth: 2, parent: 'kb_ordering' },
    blocks: [p('Orders wait on the shelf by the door, in a paper bag with your name on it.')],
  },
  {
    row: { tab: 'kb_allergens', title: 'Allergens', depth: 1 },
    blocks: [
      p(
        'Every loaf lists its allergens on the shelf label. Our kitchen handles wheat, rye, nuts, sesame and dairy, so we cannot promise any bake is free of them.',
      ),
    ],
  },
  {
    row: { tab: 'kb_wholesale', title: 'Wholesale', depth: 1 },
    blocks: [
      p(
        'We bake for twelve cafes and restaurants nearby. Standing orders are delivered before 7am, six days a week.',
      ),
    ],
  },
  {
    row: { tab: 'kb_invoices', title: 'Invoices and Payment', depth: 2, parent: 'kb_wholesale' },
    blocks: [p('Wholesale invoices go out every Monday and are due within 14 days.')],
  },
];

const FORM = {
  state: 'open' as const,
  form: {
    heading: 'Book a Bread Class',
    description: 'Tell us which Saturday suits you and we will write back within a day.',
    confirmation: 'Thanks, we will be in touch within a day to confirm your place.',
    sections: [
      {
        id: 's1',
        title: '',
        questions: [
          { id: 'q_name', type: 'short', prompt: 'Your Name', required: true },
          { id: 'q_email', type: 'email', prompt: 'Email', required: true },
          {
            id: 'q_date',
            type: 'single',
            prompt: 'Which Saturday?',
            options: ['10 January', '17 January', '24 January', '31 January'],
            required: true,
          },
          {
            id: 'q_level',
            type: 'single',
            prompt: 'Have you baked bread before?',
            options: ['Never', 'A few times', 'Often'],
            dropdown: true,
          },
          {
            id: 'q_notes',
            type: 'paragraph',
            prompt: 'Anything we should know?',
            help: 'Allergies, access needs, or the loaf you most want to learn.',
          },
          {
            id: 'q_terms',
            type: 'checkbox',
            prompt: 'Cancellations',
            checkLabel: 'I can come, or I will tell you 48 hours before',
            required: true,
          },
        ],
      },
    ],
  },
};

const svg = (w: number, h: number, fill: string, label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#f8f5f0"/><rect x="${w * 0.08}" y="${h * 0.12}" width="${w * 0.84}" height="${h * 0.5}" rx="16" fill="${fill}"/><text x="${w * 0.08}" y="${h * 0.78}" font-family="sans-serif" font-size="${Math.round(h / 14)}" fill="#1c1917">${label.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`;

const DESIGN_PAGES = [
  { id: 'pg_menu', name: 'Winter Menu Card', svg: svg(1200, 800, '#c2410c', 'Winter Menu') },
  { id: 'pg_poster', name: 'Class Poster', svg: svg(800, 1000, '#0f766e', 'Bread Classes') },
  { id: 'pg_bag', name: 'Paper Bag', svg: svg(1000, 1000, '#a16207', 'Harbour & Hearth') },
];

const dataUrl = (s: string) =>
  `data:image/svg+xml;base64,${btoa(String.fromCharCode(...new TextEncoder().encode(s)))}`;

/** A wireframe page, as livedesign stores one: a desktop browser page with a hero, three cards and a footer line. */
const WIREFRAME_TAB = {
  id: 'wf_tab',
  name: 'Wireframes',
  pages: [
    { id: 'wf_home', kind: 'wireframe', device: 'desktop', orientation: 'landscape', name: 'Home' },
  ],
  elements: [] as object[],
};

const LIST: Record<string, ListedSource[]> = {
  articles: [
    {
      kind: 'articles',
      app: 'livedocuments',
      itemId: 'folder_journal',
      name: 'Journal',
      folder: true,
      detail: 'livedocuments folder · 3 articles',
      updatedAt: BASE + 15 * DAY,
    },
    ...ARTICLES.map((a) => ({
      kind: 'articles' as const,
      app: 'livedocuments' as const,
      itemId: a.id,
      name: a.title,
      detail: 'livedocuments · Article',
      updatedAt: a.at + DAY,
    })),
  ],
  docs: [
    {
      kind: 'docs',
      app: 'liveknowledge',
      itemId: 'kb_help',
      name: 'Harbour & Hearth Help',
      detail: `liveknowledge · ${DOCS.length} pages`,
      updatedAt: BASE + 12 * DAY,
    },
  ],
  form: [
    {
      kind: 'form',
      app: 'liveplanner',
      itemId: 'plan_classes',
      name: 'Bread Classes',
      detail: 'liveplanner · Plan',
      updatedAt: BASE + 10 * DAY,
    },
  ],
  design: [
    {
      kind: 'design',
      app: 'livedesign',
      itemId: 'design_brand',
      name: 'Harbour & Hearth Brand',
      detail: `livedesign · ${DESIGN_PAGES.length} pages`,
      updatedAt: BASE + 9 * DAY,
    },
    {
      kind: 'design',
      app: 'livedesign',
      itemId: 'design_wireframes',
      name: 'Bakery Site Wireframes',
      detail: 'livedesign · 1 page',
      updatedAt: BASE + 8 * DAY,
    },
  ],
};

/** The fixed sources' reader. `empty` answers every list with nothing; `failing` refuses every read. */
export function fixtureReader(
  options: { empty?: boolean; failing?: boolean } = {},
): ConnectedReader {
  const fail = () => {
    if (options.failing)
      throw new ReadFailure('unavailable', 'livedocuments didn’t answer. Try again.');
  };
  return {
    async list(kind, { q } = {}) {
      fail();
      if (options.empty) return [];
      const words = q?.trim().toLowerCase();
      return (LIST[kind] ?? MORE_LIST[kind] ?? []).filter(
        (s) => !words || s.name.toLowerCase().includes(words),
      );
    },
    async forms() {
      fail();
      return [
        { tabId: 'tab_form', name: 'Class Bookings', code: 'AbCdEfGhIjKlMnOpQrStUv', open: true },
      ];
    },
    async formAnswers() {
      fail();
      return { responses: 38, unseen: 3 };
    },
    async cardTargets() {
      fail();
      return [
        {
          id: 'task',
          label: 'Task',
          columns: [
            { status: 'todo', name: 'To Do' },
            { status: 'doing', name: 'Doing' },
            { status: 'done', name: 'Done' },
          ],
        },
      ];
    },
    async designPages(designId) {
      fail();
      if (designId === 'design_wireframes')
        return { tabId: 'wf_tab', pages: [{ id: 'wf_home', name: 'Home', kind: 'wireframe' }] };
      return {
        tabId: 'tab_brand',
        pages: DESIGN_PAGES.map((pg) => ({ id: pg.id, name: pg.name, kind: null })),
      };
    },
    async pictureIds(itemId) {
      fail();
      const a = ARTICLES.find((x) => x.id === itemId);
      if (!a) return [];
      const tab = tabOf(a.blocks, undefined, a.elements);
      const ids: string[] = [];
      for (const fig of zoneFiguresOf(tab, { blocks: a.blocks }).values())
        for (const pic of fig.pictures) ids.push(pic.imageId);
      return ids;
    },
    async diagramTabs() {
      fail();
      return DIAGRAM_TABS.map((t) => ({ id: t.id, name: t.name }));
    },
    async cardsOutline() {
      fail();
      return fixtureCardsOutline();
    },
    async cardPictureIds() {
      fail();
      return fixtureCardPictureIds();
    },
    async designTab() {
      fail();
      return { tabId: WIREFRAME_TAB.id, tab: wireframeTab() };
    },
    async read(source) {
      fail();
      const name = source.name ?? '';
      switch (source.kind) {
        case 'articles': {
          const articles = fixtureArticles().filter((a) => source.folder || a.id === source.itemId);
          const c = { kind: 'articles' as const, name, articles, version: '' };
          return { ...c, version: contentVersion(c) };
        }
        case 'docs': {
          const tree = docsTree(DOCS.map((d) => d.row));
          const tabs = new Map(DOCS.map((d) => [d.row.tab, tabOf(d.blocks)] as const));
          const c = {
            kind: 'docs' as const,
            name,
            pages: docsPagesOf(tree, tabs, source.itemId),
            version: '',
          };
          return { ...c, version: contentVersion(c) };
        }
        case 'form': {
          const c = formOf(FORM, { name, code: source.code, version: '' });
          return { ...c, version: contentVersion(c) };
        }
        case 'design': {
          const pages = DESIGN_PAGES.filter(
            (pg) => !source.pages.length || source.pages.includes(pg.id),
          ).map((pg) => {
            const [, w, h] = /width="(\d+)" height="(\d+)"/.exec(pg.svg)!;
            return {
              id: pg.id,
              name: pg.name,
              src: dataUrl(pg.svg),
              width: Number(w),
              height: Number(h),
            };
          });
          const c = { kind: 'design' as const, name, pages, version: '' };
          return { ...c, version: contentVersion(c) };
        }
        case 'diagram':
          return fixtureDiagram(source, name);
        case 'cards':
          return fixtureCards(source, name);
        case 'deck':
          return fixtureDeck(name, source.featured === true || source.show === 'featured');
        case 'infographic':
          return fixtureInfographic(name);
      }
    },
  };
}

/** The wireframe tab with its elements, placed on its one page (a page laid out alone is centred on the origin). */
function wireframeTab(): object {
  // A desktop page is 1440 x 900 at the origin's centre: its top-left is (-720, -450).
  const x0 = -720;
  const y0 = -450;
  const at = (x: number, y: number, w: number, h: number) => ({
    x: x0 + x,
    y: y0 + y,
    width: w,
    height: h,
  });
  const text = (eid: string, label: string, fontSize: number, box: ReturnType<typeof at>) => ({
    id: eid,
    type: 'text',
    label,
    textSize: fontSize,
    ...box,
  });
  const shape = (eid: string, label: string, box: ReturnType<typeof at>) => ({
    id: eid,
    type: 'shape',
    shape: 'rectangle',
    label,
    textSize: 18,
    ...box,
  });
  return {
    ...WIREFRAME_TAB,
    elements: [
      text('w1', 'Bread Worth Getting Up For', 56, at(120, 120, 640, 140)),
      text(
        'w2',
        'Slow-fermented loaves, baked before dawn on the harbour front.',
        20,
        at(120, 280, 560, 60),
      ),
      { id: 'w3', type: 'image', alt: 'The bakery counter', ...at(820, 110, 500, 320) },
      shape('w4', 'Sourdough', at(120, 520, 360, 200)),
      shape('w5', 'Pastries', at(540, 520, 360, 200)),
      shape('w6', 'Classes', at(960, 520, 360, 200)),
      text('w7', 'Open every day from 7am', 14, at(120, 800, 400, 30)),
    ],
  };
}
