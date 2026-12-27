// A link written as its address alone. A document view prints an element's link as `link=https://…`, so an agent sets
// it that way (`set n4 link=https://…`, or `"link": "https://…"` in raw elements); the stored form is an object, and
// the bare text was kept, drawn as no link and followed by nothing.

const ADDRESS = /^(?:https?:|mailto:)\S+$/i;
// A host with no scheme, as people type one (docs.example.com/guide), given https as the editor's link box gives it.
const BARE_HOST = /^[a-z\d-]+(?:\.[a-z\d-]+)*\.[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i;

/** The link a text names, or null when it is no web or mail address. */
export function linkFromText(text: string): { kind: 'url'; url: string } | null {
  const address = text.trim();
  if (ADDRESS.test(address)) return { kind: 'url', url: address };
  return BARE_HOST.test(address) ? { kind: 'url', url: `https://${address}` } : null;
}

/** The element with a link written as text made one. Any other element comes back unchanged. */
export function withLinkObject<T extends Record<string, unknown>>(el: T): T {
  const link = typeof el.link === 'string' ? linkFromText(el.link) : null;
  return link ? { ...el, link } : el;
}
