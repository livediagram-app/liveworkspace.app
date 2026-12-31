'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CommunityOwnPost,
  CommunityOwnPostResponse,
  CommunityPostInput,
  CommunityPostState,
  CommunityRefusal,
  CommunityRights,
} from '@liveworkspace/community';
import { communityErrorMessage } from './community-errors';
import type { CommunityOwnerClient, CommunityWords } from './host';

// A document's Community post, and what the person may do with it (liveworkspace/docs/specs/007-community/community.md
// "The Share dialog's Community tab"), read when the Share dialog opens so its Community tab shows the post as it is now (likes and copies
// move while the dialog is closed). `publish` covers both Share to Community and Edit Listing (the same PUT); both it
// and `remove` throw on failure so the caller can word the refusal where the person is looking.
type UseCommunityPost = {
  post: CommunityOwnPost | null;
  // As the document's app decided it (@liveworkspace/community rights.ts), never worked out here.
  can: CommunityRights;
  refusal: CommunityRefusal | null;
  space: CommunityOwnPostResponse['space'] | null;
  loading: boolean;
  // Why the post couldn't be read, worded for the section; null when it could.
  error: string | null;
  publish: (input: CommunityPostInput) => Promise<CommunityOwnPost>;
  remove: () => Promise<void>;
};

type Loaded = { key: string; answer: CommunityOwnPostResponse; error: string | null };

const NOTHING: CommunityRights = { publish: false, edit: false, remove: false };

// An app older than the spaces' rule answers its owner alone, with the post and nothing beside it.
const rightsOf = ({ post, can }: CommunityOwnPostResponse): CommunityRights => {
  if (can) return can;
  const listed = post?.state === 'listed';
  return { publish: !post, edit: listed, remove: listed };
};

/** What the header's badge hears: nothing while the document's organisation keeps its post out of the Community. */
const shownState = ({ post, refusal }: CommunityOwnPostResponse): CommunityPostState | null =>
  refusal === 'organisation_off' ? null : (post?.state ?? null);

export function useCommunityPost(opts: {
  client: CommunityOwnerClient;
  // Who and what the post is for: a change of either reads again.
  ownerId: string | null;
  documentId: string | null;
  // Read only while the Share dialog is open (and for a document that can have a post at all).
  open: boolean;
  words: CommunityWords;
  // The post's state as each read, publish and remove leaves it (the editor's header badge follows it).
  onStateChange?: (state: CommunityPostState | null) => void;
}): UseCommunityPost {
  const { client, ownerId, documentId, open, words } = opts;
  const key = open && ownerId && documentId ? `${ownerId}|${documentId}` : null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // The latest client, words and listener, read when an answer lands, so a host that builds them per render does not
  // read the post again on every render.
  const latest = useRef({ client, words, onStateChange: opts.onStateChange });
  latest.current = { client, words, onStateChange: opts.onStateChange };

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    latest.current.client.get().then(
      (answer) => {
        if (cancelled) return;
        setLoaded({ key, answer, error: null });
        latest.current.onStateChange?.(shownState(answer));
      },
      (err: unknown) => {
        if (!cancelled) {
          setLoaded({
            key,
            answer: { post: null, can: NOTHING },
            error: communityErrorMessage(err, latest.current.words),
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key]);

  const publish = useCallback(
    async (input: CommunityPostInput) => {
      if (!key) throw new Error('no document');
      const post = await latest.current.client.publish(input);
      // Theirs now: to edit and to remove.
      const can = { publish: false, edit: true, remove: true };
      setLoaded((was) => ({
        key,
        answer: { ...(was?.key === key ? was.answer : {}), post, mine: true, can, refusal: null },
        error: null,
      }));
      latest.current.onStateChange?.(post.state);
      return post;
    },
    [key],
  );

  const remove = useCallback(async () => {
    if (!key) return;
    await latest.current.client.remove();
    setLoaded((was) => {
      const answer = was?.key === key ? was.answer : { post: null };
      const can = { ...NOTHING, publish: !answer.refusal };
      return { key, answer: { ...answer, post: null, mine: false, can }, error: null };
    });
    latest.current.onStateChange?.(null);
  }, [key]);

  // A result for another document (or none yet) is loading; a reopen shows the last result for this
  // one at once while the fresh read lands.
  const current = loaded && loaded.key === key ? loaded : null;
  return {
    post: current?.answer.post ?? null,
    can: current ? rightsOf(current.answer) : NOTHING,
    refusal: current?.answer.refusal ?? null,
    space: current?.answer.space ?? null,
    loading: key !== null && current === null,
    error: current?.error ?? null,
    publish,
    remove,
  };
}
