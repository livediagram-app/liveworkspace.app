// A short fingerprint of what connected content draws (reads-and-publish.md "Publishing"): the live build records it,
// and the changes count compares it with a fresh read's. FNV-1a over the content's JSON, keys sorted, so the same
// content always reads the same.

function stable(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([k, v]) => v !== undefined && k !== 'version' && k !== 'total')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(',')}}`;
}

export function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** The content's version: what it draws, `version` itself and a Cards read's `total` left out. */
export function contentVersion(content: object): string {
  return fnv1a(stable(content));
}
