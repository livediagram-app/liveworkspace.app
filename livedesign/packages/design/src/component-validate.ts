// The shared check of a main, and of a patch to one: what the api accepts on a component write.
import type { ComponentPatch } from './component-patch';
import type { DesignComponent } from './components';
import {
  isName,
  isValidCanvasComponent,
  validMainElements,
} from '@liveworkspace/design-model/component-validate';
import { MAX_COMPONENT_ELEMENTS } from '@liveworkspace/design-model/components';
import { isRecord } from '@liveworkspace/model-core/is-record';
import { isNonEmptyStr } from '@liveworkspace/model-core/validate-primitives';

export * from '@liveworkspace/design-model/component-validate';

export const isValidDesignComponent = isValidCanvasComponent as (
  v: unknown,
) => v is DesignComponent;

const isIdList = (v: unknown) =>
  Array.isArray(v) && v.length <= MAX_COMPONENT_ELEMENTS && v.every(isNonEmptyStr);

/** Whether a value is a well-formed patch (its result is checked again with isValidDesignComponent). */
export function isValidComponentPatch(v: unknown): v is ComponentPatch {
  if (!isRecord(v)) return false;
  for (const k of Object.keys(v))
    if (!['name', 'archived', 'upsert', 'remove', 'order'].includes(k)) return false;
  if (v.name !== undefined && !isName(v.name)) return false;
  if (v.archived !== undefined && typeof v.archived !== 'boolean') return false;
  if (v.upsert !== undefined && !validMainElements(v.upsert)) return false;
  if (v.remove !== undefined && !isIdList(v.remove)) return false;
  if (v.order !== undefined && !isIdList(v.order)) return false;
  return true;
}
