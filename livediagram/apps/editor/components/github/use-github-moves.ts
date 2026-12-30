'use client';

// The three moves of a diagram kept in GitHub (docs/specs/027-repositories/github-diagrams.md "Unlocking and locking"),
// as the panel presses them: unlock, lock and give up, each the api's to allow. A lock waits for the editor's last save
// first, and nothing is edited while the pull request is made, so what is sent is what is on screen.
import { useCallback, useState } from 'react';
import type { GithubKeepRefusal } from '@livediagram/api-schema';
import { useToast } from '@liveworkspace/ui/toast';
import { apiGithubMove, apiGithubStart, type GithubMove } from '@/lib/api-client';
import { settleWork } from '@/lib/settle-work';
import { setGithubSending, setGithubView } from '@/lib/github-keep-store';

/** How long a lock waits for the last edit to be saved, and how often it looks. */
export const SAVE_WAIT_MS = 15_000;
export const SAVE_LOOK_MS = 150;

export type GithubTrouble = Omit<GithubKeepRefusal, 'error'> & {
  error: GithubKeepRefusal['error'] | 'unsaved' | 'offline';
};

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export async function savedInTime(hasUnsavedChanges: () => boolean): Promise<boolean> {
  for (let waited = 0; hasUnsavedChanges(); waited += SAVE_LOOK_MS) {
    if (waited >= SAVE_WAIT_MS) return false;
    await wait(SAVE_LOOK_MS);
  }
  return true;
}

export function useGithubMoves(input: {
  ownerId: string;
  documentId: string;
  hasUnsavedChanges: () => boolean;
  /** Reads where it stands again, after an answer that was lost. */
  refresh: () => Promise<void>;
}) {
  const { ownerId, documentId, hasUnsavedChanges, refresh } = input;
  const toast = useToast();
  const [busy, setBusy] = useState<GithubMove | 'sign-in' | null>(null);
  const [trouble, setTrouble] = useState<GithubTrouble | null>(null);

  const move = useCallback(
    async (kind: GithubMove, title?: string): Promise<boolean> => {
      const stop = (why: GithubTrouble) => {
        setTrouble(why);
        // Give Up answers a dialog, its panel gone: said where it can still be seen.
        if (kind === 'release') toast.error(why.message);
        return false;
      };
      setBusy(kind);
      setTrouble(null);
      try {
        // Settled while it can still be edited: a label left open is part of what is sent.
        if (kind !== 'unlock') settleWork();
        // What was typed last is part of the pull request, and of the version Give Up leaves in History.
        if (kind !== 'unlock' && !(await savedInTime(hasUnsavedChanges)))
          return stop({
            error: 'unsaved',
            message: "Your last change hasn't been saved yet. Try again in a moment.",
          });
        if (kind !== 'unlock') setGithubSending(documentId, true);
        const moved = await apiGithubMove(ownerId, documentId, kind, title);
        if (!moved.ok) {
          // It may stand elsewhere than this page thought: held by someone, or no longer ours.
          void refresh();
          return stop(moved);
        }
        setGithubView(documentId, moved.github);
        if (kind === 'lock' && moved.github?.state === 'locked')
          toast.info("Locked. Nothing changed, so there's no pull request.");
        return true;
      } catch (err) {
        console.warn('[github] move failed', { kind, err });
        void refresh();
        return stop({
          error: 'offline',
          message:
            kind === 'unlock'
              ? "livediagram didn't answer. Nothing was unlocked. Try again in a moment."
              : "livediagram didn't answer. Your edits are safe. Try again in a moment.",
        });
      } finally {
        setGithubSending(documentId, false);
        setBusy(null);
      }
    },
    [ownerId, documentId, hasUnsavedChanges, refresh, toast],
  );

  const signIn = useCallback(async () => {
    setBusy('sign-in');
    setTrouble(null);
    try {
      window.location.assign(await apiGithubStart(ownerId, 'sign-in', `/document/${documentId}`));
    } catch (err) {
      console.warn('[github] sign-in not started', err);
      setTrouble({
        error: 'offline',
        message: "livediagram didn't answer. Try again in a moment.",
      });
      setBusy(null);
    }
  }, [ownerId, documentId]);

  // What changed, with the last edit in it, before the panel lists it.
  const look = useCallback(async () => {
    await savedInTime(hasUnsavedChanges);
    await refresh();
  }, [hasUnsavedChanges, refresh]);

  const clear = useCallback(() => setTrouble(null), []);
  return { busy, trouble, move, look, signIn, clear };
}
