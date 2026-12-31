import type { EditableTable } from '../../components/canvas/table-cells';

/** An empty table, for the cell editing hooks' tests. */
export const blankTable = (rows = 3, cols = 3): EditableTable => ({
  id: 'table',
  width: 300,
  height: 120,
  cells: Array.from({ length: rows }, () => Array.from({ length: cols }, () => '')),
});
