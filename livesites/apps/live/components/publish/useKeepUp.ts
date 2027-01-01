'use client';

// An open editor keeps up with a publish made anywhere (docs/specs/040-publishing/publishing.md "An open editor keeps
// up"): the status, the list of rules, and the connected sources a publish read newer than this editor had. Mounted
// once, by PublishHost. Nothing polls: each is read when the room says so.
import { useEffect, useRef } from 'react';
import { useAutomationsAccess } from '@liveworkspace/automations-ui/AutomationsContext';
import { useAutomations } from '@liveworkspace/automations-ui/use-automations';
import { changedSources, refreshConnected } from '../site/connected/connected-store';
import { useSite } from '../site/useSite';
import { onPublishChanged } from './publish-signal';
import { publishChanged, usePublishState } from './publish-store';

export function useKeepUp(): void {
  useEffect(() => onPublishChanged(() => publishChanged()), []);
  useRulesKeepUp();
  useSourcesKeepUp();
}

/** The list of rules read again after a rule tried to publish, once it has been read at all. */
function useRulesKeepUp(): void {
  const access = useAutomationsAccess();
  const { status, reload } = useAutomations(
    access?.plumbing.client ?? null,
    access?.scope ?? null,
    false,
  );
  const read = status === 'ready' || status === 'error';
  useEffect(
    () => (read ? onPublishChanged(({ rules }) => rules && reload()) : undefined),
    [read, reload],
  );
}

/** Another build is live: a source whose version differs from the one it shows may be the newer one this editor has
 *  not read yet, so each is read again rather than counted as a change. */
function useSourcesKeepUp(): void {
  const { site } = useSite();
  const status = usePublishState((s) => s.status);
  const build = status?.liveBuild?.id ?? null;
  const seen = useRef<string | null>(null);
  const live = status?.connected;
  useEffect(() => {
    const was = seen.current;
    seen.current = build;
    if (was === null || build === null || was === build) return;
    for (const { source } of changedSources(site, live)) refreshConnected(source);
  }, [build, live, site]);
}
