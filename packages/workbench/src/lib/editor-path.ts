// The editor route of the products whose items are documents, /document/<id> (livediagram, livehuddle,
// livedocuments and liveknowledge, docs/specs/016-platform/router-app.md in each). The router sends livediagram's old
// /diagram/<id> address on to it, and the others never had one, so the editor answers only this one.
const EDITOR = '/document';

export function isEditorPath(pathname: string): boolean {
  return pathname === EDITOR || pathname.startsWith(`${EDITOR}/`);
}

/**
 * The document id the editor's address names, or null: the static placeholder, a share link's own address
 * (`/document/shared?s=<code>` names no document, its code does), or any other path.
 */
export function documentIdFromPath(pathname: string): string | null {
  const match = /^\/document\/([^/?#]+)/.exec(pathname);
  if (!match || match[1] === 'placeholder' || match[1] === 'shared') return null;
  return match[1]!;
}
