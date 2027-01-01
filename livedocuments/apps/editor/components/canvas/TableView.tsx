import {
  defaultStrokeColor,
  defaultTextColor,
  TABLE_HEADER_BASE,
  tableHighlightColours,
  type CanvasSurface,
  type ElementLink,
  type TableElement,
} from '@livedocuments/document';
import {
  createTableView,
  type TableColumnLook,
  gridTrackTemplate,
} from '@liveworkspace/workbench/components/canvas/TableView';
import { useElementSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { useTableStructure } from '@liveworkspace/document-editor/components/canvas/useTableStructure';
import { TableCellMenu } from '@/components/canvas/TableCellMenu';
import { TableCellView, type TableColumnCtx } from '@/components/canvas/TableCellView';
import { useTableAnimation } from '@/components/canvas/useTableAnimation';
import { holdsCopiedElements } from '@/lib/clipboard-payload';

export { gridTrackTemplate };

// The recommended column (docs/specs/009-elements/comparison-tables.md "Highlight a column").
// Rules between rows only (canvas-and-palette.md "Table rules"): no column rules, no frame, and the highlighted
// column a quiet wash with no frame or accent header.
function columnLook(
  element: TableElement,
  { cols, stroke, surface }: { cols: number; stroke: string; surface: CanvasSurface },
): TableColumnLook<TableColumnCtx> {
  const highlightColumn =
    element.highlightColumn !== undefined && element.highlightColumn < cols
      ? element.highlightColumn
      : -1;
  const highlight = highlightColumn >= 0 ? tableHighlightColours(stroke) : null;
  const rowsOnly = element.tableRules === 'rows';
  return {
    cells: { rowsOnly, highlightColumn, highlight, surface, paper: TABLE_HEADER_BASE[surface] },
    framed: !rowsOnly,
    columnFrame:
      highlight && !rowsOnly ? { column: highlightColumn, colour: highlight.frame } : null,
  };
}

// A table as an editable grid (docs/specs/008-canvas/canvas-and-palette.md "Table"), shared by the editors and bound to
// this one's cell, cell menu and colours.
export const TableView = createTableView<TableElement, ElementLink, TableColumnCtx>({
  CellView: TableCellView,
  CellMenu: TableCellMenu,
  useSurface: useElementSurface,
  defaultStrokeColor,
  defaultTextColor,
  isCanvasPaste: holdsCopiedElements,
  useStructure: useTableStructure,
  useAnimation: useTableAnimation,
  columnLook,
});
