// docs/specs/014-identity/profile-and-email-notifications.md: the opt-out transactional notifications layered on top
// of the docs/specs/014-identity/transactional-email.md email feature: someone joining a shared canvas, an access
// request and grant, and the two milestones (the tenth canvas and the first share link). Every app sends them the same
// way, so they are @liveworkspace/index-app's createNotifier with this app's templates and accounts. livehuddle sends
// no new-comment email (docs/specs/002-project-scope/not-in-livehuddle.md "Nothing is sent about them").
//
// Like every docs/specs/014-identity/transactional-email.md send these never throw — sendEmail swallows failures — so
// a notification problem can't break the request that triggered it.

import { accountsAllowance, createNotifier } from '@liveworkspace/index-app';
import type { AccessGrantedNotice, AccessRequestedNotice } from '@liveworkspace/index-client';
import { accountAddresses } from '@liveworkspace/auth-client';
import { accountCredentials } from '../auth/accounts';
import { isAccountIdShape } from '@livehuddle/api-schema';
import { claimMilestone } from '../liveworkspace/emails';
import { canvasesMadeBy, notifyRecipients, type NotifySetting } from '../liveworkspace/notify';
import { getParticipant } from '../liveworkspace/profiles';
import { teamPeople } from '../liveworkspace/team-people';
import type { DocumentEnv, Env } from '../types';
import { indexGrants } from '../liveworkspace/push';
import { emailEnabled, sendEmail } from './client';
import {
  accessGrantedEmail,
  accessRequestedEmail,
  actionAssignedEmail,
  documentJoinedEmail,
  firstShareEmail,
  mentionedEmail,
  milestoneEmail,
  type RenderedEmail,
} from './templates';

// ---------- Milestones, joins, actions and mentions: the kit's, with this app's wording -----------------------------

const notifier = createNotifier<Env, RenderedEmail>({
  enabled: emailEnabled,
  send: sendEmail,
  isAccount: isAccountIdShape,
  recipients: (env, ids, setting) => notifyRecipients(env, ids, setting as NotifySetting),
  itemsMadeBy: canvasesMadeBy,
  claimMilestone,
  claims: (env) => (env as DocumentEnv).DOCUMENT_DB,
  allowance: (env) => accountsAllowance(accountCredentials(env)),
  nameOf: async (env, id) => (await getParticipant(env, id))?.name ?? null,
  teamPeople,
  indexGrants,
  addresses: (env, ids) => accountAddresses(accountCredentials(env), ids),
  settings: { join: 'notifyDocumentJoin' },
  emails: {
    milestone: milestoneEmail,
    firstShare: firstShareEmail,
    joined: documentJoinedEmail,
    actionAssigned: actionAssignedEmail,
    accessRequested: accessRequestedEmail,
    accessGranted: accessGrantedEmail,
    mentioned: (env, authorName, canvas, text) =>
      mentionedEmail(env, authorName, canvas.name, canvas.id, text),
  },
});

// The owner just made a canvas: the tenth celebrates, once (docs/specs/014-identity/transactional-email.md #6).
export const notifyMilestone = (env: Env, ownerId: string): Promise<void> =>
  notifier.notifyMilestone(env, ownerId);

// Someone made a share link for the first time (the index's `shared` notice, routes/internal-items.ts).
export const notifyFirstShare = (env: Env, actorId: string): Promise<void> =>
  notifier.notifyFirstShare(env, actorId);

// Someone asked for access to a space these managers run (the index's `access_requested` notice,
// routes/internal-items.ts; liveworkspace request-access.md "The emails"). Opt-out with the join switch.
export const notifyAccessRequested = (
  env: Env,
  id: string,
  notice: AccessRequestedNotice,
): Promise<void> => notifier.notifyAccessRequested(env, id, notice);

// A manager shared a space with the person who asked (the index's `access_granted` notice): their email, which no
// switch holds back.
export const notifyAccessGranted = (
  env: Env,
  id: string,
  notice: AccessGrantedNotice,
): Promise<void> => notifier.notifyAccessGranted(env, id, notice);

// A signed-in person opened one of an owner's canvases through a share link for the first time (the index's `joined`
// notice, run inside the canvas's Durable Object). Opt-out (notifyDocumentJoin).
export const notifyDocumentJoin = (
  env: DocumentEnv,
  document: { id: string; ownerId: string; name: string; teamId: string | null },
  joinerId: string,
): Promise<void> => notifier.notifyJoin(env, document, joinerId);
