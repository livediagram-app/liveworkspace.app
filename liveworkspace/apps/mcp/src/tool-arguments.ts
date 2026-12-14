// An editing tool's arguments: an object, or JSON text of one (models write nested objects as strings); left out,
// none. Anything else is null, refused rather than run with no arguments at all.
export function toolArguments(given: unknown): Record<string, unknown> | null {
  if (given === undefined || given === null) return {};
  let value: unknown = given;
  if (typeof value === 'string') {
    if (!value.trim()) return {};
    try {
      value = JSON.parse(value) as unknown;
    } catch {
      return null;
    }
  }
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
