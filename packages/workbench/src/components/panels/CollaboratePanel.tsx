'use client';

import { useState, type ComponentType } from 'react';
import type { BoxedElement } from '@liveworkspace/element-model/element';
import {
  elementActions,
  type ElementAction,
  type ElementActionStatus,
} from '@liveworkspace/element-model/element-action';
import { elementDisplayLabel } from '@liveworkspace/element-model/element-display-label';
import type { MovablePanelProps } from '../primitives/MovablePanel.types';
import type {
  MovablePanelPlacementProps,
  MovablePanelPopoverProps,
} from '../primitives/MovablePanel.types';
import { CountBadge } from '@liveworkspace/ui';
import { KindChips, SideTabs } from './collaborate/CollaborateControls';
import { CollaborateEmpty } from './collaborate/CollaborateEmpty';
import { ActionRowItem, CommentRowItem } from './collaborate/CollaborateRows';
import {
  kindCounts,
  rowsFor,
  sectionsFor,
  sectionStarts,
  showKindChips,
  type CollaborateKind,
  type CollaborateSide,
} from './collaborate/collaborate-model';
import { commentAgentOf } from '@liveworkspace/model-core/comment-ai';
import { presenceColourOf } from '@liveworkspace/settings/presence';

// The floating COLLABORATE panel (docs/specs/012-collaboration/assigned-actions.md §5): the Comments and Actions
// panels merged into one surface, in the refreshed Collaborate look. An Open /
// Resolved segmented control splits it; kind chips narrow it to comments or
// actions when the tab has both. Open rows assigned to you lead under For You.
// An action's round check completes it in place; clicking a row jumps to the
// element and opens its thread or action. The pure rules (which rows, which
// sections, which copy) live in collaborate/collaborate-model.ts; the rows,
// controls and empty state in their own files beside it.

export type CommentRow = {
  // Element id; click jumps to it and opens the thread.
  elementId: string;
  // Display label for the element, "Untitled" when missing so the
  // row never reads as blank.
  label: string;
  // Number of comments in the thread.
  count: number;
  // Newest comment's author identity for the leading dot. Reused
  // from Comment.authorName / authorColor (denormalised on write
  // so the panel renders without joining the participant list).
  latestAuthorName: string;
  latestAuthorColor: string;
  // The assistant, when an AI wrote it: it signs the row, never the person whose token it used.
  latestAgent: string | null;
  // Newest comment's text + ts for the row preview + timestamp.
  latestText: string;
  latestAt: number;
  // Resolved threads land in the panel's Resolved view (the thread
  // still lives on the element and reopens from its badge).
  resolved: boolean;
};

export type ActionRow = {
  // Element id; click jumps to it and opens the action popover.
  elementId: string;
  // The action's own id: elementActions reads an element's actions as a
  // list, so (elementId, actionId) is what names a row.
  actionId: string;
  // Display label for the element (same fallbacks as comment rows).
  label: string;
  // The action's name, status, and assignee identity.
  actionName: string;
  status: ElementActionStatus;
  assigneeName: string;
  // The assignee's colour (presenceColourOf): their row avatar wears it.
  assigneeColor: string;
  // Whether the action is assigned to the CURRENT user: sorts first
  // and renders as "You" (docs/specs/012-collaboration/assigned-actions.md §5: the panel's first job is "what's
  // mine here").
  mine: boolean;
  createdAt: number;
};

type CollaboratePanelProps = {
  // Every comment thread (unresolved AND resolved) + every action (open
  // AND done) on the tab: the panel splits Open / Resolved itself. The
  // caller doesn't mount the panel at all when both lists are empty.
  commentRows: CommentRow[];
  actionRows: ActionRow[];
  // Row clicks: the editor selects the element + opens the matching
  // popover (comment thread / action).
  onCommentRowClick: (elementId: string) => void;
  onActionRowClick: (elementId: string) => void;
  // Complete (done = true) or reopen an action from its row's check. Absent
  // for a read-only visitor, whose check is a static status disc.
  onToggleActionDone?: (elementId: string, done: boolean, actionId: string) => void;
} & MovablePanelPlacementProps &
  MovablePanelPopoverProps & { onReset: () => void };

/** The Collaborate panel in a product's movable panel, bound once in its components/panels/CollaboratePanel.tsx. */
export function createCollaboratePanel(MovablePanel: ComponentType<MovablePanelProps<'comments'>>) {
  return function CollaboratePanel({
    position,
    commentRows,
    actionRows,
    onMoveTo,
    onReset,
    onCommentRowClick,
    onActionRowClick,
    onToggleActionDone,
    popoverOpen,
    popoverAnchor,
    asPopover,
    dismissOnOutside,
    onPopoverClose,
  }: CollaboratePanelProps) {
    const [kind, setKind] = useState<CollaborateKind>('all');
    const openAll = kindCounts('open', commentRows, actionRows).all;
    const resolvedAll = kindCounts('resolved', commentRows, actionRows).all;
    // Land on whichever side has content: Open normally, Resolved when
    // everything is already wrapped up (an empty default view helps no one).
    const [side, setSide] = useState<CollaborateSide>(openAll > 0 ? 'open' : 'resolved');
    const chips = showKindChips(commentRows, actionRows);
    // A chip only narrows while there are both kinds; if one kind disappears
    // the list falls back to everything rather than to a stale filter.
    const activeKind = chips ? kind : 'all';
    const counts = kindCounts(side, commentRows, actionRows);
    const shown = rowsFor(side, activeKind, commentRows, actionRows);
    const sections = sectionsFor(side, shown);
    const starts = sectionStarts(sections);
    return (
      <MovablePanel
        helpArticle="comments"
        title="Collaborate"
        titleAdornment={openAll > 0 ? <CountBadge count={openAll} tone="brand" /> : undefined}
        position={position}
        // Always a popover hanging above its cluster button (docs/specs/012-collaboration/assigned-actions.md §5).
        defaultCorner="bottom-right"
        // A phone keeps even 16px gutters.
        width="w-[calc(100vw-2rem)] sm:w-72"
        onReset={onReset}
        onMoveTo={onMoveTo}
        popoverOpen={popoverOpen}
        popoverAnchor={popoverAnchor}
        asPopover={asPopover}
        dismissOnOutside={dismissOnOutside}
        onPopoverClose={onPopoverClose}
      >
        <div className="flex flex-col gap-2.5 px-3 pb-3">
          <SideTabs
            value={side}
            counts={{ open: openAll, resolved: resolvedAll }}
            onChange={setSide}
          />
          {chips ? <KindChips value={activeKind} counts={counts} onChange={setKind} /> : null}
          {shown.length === 0 ? (
            <CollaborateEmpty side={side} kind={activeKind} />
          ) : (
            // Keyed on the view so switching side or kind replays the entrance.
            // Capped so a long list scrolls inside the panel rather than growing
            // it up into the Palette's corner; the switch and chips stay put.
            <div
              key={`${side}-${activeKind}`}
              className="-mx-1 flex max-h-[min(26rem,50vh)] flex-col gap-3 overflow-y-auto px-1"
            >
              {sections.map((section, s) => (
                <section key={section.key} aria-label={section.label ?? undefined}>
                  {section.label ? (
                    <h3 className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {section.label}
                    </h3>
                  ) : null}
                  <ul className="flex flex-col gap-1.5">
                    {section.rows.map((row, r) =>
                      row.kind === 'action' ? (
                        <ActionRowItem
                          key={`a-${row.action.elementId}-${row.action.actionId}`}
                          index={starts[s]! + r}
                          row={row.action}
                          onClick={() => onActionRowClick(row.action.elementId)}
                          onToggleDone={
                            onToggleActionDone
                              ? (done) =>
                                  onToggleActionDone(
                                    row.action.elementId,
                                    done,
                                    row.action.actionId,
                                  )
                              : undefined
                          }
                        />
                      ) : (
                        <CommentRowItem
                          key={`c-${row.comment.elementId}`}
                          index={starts[s]! + r}
                          row={row.comment}
                          onClick={() => onCommentRowClick(row.comment.elementId)}
                        />
                      ),
                    )}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </MovablePanel>
    );
  };
}

// What the rows read of a boxed element: its comments, whatever the editor's own element types add.
type PanelComment = {
  text: string;
  createdAt: number;
  authorName: string;
  authorColor: string;
  // An AI's comment: marked, and its assistant named.
  ai?: boolean;
  agent?: string;
};
export type PanelElement = BoxedElement & {
  commentThread?: { comments: readonly PanelComment[]; resolved: boolean };
  action?: ElementAction;
};

// Derive comment rows from the active tab's boxed elements. Resolved
// threads are INCLUDED (flagged) so the panel's Resolved view can list
// them; the caller short-circuits the panel mount when the list (plus
// the action list) is empty. Sorted newest-first on latestAt.
export function commentRowsFromElements(elements: readonly PanelElement[]): CommentRow[] {
  const rows: CommentRow[] = [];
  for (const el of elements) {
    const thread = el.commentThread;
    if (!thread || thread.comments.length === 0) continue;
    const latest = thread.comments[thread.comments.length - 1]!;
    rows.push({
      elementId: el.id,
      label: elementDisplayLabel(el),
      count: thread.comments.length,
      latestAuthorName: latest.authorName,
      latestAuthorColor: latest.authorColor,
      latestAgent: commentAgentOf(latest),
      latestText: latest.text,
      latestAt: latest.createdAt,
      resolved: thread.resolved,
    });
  }
  rows.sort((a, b) => b.latestAt - a.latestAt);
  return rows;
}

// Derive action rows: one per action, open and done (the panel filters
// between them), read through elementActions so an Action panel card's
// list and an ordinary element's single action both count. Rows assigned to
// `selfUserId` sort first, then newest-first.
export function actionRowsFromElements(
  elements: readonly PanelElement[],
  selfUserId: string | null,
): ActionRow[] {
  const rows: ActionRow[] = [];
  for (const el of elements) {
    for (const action of elementActions(el)) {
      rows.push({
        elementId: el.id,
        actionId: action.id,
        label: elementDisplayLabel(el),
        actionName: action.name,
        status: action.status,
        assigneeName: action.assignee.name?.trim() || 'Teammate',
        assigneeColor: presenceColourOf(
          action.assignee.name?.trim() || 'Teammate',
          action.assignee.color,
        ),
        mine: selfUserId !== null && action.assignee.userId === selfUserId,
        createdAt: action.createdAt,
      });
    }
  }
  rows.sort((a, b) => (a.mine === b.mine ? b.createdAt - a.createdAt : a.mine ? -1 : 1));
  return rows;
}
