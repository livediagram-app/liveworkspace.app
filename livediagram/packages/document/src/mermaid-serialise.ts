// Elements -> Mermaid flowchart text (docs/specs/020-import-export/mermaid.md). The export direction, lifted
// out of ./mermaid, which held both directions in 566 lines. Parsing stays
// there; the two share only the shape vocabulary and read in opposite
// directions, so they are separate concerns that happened to live together.
//
// Named for the family already here: ./mermaid-shared, ./mermaid-er,
// ./mermaid-state.
import { boxCentre, smallestHolder } from '@liveworkspace/element-model/containment';
import { ARROW_THICKNESS_PX } from '@liveworkspace/element-model/arrow-style';
import { BORDER_STROKE_PX, type BorderStroke } from '@liveworkspace/model-core/border-style';
import type { ArrowElement, Element, ElementLink } from './index';
import { visibleLayerElements, type Layer } from './layers';
import { chartTextLines } from './chart-text';
import { HTML_TAG_START_RE } from './mermaid-shared';

// Our shape kind -> the Mermaid bracket to emit on export. Kinds without a
// natural flowchart shape fall back to the square box.
const SHAPE_TO_BRACKET: Record<string, [string, string]> = {
  square: ['["', '"]'],
  stadium: ['(["', '"])'],
  circle: ['(("', '"))'],
  diamond: ['{"', '"}'],
  cylinder: ['[("', '")]'],
  hexagon: ['{{"', '"}}'],
  parallelogram: ['[/"', '"/]'],
  trapezoid: ['[/"', '"\\]'],
};

// Our shape kinds with no bracket but a v11.3 attribute-form name the import reads back (mermaid.ts
// AT_SHAPE_NAMES), so a document or a triangle keeps its shape across a round trip.
const SHAPE_TO_AT_NAME: Record<string, string> = {
  document: 'doc',
  triangle: 'tri',
};

// Element label -> Mermaid quoted-label text. `&` first so the entities it
// introduces aren't double-escaped; newlines (and the Unicode line separators) become <br/>. A `#` that would
// read as an entity code is itself written as one (`#35;`), and `%%` (a
// comment opener in an unquoted edge label) as `#37;#37;`, so every label
// round-trips. So are a backtick (`#96;`: a label wrapped in them read back as
// Mermaid's markdown string, its backticks and emphasis marks stripped) and the
// `<` of a `<br>` or a formatting tag written as text (`#60;`: it read back as a line break, or as nothing), a
// backslash before an `n` (`#92;`: Mermaid's own line break) and an icon mark's colon (`fa#58;fa-car`).
function escapeLabel(label: string): string {
  return label
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/#(?=(?:\d+|[a-z]+);)/gi, '#35;')
    .replace(/%%/g, '#37;#37;')
    .replace(/`/g, '#96;')
    .replace(HTML_TAG_START_RE, '#60;')
    .replace(/\\(?=n)/g, '#92;')
    .replace(/:(?=fa-)/g, '#58;')
    .replace(/[\n\u2028\u2029]/g, '<br/>');
}

// What an unlabelled node or frame is written with: one space, a label Mermaid accepts that reads back as none.
const BLANK_LABEL = ' ';

// Mermaid ids must be plain tokens; map our arbitrary element ids to n1, n2…
// deterministically by first appearance.
function mermaidNodeText(id: string, label: string, shape: string): string {
  const atName = SHAPE_TO_AT_NAME[shape];
  // The attribute form's body ends at the first `}`, so a label's own is written as its entity code.
  if (atName)
    return `${id}@{ shape: ${atName}, label: "${escapeLabel(label).replace(/\}/g, '#125;')}" }`;
  const [open, close] = SHAPE_TO_BRACKET[shape] ?? SHAPE_TO_BRACKET.square!;
  return `${id}${open}${escapeLabel(label)}${close}`;
}

// The connection operator an arrow's real stroke/ends/head fields spell.
// Dashed wins over thick (Mermaid has no dashed-thick stroke); a circle head
// swaps the terminal for `o`. Head-at-from arrows are emitted with their
// endpoints swapped instead (the caller handles the swap).
function edgeOperator(a: ArrowElement, ends: 'to' | 'none' | 'both'): string {
  const dashed = a.strokeStyle !== undefined && a.strokeStyle !== 'solid';
  const thick = !dashed && (a.strokeWidth ?? 0) >= ARROW_THICKNESS_PX.thick;
  const circle = a.arrowheadShape === 'circle' || a.arrowheadShape === 'circle-hollow';
  const body = dashed ? '-.-' : thick ? '==' : '--';
  if (ends === 'none') return dashed ? '-.-' : thick ? '===' : '---';
  const headChar = circle ? 'o' : '>';
  const lead = ends === 'both' ? (circle ? 'o' : '<') : '';
  return `${lead}${body}${headChar}`;
}

type BoxedShape = Element & {
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  shape?: string;
  link?: ElementLink;
};

// A written hex colour (#rgb, #rrggbb, #rrggbbaa), the only kind a `style` line carries: anything else (a named
// colour, `transparent`, a theme token) is left out rather than written into Mermaid's comma-separated list.
function isHex(v: unknown): v is string {
  if (typeof v !== 'string' || v[0] !== '#' || ![4, 7, 9].includes(v.length)) return false;
  for (let i = 1; i < v.length; i++) {
    const c = v.charCodeAt(i);
    const hex = (c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102);
    if (!hex) return false;
  }
  return true;
}

// A node's own colours as drawn, as a `style` line (docs/specs/020-import-export/mermaid.md "Colours"): its fill,
// border and border width, so a data-linked shape's status colours travel with the flowchart. Null when it has none.
export function mermaidStyle(el: {
  fillColor?: unknown;
  strokeColor?: unknown;
  strokeWidth?: unknown;
}): string | null {
  const parts: string[] = [];
  if (isHex(el.fillColor)) parts.push(`fill:${el.fillColor}`);
  if (isHex(el.strokeColor)) parts.push(`stroke:${el.strokeColor}`);
  const px = BORDER_STROKE_PX[el.strokeWidth as BorderStroke];
  if (typeof px === 'number') parts.push(`stroke-width:${px}px`);
  return parts.length > 0 ? parts.join(',') : null;
}

export function mermaidFromTab(tab: { elements: Element[]; layers?: Layer[] }): string {
  // Hidden layers drop out of the export (docs/specs/006-document/layers.md): what you see on the
  // canvas is what the flowchart describes. Arrows on hidden layers (or
  // touching hidden nodes) vanish with them, since a hidden node never
  // enters the id map below.
  const elements = visibleLayerElements(tab.elements, tab.layers);
  // Every connection is kept: an element an arrow is pinned to at both ends is a node for that arrow's sake, even a
  // kind with no flowchart meaning of its own (a text, a table), so the line is never dropped.
  const connected = new Set<string>();
  for (const el of elements) {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') continue;
    connected.add(el.from.elementId);
    connected.add(el.to.elementId);
  }
  const boxed = elements.filter(
    (e): e is BoxedShape =>
      e.type !== 'arrow' &&
      'x' in e &&
      typeof (e as { width?: unknown }).width === 'number' &&
      (e.type === 'shape' || e.type === 'sticky' || connected.has(e.id)),
  );
  const allFrames = boxed.filter((e) => e.type === 'shape' && e.shape === 'frame');
  // A key stays out (docs/specs/020-import-export/mermaid.md): a shape with no label, no data and no arrow says
  // nothing a flowchart can, so a template key's swatches are not written as a row of blank boxes.
  const isBlank = (e: BoxedShape) =>
    e.type === 'shape' &&
    !connected.has(e.id) &&
    !(e.label ?? '').trim() &&
    chartTextLines(e) === null;
  const nonFrames = boxed.filter((e) => !(e.type === 'shape' && e.shape === 'frame'));
  const nodes = nonFrames.filter((e) => !isBlank(e));
  // ...and a frame whose only contents were those (a key's "Key" card) goes with them.
  const keyCards = new Set<string>();
  if (nodes.length < nonFrames.length) {
    const held = new Map<string, { blank: number; kept: number }>();
    for (const n of nonFrames) {
      const holder = smallestHolder(boxCentre(n), allFrames);
      if (!holder) continue;
      const count = held.get(holder.id) ?? { blank: 0, kept: 0 };
      if (isBlank(n)) count.blank++;
      else count.kept++;
      held.set(holder.id, count);
    }
    for (const [id, { blank, kept }] of held)
      if (blank > 0 && kept === 0 && !connected.has(id)) keyCards.add(id);
  }
  const frames = allFrames.filter((f) => !keyCards.has(f.id));

  const idMap = new Map<string, string>();
  nodes.forEach((el, i) => idMap.set(el.id, `n${i + 1}`));
  frames.forEach((el, i) => idMap.set(el.id, `s${i + 1}`));

  // A node belongs to the smallest frame containing its centre, and a frame to the smallest larger one holding its
  // own, as the import nests them.
  const frameOf = new Map<string, string>();
  for (const n of nodes) {
    const best = smallestHolder(boxCentre(n), frames);
    if (best) frameOf.set(n.id, best.id);
  }
  const area = (b: BoxedShape) => b.width * b.height;
  const childFrames = new Map<string | undefined, BoxedShape[]>();
  for (const f of frames) {
    const parent = smallestHolder(
      boxCentre(f),
      frames.filter((other) => area(other) > area(f)),
    )?.id;
    childFrames.set(parent, [...(childFrames.get(parent) ?? []), f]);
  }

  const nodeLine = (el: BoxedShape, indent: string) => {
    const mid = idMap.get(el.id)!;
    // No label is written blank, never as the id: the id came back as the label on import (a dot as a circle
    // reading "n18").
    // A chart has no label: it is written as what it shows, its type over its rows (docs/specs/020-import-export/mermaid.md),
    // in a square box, never a blank one.
    const chart = chartTextLines(el);
    const label = chart
      ? [chart.heading, ...chart.rows].join('\n')
      : (el.label ?? '').trim() || BLANK_LABEL;
    const shape = chart ? 'square' : el.type === 'shape' ? (el.shape ?? 'square') : 'square';
    return `${indent}${mermaidNodeText(mid, label, shape)}`;
  };

  const lines: string[] = ['flowchart TD'];
  const writeFrame = (f: BoxedShape, indent: string) => {
    const title = (f.label ?? '').trim() || BLANK_LABEL;
    lines.push(`${indent}subgraph ${idMap.get(f.id)!}["${escapeLabel(title)}"]`);
    for (const inner of childFrames.get(f.id) ?? []) writeFrame(inner, `${indent}  `);
    for (const n of nodes) if (frameOf.get(n.id) === f.id) lines.push(nodeLine(n, `${indent}  `));
    lines.push(`${indent}end`);
  };
  for (const f of childFrames.get(undefined) ?? []) writeFrame(f, '  ');
  for (const n of nodes) if (!frameOf.has(n.id)) lines.push(nodeLine(n, '  '));

  for (const el of elements) {
    if (el.type !== 'arrow') continue;
    let from = el.from.kind === 'pinned' ? idMap.get(el.from.elementId) : undefined;
    let to = el.to.kind === 'pinned' ? idMap.get(el.to.elementId) : undefined;
    if (!from || !to) continue; // free / on-arrow endpoints have no node to name
    let ends: 'to' | 'none' | 'both';
    const rawEnds = el.arrowEnds ?? 'to';
    if (rawEnds === 'from') {
      // Head at the from end: Mermaid has no lone back-arrow, so swap the
      // endpoints — same picture, same graph.
      [from, to] = [to, from];
      ends = 'to';
    } else {
      ends = rawEnds;
    }
    const op = edgeOperator(el, ends);
    const label = typeof el.label === 'string' ? el.label.trim() : '';
    // `|` delimits the label, so one inside it is written as Mermaid's entity
    // code: raw, `yes|no` closed the label early and the rest parsed as a node.
    const edgeLabel = escapeLabel(label).replace(/\|/g, '#124;');
    lines.push(`  ${from} ${op}${label ? `|${edgeLabel}|` : ''} ${to}`);
  }

  // Each node's own colours as `style` lines; the import skips them (the tab theme owns colours there).
  for (const n of nodes) {
    const style = mermaidStyle(n);
    if (style) lines.push(`  style ${idMap.get(n.id)!} ${style}`);
  }

  // URL element links round-trip as `click` lines (docs/specs/020-import-export/mermaid.md). Other link
  // kinds (tab / element / document) are livediagram-internal and have no
  // Mermaid meaning.
  for (const n of nodes) {
    if (n.link?.kind === 'url') {
      lines.push(`  click ${idMap.get(n.id)!} "${n.link.url.replace(/"/g, '%22')}"`);
    }
  }
  return lines.join('\n') + '\n';
}
