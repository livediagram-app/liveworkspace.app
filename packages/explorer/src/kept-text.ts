import { COLLAB_TEXT_MAX } from '@liveworkspace/index-client';

/** A comment's words as the index keeps them, ending in an ellipsis where it cut them (at COLLAB_TEXT_MAX, or one
 *  short of it rather than through an emoji), so they read as cut and an address the cut went through is never a link
 *  (liveworkspace/docs/specs/022-interface-design/linked-text.md). */
export const asKept = (text: string): string =>
  text.length >= COLLAB_TEXT_MAX - 1 ? `${text}…` : text;
