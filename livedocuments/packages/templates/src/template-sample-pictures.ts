// A template's sample pictures (docs/specs/008-canvas/template-quality.md "Pictures"): a picture frame drawn as a
// small scene from shapes, as the sample portrait is (template-sample-portrait.ts), since a template carries no picture
// bytes of its own. An empty frame opened as the editor's "No image yet" face, the largest thing on its page, so a
// card, a poster or a recipe read as unfinished; a scene in the picture's own colours reads as the photo it stands for.
// Every part keeps inside the frame and is locked against the theme, as a photo's colours are.
//
// Pure: a frame in canvas coordinates in, its scene's elements out.
import type { Element, ShapeElement } from '@livedocuments/document';
import { kit, type Kit } from './page-layout-kit';

export type SampleScene = 'group' | 'dish' | 'market' | 'studio';

type Frame = { x: number; y: number; width: number; height: number; borderRadius?: string };

// A part of a scene: no label, no outline, its fill its own whatever the theme.
const part = (fillColor: string, extra: Partial<ShapeElement> = {}): Partial<ShapeElement> => ({
  label: '',
  strokeColor: 'transparent',
  strokeWidth: 'none',
  fillColor,
  themeLockFill: true,
  ...extra,
});

// The backdrop: the frame's own box and corners.
function backdrop(k: Kit, frame: Frame, fill: string): ShapeElement {
  const round = frame.borderRadius === 'full';
  return k.shape(round ? 'circle' : 'square', 0, 0, frame.width, frame.height, {
    ...part(fill),
    ...(round
      ? {}
      : { borderRadius: (frame.borderRadius as ShapeElement['borderRadius']) ?? 'lg' }),
  });
}

// One person, head and shoulders, standing on the frame's foot: `cx` their middle, `h` their height.
function person(k: Kit, cx: number, foot: number, h: number, fill: string): ShapeElement[] {
  const head = h * 0.34;
  const shouldersW = head * 1.75;
  const shouldersH = h * 0.42;
  return [
    k.shape('circle', cx - head / 2, foot - shouldersH - head * 1.12, head, head, part(fill)),
    k.shape('square', cx - shouldersW / 2, foot - shouldersH, shouldersW, shouldersH, {
      ...part(fill),
      borderRadius: 'full',
    }),
  ];
}

// A group photo: four people side by side on a warm wall, the middle pair a little taller, under a strip of
// bunting, as the team would stand for a card or a year's last page.
function group(k: Kit, frame: Frame): Element[] {
  const { width: W, height: H } = frame;
  const people = [
    { at: 0.2, h: 0.44, fill: '#fde68a' },
    { at: 0.4, h: 0.52, fill: '#fbcfe8' },
    { at: 0.6, h: 0.5, fill: '#bfdbfe' },
    { at: 0.8, h: 0.43, fill: '#bbf7d0' },
  ];
  const flags = ['#f472b6', '#facc15', '#38bdf8', '#4ade80', '#fb923c', '#a78bfa', '#f472b6'];
  const flag = Math.min(W / (flags.length * 2.2), H * 0.12);
  return [
    backdrop(k, frame, '#5b8def'),
    // The floor the group stands on.
    k.shape('square', 0, H * 0.82, W, H * 0.18, part('#4774d6', { borderRadius: 'none' })),
    ...flags.map((fill, i) =>
      k.shape(
        'triangle',
        W * 0.08 + (i * (W * 0.84 - flag)) / (flags.length - 1),
        H * 0.1 + Math.sin((i / (flags.length - 1)) * Math.PI) * H * 0.05,
        flag,
        flag,
        part(fill, { rotation: 180 }),
      ),
    ),
    ...people.flatMap((p) => person(k, W * p.at, H * 0.86, H * p.h, p.fill)),
  ];
}

// A dish from above: the bake in its oval tin on a wooden board, tomatoes and beans in it, basil scattered over.
function dish(k: Kit, frame: Frame): Element[] {
  const { width: W, height: H } = frame;
  const tinW = W * 0.62;
  const tinH = H * 0.7;
  const tx = (W - tinW) / 2;
  const ty = (H - tinH) / 2;
  const inW = tinW * 0.86;
  const inH = tinH * 0.82;
  const ix = tx + (tinW - inW) / 2;
  const iy = ty + (tinH - inH) / 2;
  // Points round the inside of the tin, as shares of its width and height from its middle.
  const tomatoes = [
    [-0.28, -0.2],
    [0.05, -0.3],
    [0.3, -0.12],
    [-0.1, 0.05],
    [0.22, 0.22],
    [-0.3, 0.24],
    [0.02, 0.32],
  ];
  const beans = [
    [-0.12, -0.18],
    [0.18, 0.02],
    [-0.22, 0.04],
    [0.12, -0.12],
    [-0.04, 0.2],
    [0.32, 0.08],
  ];
  const leaves = [
    [-0.18, -0.32],
    [0.26, -0.26],
    [0.08, 0.1],
    [-0.34, 0.12],
  ];
  const at = ([dx, dy]: number[], d: number, fill: string, extra: Partial<ShapeElement> = {}) =>
    k.shape(
      'circle',
      ix + inW / 2 + dx! * inW - d / 2,
      iy + inH / 2 + dy! * inH - d / 2,
      d,
      d,
      part(fill, extra),
    );
  const t = Math.min(inW, inH) * 0.2;
  const b = t * 0.55;
  return [
    backdrop(k, frame, '#d6a77a'),
    // The board's grain: three long strokes of a darker wood.
    ...[0.22, 0.5, 0.78].map((y) =>
      k.shape(
        'square',
        W * 0.04,
        H * y,
        W * 0.92,
        H * 0.012,
        part('#c4925f', { borderRadius: 'full' }),
      ),
    ),
    k.shape('circle', tx, ty, tinW, tinH, part('#f8fafc')),
    k.shape('circle', ix, iy, inW, inH, part('#e8743b')),
    ...tomatoes.map((p) => at(p, t, '#dc2626')),
    ...beans.map((p) => at(p, b, '#fef3c7')),
    ...leaves.map((p, i) => at(p, b * 0.9, '#16a34a', { width: b * 1.4, rotation: i * 40 })),
  ];
}

// A night market at dusk: a violet sky with the moon, a string of lights, and a row of striped stalls.
function market(k: Kit, frame: Frame): Element[] {
  const { width: W, height: H } = frame;
  const stalls = 4;
  const gap = W * 0.04;
  const stallW = (W - gap * (stalls + 1)) / stalls;
  const roofH = H * 0.2;
  const bodyH = H * 0.3;
  const top = H - H * 0.12 - bodyH - roofH;
  const roofs = ['#f59e0b', '#ec4899', '#14b8a6', '#f97316'];
  const bulbs = 13;
  const bulb = Math.min(W, H) * 0.035;
  return [
    backdrop(k, frame, '#3b2a7a'),
    k.shape('circle', W * 0.82, H * 0.1, H * 0.16, H * 0.16, part('#fde68a')),
    ...Array.from({ length: bulbs }, (_, i) => {
      const t = i / (bulbs - 1);
      return k.shape(
        'circle',
        W * 0.04 + t * (W * 0.92 - bulb),
        H * 0.12 + H * 0.1 * (1 - (2 * t - 1) ** 2),
        bulb,
        bulb,
        part(['#fcd34d', '#f472b6', '#5eead4', '#fb923c'][i % 4]!),
      );
    }),
    // The ground the stalls stand on.
    k.shape('square', 0, H * 0.88, W, H * 0.12, part('#1e1b4b', { borderRadius: 'none' })),
    ...Array.from({ length: stalls }, (_, i) => {
      const x = gap + i * (stallW + gap);
      return [
        k.shape(
          'square',
          x + stallW * 0.08,
          top + roofH,
          stallW * 0.84,
          bodyH,
          part('#fef3c7', { borderRadius: 'none' }),
        ),
        k.shape(
          'square',
          x,
          top + roofH * 0.55,
          stallW,
          roofH * 0.45,
          part(roofs[i]!, { borderRadius: 'sm' }),
        ),
        k.shape('triangle', x, top, stallW, roofH * 0.6, part(roofs[i]!)),
        // The counter, and a lamp glowing over it.
        k.shape(
          'square',
          x + stallW * 0.08,
          top + roofH + bodyH * 0.6,
          stallW * 0.84,
          bodyH * 0.12,
          part('#92400e', { borderRadius: 'none' }),
        ),
        k.shape(
          'circle',
          x + stallW * 0.44,
          top + roofH + bodyH * 0.18,
          stallW * 0.12,
          stallW * 0.12,
          part('#fbbf24'),
        ),
      ];
    }).flat(),
  ];
}

// A studio at work: a wide window over a long desk, an open laptop, a lamp, a mug and a plant.
function studio(k: Kit, frame: Frame): Element[] {
  const { width: W, height: H } = frame;
  const deskY = H * 0.68;
  const winX = W * 0.1;
  const winY = H * 0.1;
  const winW = W * 0.8;
  const winH = H * 0.46;
  const pane = (winW - W * 0.02) / 3;
  const lap = W * 0.22;
  return [
    backdrop(k, frame, '#2dd4bf'),
    k.shape('square', winX, winY, winW, winH, part('#e0f2fe', { borderRadius: 'sm' })),
    // The window's bars, and the sun low in it.
    k.shape(
      'circle',
      winX + winW * 0.68,
      winY + winH * 0.2,
      winH * 0.32,
      winH * 0.32,
      part('#fde68a'),
    ),
    ...[1, 2].map((i) =>
      k.shape(
        'square',
        winX + i * pane + (i - 1) * W * 0.01,
        winY,
        W * 0.01,
        winH,
        part('#0f766e', { borderRadius: 'none' }),
      ),
    ),
    k.shape('square', 0, deskY, W, H * 0.06, part('#92400e', { borderRadius: 'none' })),
    k.shape(
      'square',
      0,
      deskY + H * 0.06,
      W,
      H - deskY - H * 0.06,
      part('#14b8a6', { borderRadius: 'none' }),
    ),
    // The laptop: its screen, then its base on the desk.
    k.shape(
      'square',
      W * 0.38,
      deskY - lap * 0.62,
      lap,
      lap * 0.6,
      part('#334155', { borderRadius: 'sm' }),
    ),
    k.shape(
      'square',
      W * 0.4,
      deskY - lap * 0.56,
      lap * 0.82,
      lap * 0.48,
      part('#7dd3fc', { borderRadius: 'none' }),
    ),
    k.shape(
      'square',
      W * 0.35,
      deskY - H * 0.025,
      lap * 1.28,
      H * 0.025,
      part('#475569', { borderRadius: 'sm' }),
    ),
    // A mug, a lamp and a plant in its pot.
    k.shape(
      'square',
      W * 0.68,
      deskY - H * 0.09,
      W * 0.05,
      H * 0.09,
      part('#f472b6', { borderRadius: 'sm' }),
    ),
    k.shape(
      'square',
      W * 0.2,
      deskY - H * 0.22,
      W * 0.012,
      H * 0.22,
      part('#1e293b', { borderRadius: 'none' }),
    ),
    k.shape('triangle', W * 0.16, deskY - H * 0.3, W * 0.09, H * 0.1, part('#facc15')),
    k.shape(
      'square',
      W * 0.8,
      deskY - H * 0.1,
      W * 0.07,
      H * 0.1,
      part('#c2410c', { borderRadius: 'sm' }),
    ),
    ...[
      [0.79, 0.2],
      [0.83, 0.26],
      [0.86, 0.18],
    ].map(([x, h]) =>
      k.shape(
        'circle',
        W * x!,
        deskY - H * 0.1 - H * h!,
        W * 0.06,
        H * h! + H * 0.02,
        part('#16a34a'),
      ),
    ),
  ];
}

const SCENES: Readonly<Record<SampleScene, (k: Kit, frame: Frame) => Element[]>> = {
  group,
  dish,
  market,
  studio,
};

/** A picture frame drawn as a sample scene from shapes: its box as the scene's backdrop, every part inside it. */
export function samplePicture(frame: Frame, scene: SampleScene): Element[] {
  const k = kit({ x: frame.x, y: frame.y, width: frame.width, height: frame.height });
  return SCENES[scene](k, frame);
}
