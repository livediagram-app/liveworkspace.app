// Show Me (docs/specs/040-publishing/publishing.md "The Publish panel" 1): the sheet closes, the canvas goes to the
// problem's page and selects its element, as a click on it would.
import { useCallback } from 'react';
import type { PublishProblem } from '@livesites/api-schema/publish';
import { setSiteEditor } from '@/components/site/site-editor-store';
import { useSite } from '@/components/site/useSite';
import { problemTarget } from './problem-target';
import { closePublish } from './publish-store';

export function useShowProblem(): (problem: PublishProblem) => (() => void) | null {
  const { site } = useSite();
  return useCallback(
    (problem: PublishProblem) => {
      const target = site ? problemTarget(site, problem) : null;
      if (!target) return null;
      return () => {
        closePublish();
        setSiteEditor({
          pageId: target.pageId,
          selection: target.nodeId
            ? { sectionId: target.sectionId, nodeId: target.nodeId }
            : { sectionId: target.sectionId },
        });
      };
    },
    [site],
  );
}
