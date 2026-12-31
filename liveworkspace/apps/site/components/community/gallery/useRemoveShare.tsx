'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { ConfirmDialog } from '@liveworkspace/ui';
import { useCommunitySite } from '../client';
import type { GalleryPost } from '../lib/gallery-post';

// My Shares' Remove (liveworkspace/docs/specs/007-community/community.md "Who may publish, edit and remove"): the one
// place somebody who has left a space can still take down what carries their name, since they can no longer open the
// file. Asked once; a removal that didn't take says so and leaves the post where it is.

export function useRemoveShare(remove: (post: GalleryPost) => Promise<void>): {
  ask: (post: GalleryPost) => void;
  /** The question while it is asked, and what went wrong. */
  elements: ReactNode;
} {
  const { words } = useCommunitySite();
  const [asking, setAsking] = useState<GalleryPost | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const ask = useCallback((post: GalleryPost) => {
    setFailed(null);
    setAsking(post);
  }, []);
  const confirm = (post: GalleryPost) => {
    setAsking(null);
    remove(post).catch((err: unknown) => {
      console.warn('[community] remove from my shares failed', err);
      setFailed(post.title);
    });
  };
  return {
    ask,
    elements: (
      <>
        {failed === null ? null : (
          <p role="alert" className="mb-4 text-sm text-rose-700 dark:text-rose-300">
            We couldn’t remove “{failed}”. Try again in a moment.
          </p>
        )}
        {asking ? (
          <ConfirmDialog
            open
            title="Remove From the Community?"
            message={`“${asking.title}” leaves the Community with its likes and copies counted so far. The ${words.noun} itself stays where it is.`}
            confirmLabel="Remove"
            onConfirm={() => confirm(asking)}
            onCancel={() => setAsking(null)}
          />
        ) : null}
      </>
    ),
  };
}
