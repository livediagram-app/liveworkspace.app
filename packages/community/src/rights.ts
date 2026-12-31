// Who may publish a file to the Community, edit its listing and remove its post (liveworkspace/docs/specs/007-community/
// community.md "Who may publish, edit and remove"): one rule each, here and nowhere else. Every app's server decides by
// it (./app/owner-route) and answers what it decided, which is all a menu or a dialog reads.

import type { CommunityStanding } from '@liveworkspace/index-client';
import type { CommunityPostState } from './post';

export type { CommunityStanding };

/** What the person asking may do with the file's post now. */
export type CommunityRights = { publish: boolean; edit: boolean; remove: boolean };

/** Why nothing may be published from where the file is, by this person: a refusal's code. */
export type CommunityRefusal = 'not_in_space' | 'put_away' | 'organisation_off';

type Standing = Pick<CommunityStanding, 'joined' | 'admin' | 'publishing' | 'putAway'>;

/** Null when they may publish from there: a joined member of its space, the file not put away, and publishing on. */
export function communityRefusal(standing: Standing): CommunityRefusal | null {
  if (!standing.joined) return 'not_in_space';
  if (standing.putAway) return 'put_away';
  return standing.publishing ? null : 'organisation_off';
}

/** `post` is the file's post, or null for none: `own`, whether they are the person who published it. */
export function communityRights(
  standing: Standing,
  post: { own: boolean; state: CommunityPostState } | null,
): CommunityRights {
  const may = communityRefusal(standing) === null;
  if (!post) return { publish: may, edit: false, remove: false };
  // Hidden after reports is final, for everyone.
  if (post.state === 'hidden') return { publish: false, edit: false, remove: false };
  return { publish: false, edit: may && post.own, remove: post.own || standing.admin };
}

/** Whether the Community tab is offered on a file at all, before its app has said more: to somebody signed in who reaches
 *  it as its owner or its space's member (never through a share link), and to a guest on their own files, to say that
 *  sharing needs an account. */
export const offersCommunity = (where: {
  ownFile: boolean;
  memberOfSpace: boolean;
  signedIn: boolean;
}): boolean => where.ownFile || (where.signedIn && where.memberOfSpace);
