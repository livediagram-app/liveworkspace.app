// `/api/documents/<id>/community`: a document's Community post for the people in its space (liveworkspace/docs/specs/
// 007-community/community.md "Who may publish, edit and remove", "The Share dialog's Community tab"). GET reads the post
// and what the person asking may do, PUT publishes it or saves an Edit Listing, DELETE removes it from the Community. The
// post itself is kept by the service; this decides by the one rule for each (../rights), from where the index says the
// person and the document stand now, makes the community link that opens it (an index share link, view, never expiring)
// and keeps it with the document (./post). Every app's api answers it the same way: the app first finds the document and
// checks the caller's grant on it is their own, not a link's, then hands over here with what only it knows.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { COMMUNITY_UNKNOWN_AUTHOR, type CommunityAuthor } from '../authors';
import {
  validateCommunityPostInput,
  type CommunityOwnPost,
  type CommunityOwnPostResponse,
} from '../post';
import { communityRefusal, communityRights, type CommunityStanding } from '../rights';
import type { CommunityAppPost } from '../service';
import type { CommunityAppClient, CommunityAppEnv } from './client';
import {
  readCommunityPost,
  saveCommunityPost,
  updateCommunityPost,
  withdrawCommunityPost,
  type CommunityDocumentMeta,
  type CommunityIndex,
  type CommunityIndexAs,
  type CommunityPostDb,
} from './post';

// The app's response makers (@liveworkspace/api-kit createResponses), so answers carry its CORS headers.
export type CommunityResponses = {
  json: (body: unknown, init?: ResponseInit) => Response;
  notFound: () => Response;
  noContent: () => Response;
  conflict: (reason: string) => Response;
  signInRequired: () => Response;
};

export type CommunityOwnerRequest = {
  request: Request;
  documentId: string;
  env: CommunityAppEnv;
  service: CommunityAppClient;
  // The document's own SQLite, where its post is kept.
  db: CommunityPostDb;
  doc: CommunityDocumentMeta;
  // Who is asking, whose own grant on the document the app has checked (never a share link's visitor).
  callerId: string;
  // The caller's verified signed-in account (never a guest id or an API token), or null.
  accountUserId: string | null;
  // The index as the caller; null when there is none.
  index: CommunityIndex | null;
  // The index as the app acting for somebody, which takes a post's link away (the index leaves that to the app).
  indexAs: CommunityIndexAs;
  // How a publisher is shown on a post that is not anonymous (communityAuthorOf).
  author: (personId: string) => Promise<CommunityAuthor>;
  // Something to show: the first tab's first page has at least one element. Counted, not rendered.
  hasSomethingToShow: () => Promise<boolean>;
  responses: CommunityResponses;
  now?: () => number;
};

function ownPost(post: CommunityAppPost): CommunityOwnPost {
  const { own: _own, spaces: _spaces, ...rest } = post;
  return rest;
}

// How a publisher is shown on a post that is not anonymous: their participant name and colour, as the app knows them
// (no picture: accounts have none).
export async function communityAuthorOf(
  participant: { name: string; color: string } | null,
): Promise<CommunityAuthor> {
  if (!participant) return COMMUNITY_UNKNOWN_AUTHOR;
  return {
    name: participant.name,
    color: /^#[0-9a-f]{6}$/i.test(participant.color)
      ? participant.color
      : COMMUNITY_UNKNOWN_AUTHOR.color,
    picture: null,
  };
}

// The methods the route answers; anything else is not this route.
export function isCommunityOwnerMethod(method: string): boolean {
  return method === 'GET' || method === 'PUT' || method === 'DELETE';
}

// The index's refusal of somebody who may not manage the item, or can't reach it.
const isRefusal = (err: unknown): boolean => {
  const status = (err as { status?: unknown } | null)?.status;
  return err instanceof Error && err.name === 'IndexError' && (status === 403 || status === 404);
};

export async function answerCommunityOwner(req: CommunityOwnerRequest): Promise<Response> {
  const { request, documentId: id, env, service, db, doc, index, callerId, responses: r } = req;
  const now = req.now ?? Date.now;
  const method = request.method;
  if (!index) return r.json({ error: 'index_unavailable' }, { status: 503 });

  const reject = (response: Response, code: string): Response => {
    console.warn(`[community] rejected ${code}`);
    return response;
  };
  // The service's refusals the editor knows by code pass through as they are.
  const passThrough = async (res: Response): Promise<Response> => {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    const code = body?.error ?? 'community_unavailable';
    console.warn(`[community] rejected ${code}`);
    return r.json({ error: code }, { status: res.status >= 500 ? 502 : res.status });
  };
  // Takes a post's link away for the caller, in the space the document is in.
  const remover = (): CommunityIndex | null => {
    const theirs = doc.teamId === null && doc.ownerId === callerId;
    return req.indexAs(callerId, doc.teamId ?? (theirs ? null : myWorkId(doc.ownerId)));
  };
  // The link of a post the service refused, removed again. Best effort: nobody was ever given it.
  const revokeLink = async (code: string): Promise<void> => {
    try {
      await remover()?.revokeShareLink(code, { byApp: true });
    } catch (err) {
      console.warn('[community] link not removed', { error: String(err) });
    }
  };

  // Where the person and the document stand, as the index and accounts say now. Neither answering, nothing is decided.
  let standing: CommunityStanding;
  try {
    standing = await index.communityStanding(id);
  } catch (err) {
    if (isRefusal(err)) return r.notFound();
    console.warn('[community] standing unanswered', { error: String(err) });
    return r.json({ error: 'index_unavailable' }, { status: 503 });
  }
  const shared = standing.space !== 'mine';

  const read = await service.readPost(env, id, callerId);
  const knowsSpaces = read.spaces;
  let found = read.post;
  // A service older than the spaces' rule would close a shared space's post on its next sweep, or drop it.
  if (shared && !knowsSpaces) return r.json({ error: 'community_unavailable' }, { status: 503 });
  // A post closed since before the spaces' rule reads as none: it is listed again only by being published again. So does
  // one somebody else made that an older rule left behind on a person's own document.
  const closedBefore = found !== null && !found.spaces && (shared || !found.own);
  let existing = closedBefore ? null : found;

  if (method === 'GET') {
    // Put away and brought back before the service heard: the index took the post's link as the document came back
    // ("Restoring never republishes"), so it has no post, whatever the listing still says until the next check. One
    // hidden after reports is final and still shown. The index silent, the post is answered as the service has it.
    if (existing && existing.state !== 'hidden') {
      const { shareCode } = existing;
      const sharing = await index.listShareLinks(id).catch(() => null);
      if (sharing && !sharing.links.some((l) => l.code === shareCode)) existing = null;
    }
    const can = communityRights(standing, existing);
    return r.json({
      post: existing ? ownPost(existing) : null,
      mine: existing?.own ?? false,
      can,
      refusal: communityRefusal(standing),
      space: {
        kind: standing.space,
        name: standing.spaceName,
        organisation: standing.organisationName,
      },
    } satisfies CommunityOwnPostResponse);
  }

  // A post hidden by reports is final: nobody reviews it, so nobody can edit it, remove it or publish over it. The
  // service refuses all three; this says so first.
  const hidden = found?.state === 'hidden';

  // Every public post is tied to an account, so publishing and removing one need a verified signed-in session (never a
  // guest id or an API token).
  const account = req.accountUserId;
  if (!account || account !== callerId) return reject(r.signInRequired(), 'sign_in_required');

  if (method === 'DELETE') {
    if (!existing) return r.notFound();
    if (hidden) return reject(r.conflict('post_hidden'), 'post_hidden');
    if (!communityRights(standing, existing).remove)
      return reject(r.json({ error: 'not_yours' }, { status: 403 }), 'not_yours');
    const res = await service.removePost(env, id, callerId, { admin: !existing.own });
    if (!res.ok && res.status !== 404) return passThrough(res);
    // The row goes only once the index has let the link go, as in every other way a post leaves (./post.ts): the
    // room's own check tries a link that would not go again. A post the document has no row for is kept first, so it
    // has one to be withdrawn.
    let kept = await readCommunityPost(db);
    if (kept?.shareCode !== existing.shareCode) {
      const { shareCode, id: postId, title, anonymous } = existing;
      await saveCommunityPost(
        db,
        { shareCode, authorId: callerId, postId, title, anonymous },
        now(),
      );
      kept = (await readCommunityPost(db))!;
    }
    await withdrawCommunityPost(db, remover(), kept, now());
    console.info('[community] removed', { postId: existing.id, own: existing.own });
    return r.noContent();
  }

  // PUT: publish, or save an Edit Listing.
  const publisher = account;
  const refusal = communityRefusal(standing);
  if (refusal === 'not_in_space')
    return reject(r.json({ error: refusal }, { status: 403 }), refusal);
  if (refusal) return reject(r.conflict(refusal), refusal);
  const parsed = validateCommunityPostInput(await request.json().catch(() => null), service.app);
  if (!parsed.ok) return reject(r.json({ error: parsed.error }, { status: 400 }), parsed.error);
  // A share password and a post exclude each other.
  const sharing = await index.listShareLinks(id);
  if (sharing.passwordSet) return reject(r.conflict('share_password_set'), 'share_password_set');
  // So do a post and the links' sign-in rule: behind it the index opens a public link to nobody.
  if (sharing.signIn?.requireAccount)
    return reject(r.conflict('share_sign_in_set'), 'share_sign_in_set');
  if (hidden) return reject(r.conflict('post_hidden'), 'post_hidden');
  const linked = sharing.links.some((l) => l.code === found?.shareCode);
  // A post whose link went as its document came back from the Trash (GET, above): the service hears it is away, as the
  // room's next check would tell it, and removes it, so this publish is a new post.
  if (existing && !linked) {
    const res = await service.sync(env, {
      documents: [
        { document: id, state: 'away', spaces: true, organisation: standing.organisation },
      ],
      gone: [],
    });
    if (!res.ok) return passThrough(res);
    found = existing = null;
  }
  // Another member's post: theirs to edit, and one post per document.
  if (existing && !existing.own)
    return reject(r.conflict('already_published'), 'already_published');
  // A new post, or one coming back from before the spaces' rule. Counted, not rendered: a deploy without the snapshot
  // store can still publish. The per-person cap is the service's: it counts the posts.
  if (!existing && !(await req.hasSomethingToShow()))
    return reject(r.conflict('empty_document'), 'empty_document');
  const publish = {
    owner: publisher,
    documentState: 'public',
    author: await req.author(publisher),
    input: parsed.value,
    spaces: true,
    organisation: standing.organisation,
  } as const;

  // Their own post, whether listed or closed since before: saved, with its likes and copies, while its link still stands.
  if (found?.own && linked) {
    const res = await service.publishPost(env, id, { ...publish, shareCode: found.shareCode });
    if (!res.ok) return passThrough(res);
    const { post } = (await res.json()) as { post: CommunityAppPost };
    const row = await readCommunityPost(db);
    // A post the document has no row for (published before its document kept its own) is kept now.
    if (row?.shareCode === post.shareCode && row.sentState !== 'withdrawn')
      await updateCommunityPost(db, post);
    else await keep(post);
    console.info('[community] updated', { postId: post.id });
    return r.json({ post: ownPost(post) });
  }

  // One post per document: a post already kept here (one from before, or one removed whose link would not go) gives way
  // to this one, its link first: once its row is replaced nothing would close that link, or remember to remove it.
  const previous = await readCommunityPost(db);
  if (previous && (await withdrawCommunityPost(db, remover(), previous, now(), { byApp: true })))
    return r.json({ error: 'index_unavailable' }, { status: 503 });
  // The community link is made at the index first (its code is the post's), and removed again when the service
  // refuses the post, so a refusal leaves nothing behind. A public link: should the document later take a share
  // password, it closes (404) rather than ask visitors for one.
  const { link } = await index.createShareLink(id, {
    level: 'view',
    expiry: 'never',
    public: true,
  });
  // `create` says this is a first publish; their own closed post whose link has gone takes the new one instead.
  const res = await service.publishPost(env, id, {
    ...publish,
    shareCode: link.code,
    ...(found?.own ? {} : { create: true }),
  });
  if (!res.ok) {
    await revokeLink(link.code);
    return passThrough(res);
  }
  const { post } = (await res.json()) as { post: CommunityAppPost };
  // Runs inside the document's Durable Object, one request at a time per write: two first publishes cannot both get
  // here with no post kept.
  await keep(post);
  console.info('[community] published', {
    postId: post.id,
    category: parsed.value.category,
    shared,
  });
  return r.json({ post: ownPost(post) }, { status: 201 });

  function keep({ shareCode, id: postId, title, anonymous }: CommunityAppPost): Promise<void> {
    return saveCommunityPost(
      db,
      { shareCode, authorId: callerId, postId, title, anonymous },
      now(),
    );
  }
}
