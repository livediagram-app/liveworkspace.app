// A document's own page in the editor (the router serves the editor at /document/<id>), for every product whose item is a
// document (livediagram, livehuddle).
export function documentPath(documentId: string): string {
  return `/document/${encodeURIComponent(documentId)}`;
}
