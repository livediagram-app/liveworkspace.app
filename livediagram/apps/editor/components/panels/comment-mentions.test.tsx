// @vitest-environment jsdom

// docs/specs/012-collaboration/comment-mentions.md "Writing a mention", in this editor's own comment box.

import { describeMentionBox } from '@liveworkspace/editor-suites/mention-autocomplete-suite';
import { CollabComposer } from '@/components/canvas/collab/CollabComposer';
import {
  MENTION_UNAVAILABLE_HINT,
  MentionContext,
} from '@/components/canvas/collab/comment/MentionContext';
import { CommentComposer } from './comment-thread-parts';

describeMentionBox({
  name: 'the comment box',
  label: 'Add a comment',
  sendWith: { metaKey: true },
  hint: MENTION_UNAVAILABLE_HINT,
  box: (scope, onSubmit) => (
    <MentionContext.Provider value={scope}>
      <CommentComposer onAddComment={onSubmit} />
    </MentionContext.Provider>
  ),
});

// The Comment panel's box, one line: Enter alone sends.
describeMentionBox({
  name: "the Comment panel's box",
  label: 'Write a comment',
  sendWith: {},
  hint: MENTION_UNAVAILABLE_HINT,
  box: (mentionScope, onSubmit) => (
    <CollabComposer
      textColor="#000"
      placeholder="Reply…"
      ariaLabel="Write a comment"
      sendLabel="Send comment"
      maxLength={5000}
      mentionScope={mentionScope}
      onSubmit={onSubmit}
    />
  ),
});
