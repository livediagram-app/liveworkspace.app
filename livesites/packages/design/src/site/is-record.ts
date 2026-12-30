/** Whether stored JSON is an object with keys, not a list or null: what every parser here checks first. */
export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
