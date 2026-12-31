// How everything stored is read (livepeople/docs/specs/006-person/records.md): field by field, naming the one that is wrong.

/** The only thing the readers throw: the field that is wrong. */
export class Wrong extends Error {}

export type Fields = Record<string, unknown>;
export const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function check<T>(field: string, value: unknown, is: (value: unknown) => value is T): T {
  if (!is(value)) throw new Wrong(field);
  return value;
}
export const orNull =
  <T>(is: (value: unknown) => value is T) =>
  (value: unknown): value is T | null =>
    value === null || is(value);

export const upTo =
  (max: number) =>
  (value: unknown): value is string =>
    typeof value === 'string' && value.length <= max;
export const written =
  (max: number) =>
  (value: unknown): value is string =>
    upTo(max)(value) && value.trim() !== '';
export const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
export const isId = written(64);
/** A list of rows with an id each, no id twice. */
export function rows<T extends { id: string }>(
  field: string,
  value: unknown,
  max: number,
  read: (row: Fields) => T,
): T[] {
  if (!Array.isArray(value) || value.length > max) throw new Wrong(field);
  const list = value.map((row) => read(check(field, row, isFields)));
  if (new Set(list.map(({ id }) => id)).size !== list.length) throw new Wrong(field);
  return list;
}

/** What `read` made, or the field that was wrong. */
export function attempt<T>(read: () => T): { ok: true; value: T } | { ok: false; why: string } {
  try {
    return { ok: true, value: read() };
  } catch (error) {
    return { ok: false, why: (error as Wrong).message };
  }
}
