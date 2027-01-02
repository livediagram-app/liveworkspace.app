'use client';

// Where the Publish panel lives in the editor (docs/specs/040-publishing/blueprints/publish-panel.md "Wiring"): it
// binds the store to the open site, reads the status once the site is open (for the strip's line and the pill's
// dot), again 3 seconds after each save lands and whenever the room says a publish changed it (useKeepUp), and mounts
// the sheet only once the pill is pressed, so nothing of the sheet loads before
// (docs/specs/016-platform/web-performance.md).
import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import type { PublishWho } from './publish-client';
import {
  bindPublishSite,
  closePublish,
  refreshPublishStatus,
  usePublishState,
} from './publish-store';
import { EnquiriesHost } from '../enquiries/EnquiriesHost';
import { TimedHost } from '../timed/TimedHost';
import { useKeepUp } from './useKeepUp';

const PublishSheet = dynamic(() => import('./PublishSheet').then((m) => m.PublishSheet), {
  ssr: false,
});

/** How long after the last edit the changes count is read again, once the save has landed. */
export const RECOUNT_AFTER_MS = 3000;

export function PublishHost({
  siteId,
  ownerId,
  shareCode,
  editor,
  siteName,
  editsVersion,
  hasUnsavedChanges,
  onUpgrade,
}: {
  siteId: string;
  ownerId: string;
  shareCode: string | null;
  /** Holds an Editor's place (lib/publish-access.ts `publish`); without it the panel is one to read. */
  editor: boolean;
  siteName: string;
  /** Changes whenever the site's content does (its tabs), to count changes again after the save. */
  editsVersion: unknown;
  hasUnsavedChanges: () => boolean;
  /** Opens the account's Subscription settings, for Custom Domains on Free. */
  onUpgrade: () => void;
}) {
  const open = usePublishState((s) => s.open);
  const loaded = usePublishState((s) => s.status !== null);
  const never = usePublishState((s) => s.status?.state === 'never');

  useKeepUp();

  useEffect(() => {
    const who: PublishWho = { ownerId, shareCode };
    bindPublishSite(siteId, who, editor);
    // Again when the role changes: what the server allows has changed with it.
    void refreshPublishStatus();
  }, [siteId, ownerId, shareCode, editor]);

  // Gone when the session may no longer open the panel: it closes with it, rather than waiting to spring back open.
  useEffect(() => closePublish, []);

  // After an edit: wait for the save to land, then count again. Nothing to count before the first publish.
  const unsaved = useRef(hasUnsavedChanges);
  useEffect(() => {
    unsaved.current = hasUnsavedChanges;
  });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!loaded || never) return;
    let timer = 0;
    const tick = () => {
      if (unsaved.current()) timer = window.setTimeout(tick, RECOUNT_AFTER_MS);
      else void refreshPublishStatus();
    };
    timer = window.setTimeout(tick, RECOUNT_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [editsVersion, loaded, never]);

  return (
    <>
      {open ? <PublishSheet siteName={siteName} onUpgrade={onUpgrade} /> : null}
      {editor ? <TimedHost /> : null}
      {editor ? <EnquiriesHost /> : null}
    </>
  );
}
