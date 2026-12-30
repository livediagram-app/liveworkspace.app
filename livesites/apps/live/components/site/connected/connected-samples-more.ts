// The stand-in content of the Diagrams, Cards, Slides and Infographics tiles (docs/specs/030-site/section-library.md
// "Connected"): a diagram's tabs, a menu plan's cards, a launch deck and a year in numbers, drawn as their apps would,
// so each Show reads as it will. Never saved and never published.
import type { SectionSource } from '@livesites/design/site';
import type {
  ConnectedCards,
  ConnectedDeck,
  ConnectedDiagram,
  ConnectedInfographic,
  ConnectedPicture,
} from '@liveworkspace/connected-content';

const svgUrl = (svg: string) => `data:image/svg+xml;base64,${btoa(svg)}`;
const FONT = 'font-family="Inter,Helvetica,Arial,sans-serif"';

/** A box of a diagram, its words centred. */
const box = (x: number, y: number, w: number, label: string, fill: string, ink: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="56" rx="10" fill="${fill}" stroke="${ink}" stroke-width="2"/><text x="${x + w / 2}" y="${y + 34}" text-anchor="middle" font-size="16" font-weight="600" fill="${ink}" ${FONT}>${label}</text>`;
const arrow = (x1: number, y1: number, x2: number, y2: number) =>
  `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#64748b" stroke-width="2" marker-end="url(#a)"/>`;

function diagramSvg(n: number): string {
  const defs = `<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#64748b"/></marker></defs>`;
  const bodies = [
    // A system: a client through a gateway to services and their stores.
    box(40, 222, 150, 'Web App', '#eff6ff', '#1d4ed8') +
      box(270, 222, 150, 'API Gateway', '#f5f3ff', '#6d28d9') +
      box(500, 112, 150, 'Orders', '#ecfdf5', '#047857') +
      box(500, 222, 150, 'Payments', '#ecfdf5', '#047857') +
      box(500, 332, 150, 'Search', '#ecfdf5', '#047857') +
      box(720, 222, 120, 'Database', '#fff7ed', '#c2410c') +
      arrow(190, 250, 266, 250) +
      arrow(420, 240, 496, 148) +
      arrow(420, 250, 496, 250) +
      arrow(420, 260, 496, 352) +
      arrow(650, 250, 716, 250),
    // A flow: four steps in a row and a decision.
    box(40, 222, 140, 'Basket', '#eff6ff', '#1d4ed8') +
      box(240, 222, 140, 'Details', '#eff6ff', '#1d4ed8') +
      `<path d="M500 200 L560 250 L500 300 L440 250 Z" fill="#fefce8" stroke="#a16207" stroke-width="2"/><text x="500" y="256" text-anchor="middle" font-size="15" font-weight="600" fill="#a16207" ${FONT}>Paid?</text>` +
      box(640, 140, 160, 'Confirmation', '#ecfdf5', '#047857') +
      box(640, 304, 160, 'Try Again', '#fef2f2', '#b91c1c') +
      arrow(180, 250, 236, 250) +
      arrow(380, 250, 436, 250) +
      arrow(548, 236, 636, 172) +
      arrow(548, 264, 636, 328),
    // A data model: three tables joined.
    (
      [
        ['Customer', 60, ['id', 'name', 'email']],
        ['Order', 340, ['id', 'customer', 'total']],
        ['Item', 620, ['id', 'order', 'price']],
      ] as const satisfies readonly (readonly [string, number, readonly string[]])[]
    )
      .map(
        ([name, x, rows]) =>
          `<rect x="${x}" y="150" width="200" height="180" rx="10" fill="#ffffff" stroke="#334155" stroke-width="2"/><rect x="${x}" y="150" width="200" height="44" rx="10" fill="#334155"/><text x="${x + 16}" y="178" font-size="16" font-weight="700" fill="#ffffff" ${FONT}>${name}</text>${rows.map((r, i) => `<text x="${x + 16}" y="${226 + i * 36}" font-size="15" fill="#334155" ${FONT}>${r}</text>`).join('')}`,
      )
      .join('') +
      arrow(260, 240, 336, 240) +
      arrow(540, 240, 616, 240),
  ];
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="500" viewBox="0 0 880 500"><rect width="880" height="500" fill="#f8fafc"/>${defs}${bodies[n % 3]}</svg>`,
  );
}

export const SAMPLE_DIAGRAM: ConnectedDiagram = {
  kind: 'diagram',
  name: 'Platform',
  version: 'sample',
  tabs: ['Architecture', 'Checkout Flow', 'Data Model'].map((name, n) => ({
    id: `tab-${n}`,
    name,
    src: diagramSvg(n),
    width: 880,
    height: 500,
  })),
};

/** A slide: a dark or a light ground, a title, a line and one of three compositions. */
function slideSvg(n: number, title: string, line: string): string {
  const dark = n % 2 === 0;
  const bg = dark ? '#0f172a' : '#f8fafc';
  const ink = dark ? '#f8fafc' : '#0f172a';
  const accent = ['#38bdf8', '#f97316', '#22c55e', '#a78bfa', '#f43f5e', '#eab308'][n % 6]!;
  const art = [
    `<circle cx="1000" cy="360" r="170" fill="${accent}" opacity=".9"/>`,
    `<rect x="780" y="200" width="90" height="300" rx="8" fill="${accent}"/><rect x="900" y="280" width="90" height="220" rx="8" fill="${accent}" opacity=".7"/><rect x="1020" y="140" width="90" height="360" rx="8" fill="${accent}" opacity=".5"/>`,
    `<path d="M760 500 L940 220 L1120 500 Z" fill="${accent}" opacity=".85"/>`,
  ][n % 3];
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="${bg}"/>${art}<text x="96" y="300" font-size="64" font-weight="800" fill="${ink}" ${FONT}>${title}</text><text x="96" y="370" font-size="28" fill="${ink}" opacity=".7" ${FONT}>${line}</text><text x="96" y="640" font-size="20" fill="${ink}" opacity=".5" ${FONT}>${n + 1} / 6</text></svg>`,
  );
}

const SLIDES: readonly [string, string, string][] = [
  ['Spring Launch', 'What we are opening this season', 'Welcome everyone and set out the plan.'],
  ['Why Now', 'Three things changed this year', 'Footfall is up and the kitchen is ready.'],
  ['The Menu', 'Twelve new dishes, four courses', 'Walk through each course briefly.'],
  ['Opening Week', 'Seven days, three events', 'Mention the tasting evening first.'],
  ['The Team', 'Who is in the kitchen and the room', 'Introduce the new head chef.'],
  ['Thank You', 'Questions and next steps', 'Close with the date of the soft launch.'],
];

export const SAMPLE_DECK: ConnectedDeck = {
  kind: 'deck',
  name: 'Spring Launch',
  version: 'sample',
  slides: SLIDES.map(([title, line, notes], n) => ({
    id: `slide-${n}`,
    name: title,
    src: slideSvg(n, title, line),
    width: 1280,
    height: 720,
    notes,
  })),
};

/** A tall infographic page: a headline, three figures and a bar chart. */
function infographicSvg(n: number): string {
  const tone = n === 0 ? ['#fff7ed', '#9a3412', '#fb923c'] : ['#eff6ff', '#1e3a8a', '#60a5fa'];
  const [bg, ink, accent] = tone as [string, string, string];
  const stats = [
    ['12,400', 'guests served'],
    ['86', 'dishes created'],
    ['4.8', 'average rating'],
  ]
    .map(
      ([big, small], i) =>
        `<text x="80" y="${360 + i * 170}" font-size="88" font-weight="800" fill="${ink}" ${FONT}>${big}</text><text x="80" y="${404 + i * 170}" font-size="26" fill="${ink}" opacity=".7" ${FONT}>${small}</text>`,
    )
    .join('');
  const bars = [0.5, 0.7, 0.62, 0.9, 0.78, 1]
    .map(
      (h, i) =>
        `<rect x="${80 + i * 100}" y="${1320 - h * 300}" width="64" height="${h * 300}" rx="6" fill="${accent}"/>`,
    )
    .join('');
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1400" viewBox="0 0 720 1400"><rect width="720" height="1400" fill="${bg}"/><text x="80" y="150" font-size="56" font-weight="800" fill="${ink}" ${FONT}>${n === 0 ? 'A Year in Numbers' : 'How We Grew'}</text><rect x="80" y="190" width="120" height="8" rx="4" fill="${accent}"/>${stats}${bars}</svg>`,
  );
}

export const SAMPLE_INFOGRAPHIC: ConnectedInfographic = {
  kind: 'infographic',
  name: 'Year in Numbers',
  version: 'sample',
  pages: [0, 1].map((n): ConnectedPicture => ({
    id: `page-${n}`,
    name: n === 0 ? 'A Year in Numbers' : 'How We Grew',
    src: infographicSvg(n),
    width: 720,
    height: 1400,
  })),
};

const COLUMNS = [
  { status: 'starters', name: 'Starters' },
  { status: 'mains', name: 'Mains' },
  { status: 'desserts', name: 'Desserts' },
  { status: 'off', name: 'Off the Menu', done: true as const },
];

const DISHES: readonly [string, string, string, string, string[], number, string][] = [
  [
    'starters',
    'Charred Leeks',
    'Hazelnut, brown butter, soft egg.',
    '£8.50',
    ['Vegetarian'],
    14,
    '2026-12-30',
  ],
  [
    'starters',
    'Smoked Mackerel',
    'Pickled cucumber, horseradish cream.',
    '£9.00',
    [],
    9,
    '2027-01-02',
  ],
  [
    'starters',
    'Winter Soup',
    'Roast squash, sage, sourdough.',
    '£7.00',
    ['Vegan'],
    20,
    '2026-12-30',
  ],
  [
    'mains',
    'Braised Short Rib',
    'Celeriac purée, red wine, greens.',
    '£24.00',
    [],
    6,
    '2027-01-04',
  ],
  [
    'mains',
    'Hake and Mussels',
    'Saffron broth, fennel, potatoes.',
    '£22.50',
    ['Gluten Free'],
    8,
    '2027-01-03',
  ],
  [
    'mains',
    'Wild Mushroom Risotto',
    'Parmesan, thyme, truffle oil.',
    '£18.00',
    ['Vegetarian'],
    12,
    '2027-01-02',
  ],
  ['desserts', 'Dark Chocolate Tart', 'Crème fraîche, sea salt.', '£8.00', [], 10, '2027-01-05'],
  [
    'desserts',
    'Poached Pear',
    'Spiced syrup, vanilla ice cream.',
    '£7.50',
    ['Gluten Free'],
    7,
    '2027-01-04',
  ],
  ['off', 'Summer Pea Salad', 'Mint, ricotta, lemon.', '£8.00', ['Vegetarian'], 0, '2026-09-01'],
];

/** A dish's picture: a plate from above on a coloured table, the food in two tones. */
function plateSvg(i: number): string {
  const [table, food, garnish] = (
    [
      ['#e7dccb', '#4d7c0f', '#a3a3a3'],
      ['#d8e3e7', '#b45309', '#e5e7eb'],
      ['#efe3d3', '#ea580c', '#65a30d'],
      ['#e5ddd5', '#7c2d12', '#15803d'],
      ['#dfe7ea', '#f5f5f4', '#ca8a04'],
      ['#e9e4da', '#a16207', '#57534e'],
      ['#e8ded6', '#3f1d0b', '#fafaf9'],
      ['#ece6dc', '#d6a85b', '#7f1d1d'],
      ['#e4ead9', '#65a30d', '#fef3c7'],
    ] as const
  )[i % 9]!;
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="440" viewBox="0 0 640 440"><rect width="640" height="440" fill="${table}"/><circle cx="320" cy="220" r="170" fill="#ffffff"/><circle cx="320" cy="220" r="132" fill="#f5f5f4"/><ellipse cx="${300 + (i % 3) * 14}" cy="214" rx="86" ry="62" fill="${food}"/><circle cx="${352 - (i % 2) * 30}" cy="${190 + (i % 3) * 10}" r="22" fill="${garnish}"/><circle cx="276" cy="254" r="12" fill="${garnish}" opacity=".8"/></svg>`,
  );
}

export const SAMPLE_CARDS: ConnectedCards = {
  kind: 'cards',
  name: 'Spring Menu',
  version: 'sample',
  total: DISHES.length,
  slots: {
    title: 'title',
    subtitle: 'f-stock',
    price: 'f-price',
    badge: 'labels',
    picture: 'f-photo',
    date: 'due',
    body: 'description',
  },
  columns: COLUMNS,
  fields: [
    { id: 'title', label: 'Title', kind: 'text' },
    { id: 'description', label: 'Description', kind: 'longtext' },
    { id: 'f-price', label: 'Price', kind: 'currency' },
    { id: 'f-stock', label: 'Stock', kind: 'number' },
    { id: 'f-photo', label: 'Photo', kind: 'image' },
    { id: 'labels', label: 'Dietary', kind: 'labels' },
    { id: 'due', label: 'Due', kind: 'date' },
    { id: 'status', label: 'Status', kind: 'status' },
  ],
  cards: DISHES.map(([status, title, description, price, labels, stock, due], i) => ({
    id: `dish-${i}`,
    status,
    done: status === 'off',
    values: {
      title,
      description,
      'f-price': price,
      'f-stock': String(stock),
      'f-photo': plateSvg(i),
      ...(labels.length ? { labels } : {}),
      due,
      status: COLUMNS.find((c) => c.status === status)!.name,
    },
  })),
};

/** The sample plan as a tile's link asks for it: read as liveplanner's own reader would order and cut it. */
export function sampleCards(source: SectionSource | undefined): ConnectedCards {
  if (source?.kind !== 'cards') return SAMPLE_CARDS;
  const day = (c: ConnectedCards['cards'][number]) => String(c.values.due ?? '');
  const open = SAMPLE_CARDS.cards.filter((c) => !source.hideDone || !c.done);
  const list = source.sort === 'date' ? open.sort((a, b) => day(a).localeCompare(day(b))) : open;
  return { ...SAMPLE_CARDS, cards: source.count ? list.slice(0, source.count) : list };
}
