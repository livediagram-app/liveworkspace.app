'use client';

import { useCallback, useEffect } from 'react';
import {
  defaultEntries,
  kindWords,
  moveOnTemplatePick,
  readTemplatePick,
  handTemplatePick,
  takeTemplatePick,
} from '@liveworkspace/explorer';
import type { TemplateKind } from '@livesites/templates';
import { creationIntentOf } from '@livesites/api-schema';
import { useToast } from '@/hooks/ui/useToast';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { intentWord } from '@/lib/api/sites';

// A template picked from Start Planning on a site /new just made goes to the template's default folder
// (docs/specs/013-workspace/default-folders.md "A template picked after creation"). Once per site: the note /new
// left is taken at the first pick, and dropped if the tab gains content any other way first. Cheap until it
// matters: only a pick on a noted design asks the index anything. Sites have one default entry, Sites.
const ENTRIES = defaultEntries('livesites', kindWords('livesites'), []);
const nounOf = (key: string) => ENTRIES.find((e) => e.key === key)?.noun ?? 'sites';

export function useTemplatePickMove(at: {
  siteId: string | null;
  tabId: string;
  // The active tab has content: drawn by hand, the template's default no longer applies.
  tabHasContent: boolean;
}): (kind: TemplateKind) => void {
  const toast = useToast();
  const { siteId, tabId, tabHasContent } = at;
  useEffect(() => {
    if (tabHasContent && siteId && readTemplatePick()?.itemId === siteId) handTemplatePick(null);
  }, [tabHasContent, siteId]);
  return useCallback(
    (_kind: TemplateKind) => {
      if (!siteId) return;
      // Taken now, before the template's elements land and the effect above would drop it.
      const handoff = takeTemplatePick(siteId, tabId);
      if (!handoff || handoff.placementChosen) return;
      void moveOnTemplatePick(indexClient, {
        app: 'livesites',
        itemId: siteId,
        handoff,
        intent: intentWord(creationIntentOf(undefined)),
        noun: nounOf,
      }).then((message) => {
        if (message) toast.info(message);
      });
    },
    [siteId, tabId, toast],
  );
}
