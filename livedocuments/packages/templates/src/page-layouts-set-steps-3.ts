// Steps and Time layouts, part 3 (docs/specs/007-editor/pages-mode.md "Layouts"): a decision
// flow. Same contract as page-layouts.ts: the page's content
// box in, uncoloured elements out, a tall page stacking and a wide one setting side by side.
import { createPinnedArrow, type Element, type ShapeElement } from '@livedocuments/document';
import { heading, type Kit } from './page-layout-kit';

// Three yes-or-no questions an idea passes on its way to being built; a No at any of them ends in
// its own outcome.
const QUESTIONS = [
  ['Do users ask for it?', 'Park it in the backlog'],
  ['Can we ship it in a month?', 'Cut it to a first slice'],
  ['Does it fit our goals?', 'Bring it to planning'],
] as const;
const FLOW_TITLE = 'Should we build it?';
const FLOW_LEAD = 'Three questions for every new idea.';
const START = 'New idea';
const END = 'Build it';

// Not clearly taller than wide, the flow runs across the page; taller, it runs down it.
const FLOW_ACROSS_FROM = 0.9;

export function decisionFlow(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  return W >= H * FLOW_ACROSS_FROM ? flowAcross(k) : flowDown(k);
}

const yes = (from: ShapeElement, a: 'e' | 's', to: ShapeElement, b: 'w' | 'n'): Element => ({
  ...createPinnedArrow(from.id, a, to.id, b),
  label: 'Yes',
});
const no = (from: ShapeElement, a: 'e' | 's', to: ShapeElement, b: 'w' | 'n'): Element => ({
  ...createPinnedArrow(from.id, a, to.id, b),
  label: 'No',
});

// Start, the three questions and the end across the middle, each question set above its diamond
// and its No outcome under it.
function flowAcross(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, FLOW_TITLE, FLOW_LEAD);
  const colW = W / 5;
  const nodeW = colW - u * 9;
  const qH = u * 13;
  const dH = Math.min(nodeW * 0.8, u * 20);
  const armH = u * 12;
  const outH = u * 16;
  const blockH = qH + u * 3 + dH + armH + outH;
  const top = head.top + Math.max(0, (H - head.top - blockH) / 2);
  const dY = top + qH + u * 3;
  const midY = dY + dH / 2;
  const outY = dY + dH + armH;
  const cx = (i: number) => i * colW + colW / 2;
  const startH = u * 11;
  const start = k.shape('stadium', cx(0) - nodeW / 2, midY - startH / 2, nodeW, startH, {
    label: START,
    textBold: true,
  });
  const endH = u * 14;
  const end = k.shape('square', cx(4) - nodeW / 2, midY - endH / 2, nodeW, endH, {
    label: END,
    textBold: true,
    textSize: 'lg',
    borderRadius: 'lg',
  });
  const els: Element[] = [...head.els, start, end];
  const nodes: ShapeElement[] = [start];
  QUESTIONS.forEach(([q, out], i) => {
    const x = cx(i + 1);
    const d = k.shape('diamond', x - nodeW / 2, dY, nodeW, dH, {
      label: `${i + 1}`,
      textBold: true,
      textSize: 'lg',
    });
    const card = k.shape('square', (i + 1) * colW + u * 2, outY, colW - u * 4, outH, {
      label: out,
      borderRadius: 'md',
    });
    nodes.push(d);
    els.push(
      k.text((i + 1) * colW + u, top, colW - u * 2, qH, q, {
        textBold: true,
        textAlignX: 'center',
        textAlignY: 'bottom',
      }),
      d,
      card,
      no(d, 's', card, 'n'),
    );
  });
  nodes.push(end);
  els.push(createPinnedArrow(start.id, 'e', nodes[1]!.id, 'w'));
  for (let i = 2; i < nodes.length; i += 1) els.push(yes(nodes[i - 1]!, 'e', nodes[i]!, 'w'));
  // Under the two ends, a line each, level with the outcomes.
  els.push(
    k.text(u, outY, colW - u * 2, outH, 'Every idea, every time.', { textAlignX: 'center' }),
    k.text(4 * colW + u, outY, colW - u * 2, outH, 'Ship the smallest slice, then measure.', {
      textAlignX: 'center',
    }),
  );
  return els;
}

// Start, the three questions and the end down the middle: each question to the left of its
// diamond and its No outcome to the right.
function flowDown(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, FLOW_TITLE, FLOW_LEAD);
  const cx = W / 2;
  const dW = Math.min(W * 0.2, u * 22);
  const dH = dW * 0.85;
  const startW = W * 0.36;
  const startH = u * 10;
  const endW = W * 0.42;
  const endH = u * 14;
  const nodesH = startH + dH * 3 + endH;
  const avail = H - head.top;
  const gap = Math.min((avail - nodesH) / 4, u * 18);
  const top = head.top + (avail - nodesH - gap * 4) / 2;
  const start = k.shape('stadium', cx - startW / 2, top, startW, startH, {
    label: START,
    textBold: true,
    textSize: 'lg',
  });
  const els: Element[] = [...head.els, start];
  const nodes: ShapeElement[] = [start];
  const sideW = cx - dW / 2 - u * 6;
  const outX = cx + dW / 2 + u * 10;
  QUESTIONS.forEach(([q, out], i) => {
    const y = top + startH + gap + i * (dH + gap);
    const d = k.shape('diamond', cx - dW / 2, y, dW, dH, {
      label: `${i + 1}`,
      textBold: true,
      textSize: 'lg',
    });
    const cardH = Math.min(dH, u * 16);
    const card = k.shape('square', outX, y + (dH - cardH) / 2, W - outX, cardH, {
      label: out,
      borderRadius: 'md',
    });
    nodes.push(d);
    els.push(
      k.text(0, y, sideW, dH, q, {
        textSize: 'lg',
        textBold: true,
        textAlignX: 'right',
        textAlignY: 'middle',
      }),
      d,
      card,
      no(d, 'e', card, 'w'),
    );
  });
  const endY = top + startH + 3 * dH + 4 * gap;
  const end = k.shape('square', cx - endW / 2, endY, endW, endH, {
    label: END,
    iconId: 'check-circle',
    textBold: true,
    textSize: 'lg',
    borderRadius: 'lg',
  });
  nodes.push(end);
  els.push(end, createPinnedArrow(start.id, 's', nodes[1]!.id, 'n'));
  for (let i = 2; i < nodes.length; i += 1) els.push(yes(nodes[i - 1]!, 's', nodes[i]!, 'n'));
  return els;
}
