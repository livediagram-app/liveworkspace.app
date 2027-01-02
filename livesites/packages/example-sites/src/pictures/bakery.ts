// Harbour & Hearth's pictures: the bread it bakes, its shop, its oven and where it is, drawn in its own colours.
import {
  at,
  circle,
  drawing,
  ellipse,
  glow,
  gradient,
  group,
  line,
  path,
  rect,
  scatter,
  times,
  words,
  type Drawing,
} from '../svg';

const CREAM = '#FBF7F0';
const PAPER = '#F0E4D1';
const INK = '#2B1D14';
const OLIVE = '#5B6236';
const CLAY = '#B04E26';
const FLOUR = '#FFF6E4';

const DEFS = [
  glow('crust', '#E0A662', '#8C4B1F', { cx: 0.42, cy: 0.34, r: 0.72 }),
  glow('dark', '#B97A42', '#5E3115', { cx: 0.42, cy: 0.3, r: 0.75 }),
  glow('bun', '#EDBE7C', '#A9622A', { cx: 0.42, cy: 0.32, r: 0.75 }),
  gradient('wood', '#C99A68', '#AD7C4C'),
  gradient('cloth', '#F7EFE1', '#E9DBC3'),
].join('');

const shadow = (rx: number, ry: number, y: number) => ellipse(8, y, rx, ry, INK, { opacity: 0.16 });

/** Flour and seeds scattered over an ellipse. */
function dust(
  seed: number,
  n: number,
  rx: number,
  ry: number,
  fill: string,
  size: number,
  opacity = 0.8,
) {
  const r = scatter(seed);
  return group(
    times(n, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      return circle(Math.cos(a) * d * rx, Math.sin(a) * d * ry, size * (0.5 + r()), fill);
    }),
    { opacity },
  );
}

/** A round sourdough: the basket's rings in flour, and one long score with its ear. */
const boule = (seed: number, fill = 'url(#crust)') =>
  [
    shadow(176, 40, 108),
    path(
      'M-170 6C-172 -74 -96 -128 2 -128C102 -128 172 -72 170 8C168 84 96 124 0 124C-98 124 -168 82 -170 6Z',
      fill,
    ),
    group([150, 122, 94, 66].map((r) => ellipse(0, -6, r, r * 0.74, 'none')).join(''), {
      stroke: FLOUR,
      'stroke-width': 7,
      opacity: 0.34,
      'stroke-dasharray': '46 9',
    }),
    path(
      'M-118 34C-74 -62 30 -98 122 -54C52 -58 -30 -24 -84 54C-96 58 -112 48 -118 34Z',
      '#F6DDB2',
    ),
    path('M-118 34C-74 -62 30 -98 122 -54C40 -84 -58 -44 -100 30Z', '#7A3F19', { opacity: 0.75 }),
    group(
      times(7, (i) => line(-76 + i * 26, 20 - i * 12, -64 + i * 28, 30 - i * 14, '#D9AE72', 4)),
      { opacity: 0.8, 'stroke-linecap': 'round' },
    ),
    dust(seed, 46, 150, 104, FLOUR, 2.6, 0.75),
  ].join('');

/** A long loaf, slashed across. */
const batard = (seed: number) =>
  [
    shadow(200, 30, 78),
    path(
      'M-204 4C-200 -56 -120 -84 0 -84C122 -84 202 -54 204 4C202 58 120 84 0 84C-122 84 -202 58 -204 4Z',
      'url(#dark)',
    ),
    times(5, (i) =>
      at(
        -132 + i * 66,
        -4,
        path('M-20 50C-26 8 -6 -38 30 -56C20 -18 12 24 -2 54Z', '#F0D2A0') +
          path('M-20 50C-26 8 -6 -38 30 -56C6 -28 -8 8 -12 52Z', '#6B3716', { opacity: 0.7 }),
      ),
    ),
    dust(seed, 40, 180, 64, FLOUR, 2.6, 0.7),
  ].join('');

/** A cardamom knot: one rope of dough wound over itself, its filling showing, pearl sugar on top. */
const knot = (seed: number) => {
  const strand = (d: string) =>
    path(d, 'none', { stroke: '#8E4E20', 'stroke-width': 46, 'stroke-linecap': 'round' }) +
    path(d, 'none', { stroke: 'url(#bun)', 'stroke-width': 40, 'stroke-linecap': 'round' }) +
    path(d, 'none', {
      stroke: '#7A431C',
      'stroke-width': 4,
      'stroke-dasharray': '30 7',
      opacity: 0.75,
    }) +
    path(d, 'none', {
      stroke: '#FFE7BE',
      'stroke-width': 4,
      opacity: 0.5,
      transform: 'translate(-5 -11)',
      'stroke-linecap': 'round',
    });
  return [
    shadow(116, 30, 76),
    ellipse(0, 6, 104, 80, '#A9622A'),
    strand('M-82 22C-76 76 62 86 84 22'),
    strand('M-86 6C-70 -76 50 -84 84 -4'),
    strand('M-60 44C-50 -8 20 -60 66 -48'),
    strand('M-58 -38C-10 -44 48 6 54 50'),
    strand('M-26 8C-20 -26 26 -24 24 4'),
    dust(seed, 34, 78, 56, '#FFFDF6', 3.6, 0.95),
  ].join('');
};

/** A pain au chocolat: laminated layers over two sticks of chocolate. */
const pain = () =>
  [
    shadow(150, 24, 70),
    path(
      'M-146 -34C-120 -66 118 -68 146 -34C158 -6 158 30 144 52C112 74 -114 74 -144 52C-158 28 -158 -8 -146 -34Z',
      'url(#crust)',
    ),
    group(
      times(7, (i) =>
        path(
          `M${-138 + i * 3} ${-26 + i * 12}C-60 ${-46 + i * 13} 60 ${-46 + i * 13} ${138 - i * 3} ${-26 + i * 12}`,
          'none',
        ),
      ),
      { stroke: '#7A3F19', 'stroke-width': 3.5, opacity: 0.5 },
    ),
    group(
      times(4, (i) =>
        path(
          `M-104 ${-38 + i * 19}C-40 ${-54 + i * 19} 30 ${-54 + i * 19} 92 ${-42 + i * 19}`,
          'none',
        ),
      ),
      { stroke: '#FFDFA9', 'stroke-width': 5, opacity: 0.55, 'stroke-linecap': 'round' },
    ),
    [-1, 1]
      .map((s) => ellipse(s * 147, -6, 9, 13, '#3A1C10') + ellipse(s * 147, 27, 9, 13, '#3A1C10'))
      .join(''),
  ].join('');

/** A seeded tin loaf from its side, sliced open at one end. */
const rye = (seed: number) => {
  const r = scatter(seed);
  return [
    shadow(210, 28, 104),
    path(
      'M-196 -30C-204 -92 -120 -104 0 -104C120 -104 204 -92 196 -30L184 84C182 98 170 104 156 104H-156C-170 104 -182 98 -184 84Z',
      'url(#dark)',
    ),
    path(
      'M-196 -30C-204 -92 -120 -104 0 -104C120 -104 204 -92 196 -30C120 -46 -120 -46 -196 -30Z',
      '#8A5127',
    ),
    group(
      times(120, () => {
        const x = -182 + r() * 364;
        const y = -94 + r() * 58 + Math.abs(x) * 0.05;
        const c = ['#EFD9A8', '#D8B878', '#3F2413', '#F6E7C6'][Math.floor(r() * 4)]!;
        return ellipse(x, y, 7, 3.4, c, {
          transform: `rotate(${Math.round(r() * 180)} ${Math.round(x)} ${Math.round(y)})`,
        });
      }),
    ),
    line(-60, -46, -58, 98, '#3F2413', 2, { opacity: 0.35 }),
    line(70, -46, 66, 98, '#3F2413', 2, { opacity: 0.35 }),
  ].join('');
};

/** One ear of wheat on its stalk. */
const wheat = (tint = '#C79A4B') =>
  line(0, 20, 0, 210, tint, 5, { 'stroke-linecap': 'round' }) +
  times(7, (i) =>
    [-1, 1].map((s) => at(s * 11, 14 + i * 21, ellipse(0, 0, 8.5, 16, tint), s * 26)).join(''),
  ) +
  ellipse(0, -8, 8, 17, tint) +
  times(5, (i) => line(0, -12, (i - 2) * 16, -62, tint, 2));

const board = (x: number, y: number, w: number, h: number) =>
  rect(x + 10, y + 18, w, h, INK, { rx: 34, opacity: 0.14 }) +
  rect(x, y, w, h, 'url(#wood)', { rx: 34 }) +
  group(
    times(6, (i) =>
      path(
        `M${x + 30} ${y + 34 + (i * (h - 60)) / 5}C${x + w * 0.3} ${y + 20 + (i * (h - 60)) / 5} ${x + w * 0.6} ${y + 52 + (i * (h - 60)) / 5} ${x + w - 30} ${y + 30 + (i * (h - 60)) / 5}`,
        'none',
      ),
    ),
    { stroke: '#8D6038', 'stroke-width': 3, opacity: 0.35 },
  );

const pill = (x: number, y: number, s: string) =>
  rect(x, y, s.length * 15 + 44, 60, OLIVE, { rx: 30 }) +
  words(x + 24, y + 39, s, 26, '#F6EFE4', { 'font-weight': 600 });

const scene = (body: string, ground = CREAM) =>
  drawing(1200, 800, rect(0, 0, 1200, 800, ground) + body, DEFS);

export const BAKERY_PICTURES = {
  loaves: scene(
    [
      path('M0 560C240 510 420 600 700 560C900 530 1060 560 1200 530V800H0Z', 'url(#cloth)'),
      group(
        times(9, (i) => line(70 + i * 140, 560, 20 + i * 145, 800, '#C9B18D', 3)),
        { opacity: 0.5 },
      ),
      board(170, 330, 860, 320),
      at(140, 250, wheat(), -24),
      at(200, 232, wheat('#B98A3E'), -12),
      at(690, 250, knot(3), 8, 1.06),
      at(420, 400, boule(5), -6, 1.12),
      at(790, 490, batard(8), -7, 1.02),
      at(1010, 690, knot(6), -12, 0.8),
      pill(48, 48, 'Ready 7am'),
    ].join(''),
  ),
  'country-sourdough': scene(
    [board(180, 250, 840, 400), at(600, 410, boule(11), -4, 1.9)].join(''),
    PAPER,
  ),
  'seeded-rye': scene(
    [
      rect(0, 560, 1200, 240, '#DCC9A8'),
      board(150, 500, 900, 170),
      at(600, 430, rye(21), 0, 1.9),
    ].join(''),
    '#E8E6D3',
  ),
  'cardamom-knot': scene(
    [
      ellipse(606, 470, 400, 230, INK, { opacity: 0.12 }),
      ellipse(600, 446, 396, 226, '#FFFDF8'),
      ellipse(600, 440, 318, 176, '#F3EADB'),
      at(480, 410, knot(31), -8, 1.55),
      at(740, 450, knot(37), 22, 1.45),
      at(1080, 180, wheat('#A7AE7C'), 30),
    ].join(''),
    '#DDE0C6',
  ),
  'pain-au-chocolat': scene(
    [
      rect(130, 190, 940, 470, '#8E8B84', { rx: 30 }),
      rect(150, 206, 900, 430, '#B9B5AC', { rx: 22 }),
      at(390, 330, pain(), -4, 1.18),
      at(800, 320, pain(), 5, 1.18),
      at(410, 520, pain(), 4, 1.18),
      at(810, 520, pain(), -3, 1.18),
    ].join(''),
    PAPER,
  ),
  shopfront: drawing(
    1680,
    720,
    [
      rect(0, 0, 1680, 720, '#DCE3DC'),
      // The terrace either side.
      rect(0, 90, 470, 540, '#C7A488'),
      rect(1210, 60, 470, 570, '#D8C3A2'),
      ...[70, 270, 1290, 1490].map(
        (x) =>
          rect(x, 150, 120, 170, '#F6EFE4', { rx: 4 }) +
          rect(x + 10, 160, 100, 150, '#5F7476') +
          line(x + 60, 160, x + 60, 310, '#F6EFE4', 7) +
          line(x + 10, 235, x + 110, 235, '#F6EFE4', 7),
      ),
      rect(60, 400, 340, 230, '#8C6A55'),
      rect(80, 420, 200, 180, '#50605F'),
      rect(300, 420, 80, 210, '#3E4A48'),
      rect(1270, 400, 350, 230, '#A98B62'),
      rect(1290, 420, 90, 210, '#4C4133'),
      rect(1400, 420, 200, 180, '#6C7B76'),
      // The bakery.
      rect(470, 40, 740, 590, '#EADCC4'),
      ...[560, 780, 1000].map(
        (x) =>
          rect(x, 90, 120, 170, '#FBF7F0', { rx: 4 }) +
          rect(x + 10, 100, 100, 150, '#7C8F8C') +
          line(x + 60, 100, x + 60, 250, '#FBF7F0', 7) +
          line(x + 10, 175, x + 110, 175, '#FBF7F0', 7),
      ),
      rect(500, 300, 680, 330, OLIVE),
      rect(500, 300, 680, 62, '#484E2A'),
      words(840, 343, 'Harbour & Hearth', 38, '#F6EFE4', {
        'text-anchor': 'middle',
        'font-family': 'Georgia, serif',
      }),
      rect(524, 420, 380, 176, '#FFE9BE'),
      rect(524, 530, 380, 66, '#B98B5C'),
      at(590, 512, boule(2), 0, 0.24),
      at(676, 514, boule(3), 0, 0.24),
      at(770, 516, batard(4), 0, 0.24),
      at(860, 516, knot(5), 0, 0.34),
      ...[0, 1, 2].map(
        (i) =>
          line(600 + i * 120, 420, 600 + i * 120, 440, '#484E2A', 3) +
          circle(600 + i * 120, 448, 11, '#FFD47A'),
      ),
      line(714, 420, 714, 596, OLIVE, 8),
      rect(950, 410, 130, 220, '#3C4223'),
      rect(966, 426, 98, 130, '#FFE9BE'),
      circle(1060, 530, 6, '#E6C27A'),
      rect(984, 470, 62, 34, CREAM, { rx: 4 }),
      words(1015, 493, 'Open', 19, CLAY, { 'text-anchor': 'middle', 'font-weight': 700 }),
      // The awning.
      ...Array.from({ length: 10 }, (_, i) =>
        path(
          `M${500 + i * 68} 362H${568 + i * 68}L${574 + i * 69 - 6} 404Q${540 + i * 68} 426 ${500 + i * 68} 404Z`,
          i % 2 ? CREAM : CLAY,
        ),
      ),
      // The pavement, a bench, a bicycle and the morning queue.
      rect(0, 630, 1680, 90, '#B7AE9F'),
      rect(0, 630, 1680, 10, '#9C9384'),
      rect(1100, 560, 90, 10, '#7A4B2A') +
        rect(1108, 570, 8, 62, '#5A3820') +
        rect(1172, 570, 8, 62, '#5A3820'),
      group(
        circle(300, 618, 40, 'none') +
          circle(414, 618, 40, 'none') +
          path(
            'M300 618L334 556H392L414 618M334 556L360 618L392 556M360 618H300M326 540H350M392 556L386 532H408',
            'none',
          ),
        { stroke: INK, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
      ),
      ...[
        [1120, CLAY, '#3B2A20'],
        [1180, '#34515A', '#8A5A3A'],
        [1236, '#D8A23C', '#2B1D14'],
      ].map(([x, coat, hair], i) =>
        group(
          circle(0, -152, 19, ['#8D5B3D', '#E0B08C', '#5E3B27'][i]!) +
            path('M-20 -154C-20 -182 20 -182 20 -154C8 -164 -8 -164 -20 -154Z', hair as string) +
            path('M-26 -50L-22 -112C-20 -132 20 -132 22 -112L26 -50Z', coat as string) +
            rect(-17, -52, 14, 54, INK) +
            rect(3, -52, 14, 54, INK),
          { transform: `translate(${x} 652)` },
        ),
      ),
    ].join(''),
    DEFS,
  ),
  oven: scene(
    [
      rect(0, 0, 1200, 800, '#3A2318'),
      times(9, (r) =>
        times(9, (i) =>
          rect(
            -60 + i * 150 + (r % 2) * 75,
            r * 74,
            142,
            66,
            ['#6E3A24', '#7C442B', '#643320'][(i * 2 + r) % 3]!,
            { rx: 5 },
          ),
        ),
      ),
      rect(0, 640, 1200, 160, '#4A3022'),
      path('M250 640V380C250 190 400 90 600 90C800 90 950 190 950 380V640Z', '#2A150D'),
      path('M300 640V390C300 226 430 140 600 140C770 140 900 226 900 390V640Z', 'url(#fire)'),
      times(13, (i) => {
        const a = Math.PI + (i * Math.PI) / 12;
        return at(
          600 + Math.cos(a) * 346,
          400 + Math.sin(a) * 300,
          rect(-30, -38, 60, 76, i % 2 ? '#A35B38' : '#B96C44', { rx: 6 }),
          (a * 180) / Math.PI + 90,
        );
      }),
      rect(300, 590, 600, 50, '#20110A'),
      path(
        'M330 590C350 500 400 540 410 450C450 500 440 540 480 520C490 560 480 580 490 590Z',
        '#FFB347',
        { opacity: 0.9 },
      ),
      path('M360 590C376 540 404 556 412 506C436 540 430 560 452 590Z', '#FFE08A'),
      at(640, 530, boule(41), 0, 0.5),
      at(800, 540, boule(43), 0, 0.46),
      rect(560, 640, 220, 20, '#C99A68', { rx: 8 }),
      rect(654, 650, 26, 150, '#B7854F'),
    ].join(''),
  ),
  starter: scene(
    [
      rect(0, 580, 1200, 220, '#CDB48C'),
      rect(0, 580, 1200, 12, '#B3976B'),
      ellipse(606, 690, 210, 32, INK, { opacity: 0.18 }),
      rect(420, 190, 360, 500, '#FFFFFF', { rx: 54, opacity: 0.62 }),
      path(
        'M436 380C500 352 560 396 620 372C680 350 730 384 764 370V640C764 664 748 676 730 676H470C450 676 436 662 436 640Z',
        '#F1E0BD',
      ),
      group(
        times(44, (i) => {
          const r = scatter(60 + i);
          r();
          return ellipse(470 + r() * 262, 410 + r() * 240, 6 + r() * 15, 5 + r() * 11, '#DFC592');
        }),
        { opacity: 0.85 },
      ),
      rect(400, 160, 400, 66, CLAY, { rx: 18 }),
      rect(400, 196, 400, 30, '#8F3E1C', { rx: 12 }),
      rect(432, 440, 336, 10, OLIVE),
      rect(496, 500, 208, 104, CREAM, { rx: 8 }),
      words(600, 546, 'Maureen', 38, INK, {
        'text-anchor': 'middle',
        'font-family': 'Georgia, serif',
      }),
      words(600, 582, 'fed 9pm', 23, '#5A4636', { 'text-anchor': 'middle' }),
      rect(456, 250, 18, 380, '#FFFFFF', { rx: 9, opacity: 0.7 }),
      at(960, 440, wheat(), 14, 1.1),
      at(1020, 450, wheat('#B98A3E'), 24, 1.05),
      ellipse(230, 640, 150, 42, INK, { opacity: 0.12 }),
      path('M90 560C90 640 150 660 230 660C310 660 370 640 370 560Z', '#7D8457'),
      ellipse(230, 560, 140, 36, '#FFF9EC'),
    ].join(''),
    '#E7E4D0',
  ),
  field: scene(
    [
      rect(0, 0, 1200, 800, 'url(#sky)'),
      circle(880, 210, 74, '#FFF3CF'),
      path('M0 420C240 340 460 400 700 350C900 312 1060 350 1200 320V800H0Z', '#8E9A62'),
      path('M0 480C300 420 620 470 1200 400V800H0Z', '#C9A24F'),
      // The mill.
      rect(250, 250, 140, 210, '#F4EAD6'),
      path('M232 252L320 176L408 252Z', '#7A3B22'),
      rect(300, 380, 42, 80, '#5A3820'),
      rect(302, 290, 38, 46, '#6F8487'),
      times(40, (i) => {
        const r = scatter(200 + i);
        r();
        const ear = `<use href="#${i % 3 ? 'ripe' : 'ear'}"/>`;
        return at(
          (i * 31) % 1210,
          520 + (i % 5) * 46 + r() * 20,
          ear,
          -8 + r() * 16,
          0.9 + (i % 5) * 0.12,
        );
      }),
    ].join(''),
  ),
  map: drawing(
    1200,
    900,
    [
      rect(0, 0, 1200, 900, '#EFE8DA'),
      path('M810 60H1120V330H870Z', '#C5CDA4'),
      path('M70 80H330V250H70Z', '#C5CDA4'),
      times(46, (i) => {
        const r = scatter(300 + i);
        r();
        return rect(
          40 + (i % 12) * 98,
          180 + Math.floor(i / 12) * 132 + r() * 10,
          42 + r() * 26,
          38 + r() * 18,
          '#DCCFB8',
          { rx: 3, opacity: 0.75 },
        );
      }),
      group(
        path('M-20 420H1220', 'none') +
          path('M470 -20L560 940', 'none') +
          path('M-20 130L1220 560', 'none'),
        { stroke: '#FFFFFF', 'stroke-width': 46 },
      ),
      group(
        path(
          'M180 -20L250 940M760 -20L720 720M1010 300L960 760M-20 600L1000 640M330 300L1220 210',
          'none',
        ),
        { stroke: '#FFFFFF', 'stroke-width': 22 },
      ),
      path('M0 690C200 640 330 760 560 720C800 680 940 800 1200 750V900H0Z', '#A9C3C2'),
      path('M531 640L552 940', 'none', { stroke: '#FFFFFF', 'stroke-width': 46 }),
      words(190, 408, 'Gloucester Road', 27, '#6B5A48', { transform: 'translate(0 24)' }),
      words(880, 190, 'The park', 25, OLIVE),
      words(120, 830, 'The river', 27, '#3E6466', { 'font-style': 'italic' }),
      rect(852, 590, 210, 48, CREAM, { rx: 24 }),
      words(957, 622, 'Station, 6 min', 23, INK, { 'text-anchor': 'middle' }),
      circle(826, 614, 14, INK),
      path('M540 420C540 420 470 340 470 290A70 70 0 1 1 610 290C610 340 540 420 540 420Z', CLAY),
      circle(540, 288, 27, CREAM),
      rect(630, 256, 300, 70, INK, { rx: 12 }),
      words(654, 301, 'Harbour & Hearth', 28, '#F6EFE4', { 'font-family': 'Georgia, serif' }),
    ].join(''),
  ),
} satisfies Record<string, Drawing>;

const FIRE = glow('fire', '#FFC46B', '#6B2410', { cx: 0.28, cy: 0.95, r: 0.95 });
const SKY =
  gradient('sky', '#F7D9A8', '#FBEFD6') +
  group(wheat('#DDB35B'), { id: 'ripe' }) +
  group(wheat('#B98A3E'), { id: 'ear' });
for (const [id, def] of [
  ['oven', FIRE],
  ['field', SKY],
] as const)
  BAKERY_PICTURES[id].svg = BAKERY_PICTURES[id].svg.replace('</defs>', `${def}</defs>`);
