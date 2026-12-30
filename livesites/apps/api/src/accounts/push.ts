// Phone notifications from livesites (docs/specs/014-identity/phone-notifications.md): which comment or assignment
// reaches whom, and the link a tap opens. The rules every app shares are @liveworkspace/index-app's createPusher; the
// sending is accounts' (sendPush). Every call here runs off the request's path and never throws into it.

import {
  createItemReaders,
  createPusher,
  freshCommentsInThreads,
  type PushItem,
  type PushThread,
} from '@liveworkspace/index-app';
import { isAccountId, sendPush } from '@liveworkspace/auth-client';
import { MENTIONS_MAX, type Comment, type Element } from '@livesites/design';
import { accountCredentials } from '../auth/accounts';
import { commentThreadOf } from '../comments';
import { appBaseUrl } from '../email/client';
import { requestGrant } from '../index-service';
import type { Env } from '../types';
import { teamPeople } from './notify';

// Whether the index grants this person the site with no team in hand (a share link they opened before).
export async function indexGrants(env: Env, siteId: string, personId: string): Promise<boolean> {
  const grant = await requestGrant(env, { kind: 'delegate', personId, teams: [] }, siteId, null);
  // A link with a password still lets them in once they type it.
  return grant.ok || grant.error === 'password_required';
}

export const pusher = createPusher<Env>({
  async send(env, notifications) {
    const credentials = accountCredentials(env);
    if (!credentials) return;
    try {
      await sendPush(credentials, notifications);
    } catch (error) {
      console.warn('[push] send_failed', { error: String(error) });
    }
  },
  isAccount: isAccountId,
  teamPeople,
  indexGrants,
});

// Who may read an item now (@liveworkspace/index-app item-readers.ts): every email, phone notification and notice
// about one asks it, never an ownerId comparison, so a team item's maker hears nothing once they leave its team.
export const itemReaders = createItemReaders<Env>({ teamPeople, indexGrants });

const enc = encodeURIComponent;

// A notification tag: the site and the thread's place, in the characters accounts takes, at most 64.
export function pushTag(siteId: string, place: string): string {
  return `${siteId}:${place}`.replace(/[^A-Za-z0-9:_-]/g, '_').slice(0, 64);
}

/** The site's link, at nothing in particular. */
export function siteItemUrl(env: Env, siteId: string): string {
  return `${appBaseUrl(env)}/site/${enc(siteId)}`;
}

// The editor's element deep link (live/lib/collab-deep-link.ts): the tab, the element, and the popover to open.
function elementLink(
  env: Env,
  siteId: string,
  tabId: string,
  elementId: string,
  open: 'action' | 'comments',
): string {
  return `${siteItemUrl(env, siteId)}#t=${enc(tabId)}&el=${enc(elementId)}&open=${open}`;
}

/** The link to an element's comment thread: a phone notification's, and a mention email's button. */
export function elementThreadUrl(
  env: Env,
  siteId: string,
  tabId: string,
  elementId: string,
): string {
  return elementLink(env, siteId, tabId, elementId, 'comments');
}

/** The link to an element's assigned action. */
export function elementUrl(env: Env, siteId: string, tabId: string, elementId: string): string {
  return elementLink(env, siteId, tabId, elementId, 'action');
}

// A tab's threads as the pusher reads them, each placed at its element.
function threadsOf(elements: readonly Element[]): PushThread<Comment>[] {
  return elements.flatMap((el) => {
    const thread = commentThreadOf(el);
    return thread ? [{ at: el.id, comments: thread.comments ?? [] }] : [];
  });
}

/**
 * A save, a changeset or a REST comment wrote a tab: each comment it adds that the writer wrote (at most a handful)
 * notifies the people it mentions, who wrote earlier in its thread, and the site's owner. A signed-in person's
 * write only: the caller leaves out an API token's.
 */
export async function pushNewComments(
  env: Env,
  input: {
    site: PushItem;
    tabId: string;
    authorId: string;
    authorName: string | null;
    next: readonly Element[];
    previous: readonly Element[];
  },
): Promise<void> {
  if (!isAccountId(input.authorId)) return;
  const fresh = freshCommentsInThreads(
    threadsOf(input.next),
    threadsOf(input.previous),
    input.authorId,
  );
  // One send for the whole save: the item's team read once, the index asked once a person.
  await pusher.pushComments(
    env,
    fresh.map(({ at, comment, threadAuthorIds }) => ({
      item: input.site,
      authorId: input.authorId,
      authorName: input.authorName,
      threadAuthorIds,
      mentions: comment.mentions,
      mentionsMax: MENTIONS_MAX,
      url: elementThreadUrl(env, input.site.id, input.tabId, at),
      tag: pushTag(input.site.id, at),
    })),
  );
}

/** A site as the pusher reads it. */
export const pushItemOf = (siteItem: {
  id: string;
  name: string;
  ownerId: string;
  teamId?: string | null;
}): PushItem => ({
  id: siteItem.id,
  name: siteItem.name,
  ownerId: siteItem.ownerId,
  teamId: siteItem.teamId ?? null,
});
