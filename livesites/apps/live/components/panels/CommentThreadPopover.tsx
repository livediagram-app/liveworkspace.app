'use client';
import { commentFieldKey } from '@liveworkspace/workbench/lib/refused-comments';
import { ThreadSendToPlan } from '@liveworkspace/workbench/components/send-to-plan/ThreadSendToPlan';

import { useEffect, useId, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { CloseIcon, useClickOutside, useEscape, Portal } from '@livesites/ui';
import { useReposition } from '@liveworkspace/workbench/hooks/canvas/useReposition';
import { useKeepFocusIn } from '@liveworkspace/workbench/hooks/ui/useKeepFocusIn';
import type { CommentMention, CommentThread } from '@livesites/design';
import { isMobileViewportSync } from '@liveworkspace/workbench/lib/responsive';
import { VIEWPORT_EDGE_MARGIN as EDGE_MARGIN } from '@liveworkspace/workbench/lib/clamp-to-viewport';
import { CommentComposer, CommentResolveToggle, CommentThreadList } from './comment-thread-parts';
import { elementSelector } from '@liveworkspace/workbench/lib/canvas-selectors';

type CommentThreadPopoverProps = {
  // Element this thread belongs to. The popover anchors itself by querying
  // the DOM for the matching `[data-element-id]` wrapper.
  elementId: string;
  thread: CommentThread | undefined;
  onAddComment: (text: string, mentions: CommentMention[]) => void;
  onDeleteComment: (commentId: string) => void;
  onResolve: () => void;
  onUnresolve: () => void;
  onClose: () => void;
  // True for a view-only ('view' share role) session. View-role
  // visitors can still READ the thread (so they can see what the
  // host's collaborators have been discussing), the composer stays
  // open (they can chime in) and they can resolve or reopen the
  // thread: replying, resolving and reopening are participation, open
  // to view-role (docs/specs/015-api/api.md, the comment thread verbs).
  // What this flag limits is per-row delete, to THEIR OWN comments (see
  // selfId); deleting anyone else's needs edit rights. The
  // selection-popover gate in Canvas means a view-role visitor can't
  // open the popover from the toolbar anyway, but the element
  // comment-badge is a separate entry point, so delete needs its own gate.
  readOnly?: boolean;
  // Whether this session may take part in the thread at all (docs/specs/013-workspace/share-roles.md): a Viewer
  // only looks, so with it false the thread reads with no composer, no resolve or reopen, and no delete.
  canComment?: boolean;
  // The local participant's stable id, matched against each comment's
  // server-stamped authorId to decide whether a view-role visitor may
  // delete it. The API only ever exposes the visitor's own authorId
  // (others are redacted), so this can't reveal anyone else's comments
  // as deletable. Editors can delete any comment, so this is only
  // consulted in read-only mode.
  selfId: string;
  // What the popover sits beside, when it is not the element's own wrapper: a site section's pin
  // (docs/specs/030-site/section-comments.md), whose host element is never drawn.
  anchorSelector?: string;
  // What the thread is on, after the title, where the anchor does not say it (a site's section: "Hero on Home").
  subject?: string;
  // The least screen top the popover may take (a site's top chrome's bottom, measured each placement).
  minTop?: () => number;
};

// Wide enough for the header's full row (title, Send to Plan, Resolved + Reopen, close), so close never hangs off
// the edge; the title gives way first if a translation runs longer.
export const COMMENT_POPOVER_WIDTH = 304;
const WIDTH = COMMENT_POPOVER_WIDTH;
const GAP = 12;

/**
 * Where the popover sits for an element at `rect` (docs/specs/008-canvas/canvas-and-palette.md "Opening the
 * thread"): right of it, flipped left without room, its top on the element's and moved up as far as keeps its
 * `height` (0 until drawn) on screen, so a low element's reply box is never below the fold.
 */
export function commentPopoverBox(
  rect: Pick<DOMRect, 'left' | 'right' | 'top'>,
  height: number,
  viewport: { width: number; height: number },
  // The least top it may take, under floating chrome (a site's top chrome); the screen's margin otherwise.
  minTop = EDGE_MARGIN,
): { left: number; top: number } {
  let left = rect.right + GAP;
  // Flip to the left of the element if there's no room on the right.
  if (left + WIDTH > viewport.width - EDGE_MARGIN) left = rect.left - GAP - WIDTH;
  left = Math.max(EDGE_MARGIN, Math.min(left, viewport.width - WIDTH - EDGE_MARGIN));
  const top = Math.max(minTop, Math.min(rect.top, viewport.height - height - EDGE_MARGIN));
  return { left, top };
}

// Portal-rendered comments panel anchored to the right edge of the element.
// Lets the user read existing comments, post a reply, delete individual
// comments, and resolve / unresolve the whole thread. Closes on outside
// click and on Escape.
export function CommentThreadPopover({
  elementId,
  thread,
  onAddComment,
  onDeleteComment,
  onResolve,
  onUnresolve,
  onClose,
  readOnly = false,
  canComment = true,
  selfId,
  anchorSelector,
  subject,
  minTop,
}: CommentThreadPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();

  // Focus the composer when the popover opens, but only on desktop.
  // On mobile, autofocus would pop the soft keyboard the instant the
  // popover lands, hiding most of the thread + the canvas underneath
  // it. Desktop users want to type immediately; mobile users want to
  // read first, then tap the field deliberately to start typing.
  // Once, when it is first placed: until then nothing is drawn, so there is no composer to focus
  // (an anchor that lands in the same commit, a new margin note's, is placed a render later).
  const placed = pos !== null;
  const focusedOnce = useRef(false);
  useEffect(() => {
    if (!placed || focusedOnce.current) return;
    focusedOnce.current = true;
    if (isMobileViewportSync()) return;
    composerRef.current?.focus();
  }, [placed]);

  // Resolve the element's on-screen rect (after the canvas transform has
  // been applied), then place the popover just to the right with a small
  // gap. Re-measures on resize / scroll so it stays attached during pans.
  const reposition = useCallback(() => {
    const node = document.querySelector(anchorSelector ?? elementSelector(elementId));
    if (!node) return;
    const next = commentPopoverBox(
      node.getBoundingClientRect(),
      ref.current?.offsetHeight ?? 0,
      { width: window.innerWidth, height: window.innerHeight },
      minTop?.(),
    );
    setPos((prev) => (prev?.left === next.left && prev.top === next.top ? prev : next));
  }, [elementId, anchorSelector, minTop]);
  useReposition(reposition);

  // Measured again once drawn, and as the thread grows or the composer comes and goes: the first
  // placement has no height to keep on screen.
  const commentCount = thread?.comments.length ?? 0;
  const threadResolved = thread?.resolved ?? false;
  useLayoutEffect(() => {
    if (placed) reposition();
  }, [placed, commentCount, threadResolved, reposition]);
  // Resolving, reopening and deleting take away the button that was pressed.
  useKeepFocusIn(ref, `${commentCount} ${threadResolved}`);

  // Don't close on a click that lands on a comment badge: those are
  // the popover's own toggle, and parent state handles flip-flop.
  useClickOutside(ref, onClose, true, '[data-comment-trigger]');
  useEscape(onClose);

  if (!pos) return null;

  const resolved = thread?.resolved ?? false;
  const comments = thread?.comments ?? [];

  return (
    <Portal>
      <div
        ref={ref}
        role="dialog"
        tabIndex={-1}
        // The canvas's shortcuts stand down in here: Backspace on a button never deletes the element behind.
        data-menu-surface="control"
        aria-labelledby={titleId}
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed z-[var(--z-overlay)] flex animate-fade-in flex-col rounded-lg outline-none border border-slate-200 bg-white shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40"
        style={{ left: pos.left, top: pos.top, width: WIDTH }}
      >
        {/* A plain row, not a <header>: inside the dialog a header read as a second banner landmark. */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 dark:border-slate-800">
          <h3
            id={titleId}
            className="min-w-0 truncate text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            Comments
            {comments.length > 0 ? (
              <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">
                ({comments.length})
              </span>
            ) : null}
            {subject ? (
              <span className="font-normal text-slate-500 dark:text-slate-400"> · {subject}</span>
            ) : null}
          </h3>
          <div className="flex shrink-0 items-center gap-1">
            <ThreadSendToPlan elementId={elementId} words={comments[0]?.text ?? ''} />
            {comments.length > 0 && canComment ? (
              <CommentResolveToggle
                resolved={resolved}
                onResolve={onResolve}
                onUnresolve={onUnresolve}
              />
            ) : null}
            <button
              type="button"
              aria-label="Close comments"
              onClick={onClose}
              className="relative touch-target-y cursor-pointer rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <CloseIcon size={12} />
            </button>
          </div>
        </div>

        <CommentThreadList
          thread={thread}
          readOnly={readOnly || !canComment}
          canComment={canComment}
          // Nothing is a looker's own to delete.
          selfId={canComment ? selfId : ''}
          onDeleteComment={onDeleteComment}
        />

        {/* The add-comment textarea is a Participant's and an Editor's (a Viewer only looks): a
          Participant chimes in, resolves and reopens through the comment endpoints, but can't
          delete others' comments. Resolved threads
          still hide the textarea: adding a comment would functionally reopen the
          thread and that's a deliberate intent best surfaced as the
          reopen button up top, not a sneaky side effect of typing. */}
        {!resolved && canComment ? (
          <CommentComposer
            onAddComment={onAddComment}
            fieldRef={composerRef}
            fieldKey={commentFieldKey(elementId)}
          />
        ) : null}
      </div>
    </Portal>
  );
}
