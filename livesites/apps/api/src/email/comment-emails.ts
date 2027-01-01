// The emails a new site comment sends (docs/specs/012-collaboration/comment-mentions.md "The email"): this app's two,
// under the rule every product shares, one comment, one email for the owner. The comment routes, a tab save and a
// changeset all send through here.

import { createCommentEmails } from '@liveworkspace/api-core/comment-emails';
import type { Comment, Element } from '@livesites/design';
import type { SiteEnv } from '../types';
import { emailEnabled } from './client';
import { notifyMentions, notifyNewComment } from './notifications';

// The tab the comments were written on, as written: a mention's button opens its comment's thread there.
type CommentsAt = { tabId: string; elements: readonly Element[] };

export const emailComments = createCommentEmails<SiteEnv, Comment, CommentsAt>({
  enabled: emailEnabled,
  emailOwner: notifyNewComment,
  mentions: {
    from: 'comment',
    send: (env, { item, ...rest }) => notifyMentions(env, { ...rest, site: item }),
  },
});
