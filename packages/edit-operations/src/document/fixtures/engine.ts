// The engine as a product with nothing of its own binds it, for the suites.
import {
  ELEMENT_FIELD_NAMES,
  elementValidationIssue,
  isValidTab,
  type Element,
  type Tab,
} from '@liveworkspace/document-model';
import { roomBoxesOf } from '@liveworkspace/element-model/text-fit';
import * as apply from '../apply';
import * as fields from '../fields';
import type { EditRules } from '../rules';
import * as state from '../state';
import type { ApplyOptions, EditLog, EditOperation } from '../types';

export { parseEditOperations } from '../parse';

export const testRules: EditRules = {
  app: 'appname',
  fieldNames: ELEMENT_FIELD_NAMES,
  elementValidationIssue,
  isValidTab,
  textRoomOf: (_tab, elements) => roomBoxesOf(elements),
};

export const applyEditOperations = (
  tab: Tab,
  operations: readonly EditOperation[],
  options?: ApplyOptions,
) => apply.applyEditOperations(testRules, tab, operations, options);

export const createState = (tab: Tab, options: ApplyOptions, log: EditLog) =>
  state.createState(testRules, tab, options, log);

export const writeFieldsOnto = <T extends Element>(
  el: T,
  ...rest: Parameters<typeof fields.writeFieldsOnto> extends [unknown, unknown, ...infer Rest]
    ? Rest
    : never
) => fields.writeFieldsOnto(testRules, el, ...rest);
