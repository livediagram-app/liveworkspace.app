// The engine an agent changeset runs on, over the shared document elements (docs/specs/024-agents/edit-operations.md in
// each document product): both forms of the edit operations, applied to a tab, and `replace`. A product binds its
// fields, validators, pages and templates once (`createEditOperations`).
import type { Tab } from '@liveworkspace/document-model';
import type { EditRejection, ResultLine } from '../wire';
import { applyEditOperations } from './apply';
import { elementFormatText, elementKindsText } from './element-format';
import { resultFooterFor } from './format-results';
import { parseEditOperations } from './parse';
import { validateEditOperation, validateEditOperations } from './parse-json';
import { applyReplace } from './replace';
import type { EditRules, ReplaceRules } from './rules';
import type {
  ApplyOptions,
  ApplyOutcome,
  EditLog,
  ParseOutcome,
  EditOperation,
  ReplaceBody,
  ReplaceOptions,
  ResultFooter,
} from './types';

export type { EditRules, PagedTab, ReplaceRules } from './rules';
export { addableKinds, SCHEMA_KIND_MAX_TOKENS } from './element-format';
export { formatResultLines } from './format-results';
export { formatRejections } from './rejections';
export { EDIT_MAX_ERRORS, EDIT_OPERATION_NAMES, type EditOperationName } from './vocabulary';
export type {
  AddElementOperation,
  AddKindOperation,
  AddOperation,
  ConnectOperation,
  Fields,
  InsertOperation,
  LayoutOperation,
  MoveOperation,
  OrderOperation,
  Placement,
  RewireOperation,
  TestOperation,
  UnwrapOperation,
  ApplyOptions,
  ApplyOutcome,
  ApplyRejection,
  ApplySuccess,
  EditLog,
  EditOperation,
  FieldValue,
  ParseOutcome,
  ReplaceBody,
  ReplaceOptions,
  ResultFooter,
  RmOperation,
  Selector,
  SetOperation,
} from './types';

export type EditOperations<T extends Tab, R extends EditRejection, L extends ResultLine> = {
  applyEditOperations: (
    tab: T,
    operations: readonly EditOperation[],
    options?: ApplyOptions,
  ) => ApplyOutcome<T, R, L>;
  applyReplace: (
    tab: T | null,
    body: ReplaceBody,
    options: ReplaceOptions,
  ) => ApplyOutcome<T, R, L>;
  parseEditOperations: (text: string, log?: EditLog) => ParseOutcome<R>;
  validateEditOperation: (raw: unknown, operation: number) => EditOperation | R;
  validateEditOperations: (raw: readonly unknown[]) => ParseOutcome<R>;
  elementFormatText: (kind: string) => string | null;
  elementKindsText: () => string;
  formatResultFooter: (footer: ResultFooter) => string;
};

/** The engine as one product runs it. `T`, `R` and `L` are the product's own tab, refusals and result lines: `R` and
 *  `L` may leave out what its rules never answer (`text_only` with no `refusalOf`, `held` with no `heldWith`). */
export function createEditOperations<
  T extends Tab,
  R extends EditRejection = EditRejection,
  L extends ResultLine = ResultLine,
>(rules: EditRules & ReplaceRules): EditOperations<T, R, L> {
  return {
    applyEditOperations: (tab, operations, options) =>
      applyEditOperations(rules, tab, operations, options) as ApplyOutcome<T, R, L>,
    applyReplace: (tab, body, options) =>
      applyReplace(rules, tab, body, options) as ApplyOutcome<T, R, L>,
    parseEditOperations: (text, log) => parseEditOperations(text, log) as ParseOutcome<R>,
    validateEditOperation: (raw, operation) =>
      validateEditOperation(raw, operation) as EditOperation | R,
    validateEditOperations: (raw) => validateEditOperations(raw) as ParseOutcome<R>,
    elementFormatText: (kind) => elementFormatText(rules, kind),
    elementKindsText: () => elementKindsText(rules),
    formatResultFooter: resultFooterFor(rules.app),
  };
}
