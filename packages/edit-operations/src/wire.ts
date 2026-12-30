// What an edit engine over the shared document elements answers (docs/specs/024-agents/blueprints/edit-operations.md in
// each document product): its refusals, warnings and result lines. A product's api-schema publishes these, or a
// narrower form of them where it never answers with one (no flashcards to refuse for, no containers that take what they
// hold).

// A changeset's cap on operations (EO3).
export const CHANGESET_MAX_OPERATIONS = 500;

export const EDIT_REJECTION_CODES = [
  'parse_error',
  'unknown_operation',
  'target_not_found',
  'target_ambiguous',
  'unknown_field',
  'invalid_value',
  'id_taken',
  'arrow_exists',
  'not_connected',
  'element_locked',
  'text_only',
  'test_failed',
  'changeset_conflict',
  'elements_held',
  'invalid_result',
  'too_large',
] as const;
export type EditRejectionCode = (typeof EDIT_REJECTION_CODES)[number];

export const EDIT_WARNING_CODES = [
  'no_base',
  'shape_coerced',
  'value_coerced',
  'label_capped',
  'colour_overrides_theme',
  'arrows_freed',
] as const;
export type EditWarningCode = (typeof EDIT_WARNING_CODES)[number];

// A named refusal. `operation` is 1-based among the operations (comments and blank lines not
// counted); `op` the refused operation in its canonical line form; `line` / `column` for a parse
// error. `details` and `hint` are the indented lines the formatter prints under the header.
export type EditRejection = {
  code: EditRejectionCode;
  operation?: number;
  op?: string;
  line?: number;
  column?: number;
  details: string[];
  hint?: string;
};

export type EditWarning = { code: EditWarningCode; ref?: string; message: string };

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

// One change on a `~` line. Positions use the key `at` with `[x, y]`, arrow ends `from` / `to`
// with a ref or `[x, y]` for a free end, fit to label `widened` / `taller` with the sizes.
export type FieldChange = { key: string; from?: JsonValue; to?: JsonValue };

export type ResultLine =
  | {
      mark: '+';
      ref: string;
      kind: string;
      label?: string;
      at?: [number, number];
      size?: [number, number];
      ends?: [string, string];
      styleOf?: string;
    }
  | { mark: '~'; ref: string; changes: FieldChange[] }
  | {
      mark: '-';
      ref: string;
      kind: string;
      label?: string;
      ends?: [string, string];
      reason?: 'pinned' | 'unwrapped' | 'held';
      pinnedTo?: string;
      // With `reason: 'held'`: the container whose removal took it.
      heldBy?: string;
    }
  | {
      mark: '»';
      refs: string[];
      delta?: [number, number];
      reason: 'make room' | 'carried' | 'laid out';
      // How `layout` laid them out; a direction only for the flow style.
      layout?: { style: 'flow' | 'tree' | 'mindmap'; direction?: 'down' | 'right' };
    }
  | { mark: 'container'; ref: string; joined: string[]; left: string[] }
  | { mark: '!'; warning: EditWarning };
