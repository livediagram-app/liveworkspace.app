// @liveknowledge/edit-operations: the engine a changeset runs on
// (docs/specs/024-agents/edit-operations.md, blueprint "Interfaces and contracts"): both forms of
// the edit operations, applied to a tab, and `replace`.

import type { EditRejection, ResultLine } from '@liveknowledge/api-schema';
import type { Tab } from '@liveknowledge/document';
import type * as engine from '@liveworkspace/edit-operations/document';

export {
  addableKinds,
  EDIT_MAX_ERRORS,
  EDIT_OPERATION_NAMES,
  formatRejections,
  formatResultLines,
  SCHEMA_KIND_MAX_TOKENS,
  type EditOperationName,
} from '@liveworkspace/edit-operations/document';
export {
  applyEditOperations,
  applyReplace,
  elementFormatText,
  elementKindsText,
  formatResultFooter,
  parseEditOperations,
  validateEditOperation,
  validateEditOperations,
} from './engine';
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
  EditLog,
  EditOperation,
  FieldValue,
  ReplaceBody,
  ReplaceOptions,
  ResultFooter,
  RmOperation,
  Selector,
  SetOperation,
} from '@liveworkspace/edit-operations/document';
export type ApplyOutcome = engine.ApplyOutcome<Tab, EditRejection, ResultLine>;
export type ApplyRejection = engine.ApplyRejection<EditRejection>;
export type ApplySuccess = engine.ApplySuccess<Tab, ResultLine>;
export {
  EDIT_REJECTION_CODES,
  type EditRejection,
  type EditRejectionCode,
  type EditWarning,
  type EditWarningCode,
  type FieldChange,
  type ResultLine,
} from '@liveknowledge/api-schema';
export * from './pages';
