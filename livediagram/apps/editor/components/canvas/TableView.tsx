import {
  defaultStrokeColor,
  defaultTextColor,
  type ElementLink,
  type TableElement,
} from '@livediagram/document';
import {
  createTableView,
  plainColumns,
  gridTrackTemplate,
} from '@liveworkspace/workbench/components/canvas/TableView';
import { useCanvasSurface } from '@liveworkspace/workbench/components/canvas/CanvasSurfaceContext';
import { useTableStructure } from '@liveworkspace/workbench/components/canvas/useTableStructure';
import { TableCellMenu } from '@/components/canvas/TableCellMenu';
import { TableCellView } from '@/components/canvas/TableCellView';
import { useTableAnimation } from '@/components/canvas/useTableAnimation';
import { holdsCopiedElements } from '@/lib/clipboard-payload';
import { excalidrawTextFromPaste } from '@/lib/excalidraw-paste';

export { gridTrackTemplate };

// A table as an editable grid (docs/specs/008-canvas/canvas-and-palette.md "Table"), shared by the editors and bound to
// this one's cell, cell menu and colours.
export const TableView = createTableView<TableElement, ElementLink>({
  CellView: TableCellView,
  CellMenu: TableCellMenu,
  useSurface: useCanvasSurface,
  defaultStrokeColor,
  defaultTextColor,
  // Copied elements, or an Excalidraw scene, are the canvas's.
  isCanvasPaste: (text, data) =>
    holdsCopiedElements(text) || excalidrawTextFromPaste(data) !== null,
  useStructure: useTableStructure,
  useAnimation: useTableAnimation,
  columnLook: plainColumns,
});
