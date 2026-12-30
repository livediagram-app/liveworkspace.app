'use client';
// The publish status as the editor shows it (docs/specs/040-publishing/publishing.md "The Publish panel"): the api's
// count of changes, plus each connected section whose source changed since the last publish
// (docs/specs/050-connected-content/connected-content.md "Publishing"), read from the editor's own live reads.
import { useMemo } from 'react';
import type { PublishStatus } from '@livesites/api-schema';
import {
  useChangedSources,
  useConnectedChanges,
  type ChangedSource,
} from '../site/connected/connected-store';
import { useSite } from '../site/useSite';
import { usePublishState } from './publish-store';

export function usePublishStatus(): PublishStatus | null {
  const status = usePublishState((s) => s.status);
  const { site } = useSite();
  const sources = useConnectedChanges(site, status?.connected);
  return useMemo(
    () =>
      status && sources && status.state === 'live'
        ? { ...status, changes: (status.changes ?? 0) + sources }
        : status,
    [status, sources],
  );
}

/** The connected sources changed since the last publish, while the site is live: what the Publish sheet lists. */
export function useChangedSourcesToPublish(): readonly ChangedSource[] {
  const status = usePublishState((s) => s.status);
  const { site } = useSite();
  const list = useChangedSources(site, status?.connected);
  return status?.state === 'live' ? list : NONE;
}

const NONE: readonly ChangedSource[] = [];
