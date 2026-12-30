// The workspace frame's addresses as the editor worker and the e2e stack serve them
// (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md "The workspace frame", WB56). One static page backs every
// place inside the frame, as /document/placeholder backs every document (`noun`, the product's item page): the server serves it for each frame path,
// and the page reads the real address. Every frame path sits under /embed, so it stays frameable.

export const WORKSPACE_FRAME_PAGE = '/embed/workbench/explorer';

// A frame path the static page backs that is not the page's own file.
export function isWorkspaceFramePath(pathname: string, noun = 'document'): boolean {
  const itemRoot = `/embed/workbench/${noun}`;
  return (
    pathname.startsWith(`${WORKSPACE_FRAME_PAGE}/`) ||
    pathname === itemRoot ||
    pathname.startsWith(`${itemRoot}/`)
  );
}
