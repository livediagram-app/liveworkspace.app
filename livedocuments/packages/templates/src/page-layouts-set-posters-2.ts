// Posters layouts, part one (docs/specs/007-editor/pages-mode.md "Layouts"): a film's coming soon. Pure builders on
// the shared kit: the page's content box in, uncoloured elements out. A page taller than SPLIT_RATIO times its width
// stacks; a squarer or wide one sets the words beside the image.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import {
  centredTitle,
  column,
  eyebrow,
  isSplit,
  matchedTitles,
} from './page-layouts-set-posters-kit';

const centre = { textAlignX: 'center' } as const;

const BILLING =
  'NORTHLIGHT PICTURES PRESENTS · AVA STONE · DEV KAPOOR · MUSIC BY ELENA RUIZ · WRITTEN AND DIRECTED BY SAM OKORO';

function comingSoon(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const split = isSplit(k);
  const imgW = W * 0.5;
  const x = split ? imgW + u * 6 : 0;
  const w = W - x;
  const blocks = [
    ...(split ? [] : [{ h: 0, grow: 5, draw: (y: number, h: number) => [k.image(0, y, W, h)] }]),
    { h: u * 6, gap: u * 5, draw: (y: number) => [eyebrow(k, x, y, w, 'THIS WINTER', centre)] },
    {
      // The title as one block: its two lines at one size, set tight together (the first held to the block's middle
      // from above, the second from below), so a short line neither shouts nor drifts away from the long one.
      h: u * 22,
      grow: 2,
      max: u * 34,
      gap: u * 1,
      draw: (y: number, h: number) => {
        const [first, second] = matchedTitles(
          k,
          [
            [x, y, w, h / 2, 'THE LAST'],
            [x, y + h / 2, w, h / 2, 'LIGHTHOUSE'],
          ],
          centre,
        );
        return [
          { ...first!, textAlignY: 'bottom' as const },
          { ...second!, textAlignY: 'top' as const },
        ];
      },
    },
    {
      h: split ? u * 12 : u * 7,
      gap: u * 2,
      draw: (y: number, h: number) => [
        k.text(x, y, w, h, 'Some lights are never meant to go out.', {
          textSize: 'lg',
          textItalic: true,
          ...centre,
        }),
      ],
    },
    {
      h: u * 12,
      grow: 1,
      max: u * 18,
      gap: u * 4,
      draw: (y: number, h: number) => [centredTitle(k, x, y, w, h, '12 . 12 . 26')],
    },
    {
      h: u * 7,
      gap: u * 1,
      draw: (y: number, h: number) => [
        k.text(x, y, w, h, 'In cinemas and on Lumen+', {
          textSize: 'lg',
          textBold: true,
          ...centre,
        }),
      ],
    },
    {
      h: split ? u * 16 : u * 11,
      gap: u * 5,
      draw: (y: number, h: number) => [k.text(x, y, w, h, BILLING, centre)],
    },
  ];
  const words = column(0, H, blocks, u * 4);
  return split ? [k.image(0, 0, imgW, H), ...words] : words;
}

export const buildComingSoon = (b: LayoutBox) => comingSoon(kit(b));
