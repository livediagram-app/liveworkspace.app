// How a comment's row lays out (docs/specs/012-collaboration/comment-reactions.md "On a touch screen" in each product),
// shared by every product's own row component. Under a mouse the row is one flex line: the disc, the body, then the
// actions in a column of their own, shown on hover. Under a finger that column would cost the text its width for the
// whole height of the comment, so the row becomes a grid instead: the disc, the name's line and the actions on the
// first row, and the comment's content (its text, its edit field, its reactions) under them at the full width. It
// follows the pointer, not a width: the canvas's popover is as narrow on a desktop, and stays as it is there.
import type { ReactionDensity } from './CommentReactions';

/** The row (`li`), beside its own `flex` and gap. */
export const COMMENT_ROW =
  'pointer-coarse:grid pointer-coarse:grid-cols-[auto_minmax(0,1fr)_auto] pointer-coarse:gap-y-0';

/** The author's disc: beside the name's line and the content both. */
export const COMMENT_ROW_DISC =
  'pointer-coarse:col-start-1 pointer-coarse:row-start-1 pointer-coarse:row-span-2 pointer-coarse:self-start';

/** The body, whose head and content take their own places in the grid. */
export const COMMENT_ROW_BODY = 'min-w-0 flex-1 pointer-coarse:contents';

/** The name's line. It wraps in its own column rather than cutting the name short, so the actions never move; its
 * first line is centred on them. */
export const commentRowHead = (density: ReactionDensity) =>
  `pointer-coarse:col-start-2 pointer-coarse:row-start-1 pointer-coarse:min-w-0 pointer-coarse:flex-wrap pointer-coarse:gap-y-0.5 pointer-coarse:self-start ${
    density === 'comfortable' ? 'pointer-coarse:pt-0.5' : 'pointer-coarse:pt-1.5'
  }`;

/** Everything under the name's line. */
export const COMMENT_ROW_CONTENT =
  'pointer-coarse:col-span-2 pointer-coarse:col-start-2 pointer-coarse:row-start-2 pointer-coarse:min-w-0';

/** The actions, pinned to the row's top right. Each is drawn at 32px with a 44px tap area (`COMMENT_ROW_ACTION`): the
 * 12px between them and the 6px around them hold those areas whole, so none overlaps another, the name or the text.
 * The negative margins stand them in the row's own padding, so they cost the comment little height. */
export const commentRowActions = (density: ReactionDensity) =>
  `contents pointer-coarse:col-start-3 pointer-coarse:row-start-1 pointer-coarse:-mr-2 pointer-coarse:-ml-1.5 pointer-coarse:flex pointer-coarse:gap-3 pointer-coarse:self-start pointer-coarse:p-1.5 ${
    density === 'comfortable' ? 'pointer-coarse:-mt-2.5' : 'pointer-coarse:-mt-2'
  }`;

/** One action's button: its size under a mouse is its own. */
export const COMMENT_ROW_ACTION =
  'pointer-coarse:relative touch-target pointer-coarse:size-8 pointer-coarse:opacity-100';
