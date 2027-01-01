import {
  defaultStrokeColor,
  defaultTextColor,
  type ElementLink,
  type TableElement,
} from '@livedesign/design';
import {
  createTableView,
  plainColumns,
  gridTrackTemplate,
} from '@liveworkspace/workbench/components/canvas/TableView';
import { useElementSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { useTableStructure } from '@liveworkspace/workbench/components/canvas/useTableStructure';
import { TableCellMenu } from '@/components/canvas/TableCellMenu';
import { TableCellView } from '@/components/canvas/TableCellView';
import { useTableAnimation } from '@/components/canvas/useTableAnimation';
import { holdsCopiedElements } from '@/lib/clipboard-payload';

export { gridTrackTemplate };

// A table as an editable grid (docs/specs/008-canvas/canvas-and-palette.md "Table"), shared by the editors and bound to
// this one's cell, cell menu and colours.
export const TableView = createTableView<TableElement, ElementLink>({
  CellView: TableCellView,
  CellMenu: TableCellMenu,
  useSurface: useElementSurface,
  defaultStrokeColor,
  defaultTextColor,
  isCanvasPaste: holdsCopiedElements,
  useStructure: useTableStructure,
  useAnimation: useTableAnimation,
  columnLook: plainColumns,
});
