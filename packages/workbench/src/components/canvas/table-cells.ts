import type { TableGrid } from '@liveworkspace/element-model/table';

/** The table fields the cell editing hooks read, as every product's table stores them: its own type is handed in and
 *  handed back. */
export type EditableTable = TableGrid & {
  id: string;
  width: number;
  height: number;
  locked?: boolean;
};

/** A cell's key in the selection's set. */
export const cellKey = (r: number, c: number): string => `${r}:${c}`;
