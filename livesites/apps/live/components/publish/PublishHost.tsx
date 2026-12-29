'use client';

// Where the Publish panel lives in the editor (docs/specs/040-publishing/blueprints/publish-panel.md "Wiring"): it
// binds the store to the open design, reads the status once the design is open (for the strip's line and the pill's
// dot), again 3 seconds after each save lands, and mounts the sheet only once the pill is pressed, so nothing of the
// sheet loads before (docs/specs/016-platform/web-performance.md).
import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import type { PublishWho } from './publish-client';
import { bindPublishDesign, refreshPublishStatus, usePublishState } from './publish-store';

const PublishSheet = dynamic(() => import('./PublishSheet').then((m) => m.PublishSheet), {
  ssr: false,
});

/** How long after the last edit the changes count is read again, once the save has landed. */
export const RECOUNT_AFTER_MS = 3000;

export function PublishHost({
  designId,
  ownerId,
  shareCode,
  siteName,
  editsVersion,
  hasUnsavedChanges,
  onUpgrade,
}: {
  designId: string;
  ownerId: string;
  shareCode: string | null;
  siteName: string;
  /** Changes whenever the design's content does (its tabs), to count changes again after the save. */
  editsVersion: unknown;
  hasUnsavedChanges: () => boolean;
  /** Opens the account's Subscription settings, for Custom Domains on Free. */
  onUpgrade: () => void;
}) {
  const open = usePublishState((s) => s.open);
  const loaded = usePublishState((s) => s.status !== null);
  const never = usePublishState((s) => s.status?.state === 'never');

  useEffect(() => {
    const who: PublishWho = { ownerId, shareCode };
    bindPublishDesign(designId, who);
    void refreshPublishStatus();
  }, [designId, ownerId, shareCode]);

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

  return open ? <PublishSheet siteName={siteName} onUpgrade={onUpgrade} /> : null;
}
