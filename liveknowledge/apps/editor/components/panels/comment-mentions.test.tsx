// @vitest-environment jsdom

// docs/specs/012-collaboration/comment-mentions.md "Writing a mention", in this editor's own comment box.

import { describeMentionBox } from '@liveworkspace/editor-suites/mention-autocomplete-suite';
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
