// Show Me beside a check's problem (docs/specs/040-publishing/publishing.md "The Publish panel" 1): where on the canvas
// a problem is, from its page's route and the node the build named. Pure.
import type { PublishProblem } from '@livesites/api-schema/publish';
import { sectionRoot, type Site, type SiteNode } from '@livesites/design/site';

export type ProblemTarget = { pageId: string; sectionId: string; nodeId?: string };

function holds(node: SiteNode, id: string): boolean {
  return node.id === id || (node.children ?? []).some((c) => holds(c, id));
}

/** The page, section and node a problem names, or null when the site no longer has it. A node in the header or the
 *  footer is shown on the problem's page. */
export function problemTarget(
  site: Site,
  problem: Pick<PublishProblem, 'route' | 'nodeId'>,
): ProblemTarget | null {
  const page = site.pages.find((p) => p.route === problem.route) ?? null;
  if (!page) return null;
  const nodeId = problem.nodeId;
  if (!nodeId) return null;
  for (const section of site.sections) {
    if (section.pageId !== page.id && !section.pageId.startsWith('@')) continue;
    const root = sectionRoot(site, section);
    if (!holds(root, nodeId)) continue;
    return root.id === nodeId
      ? { pageId: page.id, sectionId: section.id }
      : { pageId: page.id, sectionId: section.id, nodeId };
  }
  return null;
}
