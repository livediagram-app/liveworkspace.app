'use client';

// The GitHub page's row in the footer's Tools (docs/specs/027-repositories/github-diagrams.md "Connecting"): in
// Automate, for a signed-in person, where this livediagram has a GitHub App. Its view loads when first opened.
import { lazy, Suspense, useMemo } from 'react';
import { GithubMarkIcon } from '@livediagram/ui';
import { ToolSkeleton } from '@liveworkspace/ui/tool-explainer';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { useCapabilities } from '@/hooks/persistence/useCapabilities';

export const GITHUB_TOOL_ID = 'github';

const GithubPage = lazy(() => import('./GithubPage').then((m) => ({ default: m.GithubPage })));

const NONE: readonly ChromeToolsItem[] = [];

export function useGithubTool({
  offered,
  ownerId,
  documentId,
}: {
  offered: boolean;
  ownerId: string;
  /** The diagram to come back to from GitHub; null for one that is not on the server. */
  documentId: string | null;
}): void {
  const { githubEnabled } = useCapabilities();
  const items = useMemo<readonly ChromeToolsItem[]>(
    () =>
      offered && githubEnabled && ownerId !== 'self'
        ? [
            {
              id: GITHUB_TOOL_ID,
              group: 'automate',
              rank: 1,
              label: 'GitHub',
              description: 'Keep diagrams in a repository, changed by pull request.',
              icon: <GithubMarkIcon size={16} />,
              onSelect: () => {},
              help: <HelpArticleLink article="diagramsInGithub" variant="header" />,
              view: ({ close }) => (
                <Suspense fallback={<ToolSkeleton label="Loading GitHub" />}>
                  <GithubPage ownerId={ownerId} documentId={documentId} onLeave={close} />
                </Suspense>
              ),
            },
          ]
        : NONE,
    [offered, githubEnabled, ownerId, documentId],
  );
  usePublishToolsItems(GITHUB_TOOL_ID, items);
}
