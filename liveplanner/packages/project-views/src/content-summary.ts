// What a content kind holds, briefly (docs/specs/024-agents/blueprints/project-views.md "Content
// summaries", VW18 to VW21).
import { flowRangeOf, isFlowView, type Element } from '@liveplanner/project';
import { arrayField, isObject, listOf, stringField } from './fields';
import { cellText } from './text';
import { shapeKindOf } from './view-attribute';

// Columns are the longest row's length (E26); the first row's missing cells print empty.
function tableSummary(el: Element): string {
  const rows = arrayField(el, 'cells').map(listOf);
  const cols = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (rows.length === 0 || cols === 0) return `${rows.length}x${cols}`;
  const header = Array.from({ length: cols }, (_, i) => {
    const cell: unknown = rows[0]![i];
    return cellText(typeof cell === 'string' ? cell : '');
  });
  return `${rows.length}x${cols} ${header.join(' | ')}`;
}

// A Plan board (docs/specs/026-plan/plan-board.md): its columns by name; its cards are items.
function planBoardSummary(el: Element): string {
  const setup = (el as { planBoard?: { columns?: unknown } }).planBoard;
  const columns = Array.isArray(setup?.columns) ? setup.columns.filter(isObject) : [];
  // Each name escaped as a table cell: a newline or `|` in a name never forges a line or a column.
  return `columns=${columns.map((c) => cellText(stringField(c, 'name') ?? '?')).join('|')}`;
}

export function contentSummaryOf(el: Element): string | null {
  switch (shapeKindOf(el)) {
    case 'table':
      return tableSummary(el);
    case 'pie-chart':
    case 'bar-chart':
      return `slices=${arrayField(el, 'pieSlices').length}`;
    case 'line-chart':
      return `series=${arrayField(el, 'lineSeries').length} x=${arrayField(el, 'lineCategories').length}`;
    case 'plan-board':
      return planBoardSummary(el);
    case 'plan-card': {
      const card = (el as { planCard?: { itemId?: unknown } }).planCard;
      return `item=${typeof card?.itemId === 'string' && card.itemId ? cellText(card.itemId) : 'none'}`;
    }
    case 'plan-view': {
      const settings = (el as { planView?: { view?: unknown; rangeDays?: unknown } }).planView;
      const view = settings?.view;
      const shown = `view=${typeof view === 'string' ? cellText(view) : 'none'}`;
      // A flow chart's range, always named (docs/specs/026-plan/plan-views.md "Flow charts"): 30 when unset.
      return settings && isFlowView(view) ? `${shown} rangeDays=${flowRangeOf(settings)}` : shown;
    }
    case 'plan-sheet': {
      const sheet = (el as { planSheet?: { sheetId?: unknown } }).planSheet;
      return `sheet=${typeof sheet?.sheetId === 'string' && sheet.sheetId ? cellText(sheet.sheetId) : 'none'}`;
    }
    default:
      return null;
  }
}
