// Every stored field of every element type (docs/specs/024-agents/blueprints/edit-operations.md "Fields and values"):
// the shared table (@liveworkspace/document-model/element-fields) with this product's own fields in it, held to this
// product's types: the build fails when one gains a field its list does not have.
import {
  ELEMENT_FIELD_NAMES as SHARED_FIELD_NAMES,
  fieldsWith,
} from '@liveworkspace/document-model/element-fields';
import { elementFieldLookup, fieldsOf } from '@liveworkspace/element-model/element-fields';
import type { ShapeElement, TableElement, TextElement } from './element-types';
import type { Element } from './index';

export const ELEMENT_FIELD_NAMES = {
  ...SHARED_FIELD_NAMES,
  shape: fieldsOf<ShapeElement>()(
    fieldsWith(SHARED_FIELD_NAMES.shape, {
      container: 'shape',
      progressHidePercent: 'progressAnimRepeat',
      chartAxisFromData: 'chartAxis',
    }),
  ),
  text: fieldsOf<TextElement>()(fieldsWith(SHARED_FIELD_NAMES.text, { backdrop: 'shadow' })),
  table: fieldsOf<TableElement>()(
    fieldsWith(SHARED_FIELD_NAMES.table, { tableRules: 'highlightColumn' }),
  ),
} satisfies { readonly [T in Element['type']]: readonly string[] };

const lookup = elementFieldLookup(ELEMENT_FIELD_NAMES);

// True when `key` is a stored field of elements of `type`; never for a prototype key.
export function isElementFieldName(type: Element['type'], key: string): boolean {
  return lookup(type, key);
}
