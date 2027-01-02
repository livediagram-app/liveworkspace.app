// Text serialisation of a Tab: the non-visual export formats (JSON snapshot and Markdown outline), shared by the
// editor's Export dialog and the CLI's export. They share nothing with a rasteriser beyond the Tab data model.

import { withCoarsePictures } from '@liveworkspace/model-core/coarse-picture';
import { elementKindLabel } from './element-kind-label';
import { isBoxed, type ArrowElement, type BoxedElement, type Tab } from './index';
import { visibleLayerElements } from './layers';
import { chartTextLines, type ChartText } from './chart-text';

// ---------------------------------------------------------------------
// File (JSON)
// ---------------------------------------------------------------------

// Wraps the Tab in a small envelope with a schema-version field so
// the import path (#11) can detect the format and forward-migrate
// across future schema breaks.
//
// `schemaVersion` is intentionally numeric + monotonic — when the
// Tab shape changes incompatibly we bump it; the import path checks
// `<= CURRENT` and either accepts or refuses with a clear error.
// 2: freehand points are packed (docs/specs/006-document/stroke-points.md); a version 1 file
// imports through the stored-tab migration, and an older editor refuses a version 2 file.
export const TAB_SCHEMA_VERSION = 2;

export type ExportedTabEnvelope = {
  schemaVersion: number;
  kind: 'livediagram.tab';
  exportedAt: number;
  tab: Tab;
};

// The JSON envelope as a string — shared by the Blob download and the
// export dialog's view/copy panel (docs/specs/020-import-export/mermaid.md), which shows the same text
// in an editable box.
export function tabToJsonText(tab: Tab): string {
  const envelope: ExportedTabEnvelope = {
    schemaVersion: TAB_SCHEMA_VERSION,
    kind: 'livediagram.tab',
    exportedAt: Date.now(),
    tab,
  };
  // A tab kept in this browser may hold an embedded file's picture from before: a file carries it coarse at most.
  return withCoarsePictures(JSON.stringify(envelope, null, 2));
}

// ---------------------------------------------------------------------
// Text serialisation of a Tab
// ---------------------------------------------------------------------

// ---------------------------------------------------------------------
// Markdown
// ---------------------------------------------------------------------

// A label on one line: a list item's text ends at a blank line, so a note of two paragraphs would fall out of its item.
const oneLine = (text: string | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();

// What an element holds beside its label, a line each: a chart's data, a table's rows, an entity's fields. Null for
// one that holds nothing but its label.
function contentLines(el: BoxedElement): ChartText | null {
  if (el.type === 'table') {
    const rows = el.cells.map((row) => row.map(oneLine)).filter((row) => row.some(Boolean));
    return rows.length > 0
      ? { heading: elementKindLabel(el), rows: rows.map((r) => r.join(' | ')) }
      : null;
  }
  if (el.type === 'shape' && el.shape === 'entity') {
    const rows = (el.entityFields ?? [])
      .map((f) => [oneLine(f.name), oneLine(f.type)].filter(Boolean).join(': '))
      .filter(Boolean);
    return rows.length > 0 ? { heading: elementKindLabel(el), rows } : null;
  }
  return chartTextLines(el);
}

// Extracts every labelled boxed element + every labelled arrow into
// a tree-like markdown document. Reading order: top-to-bottom by y,
// then left-to-right by x. That matches how a person would scan the
// canvas and produces a usable export even for non-tree layouts.
//
// Connections list every arrow that joins two elements, keyed off its endpoints so the connection survives the
// flattening: a labelled one with its label in italics, an unlabelled one as the plain edge (`- Checkout → Enter card
// details`). On a flowchart the arrows are the content: the main path carries no labels, and leaving it out kept
// only the side branches (issue #985). A free line that joins nothing, with no label, says nothing and stays out.
// The markdown outline as a string — shared by the Blob download and the
// export dialog's view/copy panel (docs/specs/020-import-export/mermaid.md).
export function tabToMarkdownText(tab: Tab): string {
  const lines: string[] = [];
  lines.push(`# ${tab.name || 'Untitled tab'}`);
  lines.push('');

  // Use isBoxed instead of an inline kind list so a future
  // BoxedElement variant (FreehandElement landed via this gap)
  // doesn't silently drop out of the markdown export. The tag
  // computation below already falls back to `(<type>)` for any
  // non-shape kind.
  // Hidden layers drop out, as from every other export (docs/specs/006-document/layers.md): what you see is
  // what you export. An arrow pinned to a hidden element goes with it, as in the Mermaid export.
  const visible = visibleLayerElements(tab.elements, tab.layers);
  const shown = visible === tab.elements ? null : new Set(visible.map((e) => e.id));
  const pinnedToHidden = (end: ArrowElement['from']) =>
    !!shown && end.kind === 'pinned' && !shown.has(end.elementId);
  const boxed = visible.filter(isBoxed);
  const arrows = visible.filter(
    (e): e is ArrowElement =>
      e.type === 'arrow' && !pinnedToHidden(e.from) && !pinnedToHidden(e.to),
  );
  // A chart, legend or Sankey diagram has no label: it is listed by what it shows, its type over its rows
  // (docs/specs/009-elements/pie-chart.md), and so are a table and an entity, so a tab holding only those is not
  // "no labelled content".
  const listed = boxed.filter((b) => oneLine(b.label) || contentLines(b));
  listed.sort((a, b) => a.y - b.y || a.x - b.x);
  if (listed.length > 0) {
    lines.push('## Elements');
    lines.push('');
    for (const b of listed) {
      const tag = b.type === 'shape' ? `(${b.shape})` : `(${b.type})`;
      const content = contentLines(b);
      lines.push(`- **${oneLine(b.label) || content?.heading}** ${tag}`);
      for (const row of content?.rows ?? []) lines.push(`  - ${row}`);
    }
    lines.push('');
  }

  const connections = arrows.filter(
    (a) =>
      (a.label && a.label.trim().length > 0) ||
      (a.from.kind === 'pinned' && a.to.kind === 'pinned'),
  );
  if (connections.length > 0) {
    const byId = new Map(boxed.map((b) => [b.id, b]));
    lines.push('## Connections');
    lines.push('');
    for (const a of connections) {
      const fromLabel = endpointLabel(a.from, byId);
      const toLabel = endpointLabel(a.to, byId);
      const label = oneLine(a.label);
      lines.push(label ? `- *${label}*: ${fromLabel} → ${toLabel}` : `- ${fromLabel} → ${toLabel}`);
    }
    lines.push('');
  }

  if (listed.length === 0 && connections.length === 0) {
    lines.push('_No labelled content._');
  }
  return lines.join('\n');
}

function endpointLabel(
  endpoint: ArrowElement['from'],
  boxed: ReadonlyMap<string, BoxedElement>,
): string {
  if (endpoint.kind === 'pinned') {
    const target = boxed.get(endpoint.elementId);
    return (target && (oneLine(target.label) || contentLines(target)?.heading)) || '?';
  }
  if (endpoint.kind === 'on-arrow') return '(arrow)';
  return `(${Math.round(endpoint.x)}, ${Math.round(endpoint.y)})`;
}
