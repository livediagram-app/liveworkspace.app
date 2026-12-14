// Data-linked shapes in the editor (docs/specs/009-elements/data-links.md, blueprint "Store and render"): which plan
// read a link needs, each shape's view from the reads, and the shape as a reader sees it. Pure.
import {
  evaluateDataLink,
  isSelfDrawingShape,
  withMatchedLook,
  type DataLinkEval,
  type DataRecordIndex,
  type Element,
  type ShapeDataLink,
  type ShapeElement,
} from '@livediagram/document';
import type { PlanRecordsAsk, PlanRecordsRead } from '@liveworkspace/index-client';

export type DataSourceStatus =
  | { state: 'reading' }
  | { state: 'live'; read: PlanRecordsRead; index: DataRecordIndex }
  // The person cannot open the plan (or the Sheet or Board is gone from their reach).
  | { state: 'locked' }
  // Any other failure; the last read's names kept for the corner badge.
  | { state: 'paused'; name?: string };

export type DataLinkView = { link: ShapeDataLink; key: string } & (
  | { state: 'reading' | 'locked' | 'paused' }
  | { state: 'missing'; read: PlanRecordsRead }
  | { state: 'live'; read: PlanRecordsRead; eval: DataLinkEval }
);

export type LinkedShape = ShapeElement & { dataLink: ShapeDataLink };

export const askOf = (link: ShapeDataLink): PlanRecordsAsk =>
  link.source.kind === 'card'
    ? { kind: 'cards', boardId: link.source.boardId }
    : { kind: 'rows', sheetId: link.source.sheetId };

// One read per plan and Sheet (or plan and Board), however many shapes follow it.
export function sourceKey(link: ShapeDataLink): string {
  const ask = askOf(link);
  return `${link.plan}|${ask.kind}|${ask.kind === 'rows' ? ask.sheetId : ask.boardId}`;
}

// The room's `source-changed` frame names a plan and its changed Sheets (`cards` for any card).
export function frameTouches(link: ShapeDataLink, planId: string, ids: readonly string[]): boolean {
  if (link.plan !== planId) return false;
  const ask = askOf(link);
  return ids.includes(ask.kind === 'rows' ? ask.sheetId : 'cards');
}

export const isLinkedShape = (el: Element): el is LinkedShape =>
  el.type === 'shape' && el.dataLink !== undefined && !isSelfDrawingShape(el.shape);

export function linkedShapesOn(elements: readonly Element[]): LinkedShape[] {
  return elements.filter(isLinkedShape);
}

export function viewOf(link: ShapeDataLink, status: DataSourceStatus | undefined): DataLinkView {
  const key = sourceKey(link);
  if (!status || status.state === 'reading') return { link, key, state: 'reading' };
  if (status.state === 'locked') return { link, key, state: 'locked' };
  if (status.state === 'paused') return { link, key, state: 'paused' };
  const result = evaluateDataLink(link, status.index);
  if (!result.record) return { link, key, state: 'missing', read: status.read };
  return { link, key, state: 'live', read: status.read, eval: result };
}

// What a view shows (its record's values, the matched rule, label and badge; never the read's time), so a read that
// changes nothing a shape shows hands back the same view object and re-renders nothing.
export function viewSignature(v: DataLinkView): string {
  if (v.state === 'live')
    return `live|${v.read.fields.join('\u0000')}|${v.eval.record?.id}|${v.eval.record?.values.join('\u0000')}|${v.eval.matched}|${v.eval.label}|${v.eval.badge}|${v.read.itemName}|${v.read.sourceName}`;
  if (v.state === 'missing') return `missing|${v.read.sourceName}`;
  return v.state;
}

// The shape as this reader sees it: the matched rule's look over its stored colours, before any Editor saves it.
export function seenWithLook<E extends Element>(el: E, view: DataLinkView | undefined): E {
  if (!view || view.state !== 'live' || el.type !== 'shape') return el;
  return withMatchedLook(el as E & ShapeElement, view.eval.matched);
}

// The shapes whose matched rule moved from what their colours carry: what an Editor's session saves quietly.
export function shapesToRestyle(
  shapes: readonly LinkedShape[],
  views: ReadonlyMap<string, DataLinkView>,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const el of shapes) {
    const v = views.get(el.id);
    if (v?.state !== 'live') continue;
    if ((el.dataLink.shown ?? -1) !== v.eval.matched) out.set(el.id, v.eval.matched);
  }
  return out;
}

// A record's colour dot: the matched look's border, else its fill.
export const dotOf = (v: DataLinkView | undefined): string | undefined =>
  v?.state === 'live' ? (v.eval.look?.stroke ?? v.eval.look?.fill) : undefined;

// Where a record sits, as people say it: "Row 4 · Services", "WI-12 · Roadmap".
export function placeOf(v: DataLinkView): string | null {
  if (v.state !== 'live') return null;
  const n = v.eval.record?.n ?? '';
  return v.read.kind === 'rows' ? `Row ${n} · ${v.read.sourceName}` : `${n} · ${v.read.sourceName}`;
}
