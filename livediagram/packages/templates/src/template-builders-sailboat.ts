// The Sailboat retrospective (docs/specs/008-canvas/canvas-and-palette.md "Templates"): the picture
// retro. A drawn scene carries the metaphor (template-sailboat-scene.ts) so
// nobody needs it explained: Wind blowing into the sails from the left (what
// pushes us forward), Anchors hanging on a rope under the hull (what holds us
// back), Rocks breaking the surface ahead (risks we can see coming) and an
// Island on the horizon (the goal we are sailing to). Each zone is a softly
// tinted card with a glyph, a prompt and a few notes in its hue, placed where
// the metaphor puts it. One column on the right runs the ritual top to
// bottom: the mood check, the timer and the vote, then the Action items.
//
// Pure: takes a centre (cx, cy), returns a fresh Element[].

import { createArrow, createFreehand, createShape, type Element } from '@livediagram/document';
import {
  actionsColumn,
  moodCheck,
  RETRO,
  RETRO_HUES,
  retroHeader,
  retroHeading,
  retroNotesTop,
  retroPanel,
  SCAFFOLD,
  sessionButtons,
  stickyGrid,
  stickyGridHeight,
  type RetroHue,
} from './template-retro-kit';
import {
  jibEdgeX,
  sceneBoat,
  sceneIsland,
  sceneRocks,
  sceneSea,
  sceneSky,
  sceneSun,
  type SceneLayout,
} from './template-sailboat-scene';

type Zone = {
  label: string;
  hint: string;
  icon: string;
  hue: RetroHue;
  notes: string[];
  // Scene-local box.
  x: number;
  y: number;
  w: number;
  cols: number;
};

// Wind and the Island stand in the sky either side of the boat, four notes
// each two abreast; Anchors and Rocks sit side by side in the water, three
// notes each in a row. The sky runs deep enough that the palm and the sun
// stand clear under the Island's notes.
const NOTE_H = 104;
const NOTE_GAP = 12;
const SKY_W = 372; // two notes of 160

const zoneHeight = (count: number, cols: number) =>
  retroNotesTop(0) + stickyGridHeight(count, cols, NOTE_H, NOTE_GAP) + RETRO.pad;

const SCENE_W = 1200;
const SKY_ZONE_H = zoneHeight(4, 2);
const WATERLINE = 24 + SKY_ZONE_H + 170;
const ZONE_TOP_BELOW = WATERLINE + 84;
const ANCHORS_W = 580;

const SCENE: SceneLayout = {
  width: SCENE_W,
  height: ZONE_TOP_BELOW + zoneHeight(3, 3) + 24,
  waterline: WATERLINE,
  boatX: 590,
  rocksX: 790,
  islandX: 1060,
  sunX: 1090,
  sunY: WATERLINE - 20,
};

const ZONES: Zone[] = [
  {
    label: 'Island',
    hint: 'Where are we sailing to?',
    icon: 'flag',
    hue: RETRO_HUES.amber,
    notes: [
      'In the App Store by 1 March',
      '10k weekly active users by summer',
      'A 4.5 star rating or better',
      'Checkout in under a minute',
    ],
    x: SCENE_W - 24 - SKY_W,
    y: 24,
    w: SKY_W,
    cols: 2,
  },
  {
    label: 'Wind',
    hint: 'What pushes us forward?',
    icon: 'cloud',
    hue: RETRO_HUES.teal,
    notes: [
      'Customers keep asking for it',
      'The design system is ready',
      'Daily feedback from beta testers',
      'New CI builds in six minutes',
    ],
    x: 24,
    y: 24,
    w: SKY_W,
    cols: 2,
  },
  {
    label: 'Anchors',
    hint: 'What holds us back?',
    icon: '',
    hue: RETRO_HUES.slate,
    notes: [
      'Manual QA on every release',
      'Too many projects in parallel',
      'Sign-off needs three people',
    ],
    x: 24,
    y: ZONE_TOP_BELOW,
    w: ANCHORS_W,
    cols: 3,
  },
  {
    label: 'Rocks',
    hint: 'What risks lie ahead?',
    icon: 'alert-triangle',
    hue: RETRO_HUES.rose,
    notes: ['App Store review may slip', 'Only Mei knows the pipeline', 'Code freeze from 18 Dec'],
    x: 24 + ANCHORS_W + 32,
    y: ZONE_TOP_BELOW,
    w: SCENE_W - 24 - (24 + ANCHORS_W + 32),
    cols: 3,
  },
];

// One action per anchor to lift or rock to steer round.
const SAIL_ACTIONS = [
  'Automate release smoke tests · Ravi · Fri',
  'Pair on the build pipeline · Mei · Wed',
  'Book App Store review early · Jo · 1 Feb',
  'Pause one side project · Sam · Mon',
];

// A drawn anchor, the Anchors zone's glyph: ring, shank, stock and arms.
function anchorGlyph(x: number, y: number, size: number, color: string): Element[] {
  const u = size / 24;
  const line = (pts: [number, number][], straight = false): Element => ({
    ...createFreehand(
      pts.map(([px, py]) => ({ x: x + px * u, y: y + py * u })),
      false,
    ),
    strokeColor: color,
    strokeWidth: 'medium',
    ...(straight ? { straightEdges: true } : {}),
    ...SCAFFOLD,
  });
  return [
    {
      ...createShape('circle', x + 9.5 * u, y + 1 * u),
      width: 5 * u,
      height: 5 * u,
      fillColor: 'transparent',
      strokeColor: color,
      strokeWidth: 'medium',
      ...SCAFFOLD,
    },
    line(
      [
        [12, 6],
        [12, 22],
      ],
      true,
    ),
    line(
      [
        [7, 9.5],
        [17, 9.5],
      ],
      true,
    ),
    line([
      [3.5, 14],
      [5, 18],
      [8.5, 21],
      [12, 22],
      [15.5, 21],
      [19, 18],
      [20.5, 14],
    ]),
  ];
}

export function buildSailboat(cx: number, cy: number): Element[] {
  const { colW, gap, pad, titleH, subtitleH, headGap, buttonH } = RETRO;
  const bodyH = SCENE.height;
  const totalW = SCENE.width + gap + colW;
  const x0 = cx - totalW / 2;
  const y0 = cy - (titleH + subtitleH + headGap + bodyH) / 2;
  const top = y0 + titleH + subtitleH + headGap;
  const sx = x0;
  const sy = top;

  // The ritual's column, right of the scene: the mood, the tools, then the
  // Action items to the foot of the scene.
  const colX = sx + SCENE.width + gap;
  const tempH = 300;
  const buttonsY = top + tempH + 24;
  const actionsTop = buttonsY + buttonH + 24;
  const elements: Element[] = [
    ...retroHeading(
      x0,
      y0,
      totalW,
      'Team Atlas · Sailboat retro',
      'Name the island first, then work round the boat: the wind, the anchors, the rocks. Vote on what to lift or steer round.',
    ),
    moodCheck(colX, top, colW, tempH, 'How’s the voyage feeling?'),
    ...sessionButtons(colX, buttonsY, colW, { minutes: 8, dots: 3 }),
    ...actionsColumn(colX, actionsTop, top + bodyH - actionsTop, {
      hint: 'Lift an anchor or steer round a rock',
      items: SAIL_ACTIONS,
    }),
  ];

  // The scene, back to front: sky, the sun setting behind the horizon, sea,
  // island, rocks, boat.
  elements.push(
    ...sceneSky(sx, sy, SCENE),
    ...sceneSun(sx, sy, SCENE),
    ...sceneSea(sx, sy, SCENE),
    ...sceneIsland(sx, sy, SCENE),
    ...sceneRocks(sx, sy, SCENE),
    ...sceneBoat(sx, sy, SCENE),
  );

  // Wind: three gusts blowing from the Wind zone into the sails.
  const wind = ZONES.find((z) => z.label === 'Wind')!;
  const jibTop = SCENE.waterline - 298;
  [jibTop + 40, jibTop + 120, jibTop + 200].forEach((ly, i) => {
    const fromX = sx + wind.x + wind.w + 12;
    const toX = sx + jibEdgeX(SCENE, ly) - 14;
    elements.push({
      ...createArrow(fromX, sy + ly, toX, sy + ly + 6),
      arrowStyle: 'curved',
      curveOffset: { dx: 0, dy: i % 2 === 0 ? -14 : 14 },
      strokeColor: RETRO_HUES.teal.headerColor,
      strokeWidth: 3,
      strokeStyle: 'dashed',
      arrowheadSize: 'medium',
      flow: 'dashes',
      routeBehind: false,
      ...SCAFFOLD,
    });
  });

  // The zones, each a soft tint over the picture with its notes in its hue.
  ZONES.forEach((z) => {
    const x = sx + z.x;
    const y = sy + z.y;
    const h = zoneHeight(z.notes.length, z.cols);
    elements.push(
      retroPanel(x, y, z.w, h, z.hue, { opacity: 0.94, borderRadius: 'lg' }),
      ...retroHeader(x, y, z.w, z.label, z.hint, z.icon, z.hue.headerColor).filter(
        (el) => !(el.type === 'shape' && el.shape === 'icon' && !el.iconId),
      ),
    );
    elements.push(
      ...stickyGrid(
        x + pad,
        retroNotesTop(y),
        z.w - pad * 2,
        NOTE_H,
        z.cols,
        z.notes,
        z.hue.sticky,
        NOTE_GAP,
      ),
    );
  });

  // Anchors: the drawn anchor is the zone's glyph, on a rope from the hull.
  const anchors = ZONES.find((z) => z.label === 'Anchors')!;
  const glyph = 44;
  const gx = sx + anchors.x + anchors.w - pad - glyph;
  const gy = sy + anchors.y + pad + 2;
  const ropeTop = { x: sx + SCENE.boatX + 90, y: sy + SCENE.waterline + 30 };
  elements.push(
    {
      ...createFreehand(
        [
          ropeTop,
          { x: (ropeTop.x + gx + glyph / 2) / 2 + 10, y: (ropeTop.y + gy) / 2 + 6 },
          { x: gx + glyph / 2, y: gy + 4 },
        ],
        false,
      ),
      strokeColor: RETRO_HUES.slate.headerColor,
      strokeWidth: 'medium',
      strokeStyle: 'dashed',
      ...SCAFFOLD,
    },
    ...anchorGlyph(gx, gy, glyph, RETRO_HUES.slate.headerColor),
  );

  return elements;
}
