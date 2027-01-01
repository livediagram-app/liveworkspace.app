// The emails a new canvas comment sends (docs/specs/012-collaboration/comment-mentions.md "The email"), under the rule
// every product shares: one comment, one email for the owner. The comment routes, a tab save and a changeset all send
// through here.
//
// Here the editor asks for the mention emails itself, in a later request (routes/team-notify-routes.ts), so this path
// holds the owner's email back when that mention will reach them, and the mention route sends it after all when the
// mention did not go (mention-then-owner.ts).

import { createCommentEmails } from '@liveworkspace/api-core/comment-emails';
import type { Comment } from '@livediagram/document';
import { notifyRecipients } from '../liveworkspace/notify';
import type { DocumentEnv } from '../types';
import { emailEnabled } from './client';
import { notifyNewComment } from './notifications';

export const emailComments = createCommentEmails<DocumentEnv, Comment>({
  enabled: emailEnabled,
  emailOwner: notifyNewComment,
  mentions: {
    from: 'request',
    ownerTakesMentions: async (env, ownerId) =>
      (await notifyRecipients(env, [ownerId], 'notifyMentions')).has(ownerId),
  },
});
