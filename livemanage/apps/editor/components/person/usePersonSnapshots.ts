'use client';

// Snapshots of one person's file, for whoever can edit it: in Tools' History, and the page's own Snapshots.
import { useItemSnapshotsDoor } from '@liveworkspace/snapshots/ui';
import { useCallback } from 'react';
import { API_BASE, apiFetch, apiHeaders } from '@/lib/api/core';
import { useCan, usePersonPage } from './context';

export function usePersonSnapshots() {
  const { person, as, offline, draft } = usePersonPage();
  const can = useCan();
  const { shareCode } = as;
  const { id: viewerId } = as.who;
  const headers = useCallback(
    (opts: { body?: boolean }) => apiHeaders(viewerId, { ...opts, share: shareCode ?? null }),
    [viewerId, shareCode],
  );
  return useItemSnapshotsDoor({
    allowed: !offline && !draft && can('edit'),
    itemUrl: `${API_BASE}/persons/${encodeURIComponent(person.id)}`,
    noun: 'person',
    viewerId,
    apiFetch,
    apiHeaders: headers,
  });
}
