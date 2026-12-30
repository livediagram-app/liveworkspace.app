// A comment's text with its @-mentions drawn as chips (docs/specs/012-collaboration/comment-mentions.md
// "Reading a mention") and its web addresses as links (liveworkspace/docs/specs/022-interface-design/linked-text.md).
// Only an `@handle` that matches one of the comment's stored mentions becomes a chip; any other `@word` stays plain
// text, and one inside an address is the address's.

import type { CSSProperties } from 'react';
import { mentionSegments, type CommentMention } from '@liveworkspace/model-core/comment-mentions';
import { LinkedText } from '@liveworkspace/ui/linked-text';

export function MentionText({
  text,
  mentions,
  chipClassName = '',
  chipStyle,
  linkClassName,
}: {
  text: string;
  mentions?: readonly CommentMention[];
  // How a chip looks where it sits: the accent on a themed card, the brand
  // colour in the app's chrome.
  chipClassName?: string;
  chipStyle?: CSSProperties;
  // A link's colour where it sits; the brand colour when absent.
  linkClassName?: string;
}) {
  return (
    <LinkedText
      text={text}
      linkClassName={linkClassName}
      plain={(words) =>
        mentionSegments(words, mentions).map((seg, i) =>
          seg.mention ? (
            <span
              key={i}
              className={`rounded px-0.5 font-semibold ${chipClassName}`}
              style={chipStyle}
            >
              {seg.text}
            </span>
          ) : (
            <span key={i}>{seg.text}</span>
          ),
        )
      }
    />
  );
}
