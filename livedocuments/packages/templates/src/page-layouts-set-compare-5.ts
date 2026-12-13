// Compare layouts, part five (docs/specs/007-editor/pages-mode.md "Layouts"):
// Venn. Same contract as page-layouts.ts: the page's content box in, uncoloured elements out, in
// proportions of the box so each fits every size and orientation; a wide page sets things side by
// side where a stack would be squashed.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';

const CENTRED = { textAlignX: 'center' } as const;

// ── Venn ────────────────────────────────────────────────────────────────

const SET_A = ['Running', ['Needs only shoes', 'Easy on the wallet', 'Hard on the knees']] as const;
const SET_B = ['Cycling', ['Covers more ground', 'Gentle on joints', 'Gets you to work']] as const;
const SHARED = ['Both', ['Heart health', 'A clear head', 'Fun with friends']] as const;
// How far apart the two circles' centres sit, as a share of their diameter.
const VENN_STEP = 0.62;
const VENN_OPACITY = 0.55;

function venn(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Running or cycling?', 'What sets them apart, and what they share.');
  const room = H - head.top;
  // Side by side or one over the other, whichever lets the circles grow larger.
  const across = Math.min(room, W / (1 + VENN_STEP));
  const down = Math.min(W, room / (1 + VENN_STEP));
  const beside = across >= down;
  const D = Math.max(across, down);
  const step = D * VENN_STEP;
  const spanW = beside ? D + step : D;
  const spanH = beside ? D : D + step;
  const x0 = (W - spanW) / 2;
  const y0 = head.top + (room - spanH) / 2;
  const a = { x: x0, y: y0 };
  const b = beside ? { x: x0 + step, y: y0 } : { x: x0, y: y0 + step };
  const circle = (p: { x: number; y: number }) =>
    k.shape('circle', p.x, p.y, D, D, { label: '', opacity: VENN_OPACITY, strokeWidth: 'thick' });
  const nameH = u * 8;
  const lineH = u * 6;
  // A region's words: its name in bold over its points, centred in the box given.
  const words = (
    x: number,
    y: number,
    w: number,
    name: string,
    points: readonly string[],
    big: boolean,
  ) => {
    const blockH = nameH + u * 2 + points.length * lineH;
    const top = y - blockH / 2;
    return [
      big
        ? { ...k.title(x, top, w, nameH, name), ...CENTRED }
        : k.text(x, top, w, nameH, name, {
            textSize: 'lg',
            textBold: true,
            textAlignY: 'middle',
            ...CENTRED,
          }),
      ...points.map((p, i) =>
        k.text(x, top + nameH + u * 2 + i * lineH, w, lineH, p, {
          textAlignY: 'middle',
          ...CENTRED,
        }),
      ),
    ];
  };
  const lens = D - step;
  const els: Element[] = [...head.els, circle(a), circle(b)];
  if (beside) {
    // Each set's own words in its crescent, the shared ones in the lens between.
    const cy = y0 + D / 2;
    const ownW = step * 0.82;
    els.push(
      ...words(x0 + D * 0.12, cy, ownW - D * 0.06, SET_A[0], SET_A[1], true),
      ...words(
        x0 + D + step - D * 0.12 - (ownW - D * 0.06),
        cy,
        ownW - D * 0.06,
        SET_B[0],
        SET_B[1],
        true,
      ),
      ...words(x0 + step, cy, lens, SHARED[0], SHARED[1], false),
    );
  } else {
    const ownW = D * 0.7;
    const x = x0 + (D - ownW) / 2;
    els.push(
      ...words(x, y0 + step / 2 + D * 0.04, ownW, SET_A[0], SET_A[1], true),
      ...words(x, y0 + D + step / 2 - D * 0.04, ownW, SET_B[0], SET_B[1], true),
      ...words(x0 + D * 0.15, y0 + step + lens / 2, D * 0.7, SHARED[0], SHARED[1], false),
    );
  }
  return els;
}

export const buildVenn = (b: LayoutBox) => venn(kit(b));
