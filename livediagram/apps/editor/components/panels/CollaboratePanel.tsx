'use client';

// The Collaborate panel (docs/specs/012-collaboration/assigned-actions.md §5), every editor's, in this one's movable
// panel.
import { createCollaboratePanel } from '@liveworkspace/workbench/components/panels/CollaboratePanel';
import { MovablePanel } from '@/components/primitives/MovablePanel';

export {
  actionRowsFromElements,
  commentRowsFromElements,
  type ActionRow,
  type CommentRow,
} from '@liveworkspace/workbench/components/panels/CollaboratePanel';

export const CollaboratePanel = createCollaboratePanel(MovablePanel);
