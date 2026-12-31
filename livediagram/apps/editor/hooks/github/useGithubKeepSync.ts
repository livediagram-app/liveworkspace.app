'use client';

// Reads where a diagram kept in GitHub stands (docs/specs/027-repositories/github-diagrams.md): once its load says it is
// kept, and again whenever the room says it moved. The answer to the newest ask wins. A read that fails leaves what is
// here: the diagram stays shut, which is the safe side, and the next one tries again.
import { useCallback, useEffect, useRef } from 'react';
import { apiGithubKeep } from '@/lib/api-client';
import { onGithubRefusal, setGithubView, useGithubKeep } from '@/lib/github-keep-store';

export const GITHUB_READ_RETRY_MS = 5_000;

export function useGithubKeepSync(ownerId: string, documentId: string | null): () => Promise<void> {
  const asked = useRef(0);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refresh = useCallback(() => {
    if (!documentId || ownerId === 'self') return Promise.resolve();
    const ask = ++asked.current;
    if (retry.current) clearTimeout(retry.current);
    const read = () =>
      apiGithubKeep(ownerId, documentId).then(
        (view) => {
          if (ask === asked.current) setGithubView(documentId, view);
        },
        (err: unknown) => {
          if (ask !== asked.current) return;
          console.warn('[github] where it stands not read', { documentId, err });
          retry.current = setTimeout(() => void read(), GITHUB_READ_RETRY_MS);
        },
      );
    return read();
  }, [ownerId, documentId]);
  const entry = useGithubKeep(documentId);
  const unread = !!entry && !entry.view;
  useEffect(() => {
    if (unread) void refresh();
  }, [unread, refresh]);
  // A write refused as kept: it locked and this page missed it.
  useEffect(
    () =>
      onGithubRefusal((id) => {
        if (id === documentId) void refresh();
      }),
    [documentId, refresh],
  );
  useEffect(
    () => () => {
      asked.current++;
      if (retry.current) clearTimeout(retry.current);
    },
    [documentId, ownerId],
  );
  return refresh;
}
