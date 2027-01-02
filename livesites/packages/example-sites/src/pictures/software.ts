// Northwind's pictures: its own screens, drawn in the site's colours. Every number on them agrees with the page that
// shows it.
import {
  at,
  circle,
  drawing,
  gradient,
  group,
  line,
  path,
  rect,
  times,
  words,
  type Drawing,
} from '../svg';

const NIGHT = '#111823';
const PANEL = '#172130';
const EDGE = '#26344A';
const INK = '#E6EDF3';
const MUTED = '#9FB0C3';
const BLUE = '#5B8CFF';
const TEAL = '#4FD1B5';
const AMBER = '#F2B45A';
const DEEP = '#0B0F14';

const bold = { 'font-weight': 600 };
const right = { 'text-anchor': 'end' };
const mid = { 'text-anchor': 'middle' };

/** A screen's frame: its side rail, its title and what it is filtered to. */
const screen = (title: string, sub: string, body: string, open = 0, defs = '') =>
  drawing(
    1200,
    800,
    [
      rect(0, 0, 1200, 800, NIGHT),
      rect(0, 0, 84, 800, '#1A2434'),
      path('M30 52L42 30L54 52L42 46Z', BLUE),
      ...[0, 1, 2, 3, 4].map(
        (i) =>
          (i === open ? rect(20, 100 + i * 62, 44, 44, '#2A3B5E', { rx: 11 }) : '') +
          group(
            [
              path('M32 130V122M42 130V112M52 130V118', 'none'),
              path('M32 114H52M35 122H49M39 130H45', 'none'),
              path(
                'M32 112H40V120H32ZM44 112H52V120H44ZM32 124H40V132H32ZM44 124H52V132H44Z',
                'none',
              ),
              path('M32 128L39 118L45 124L52 113', 'none'),
              path('M42 112V132M32 122H52', 'none'),
            ][i]!,
            {
              stroke: i === open ? BLUE : '#7F92AB',
              'stroke-width': 3,
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              transform: `translate(0 ${i * 62})`,
            },
          ),
      ),
      words(124, 62, title, 30, INK, bold),
      words(124, 96, sub, 20, MUTED),
      body,
    ].join(''),
    defs,
  );

const chip = (x: number, y: number, s: string, on = false) => {
  const w = s.length * 10.4 + 36;
  return (
    rect(x, y, w, 40, on ? '#1C2A44' : PANEL, {
      rx: 10,
      stroke: on ? BLUE : EDGE,
      'stroke-width': 1.5,
    }) + words(x + w / 2, y + 26, s, 18, on ? INK : MUTED, mid)
  );
};

const BARS: [string, number][] = [
  ['Shared board', 62],
  ['Saved cohort', 48],
  ['Alert', 41],
  ['Dashboard', 29],
  ['CSV export', 17],
];

const retention = drawing(
  1200,
  800,
  [
    rect(0, 0, 1200, 800, NIGHT),
    words(72, 104, 'Week 8 retention by first feature', 34, INK, bold),
    words(72, 148, '41,208 users', 26, MUTED),
    ...[0, 20, 40, 60].map((v) => {
      const y = 670 - (v * 430) / 62;
      return (
        line(72, y, 1128, y, EDGE, 1.5) +
        (v ? words(1128, y - 10, `${v}%`, 20, '#6E8098', right) : '')
      );
    }),
    ...BARS.map(([name, v], i) => {
      const h = (v * 430) / 62;
      const x = 84 + i * 206;
      return (
        rect(x, 670 - h, 134, h, i ? '#33445C' : 'url(#bar)', { rx: 10 }) +
        words(x + 67, 654 - h, `${v}%`, 27, INK, { ...mid, ...bold }) +
        words(x + 67, 716, name, 21, i ? MUTED : INK, mid)
      );
    }),
    line(72, 670, 1128, 670, '#3B4E69', 2),
  ].join(''),
  gradient('bar', '#7BA2FF', '#4472E8'),
);

const COHORTS: [string, string, number[]][] = [
  ['Shared board', '9,412', [100, 84, 77, 72, 69, 66, 64, 63, 62]],
  ['Saved cohort', '7,180', [100, 76, 66, 60, 56, 53, 51, 49, 48]],
  ['Alert', '5,964', [100, 71, 60, 53, 49, 46, 44, 42, 41]],
  ['Dashboard', '12,330', [100, 62, 50, 43, 38, 35, 32, 30, 29]],
  ['CSV export', '6,322', [100, 48, 36, 29, 25, 22, 20, 18, 17]],
];

const mix = (share: number) => {
  const from = [0x17, 0x21, 0x30];
  const end = [0x4b, 0x7b, 0xee];
  return `#${from
    .map((f, i) =>
      Math.round(f + (end[i]! - f) * share)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};

const cohorts = screen(
  'Retention by first feature',
  'New users, 1 May to 30 June, weekly',
  [
    chip(880, 42, 'Weekly', true),
    chip(1000, 42, 'First feature'),
    words(124, 190, 'First feature', 18, MUTED),
    words(400, 190, 'Users', 18, MUTED, right),
    times(9, (i) => words(456 + i * 80, 190, `W${i}`, 18, MUTED, mid)),
    ...COHORTS.map(([name, users, row], r) => {
      const y = 214 + r * 100;
      return (
        words(124, y + 50, name, 22, INK, bold) +
        words(400, y + 50, users, 20, MUTED, right) +
        row
          .map(
            (v, i) =>
              rect(420 + i * 80, y, 74, 84, mix(v / 100), { rx: 8 }) +
              words(457 + i * 80, y + 50, `${v}%`, 20, v > 40 ? '#FFFFFF' : '#C6D3E3', mid),
          )
          .join('')
      );
    }),
    words(
      124,
      752,
      'People who share a board in week one are 3.6 times as likely to be here in week eight.',
      20,
      MUTED,
    ),
  ].join(''),
  2,
);

const STEPS: [string, string, number][] = [
  ['Signed up', '41,208', 1],
  ['Sent first event', '28,433', 0.69],
  ['Opened a cohort', '19,780', 0.48],
  ['Shared a board', '9,412', 0.23],
];

const funnel = screen(
  'From sign-up to shared board',
  'All sources, last 60 days',
  STEPS.map(([name, users, share], i) => {
    const y = 160 + i * 148;
    return (
      words(124, y + 26, name, 23, INK, bold) +
      words(1130, y + 26, `${users} · ${Math.round(share * 100)}%`, 21, MUTED, right) +
      rect(124, y + 44, 1006, 62, PANEL, { rx: 12 }) +
      rect(124, y + 44, 1006 * share, 62, i === 3 ? TEAL : BLUE, { rx: 12, opacity: 1 - i * 0.06 })
    );
  }).join(''),
  1,
);

const tile = (x: number, y: number, w: number, h: number, title: string, body: string) =>
  rect(x, y, w, h, PANEL, { rx: 16, stroke: EDGE, 'stroke-width': 1.5 }) +
  words(x + 26, y + 42, title, 20, MUTED) +
  at(x, y, body);

const board = screen(
  'Growth, Monday',
  'A board for 6 people, refreshed at 08:00',
  [
    ...[
      ['#F2B45A', 'AO'],
      ['#4FD1B5', 'MK'],
      ['#9D8CFF', 'JL'],
    ].map(
      ([c, n], i) =>
        circle(1040 + i * 42, 62, 24, c!, { stroke: NIGHT, 'stroke-width': 4 }) +
        words(1040 + i * 42, 68, n!, 16, DEEP, { ...mid, ...bold }),
    ),
    tile(
      124,
      130,
      320,
      176,
      'Week 8 retention',
      words(26, 110, '40%', 58, INK, bold) + words(26, 148, '▲ 4 points since April', 18, TEAL),
    ),
    tile(
      464,
      130,
      320,
      176,
      'New users this week',
      words(26, 110, '4,906', 58, INK, bold) + words(26, 148, '▲ 11% on last week', 18, TEAL),
    ),
    tile(
      804,
      130,
      326,
      176,
      'Boards shared',
      words(26, 110, '1,120', 58, INK, bold) + words(26, 148, '▼ 2% on last week', 18, AMBER),
    ),
    tile(
      124,
      326,
      660,
      420,
      'Active users, 12 weeks',
      [
        ...[0, 1, 2, 3].map((i) => line(26, 110 + i * 86, 634, 110 + i * 86, EDGE, 1.5)),
        path(
          'M26 340L81 322L136 326L192 296L247 288L302 262L357 268L413 232L468 214L523 196L579 168L634 140V368H26Z',
          'url(#area)',
        ),
        path(
          'M26 340L81 322L136 326L192 296L247 288L302 262L357 268L413 232L468 214L523 196L579 168L634 140',
          'none',
          {
            stroke: BLUE,
            'stroke-width': 5,
            'stroke-linejoin': 'round',
            'stroke-linecap': 'round',
          },
        ),
        circle(634, 140, 9, BLUE, { stroke: PANEL, 'stroke-width': 4 }),
        path('M26 352L136 340L247 330L357 318L468 300L579 288L634 282', 'none', {
          stroke: '#5E7088',
          'stroke-width': 3,
          'stroke-dasharray': '8 8',
        }),
      ].join(''),
    ),
    tile(
      804,
      326,
      326,
      420,
      'What we found',
      [
        ...[
          'Sharing a board in the',
          'first week is the habit that',
          'keeps people. We are moving',
          'it into onboarding.',
        ].map((s, i) => words(26, 92 + i * 32, s, 20, INK)),
        circle(44, 262, 18, AMBER) + words(44, 268, 'AO', 13, DEEP, { ...mid, ...bold }),
        words(74, 268, 'Ama, 09:12', 17, MUTED),
        rect(26, 308, 274, 80, '#1C2A44', { rx: 12 }),
        words(44, 342, 'Next: ship the prompt,', 18, MUTED) +
          words(44, 368, 'check week 8 in August', 18, MUTED),
      ].join(''),
    ),
  ].join(''),
  3,
  `<linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BLUE}" stop-opacity=".38"/><stop offset="1" stop-color="${BLUE}" stop-opacity="0"/></linearGradient>`,
);

const node = (x: number, y: number, title: string, sub: string, on = false) =>
  rect(x, y, 260, 116, on ? '#1C2A44' : PANEL, {
    rx: 16,
    stroke: on ? BLUE : EDGE,
    'stroke-width': 2,
  }) +
  words(x + 130, y + 52, title, 25, INK, { ...mid, ...bold }) +
  words(x + 130, y + 84, sub, 18, MUTED, mid);

const warehouse = drawing(
  1200,
  800,
  [
    rect(0, 0, 1200, 800, NIGHT),
    times(13, (i) => times(8, (j) => circle(60 + i * 90, 60 + j * 97, 2, '#223047'))),
    group(
      path(
        'M330 208C430 208 400 400 470 400M330 400H470M330 592C430 592 400 400 470 400M730 400C800 400 770 268 870 268M730 400C800 400 770 532 870 532',
        'none',
      ),
      { stroke: BLUE, 'stroke-width': 4, 'stroke-dasharray': '2 12', 'stroke-linecap': 'round' },
    ),
    node(70, 150, 'Your warehouse', 'Tables you choose'),
    node(70, 342, 'Your app', 'Events as they happen'),
    node(70, 534, 'Billing', 'Plans and renewals'),
    node(470, 342, 'Northwind', 'Synced hourly', true),
    node(870, 210, 'Cohorts', 'Who stayed, and why'),
    node(870, 474, 'Boards', 'What your team sees'),
    words(600, 510, 'Schema on read', 19, MUTED, mid),
  ].join(''),
);

/** Code as an editor shows it: each line's words with their colour. */
const code = (name: string, lines: [string, string][][]) => {
  const mono = {
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    'xml:space': 'preserve',
  };
  const height = 110 + lines.length * 42;
  return drawing(
    760,
    height,
    [
      rect(0, 0, 760, height, DEEP),
      rect(0, 0, 760, 58, NIGHT),
      words(34, 38, name, 21, MUTED, mono),
      ...lines.map(
        (parts, i) =>
          words(44, 106 + i * 42, String(i + 1), 21, '#4A5C75', { ...mono, ...right }) +
          `<text x="76" y="${106 + i * 42}" font-size="24" font-family="${mono['font-family']}" xml:space="preserve">${parts
            .map(
              ([s, c]) =>
                `<tspan fill="${c}">${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</tspan>`,
            )
            .join('')}</text>`,
      ),
    ].join(''),
  );
};

const K = '#9D8CFF';
const STR = TEAL;

export const SOFTWARE_PICTURES = {
  retention: retention,
  cohorts: cohorts,
  funnel: funnel,
  board: board,
  warehouse: warehouse,
  'first-event': code('app.ts', [
    [
      ['import ', K],
      ['{ Northwind } ', INK],
      ['from ', K],
      ["'@northwind/web'", STR],
    ],
    [['', INK]],
    [
      ['const ', K],
      ['northwind = ', INK],
      ['new ', K],
      ['Northwind({', INK],
    ],
    [
      ['  key: ', INK],
      ["'your-project-key'", STR],
      [',', INK],
    ],
    [['})', INK]],
    [['', INK]],
    [
      ['northwind.', INK],
      ['track', BLUE],
      ['(', INK],
      ["'board_shared'", STR],
      [', {', INK],
    ],
    [
      ['  people: ', INK],
      ['4', AMBER],
      [',', INK],
    ],
    [['})', INK]],
  ]),
  'sync-config': code('northwind.yml', [
    [
      ['warehouse', BLUE],
      [':', INK],
    ],
    [
      ['  schedule', BLUE],
      [': ', INK],
      ['hourly', STR],
    ],
    [
      ['  tables', BLUE],
      [':', INK],
    ],
    [
      ['    - name', BLUE],
      [': ', INK],
      ['accounts', STR],
    ],
    [
      ['      key', BLUE],
      [': ', INK],
      ['account_id', STR],
    ],
    [
      ['    - name', BLUE],
      [': ', INK],
      ['renewals', STR],
    ],
    [
      ['      key', BLUE],
      [': ', INK],
      ['account_id', STR],
    ],
  ]),
} satisfies Record<string, Drawing>;
