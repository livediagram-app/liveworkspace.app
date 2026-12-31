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
import { publishMode, readerStatus, type PublishMode } from '@/lib/publish-access';
import { usePublishState } from './publish-store';

export function usePublishStatus(): PublishStatus | null {
  const status = usePublishState((s) => s.status);
  const { site } = useSite();
  const sources = useConnectedChanges(site, status?.connected);
  const reading = usePublishMode() === 'read';
  return useMemo(() => {
    if (!status) return null;
    const shown = reading ? readerStatus(status) : status;
    return sources && shown.state === 'live'
      ? { ...shown, changes: (shown.changes ?? 0) + sources }
      : shown;
  }, [status, sources, reading]);
}

/** Whether the panel is this person's to publish from, to sign in from, or to read (lib/publish-access.ts). */
export function usePublishMode(): PublishMode {
  const status = usePublishState((s) => s.status);
  const editor = usePublishState((s) => s.editor);
  return publishMode(status, editor);
}

/** The connected sources changed since the last publish, while the site is live: what the Publish sheet lists and the
 *  canvas marks, for an Editor (only a publish takes them). */
export function useChangedSourcesToPublish(): readonly ChangedSource[] {
  const status = usePublishState((s) => s.status);
  const { site } = useSite();
  const list = useChangedSources(site, status?.connected);
  const reading = usePublishMode() === 'read';
  return status?.state === 'live' && !reading ? list : NONE;
}

const NONE: readonly ChangedSource[] = [];
