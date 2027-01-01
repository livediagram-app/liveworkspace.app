// The emails a new project comment sends (docs/specs/012-collaboration/comment-mentions.md "The email"): this app's two,
// under the rule every product shares, one comment, one email for the owner. The comment routes, a tab save and a
// changeset all send through here.

import { createCommentEmails } from '@liveworkspace/api-core/comment-emails';
import type { Comment } from '@liveplanner/project';
import type { PlanEnv } from '../types';
import { emailEnabled } from './client';
import { notifyMentions, notifyNewComment } from './notifications';

export const emailComments = createCommentEmails<PlanEnv, Comment, string | undefined>({
  enabled: emailEnabled,
  emailOwner: notifyNewComment,
  mentions: {
    from: 'comment',
    send: (env, { item, at, ...rest }) =>
      notifyMentions(env, {
        ...rest,
        plan: item,
        // A card's comment names it (`<card>/<thread>` for a thread's), so the button opens that thread.
        ...(at ? { itemId: at } : {}),
      }),
  },
});
