// The emails a new document comment sends (docs/specs/012-collaboration/comment-mentions.md "The email"): this app's two,
// under the rule every product shares, one comment, one email for the owner. The comment routes, a tab save and a
// changeset all send through here.

import { createCommentEmails } from '@liveworkspace/api-core/comment-emails';
import type { Comment } from '@liveknowledge/document';
import type { DocumentEnv } from '../types';
import { emailEnabled } from './client';
import { notifyMentions, notifyNewComment } from './notifications';

export const emailComments = createCommentEmails<DocumentEnv, Comment>({
  enabled: emailEnabled,
  emailOwner: notifyNewComment,
  mentions: {
    from: 'comment',
    send: (env, { item, ...rest }) => notifyMentions(env, { ...rest, document: item }),
  },
});
