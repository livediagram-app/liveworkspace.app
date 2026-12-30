// More fixed sources (fixtures.ts): a livediagram diagram, a liveplanner menu plan, a livedocuments slide deck and an
// infographic, read through the real shaping (cardsOf, svgPicture), for a local run with CONNECTED_FIXTURES and the
// tests. The same studio as the rest: Harbour & Hearth, a bakery on the harbour front.
import {
  cardPictureIdsOf,
  cardsOf,
  cardsOutlineOf,
  type PlanItem,
  type PlanOutline,
  type SheetChoice,
} from './cards';
import { rowsQuery, sheetRowsOf } from './sheet-rows';
import { svgPicture } from './pictures';
import type {
  CardsRef,
  ConnectedCards,
  ConnectedDeck,
  ConnectedDiagram,
  ConnectedInfographic,
  ConnectedPicture,
  ListedSource,
  SourceRef,
} from './types';
import { ReadFailure } from './types';
import { contentVersion } from './version';

const BASE = Date.UTC(2026, 11, 1);
const DAY = 86_400_000;

export const MORE_LIST: Record<string, ListedSource[]> = {
  diagram: [
    {
      kind: 'diagram',
      app: 'livediagram',
      itemId: 'dg_platform',
      name: 'Platform Architecture',
      detail: 'livediagram · Diagram',
      updatedAt: BASE + 11 * DAY,
    },
  ],
  cards: [
    {
      kind: 'cards',
      app: 'liveplanner',
      itemId: 'plan_menu',
      name: 'Spring Menu',
      detail: 'liveplanner · Plan',
      updatedAt: BASE + 12 * DAY,
    },
  ],
  deck: [
    {
      kind: 'deck',
      app: 'livedocuments',
      itemId: 'deck_launch',
      name: 'Spring Launch',
      detail: 'livedocuments · 6 slides',
      updatedAt: BASE + 10 * DAY,
    },
  ],
  infographic: [
    {
      kind: 'infographic',
      app: 'livedocuments',
      itemId: 'ig_year',
      name: 'Year in Numbers',
      detail: 'livedocuments · Infographic',
      updatedAt: BASE + 9 * DAY,
    },
  ],
};

// --- The diagram: three tabs of boxes and arrows ---------------------------------------------------------------

const INK = '#1e293b';
const box = (x: number, y: number, w: number, h: number, label: string, fill: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${INK}" stroke-width="2"/><text x="${x + w / 2}" y="${y + h / 2 + 6}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="17" font-weight="600" fill="${INK}">${label}</text>`;
const arrow = (x1: number, y1: number, x2: number, y2: number) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="2" marker-end="url(#a)"/>`;
const diagramSvg = (title: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 10 5 0 10z" fill="${INK}"/></marker></defs><rect width="800" height="500" fill="#ffffff"/><text x="40" y="52" font-family="Inter,Arial,sans-serif" font-size="22" font-weight="700" fill="${INK}">${title}</text>${body}</svg>`;

export const DIAGRAM_TABS: readonly { id: string; name: string; svg: string }[] = [
  {
    id: 'dg_overview',
    name: 'System Overview',
    svg: diagramSvg(
      'System Overview',
      box(40, 200, 160, 80, 'Website', '#dbeafe') +
        box(320, 120, 160, 80, 'Orders API', '#dcfce7') +
        box(320, 300, 160, 80, 'Bookings API', '#dcfce7') +
        box(600, 200, 160, 80, 'Database', '#fef3c7') +
        arrow(200, 230, 318, 165) +
        arrow(200, 250, 318, 335) +
        arrow(480, 160, 598, 225) +
        arrow(480, 340, 598, 255),
    ),
  },
  {
    id: 'dg_checkout',
    name: 'Checkout Flow',
    svg: diagramSvg(
      'Checkout Flow',
      box(30, 210, 140, 70, 'Basket', '#e0e7ff') +
        box(220, 210, 140, 70, 'Details', '#e0e7ff') +
        box(410, 210, 140, 70, 'Payment', '#fce7f3') +
        box(600, 120, 160, 70, 'Confirmed', '#dcfce7') +
        box(600, 300, 160, 70, 'Try Again', '#fee2e2') +
        arrow(170, 245, 218, 245) +
        arrow(360, 245, 408, 245) +
        arrow(550, 235, 598, 160) +
        arrow(550, 255, 598, 330),
    ),
  },
  {
    id: 'dg_data',
    name: 'Data Model',
    svg: diagramSvg(
      'Data Model',
      box(60, 110, 200, 90, 'Customer', '#fef3c7') +
        box(300, 110, 200, 90, 'Order', '#fef3c7') +
        box(540, 110, 200, 90, 'Loaf', '#fef3c7') +
        box(300, 320, 200, 90, 'Class Booking', '#ede9fe') +
        arrow(260, 155, 298, 155) +
        arrow(500, 155, 538, 155) +
        arrow(160, 200, 298, 350),
    ),
  },
];

// --- The menu plan ---------------------------------------------------------------------------------------------

const MENU_PLAN: PlanOutline = {
  boards: [
    {
      tabId: 'menu_tab',
      tabName: 'Menu',
      elementId: 'menu_board',
      title: 'Spring Menu',
      kind: 'board',
      types: ['dish'],
      columns: [
        { status: 'starters', name: 'Starters' },
        { status: 'mains', name: 'Mains' },
        { status: 'desserts', name: 'Desserts' },
        { status: 'drinks', name: 'Drinks' },
        { status: 'soldout', name: 'Sold Out', done: true },
      ],
    },
  ],
  statuses: [
    { status: 'starters', name: 'Starters' },
    { status: 'mains', name: 'Mains' },
    { status: 'desserts', name: 'Desserts' },
    { status: 'drinks', name: 'Drinks' },
    { status: 'soldout', name: 'Sold Out' },
  ],
  types: [
    {
      id: 'dish',
      label: 'Dish',
      fields: ['title', 'description', 'status', 'due', 'assignee'],
      custom: [
        { id: 'f-price', label: 'Price', kind: 'currency', currency: 'GBP' },
        { id: 'f-picture', label: 'Picture', kind: 'image' },
        { id: 'f-dietary', label: 'Dietary', kind: 'labels' },
        { id: 'f-stock', label: 'Stock', kind: 'number' },
        { id: 'f-chef', label: 'Chef', kind: 'person' },
      ],
    },
  ],
};

const dish = (
  n: number,
  status: string,
  title: string,
  description: string,
  price: number,
  more: Record<string, unknown> = {},
): PlanItem => ({
  id: `dish_${n}`,
  type: 'dish',
  rank: `a${n}`,
  createdAt: BASE + n * DAY,
  updatedAt: BASE + (n + 2) * DAY,
  fields: {
    title,
    description,
    status,
    'f-price': price,
    'f-stock': 6 + ((n * 7) % 20),
    'f-chef': { id: 'p1', name: 'Ada Moss', color: '#0ea5e9' },
    assignee: { id: 'p2', name: 'Sam Okafor', color: '#f97316' },
    ...more,
  },
});

export const MENU_ITEMS: readonly PlanItem[] = [
  dish(
    1,
    'starters',
    'Sourdough and Cultured Butter',
    'Yesterday’s loaf, warmed, with sea salt.',
    5.5,
    {
      'f-picture': 'fx_rye',
      'f-dietary': ['Vegetarian'],
    },
  ),
  dish(2, 'starters', 'Harbour Crab on Toast', 'Brown crab, lemon and dill on rye.', 9.5, {
    'f-dietary': ['Dairy Free'],
  }),
  dish(3, 'starters', 'Spring Pea Soup', 'Mint, crème fraîche and a crisp bun.', 7, {
    'f-picture': 'fx_buns',
    'f-dietary': ['Vegetarian', 'Gluten Free'],
  }),
  dish(4, 'mains', 'Wood-Fired Flatbread', 'Wild garlic, ricotta and charred leeks.', 13.5, {
    'f-picture': 'fx_oven_loaves',
    'f-dietary': ['Vegetarian'],
    due: '2027-03-21',
  }),
  dish(5, 'mains', 'Fish of the Day', 'Line caught, with new potatoes and brown butter.', 18, {
    due: '2027-03-14',
  }),
  dish(6, 'mains', 'Slow Lamb Shoulder', 'Rosemary, white beans and salsa verde.', 19.5, {
    'f-picture': 'fx_oven_door',
    due: '2027-03-28',
  }),
  dish(
    7,
    'desserts',
    'Rhubarb and Custard Bun',
    'Forced rhubarb, vanilla custard, sugar crust.',
    6.5,
    {
      'f-picture': 'fx_buns',
      'f-dietary': ['Vegetarian'],
    },
  ),
  dish(8, 'desserts', 'Burnt Honey Tart', 'With cultured cream.', 7.5, { due: '2027-04-02' }),
  dish(9, 'drinks', 'Bakehouse Coffee', 'Single origin, roasted on the quay.', 3.2),
  dish(10, 'drinks', 'Elderflower Fizz', 'Made in the kitchen each morning.', 4, {
    'f-dietary': ['Vegan'],
  }),
  dish(11, 'soldout', 'Hot Cross Buns', 'Back at Easter.', 2.8, { 'f-dietary': ['Vegetarian'] }),
  dish(12, 'mains', 'Old Winter Stew', 'Off the menu.', 12, { archived: true }),
];

// The plan's sheets: the menu again, the team and what's on, each column as liveplanner answers it. A Cost the menu keeps
// to itself is a column nothing maps.
type FixtureSheet = SheetChoice & { rows: Record<string, string>[] };
const PICS = 'https://images.example.com/harbour';
const SHEETS: readonly FixtureSheet[] = [
  {
    id: 'sheet_menu',
    name: 'Menu',
    columns: [
      { id: 'm-dish', label: 'Dish', kind: 'text' },
      { id: 'm-course', label: 'Course', kind: 'text' },
      { id: 'm-words', label: 'Description', kind: 'text' },
      { id: 'm-price', label: 'Price', kind: 'currency' },
      { id: 'm-cost', label: 'Cost to Us', kind: 'currency' },
    ],
    rows: (
      [
        ['Sourdough and Cultured Butter', 'Starters', 'Warmed, with sea salt.', '£5.50', '£1.10'],
        ['Harbour Crab on Toast', 'Starters', 'Lemon and dill on rye.', '£9.50', '£4.20'],
        ['Wood-Fired Flatbread', 'Mains', 'Wild garlic and ricotta.', '£13.50', '£3.90'],
        ['Slow Lamb Shoulder', 'Mains', 'White beans and salsa verde.', '£19.50', '£8.75'],
        ['Burnt Honey Tart', 'Desserts', 'With cultured cream.', '£7.50', '£2.05'],
      ] as const
    ).map(([dish_, course, words, price, cost]) => ({
      'm-dish': dish_,
      'm-course': course,
      'm-words': words,
      'm-price': price,
      'm-cost': cost,
    })),
  },
  {
    id: 'sheet_team',
    name: 'Team',
    columns: [
      { id: 't-name', label: 'Name', kind: 'text' },
      { id: 't-role', label: 'Role', kind: 'text' },
      { id: 't-photo', label: 'Photo', kind: 'image' },
    ],
    rows: (
      [
        ['Ada Moss', 'Head Baker', 'ada'],
        ['Sam Okafor', 'Kitchen', 'sam'],
        ['Priya Nair', 'Front of House', 'priya'],
      ] as const
    ).map(([name, role, pic]) => ({
      't-name': name,
      't-role': role,
      't-photo': `${PICS}/${pic}.jpg`,
    })),
  },
  {
    id: 'sheet_events',
    name: "What's On",
    columns: [
      { id: 'e-name', label: 'Event', kind: 'text' },
      { id: 'e-date', label: 'Date', kind: 'date' },
      { id: 'e-link', label: 'Book', kind: 'link' },
    ],
    rows: (
      [
        ['Sourdough for Beginners', '2027-04-10', 'sourdough'],
        ['Harbour Supper Club', '2027-03-20', 'supper'],
        ['Easter Bun Morning', '2027-03-27', 'buns'],
      ] as const
    ).map(([name, date, slug]) => ({
      'e-name': name,
      'e-date': date,
      'e-link': `https://tickets.example.com/${slug}`,
    })),
  },
];

/** One of the fixture's sheets read as liveplanner would answer it: only the columns asked for. */
function fixtureRows(source: CardsRef, name: string): ConnectedCards {
  const sheet = SHEETS.find((s) => s.id === source.sheet);
  if (!sheet) throw new ReadFailure('gone', "This sheet isn't there any more.");
  const q = rowsQuery(sheet, source);
  if (!q) return sheetRowsOf(sheet, { rows: [], total: 0 }, source, name);
  const where = q.get('where');
  const sort = q.get('sort');
  const group = q.get('group');
  const list = sheet.rows
    .map((values, i) => ({ id: `row${i + 1}`, values }))
    .filter(
      (r) => !where || r.values[where]?.toLowerCase() === (q.get('is') ?? '').trim().toLowerCase(),
    );
  const groups = group ? [...new Set(list.map((r) => r.values[group] ?? ''))].filter(Boolean) : [];
  if (sort)
    list.sort((a, b) => {
      const n = (a.values[sort] ?? '').localeCompare(b.values[sort] ?? '', 'en', { numeric: true });
      return q.get('reverse') ? -n : n;
    });
  const cols = q.get('cols')!.split(',');
  const rows = list.slice(0, Number(q.get('limit'))).map((r) => ({
    id: r.id,
    ...(group ? { group: r.values[group] ?? '' } : {}),
    values: Object.fromEntries(cols.map((c) => [c, r.values[c]])),
  }));
  return sheetRowsOf(sheet, { rows, groups, total: list.length }, source, name);
}

export const fixtureCardsOutline = () =>
  cardsOutlineOf(
    MENU_PLAN,
    SHEETS.map(({ id, name, columns }) => ({ id, name, columns: [...columns] })),
  );
export const fixtureCardPictureIds = () => cardPictureIdsOf(MENU_PLAN, MENU_ITEMS);
export const fixtureCards = (source: CardsRef, name: string): ConnectedCards =>
  source.sheet ? fixtureRows(source, name) : cardsOf(MENU_PLAN, MENU_ITEMS, source, name);

// --- The deck and the infographic ------------------------------------------------------------------------------

const SLIDES: readonly [string, string, string, string][] = [
  [
    'Spring at Harbour & Hearth',
    'A season of new bakes',
    '#1e3a5f',
    'Welcome everyone, and thank the early shift.',
  ],
  [
    'What We Learned',
    'Three things from winter',
    '#7c2d12',
    'Rye sold out by ten; we bake twice now.',
  ],
  [
    'The New Menu',
    'Lighter, greener, local',
    '#14532d',
    'Walk through each course and its supplier.',
  ],
  [
    'Bread Classes',
    'Saturdays from April',
    '#4c1d95',
    'Twelve places a class; bookings open Monday.',
  ],
  ['The Numbers', 'Up 18% on last spring', '#0f766e', 'Most of the growth is weekday mornings.'],
  ['Thank You', 'Questions and coffee', '#9a3412', ''],
];

const slideSvg = (title: string, line: string, fill: string, n: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="${fill}"/><circle cx="1080" cy="160" r="220" fill="#ffffff" opacity=".08"/><text x="96" y="330" font-family="Georgia,serif" font-size="72" font-weight="700" fill="#ffffff">${title}</text><text x="96" y="410" font-family="Inter,Arial,sans-serif" font-size="34" fill="#ffffff" opacity=".8">${line}</text><text x="96" y="640" font-family="Inter,Arial,sans-serif" font-size="22" fill="#ffffff" opacity=".6">${n} / ${SLIDES.length}</text></svg>`;

export function fixtureDeck(name: string, featured: boolean): ConnectedDeck {
  const slides = SLIDES.map(([title, line, fill, notes], i) => {
    const pic = svgPicture(slideSvg(title, line, fill, i + 1), `slide_${i + 1}`, title)!;
    return featured && notes ? { ...pic, notes } : pic;
  });
  const c: ConnectedDeck = { kind: 'deck', name, slides, version: '' };
  return { ...c, version: contentVersion(c) };
}

const bar = (y: number, label: string, value: number, colour: string) =>
  `<text x="80" y="${y}" font-family="Inter,Arial,sans-serif" font-size="26" fill="#334155">${label}</text><rect x="80" y="${y + 16}" width="${value * 6.4}" height="40" rx="8" fill="${colour}"/><text x="${96 + value * 6.4}" y="${y + 46}" font-family="Inter,Arial,sans-serif" font-size="24" font-weight="700" fill="#0f172a">${value}%</text>`;
const stat = (y: number, big: string, small: string) =>
  `<text x="400" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-size="120" font-weight="700" fill="#b0573c">${big}</text><text x="400" y="${y + 56}" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="30" fill="#334155">${small}</text>`;

const INFOGRAPHIC_PAGES: readonly { id: string; name: string; svg: string }[] = [
  {
    id: 'ig_p1',
    name: 'Year in Numbers',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="2000" viewBox="0 0 800 2000"><rect width="800" height="2000" fill="#f8f4ec"/><text x="400" y="140" text-anchor="middle" font-family="Georgia,serif" font-size="64" font-weight="700" fill="#0f172a">Our Year in Numbers</text>${stat(420, '48,210', 'loaves baked')}${stat(820, '1,306', 'class places filled')}${stat(1220, '92%', 'of flour from within 50 miles')}${stat(1620, '7am', 'doors open, every day')}</svg>`,
  },
  {
    id: 'ig_p2',
    name: 'What Sold Best',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1400" viewBox="0 0 800 1400"><rect width="800" height="1400" fill="#eef2f7"/><text x="80" y="140" font-family="Georgia,serif" font-size="56" font-weight="700" fill="#0f172a">What Sold Best</text>${bar(260, 'Sourdough', 92, '#b0573c')}${bar(420, 'Rye', 74, '#2f5f6e')}${bar(580, 'Cinnamon Buns', 66, '#5f4b86')}${bar(740, 'Focaccia', 51, '#4c6a37')}${bar(900, 'Seeded Batch', 38, '#8f5a3a')}${bar(1060, 'Baguette', 29, '#3a4a6c')}</svg>`,
  },
];

const pictures = (list: readonly { id: string; name: string; svg: string }[]) =>
  list.map((t) => svgPicture(t.svg, t.id, t.name)).filter((p): p is ConnectedPicture => !!p);

export function fixtureDiagram(source: Extract<SourceRef, { kind: 'diagram' }>, name: string) {
  const tabs = pictures(
    source.tabs
      .map((id) => DIAGRAM_TABS.find((t) => t.id === id))
      .filter((t): t is (typeof DIAGRAM_TABS)[number] => !!t),
  );
  const c: ConnectedDiagram = { kind: 'diagram', name, tabs, version: '' };
  return { ...c, version: contentVersion(c) };
}

export function fixtureInfographic(name: string): ConnectedInfographic {
  const c: ConnectedInfographic = {
    kind: 'infographic',
    name,
    pages: pictures(INFOGRAPHIC_PAGES),
    version: '',
  };
  return { ...c, version: contentVersion(c) };
}
