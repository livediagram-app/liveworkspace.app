// Okafor Lowe's pictures: its buildings in elevation, section and plan, in black line, brick and one red.
import {
  at,
  circle,
  drawing,
  ellipse,
  group,
  line,
  path,
  rect,
  scatter,
  times,
  words,
  type Drawing,
} from '../svg';

const GROUND = '#E4E4DE';
const PAPER = '#F2F2ED';
const INK = '#111111';
const GREY = '#55554F';
const BRICK = '#B8684A';
const PALE = '#CDB49A';
const LIME = '#DAD7CC';
const GLASS = '#3E4A4C';
const WARM = '#F3D9A0';
const TIMBER = '#C08A50';
const LEAF = '#8C9378';
const RED = '#D02E14';
const SKY = '#D6DBD8';

const bricks = (id: string, base: string, joint: string, dark: string) =>
  `<pattern id="${id}" width="28" height="16" patternUnits="userSpaceOnUse">${rect(0, 0, 28, 16, base)}${rect(0, 0, 13, 7, dark, { opacity: 0.16 })}${rect(14, 8, 14, 7, dark, { opacity: 0.1 })}<path d="M0 7.5H28M0 15.5H28M13.5 0V7.5M27.5 7.5V15.5" stroke="${joint}" stroke-width="1" fill="none"/></pattern>`;
const hatch = (id: string, gap: number, stroke: string) =>
  `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V${gap}" stroke="${stroke}" stroke-width="1.6"/></pattern>`;
const DEFS = [
  bricks('red', BRICK, '#D9A48C', '#5E2A18'),
  bricks('pale', PALE, '#E5D6C2', '#7D6046'),
  hatch('cut', 9, INK),
  hatch('earth', 13, '#8B8B80'),
].join('');

const draw = (body: string, ground = GROUND, height = 800) =>
  drawing(1200, height, rect(0, 0, 1200, height, ground) + body, DEFS);

/** A person standing at 0,0, as a drawing shows one: a silhouette for scale. */
const person = (x: number, y: number, size = 1, fill = INK) =>
  at(x, y, circle(0, -64, 7, fill) + path('M-9 -54H9L12 -24H6L5 0H-5L-6 -24H-12Z', fill), 0, size);

/** A tree in leaf: a trunk, its branches and a loose crown. */
const tree = (x: number, y: number, size: number, seed: number, fill = LEAF) => {
  const r = scatter(seed);
  return at(
    x,
    y,
    line(0, 0, 0, -120, INK, 5) +
      line(0, -70, 32, -128, INK, 3) +
      line(0, -84, -34, -140, INK, 3) +
      group(
        times(15, () => {
          const a = r() * Math.PI * 2;
          const d = Math.sqrt(r()) * 62;
          return circle(Math.cos(a) * d, -168 + Math.sin(a) * d * 0.9, 24 + r() * 20, fill);
        }),
        { opacity: 0.72 },
      ),
    0,
    size,
  );
};

/** Ground cut through: a heavy line over hatched earth. */
const earth = (y: number, height = 800) =>
  rect(0, y, 1200, height - y, GROUND) +
  rect(0, y, 1200, height - y, 'url(#earth)', { opacity: 0.55 }) +
  rect(0, y, 1200, 7, INK);

const caption = (s: string, y = 768) =>
  rect(36, y - 30, s.length * 11.6 + 28, 44, GROUND) +
  words(50, y, s, 20, GREY, { 'font-weight': 500 });

const window = (x: number, y: number, w: number, h: number, lit = false, bars = 1) =>
  rect(x - 4, y - 4, w + 8, h + 8, LIME) +
  rect(x, y, w, h, lit ? WARM : GLASS) +
  times(bars, (i) =>
    line(x + ((i + 1) * w) / (bars + 1), y, x + ((i + 1) * w) / (bars + 1), y + h, INK, 3),
  );

const arch = (x: number, y: number, w: number, h: number, fill: string) =>
  path(`M${x} ${y + h}V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2}V${y + h}Z`, fill);

/** The library in section: reading rooms stacked under a lantern, the stair through the middle. */
const section = draw(
  [
    tree(96, 640, 1.15, 3, '#A9AD98'),
    tree(1110, 640, 1.3, 9, '#A9AD98'),
    // Inside.
    path('M232 640V288L600 120L968 288V640Z', PAPER),
    rect(540, 78, 120, 92, PAPER),
    // The daylight falling from the lantern.
    path('M556 150L470 640H730L644 150Z', WARM, { opacity: 0.38 }),
    // Cut walls, floors and roof.
    rect(210, 280, 24, 366, 'url(#cut)', { stroke: INK, 'stroke-width': 3 }),
    rect(966, 280, 24, 366, 'url(#cut)', { stroke: INK, 'stroke-width': 3 }),
    ...[400, 520].map((y) => rect(234, y, 236, 13, INK) + rect(730, y, 236, 13, INK)),
    rect(234, 290, 236, 10, INK) + rect(730, 290, 236, 10, INK),
    path('M196 296L600 108L1004 296L992 314L600 132L208 314Z', INK),
    path('M540 136V76H660V136', 'none', { stroke: INK, 'stroke-width': 8 }),
    path('M526 80L600 52L674 80Z', INK),
    ...[560, 600, 640].map((x) => line(x, 82, x, 116, INK, 2)),
    // The stair.
    path('M478 640L524 606H556L602 572H634L680 538H722', 'none', {
      stroke: RED,
      'stroke-width': 7,
      'stroke-linejoin': 'round',
    }),
    path('M722 520L676 486H644L598 452H566L520 420H478', 'none', {
      stroke: RED,
      'stroke-width': 7,
      'stroke-linejoin': 'round',
    }),
    // Shelves, tables and readers.
    ...[306, 426, 546].map((y, f) =>
      times(4, (i) => {
        const x = 248 + i * 30;
        return (
          rect(x, y + 20, 24, 72, 'none', { stroke: INK, 'stroke-width': 2 }) +
          times(3, (j) =>
            rect(
              x + 3,
              y + 25 + j * 23,
              18,
              15,
              ['#B8684A', '#8C9378', '#55554F', '#C9A24F'][(i + j + f) % 4]!,
            ),
          )
        );
      }),
    ),
    ...[386, 506, 640].map(
      (y) =>
        line(810, y - 30, 924, y - 30, INK, 4) +
        line(822, y - 30, 822, y, INK, 3) +
        line(912, y - 30, 912, y, INK, 3) +
        person(790, y, 0.95) +
        person(868, y - 2, 0.82, GREY),
    ),
    person(420, 400, 0.92),
    person(404, 640, 1),
    person(590, 568, 0.95, RED),
    person(150, 640, 1.05),
    person(1128, 640, 1.05, GREY),
    ...[316, 440, 560].map((y) => rect(962, y, 32, 60, SKY, { stroke: INK, 'stroke-width': 2 })),
    earth(640),
    rect(210, 640, 780, 26, INK),
    // What a section carries: its levels and its mark.
    ...[
      [300, '+9.6'],
      [406, '+6.2'],
      [526, '+3.1'],
      [640, '0.0'],
    ].map(
      ([y, s]) =>
        line(1020, y as number, 1068, y as number, INK, 1.5) +
        words(1030, (y as number) - 8, s as string, 17, GREY),
    ),
    circle(1120, 84, 27, 'none', { stroke: INK, 'stroke-width': 2.5 }),
    path('M1120 57A27 27 0 0 1 1120 111Z', INK),
    caption('014 · Section A–A · 1:200'),
  ].join(''),
);

const library = draw(
  [
    circle(950, 170, 62, '#F2E3BF'),
    rect(0, 400, 220, 250, '#C9C7BC') + rect(980, 430, 220, 220, '#C9C7BC'),
    times(
      4,
      (i) => rect(26 + i * 48, 440, 26, 44, '#AEB0A6') + rect(26 + i * 48, 520, 26, 44, '#AEB0A6'),
    ),
    times(
      4,
      (i) =>
        rect(1004 + i * 48, 470, 26, 44, '#AEB0A6') + rect(1004 + i * 48, 550, 26, 44, '#AEB0A6'),
    ),
    path('M190 300L600 130L1010 300V650H190Z', 'url(#red)'),
    path('M168 306L600 124L1032 306L1022 326L600 148L178 326Z', INK),
    rect(540, 84, 120, 66, GLASS) + rect(528, 72, 144, 14, INK),
    ...[0, 1, 2, 3].map((i) => line(560 + i * 27, 86, 560 + i * 27, 146, LIME, 2)),
    // The reading room's great window.
    arch(462, 220, 276, 224, LIME) + arch(474, 232, 252, 212, WARM),
    ...[0, 1, 2].map((i) =>
      line(537 + i * 63, 238 + (i === 1 ? 0 : 24), 537 + i * 63, 444, INK, 3),
    ),
    line(474, 352, 726, 352, INK, 3),
    person(520, 444, 0.8),
    person(662, 444, 0.8, GREY),
    ...[0, 1].map(
      (i) =>
        window(246 + i * 104, 350, 70, 94, i === 1, 1) +
        window(780 + i * 104, 350, 70, 94, i === 0, 1),
    ),
    rect(190, 470, 820, 12, LIME),
    // The arcade at the street.
    times(7, (i) => arch(218 + i * 112, 506, 92, 144, i === 3 ? WARM : '#2C3535')),
    words(600, 465, 'PECKHAM LIBRARY', 17, LIME, {
      'text-anchor': 'middle',
      'font-weight': 700,
      'letter-spacing': '6',
    }),
    tree(104, 652, 1.5, 13),
    tree(1110, 652, 1.36, 17),
    person(600, 652, 1.15, RED),
    person(394, 656, 1.2),
    person(428, 656, 0.85),
    person(884, 656, 1.2),
    rect(0, 650, 1200, 150, '#BDBBB0') + rect(0, 650, 1200, 7, INK),
    times(12, (i) => line(i * 110, 657, i * 130 - 120, 800, '#A7A598', 2)),
  ].join(''),
  SKY,
);

const libraryPlan = draw(
  [
    rect(190, 130, 820, 540, PAPER, { stroke: INK, 'stroke-width': 20 }),
    rect(470, 250, 260, 300, WARM, { opacity: 0.6 }),
    rect(470, 250, 260, 300, 'none', {
      stroke: INK,
      'stroke-width': 6,
      'stroke-dasharray': '14 10',
    }),
    times(8, (i) => line(512, 280 + i * 30, 590, 280 + i * 30, RED, 4)),
    line(512, 280, 512, 490, RED, 4) +
      line(590, 280, 590, 490, RED, 4) +
      path('M551 500V300M538 318L551 298L564 318', 'none', { stroke: RED, 'stroke-width': 3 }),
    times(7, (i) =>
      rect(228, 176 + i * 66, 176, 22, '#C9A24F', { stroke: INK, 'stroke-width': 2 }),
    ),
    times(
      3,
      (i) =>
        rect(790, 190 + i * 150, 150, 62, '#FFFFFF', { stroke: INK, 'stroke-width': 3 }) +
        times(
          3,
          (j) =>
            circle(816 + j * 48, 176 + i * 150, 11, GREY) +
            circle(816 + j * 48, 266 + i * 150, 11, GREY),
        ),
    ),
    rect(180, 372, 20, 66, PAPER) +
      path('M190 372A66 66 0 0 1 256 438', 'none', { stroke: INK, 'stroke-width': 2 }) +
      line(190, 438, 256, 438, INK, 3),
    times(
      7,
      (i) =>
        rect(232 + i * 112, 120, 70, 20, SKY, { stroke: INK, 'stroke-width': 2 }) +
        rect(232 + i * 112, 660, 70, 20, SKY, { stroke: INK, 'stroke-width': 2 }),
    ),
    words(316, 156 + 498, 'Lending', 22, INK, { 'text-anchor': 'middle' }),
    words(864, 642, 'Reading', 22, INK, { 'text-anchor': 'middle' }),
    words(652, 404, 'Lantern', 20, INK, { 'text-anchor': 'middle' }),
    line(1070, 210, 1070, 120, INK, 4) +
      path('M1054 146L1070 112L1086 146Z', INK) +
      words(1070, 244, 'N', 24, INK, { 'text-anchor': 'middle', 'font-weight': 700 }),
    caption('014 · Ground floor plan · 1:200'),
  ].join(''),
);

const market = draw(
  [
    circle(230, 190, 84, '#F0B95C'),
    path('M0 470C180 430 300 450 480 440S900 420 1200 452V660H0Z', '#C9BB9C'),
    // The hall behind, then its timber umbrellas.
    rect(70, 440, 1060, 210, '#E7D9BC'),
    times(13, (i) => rect(92 + i * 80, 462, 52, 120, i % 3 === 1 ? '#8A5A33' : '#A06F42')),
    ...[0, 1, 2, 3].map((i) => {
      const x = 180 + i * 280;
      return (
        path(
          `M${x} 650V420L${x - 150} 274M${x} 420L${x + 150} 274M${x} 420L${x - 74} 274M${x} 420L${x + 74} 274M${x} 420V274`,
          'none',
          { stroke: TIMBER, 'stroke-width': 13, 'stroke-linejoin': 'round' },
        ) +
        path(`M${x - 156} 276H${x + 156}L${x + 128} 236H${x - 128}Z`, TIMBER) +
        path(`M${x - 156} 276H${x + 156}V264H${x - 156}Z`, '#8E5F31') +
        times(9, (j) => line(x - 120 + j * 30, 238, x - 138 + j * 34.5, 264, '#8E5F31', 2.5))
      );
    }),
    // The stalls.
    ...[0, 1, 2, 3, 4].map((i) => {
      const x = 60 + i * 228;
      const c = [RED, '#3F6B66', '#D9A032', '#6B4A78', '#3F6B66'][i]!;
      return (
        path(`M${x} 540H${x + 160}L${x + 176} 572H${x - 16}Z`, c) +
        rect(x + 6, 572, 5, 78, INK) +
        rect(x + 149, 572, 5, 78, INK) +
        rect(x, 612, 160, 38, '#7B5230') +
        times(7, (j) =>
          circle(
            x + 16 + j * 21,
            607,
            10,
            ['#D9762B', '#9DB04A', '#C43A22', '#E8C04E'][(j + i) % 4]!,
          ),
        )
      );
    }),
    person(246, 655, 1.2),
    person(490, 655, 1.15, '#3A2A55'),
    person(520, 655, 0.8, RED),
    person(724, 655, 1.2),
    person(946, 655, 1.18, '#2F4F4B'),
    person(1160, 655, 1.15),
    rect(0, 650, 1200, 150, '#C79B6B') + rect(0, 650, 1200, 6, INK),
    times(60, (i) => ellipse((i * 137) % 1200, 680 + ((i * 53) % 110), 16, 2.4, '#A97D50')),
  ].join(''),
  '#F3E3BE',
);

const marketDetail = draw(
  [
    path('M600 800V470', 'none', { stroke: TIMBER, 'stroke-width': 86 }),
    ...[-1, 1].map(
      (s) =>
        path(`M600 480L${600 + s * 470} 120`, 'none', { stroke: TIMBER, 'stroke-width': 62 }) +
        path(`M600 470L${600 + s * 210} 110`, 'none', { stroke: '#AE7A43', 'stroke-width': 54 }),
    ),
    path('M600 480V110', 'none', { stroke: '#CF9B60', 'stroke-width': 54 }),
    times(5, (i) => line(570 + i * 15, 560, 570 + i * 15, 800, '#96642F', 2.5)),
    rect(60, 84, 1080, 40, '#AE7A43') +
      rect(60, 60, 1080, 26, TIMBER) +
      rect(60, 46, 1080, 14, INK),
    path('M510 440L600 388L690 440L674 548H526Z', '#3A3F3F'),
    ...[
      [548, 452],
      [600, 424],
      [652, 452],
      [556, 520],
      [600, 520],
      [644, 520],
    ].map(([x, y]) => circle(x!, y!, 11, '#8D9494', { stroke: INK, 'stroke-width': 3 })),
    line(700, 470, 860, 470, RED, 3) +
      circle(700, 470, 6, RED) +
      words(874, 464, 'One steel node,', 22, INK) +
      words(874, 492, 'bolts you can reach', 22, INK),
    line(1000, 84, 1000, 250, RED, 3) +
      circle(1000, 84, 6, RED) +
      words(930, 280, 'Shade, then air,', 22, INK) +
      words(930, 308, 'then the roof', 22, INK),
    caption('013 · Column head · 1:10'),
  ].join(''),
);

const housing = (() => {
  const blocks: [number, number, number, string][] = [
    [90, 250, 220, 'url(#red)'],
    [310, 190, 200, 'url(#pale)'],
    [510, 280, 210, 'url(#red)'],
    [720, 160, 190, 'url(#red)'],
    [910, 240, 210, 'url(#pale)'],
  ];
  const street = blocks
    .map(([x, y, w, fill], b) => {
      const floors = Math.floor((560 - y - 30) / 78);
      return (
        path(`M${x} 560V${y}L${x + w / 2} ${y - 62}L${x + w} ${y}V560Z`, fill) +
        path(`M${x - 6} ${y + 2}L${x + w / 2} ${y - 72}L${x + w + 6} ${y + 2}`, 'none', {
          stroke: INK,
          'stroke-width': 9,
        }) +
        times(floors, (f) =>
          times(3, (i) => {
            const wx = x + 24 + (i * (w - 48 - 40)) / 2;
            const wy = 560 - 82 - f * 78;
            const lit = (b * 5 + f * 3 + i * 2) % 4 === 0;
            return f === 0 && i === 1
              ? rect(wx, wy + 4, 40, 78, INK)
              : rect(wx, wy, 40, 54, lit ? WARM : GLASS, { stroke: LIME, 'stroke-width': 4 }) +
                  (i === 1
                    ? rect(wx - 8, wy + 40, 56, 22, 'none', { stroke: INK, 'stroke-width': 3 }) +
                      line(wx + 10, wy + 40, wx + 10, wy + 62, INK, 2) +
                      line(wx + 30, wy + 40, wx + 30, wy + 62, INK, 2)
                    : '');
          }),
        )
      );
    })
    .join('');
  return draw(
    [
      street,
      rect(0, 556, 1200, 40, '#8D8A7E') + rect(0, 556, 1200, 6, INK),
      rect(0, 596, 1200, 204, '#7F9092'),
      group(street, { transform: 'translate(0 1192) scale(1 -1)', opacity: 0.2 }),
      times(26, (i) =>
        rect((i * 173) % 1180, 618 + ((i * 47) % 170), 60 + ((i * 31) % 80), 3, '#C3CDCC', {
          opacity: 0.6,
        }),
      ),
      at(
        430,
        660,
        path('M-170 -24H150C164 -24 176 -12 180 4C160 26 -150 26 -176 10Z', INK) +
          rect(-120, -62, 190, 40, RED) +
          times(4, (i) => circle(-96 + i * 46, -42, 10, WARM)) +
          rect(-132, -68, 216, 8, INK),
      ),
      tree(48, 560, 1.15, 23),
      tree(1152, 560, 1.1, 29),
      person(330, 560, 0.9),
      person(692, 560, 0.9, GREY),
      person(716, 560, 0.66, RED),
    ].join(''),
    SKY,
  );
})();

const housingDetail = draw(
  [
    rect(0, 0, 1200, 800, 'url(#big)'),
    rect(380, 110, 440, 590, LIME) + rect(404, 134, 392, 542, GLASS),
    path('M404 134H796V330L404 560Z', '#56676A', { opacity: 0.7 }),
    line(600, 134, 600, 676, INK, 12) + line(404, 380, 600, 380, INK, 9),
    rect(380, 690, 440, 22, LIME) + rect(360, 712, 480, 24, '#BDB9AC'),
    times(9, (i) =>
      rect(364 + i * 54, 62, 42, 76, BRICK, {
        stroke: '#D9A48C',
        'stroke-width': 3,
        transform: `rotate(${(i - 4) * 2.2} ${385 + i * 54} 400)`,
      }),
    ),
    at(
      700,
      690,
      path('M-44 0L-36 -56H36L44 0Z', RED) +
        group(
          times(9, (i) =>
            path(
              `M0 -52C${-60 + i * 15} -90 ${-70 + i * 17} -130 ${-56 + i * 14} -170C${-36 + i * 12} -130 ${-20 + i * 8} -90 0 -52Z`,
              LEAF,
            ),
          ),
        ),
    ),
    words(90, 760, 'Bricks laid on edge over every opening, by hand', 23, '#FFFFFF', {
      'font-weight': 600,
    }),
  ].join(''),
  BRICK,
);
housingDetail.svg = housingDetail.svg.replace(
  '</defs>',
  `<pattern id="big" width="120" height="68" patternUnits="userSpaceOnUse">${rect(0, 0, 120, 68, '#CF9E85')}${rect(3, 3, 114, 28, BRICK)}${rect(-57, 37, 114, 28, '#AD5D40')}${rect(63, 37, 114, 28, '#C0714F')}</pattern></defs>`,
);

const school = draw(
  [
    times(
      5,
      (i) =>
        path(`M${130 + i * 188} 330L${318 + i * 188} 224V330Z`, INK) +
        path(`M${300 + i * 188} 246L${312 + i * 188} 238V322H${300 + i * 188}Z`, WARM) +
        path(`M${146 + i * 188} 330L${292 + i * 188} 248V330Z`, '#B9B6A9'),
    ),
    rect(130, 326, 940, 324, 'url(#pale)'),
    rect(130, 322, 940, 12, INK),
    times(
      5,
      (i) =>
        rect(160 + i * 188, 372, 128, 120, LIME) +
        rect(168 + i * 188, 380, 112, 104, i % 2 ? WARM : GLASS) +
        line(224 + i * 188, 380, 224 + i * 188, 484, INK, 3) +
        line(168 + i * 188, 432, 280 + i * 188, 432, INK, 3),
    ),
    // The covered way the children queue under.
    rect(100, 524, 1000, 16, TIMBER) + rect(100, 540, 1000, 6, INK),
    times(11, (i) => rect(108 + i * 97, 546, 10, 104, TIMBER)),
    rect(130, 546, 940, 104, '#5B5347', { opacity: 0.35 }),
    rect(548, 558, 104, 92, RED) + line(600, 558, 600, 650, INK, 3),
    words(600, 512, 'ST CLEMENT’S', 18, INK, {
      'text-anchor': 'middle',
      'font-weight': 700,
      'letter-spacing': '5',
    }),
    tree(66, 654, 1.5, 31),
    tree(1142, 654, 1.65, 37),
    ...[210, 244, 282, 316, 350, 760, 800, 836, 930].map((x, i) =>
      person(x, 656, 0.68 + (i % 3) * 0.06, [INK, RED, '#3F6B66', '#D9A032'][i % 4]),
    ),
    person(388, 656, 1.08),
    person(880, 656, 1.1, GREY),
    rect(0, 650, 1200, 150, '#C6C3B6') + rect(0, 650, 1200, 6, INK),
    group(
      rect(240, 700, 70, 44, 'none') +
        rect(310, 700, 70, 44, 'none') +
        rect(380, 678, 70, 44, 'none') +
        rect(380, 722, 70, 44, 'none') +
        rect(450, 700, 70, 44, 'none'),
      { stroke: '#FFFFFF', 'stroke-width': 5 },
    ),
  ].join(''),
  SKY,
);

const schoolWall = draw(
  [
    rect(120, 120, 130, 560, 'url(#pale)', { stroke: INK, 'stroke-width': 4 }),
    rect(250, 120, 46, 560, '#FFFFFF', { stroke: INK, 'stroke-width': 3 }),
    rect(296, 120, 110, 560, '#D9C79A', { stroke: INK, 'stroke-width': 3 }),
    times(14, (i) =>
      path(
        `M298 ${140 + i * 39}C330 ${120 + i * 39} 372 ${164 + i * 39} 404 ${140 + i * 39}`,
        'none',
        { stroke: '#A58C4E', 'stroke-width': 3 },
      ),
    ),
    rect(406, 120, 120, 560, TIMBER, { stroke: INK, 'stroke-width': 4, opacity: 0.85 }),
    times(6, (i) => line(420 + i * 18, 122, 420 + i * 18, 678, '#8E5F31', 2)),
    rect(526, 120, 20, 560, LIME, { stroke: INK, 'stroke-width': 3 }),
    ...(
      [
        [184, 190, 'Brick in lime mortar', 'Comes apart without breaking'],
        [272, 300, 'A gap for air', 'Dries what the rain leaves'],
        [350, 410, 'Hemp insulation', 'Warm, and nothing glued'],
        [466, 520, 'Timber frame', 'Bolted, numbered, reusable'],
        [536, 630, 'Lime plaster', 'The one we got wrong'],
      ] as const
    ).map(
      ([x, y, a, b], i) =>
        circle(x, y, 9, RED) +
        line(x, y, 640, y, RED, 2.5) +
        words(660, y - 2, a, 27, INK, { 'font-weight': 700 }) +
        words(660, y + 30, b, 22, i === 4 ? RED : GREY),
    ),
    caption('011 · External wall · 1:5', 752),
  ].join(''),
);

const studio = drawing(
  1680,
  720,
  [
    rect(0, 0, 1680, 720, '#D9D8D0'),
    times(
      4,
      (i) =>
        rect(110 + i * 390, 60, 300, 330, LIME) +
        rect(122 + i * 390, 72, 276, 306, SKY) +
        path(
          `M${122 + i * 390} 378V${270 + (i % 2) * 20}L${200 + i * 390} ${236 + i * 6}L${290 + i * 390} ${280 - i * 8}L${398 + i * 390} ${250 + i * 5}V378Z`,
          '#B7BDB8',
        ) +
        line(260 + i * 390, 72, 260 + i * 390, 378, INK, 5) +
        line(122 + i * 390, 200, 398 + i * 390, 200, INK, 4),
    ),
    rect(0, 610, 1680, 110, '#B79B74') + rect(0, 606, 1680, 8, INK),
    // The long table, its models and the people round it.
    ...[
      [250, INK],
      [520, RED],
      [860, '#3F4F4B'],
      [1240, GREY],
      [1480, INK],
    ].map(([x, c], i) => at(x as number, 620, person(0, 0, 3.1, c as string), 0, i % 2 ? 0.94 : 1)),
    rect(130, 486, 1420, 22, TIMBER) + rect(130, 506, 1420, 6, INK),
    ...[200, 820, 1470].map((x) =>
      path(`M${x} 512L${x - 34} 690M${x} 512L${x + 34} 690`, 'none', {
        stroke: INK,
        'stroke-width': 9,
      }),
    ),
    at(
      660,
      486,
      path('M-90 0V-84L0 -128L90 -84V0Z', PAPER) +
        path('M-98 -82L0 -132L98 -82', 'none', { stroke: INK, 'stroke-width': 6 }) +
        times(4, (i) => rect(-74 + i * 40, -60, 26, 60, '#CFCDC2')),
    ),
    at(
      1060,
      486,
      times(5, (i) =>
        rect(-96 + i * 40, -40 - ((i * 37) % 60), 34, 40 + ((i * 37) % 60), i === 2 ? RED : PAPER, {
          stroke: INK,
          'stroke-width': 3,
        }),
      ),
    ),
    at(
      390,
      486,
      rect(-70, -12, 140, 12, '#FFFFFF') +
        rect(-60, -20, 126, 8, '#EDEDE8') +
        rect(-30, -34, 12, 14, RED),
    ),
    at(
      1360,
      486,
      rect(-46, -74, 92, 74, 'url(#red)') +
        rect(-46, -74, 92, 74, 'none', { stroke: INK, 'stroke-width': 3 }),
    ),
    ...[420, 840, 1260].map(
      (x) =>
        line(x, 0, x, 116, INK, 3) +
        path(`M${x - 46} 150L${x - 20} 114H${x + 20}L${x + 46} 150Z`, INK) +
        ellipse(x, 151, 46, 7, WARM),
    ),
  ].join(''),
  DEFS,
);

const limePit = draw(
  [
    rect(0, 540, 1200, 260, '#CFC8B6'),
    rect(0, 540, 1200, 6, INK),
    times(5, (r) =>
      times(9 - r, (i) =>
        rect(
          620 + i * 58 + r * 29,
          510 - r * 30,
          54,
          27,
          ['#B8684A', '#A95B3F', '#C47A5B'][(i + r) % 3]!,
          { stroke: '#7D3F29', 'stroke-width': 2 },
        ),
      ),
    ),
    at(
      300,
      560,
      path('M-170 -130H170L140 20H-140Z', '#6C7471') +
        ellipse(0, -130, 170, 40, '#F6F4EC') +
        ellipse(0, -130, 170, 40, 'none', { stroke: INK, 'stroke-width': 6 }) +
        path('M-90 -136C-40 -160 40 -112 100 -138', 'none', {
          stroke: '#D5D1C2',
          'stroke-width': 9,
        }),
    ),
    line(360, 420, 520, 170, TIMBER, 16, { 'stroke-linecap': 'round' }),
    at(
      900,
      610,
      path('M-120 20L30 -14L60 4L-96 46Z', '#A9AFAC', { stroke: INK, 'stroke-width': 4 }) +
        line(44, -4, 110, -34, INK, 9) +
        rect(104, -52, 90, 24, TIMBER, { rx: 12, transform: 'rotate(-20 110 -40)' }),
    ),
    ellipse(540, 620, 130, 26, '#F6F4EC'),
  ].join(''),
  '#E9E4D4',
);

export const ARCHITECT_PICTURES = {
  section: section,
  'peckham-library': library,
  'peckham-plan': libraryPlan,
  'yaba-market-hall': market,
  'yaba-column': marketDetail,
  'granary-wharf': housing,
  'granary-window': housingDetail,
  'st-clements': school,
  'st-clements-wall': schoolWall,
  studio: studio,
  lime: limePit,
} satisfies Record<string, Drawing>;
