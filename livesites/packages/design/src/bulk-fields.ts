// A Bulk Create template's fields (docs/specs/007-editor/bulk-create.md "Fields"; pages-mode.md "A page"): which
// elements on the page take which column, kept on the page (`Page.bulkFields`) so the next run reuses them. A leaf
// module (no imports from the page model), so the page reader can read them.

/** The most fields one template keeps. */
export const BULK_FIELDS_MAX = 50;
/** The longest element id and column name a field keeps. */
export const BULK_FIELD_ID_MAX = 64;
export const BULK_FIELD_COLUMN_MAX = 200;

/** Element id to column name. */
export type BulkFields = Record<string, string>;

/** A stored page's fields, keeping each well-formed entry (at most BULK_FIELDS_MAX); undefined when none is left. */
export function parseBulkFields(v: unknown): BulkFields | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const out: BulkFields = {};
  let n = 0;
  for (const [id, column] of Object.entries(v as Record<string, unknown>)) {
    if (n >= BULK_FIELDS_MAX) break;
    if (id === '' || id.length > BULK_FIELD_ID_MAX) continue;
    if (typeof column !== 'string') continue;
    const name = column.trim();
    if (name === '' || name.length > BULK_FIELD_COLUMN_MAX) continue;
    out[id] = name;
    n++;
  }
  return n > 0 ? out : undefined;
}
