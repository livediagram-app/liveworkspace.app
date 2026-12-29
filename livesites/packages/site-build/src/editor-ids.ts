// The editor's handles on a drawn page (blueprint site-build.md "CSS"): every node's `data-node` and every section's
// `data-section`, which the editor reads to select and the build reads for its checks, pictures and moved styles.
// The published page leaves them out, but for a node one of the page's moved style rules names
// (`[data-node="<id>"]`, css.ts hoistInlineStyles), so a visitor downloads nothing only the editor reads.

const NODE_RULE = /\[data-node="([^"]*)"\]/g;
const EDITOR_ID = / data-(node|section)="([^"]*)"/g;

/** The page's HTML without `data-node` and `data-section`, keeping each `data-node` its CSS names. */
export function withoutEditorIds(html: string, css: string): string {
  const named = new Set([...css.matchAll(NODE_RULE)].map((m) => m[1]));
  return html.replace(EDITOR_ID, (all, kind: string, id: string) =>
    kind === 'node' && named.has(id) ? all : '',
  );
}
