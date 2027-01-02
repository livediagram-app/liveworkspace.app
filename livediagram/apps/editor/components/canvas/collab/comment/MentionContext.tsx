'use client';

// Who the comment composers may @-mention (docs/specs/012-collaboration/comment-mentions.md), handed down
// from the editor so both composers (the Comment panel card's and the comment
// popover's) read one list without threading it through the canvas. Outside
// the editor (the embed, an export) there is nobody: the default.

import { createContext, useContext } from 'react';
import type { MentionScope } from '@liveworkspace/workbench/hooks/ui/useMentionAutocomplete';

// What typing `@` says where nobody can be mentioned: a personal item, or a guest.
export const MENTION_UNAVAILABLE_HINT = 'Mention teammates on a team canvas';

export const MentionContext = createContext<MentionScope>({ candidates: [], available: false });

export function useMentionScope(): MentionScope {
  return useContext(MentionContext);
}
