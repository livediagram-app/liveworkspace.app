import type { ReactNode } from 'react';
import { commentsFieldsOf, type ItemTypeDef } from '@liveplanner/items';

// A tab's fields with sections (Blocked By, Linked as) placed before its first Comments field (or last when it has
// none).
export function tabFieldsWithInserted(
  type: ItemTypeDef,
  fields: readonly string[],
  mainField: (f: string) => ReactNode,
  sections: readonly ReactNode[],
): ReactNode[] {
  const comments = new Set(commentsFieldsOf(type));
  const at = fields.findIndex((f) => comments.has(f));
  const cut = at < 0 ? fields.length : at;
  return [...fields.slice(0, cut).map(mainField), ...sections, ...fields.slice(cut).map(mainField)];
}
