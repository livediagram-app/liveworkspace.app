// Which of a PDF's links are links (liveworkspace/docs/specs/006-media/file-viewer.md "Safety"): a web page or an email
// address, in a new tab with no opener. Anything else a file asks for (a script, another file, an app) is not drawn.

const OPENS = new Set(['http:', 'https:', 'mailto:']);

/** A link's address as it may be opened, or null. */
export function safeLink(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 4_096) return null;
  try {
    const url = new URL(value);
    return OPENS.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
