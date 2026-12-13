// Posters layouts, part four (docs/specs/007-editor/pages-mode.md "Layouts"): a big sale.
// Pure builders on the shared kit: the page's content
// box in, uncoloured elements out, a tall page stacking and a squarer or wide one side by side.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import { centredTitle, column, eyebrow, isSplit, type Block } from './page-layouts-set-posters-kit';

const centre = { textAlignX: 'center' } as const;

// The sale's burst: a big disc with "Up to 50% off" set inside it and two stars at its edge.
function burst(k: Kit, cx: number, y: number, d: number): Element[] {
  const x = cx - d / 2;
  return [
    k.shape('circle', x, y, d, d, { label: '' }),
    k.shape('star', cx + d * 0.26, y, d * 0.22, d * 0.22, { label: '' }),
    k.shape('star', x, y + d * 0.76, d * 0.16, d * 0.16, { label: '' }),
    eyebrow(k, x, y + d * 0.2, d, 'UP TO', centre),
    centredTitle(k, x + d * 0.1, y + d * 0.28, d * 0.8, d * 0.34, '50%'),
    centredTitle(k, x + d * 0.2, y + d * 0.6, d * 0.6, d * 0.16, 'OFF'),
  ];
}

const DEPARTMENTS = ['Sofas', 'Beds', 'Lighting', 'Rugs'] as const;

function bigSale(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const split = isSplit(k);
  const x = split ? W * 0.5 + u * 4 : 0;
  const w = W - x;
  // The departments as pills: one row, or two of two in a narrow column.
  const perRow = w > u * 70 ? DEPARTMENTS.length : 2;
  const pillH = u * 10;
  const pills = (y: number): Element[] => {
    const gap = u * 2;
    const pw = (w - gap * (perRow - 1)) / perRow;
    return DEPARTMENTS.map((name, i) =>
      k.shape(
        'stadium',
        x + (i % perRow) * (pw + gap),
        y + Math.floor(i / perRow) * (pillH + gap),
        pw,
        pillH,
        { label: name, textBold: true },
      ),
    );
  };
  const words: Block[] = [
    {
      h: u * 10,
      grow: 0.3,
      max: u * 16,
      draw: (y, h) => [centredTitle(k, x, y, w, h, 'Everything must go')],
    },
    {
      h: w > u * 70 ? u * 7 : u * 12,
      gap: u * 2,
      draw: (y, h) => [
        k.text(x, y, w, h, 'Friday 1 to Sunday 10 August', {
          textSize: 'lg',
          textBold: true,
          ...centre,
        }),
      ],
    },
    {
      h: pillH * (DEPARTMENTS.length / perRow) + u * 2 * (DEPARTMENTS.length / perRow - 1),
      gap: u * 6,
      draw: pills,
    },
    {
      h: u * 15,
      gap: u * 6,
      draw: (y, h) => [
        k.shape('banner', x, y, w, h, {
          label: 'In store and online',
          pageSubtitle: 'homestead.co.uk/sale · While stocks last',
          borderRadius: 'md',
        }),
      ],
    },
  ];
  if (split) {
    const d = Math.min(H * 0.9, W * 0.46);
    return [
      ...burst(k, W * 0.25, (H - d) / 2, d),
      ...column(
        0,
        H,
        [{ h: u * 6, draw: (y) => [eyebrow(k, x, y, w, 'SUMMER SALE', centre)] }, ...words],
        u * 4,
        true,
      ),
    ];
  }
  return column(
    0,
    H,
    [
      { h: u * 6, draw: (y) => [eyebrow(k, 0, y, W, 'SUMMER SALE', centre)] },
      {
        h: u * 40,
        grow: 1,
        max: W * 0.82,
        gap: u * 3,
        draw: (y, h) => {
          const d = Math.min(h, W * 0.82);
          return burst(k, W / 2, y + (h - d) / 2, d);
        },
      },
      { ...words[0]!, gap: u * 5 },
      ...words.slice(1),
    ],
    u * 4,
  );
}

export const buildBigSale = (b: LayoutBox) => bigSale(kit(b));
