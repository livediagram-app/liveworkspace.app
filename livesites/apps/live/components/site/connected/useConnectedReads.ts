'use client';
// The canvas's connected reads (docs/specs/050-connected-content/connected-content.md "On the canvas"): read as the
// person looking, so what a section draws is what they can read.
import { useEffect } from 'react';
import type { Site } from '@livesites/design/site';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';
import {
  setConnectedOwner,
  useConnected,
  useConnectedRevisit,
  type ConnectedReadsMap,
} from './connected-store';

/** The id connected reads go out as: the session's own participant, or null with none. */
export function useConnectedOwner(): string | null {
  const ownerId = useOptionalEditorContext()?.selfParticipant?.id ?? null;
  useEffect(() => setConnectedOwner(ownerId), [ownerId]);
  return ownerId;
}

export function useConnectedReads(site: Site | null): ConnectedReadsMap {
  useConnectedOwner();
  useConnectedRevisit(site);
  return useConnected(site);
}
