'use client';

// The parts of a comment thread every surface draws the same way (docs/specs/008-canvas/canvas-and-palette.md
// "Comments", "On Plan cards"): the list of comments, the composer with @-mentions, and the Resolve / Reopen
// control. The canvas's comment popover and a Plan card's item panel both compose them; the panel draws them
// `comfortable` (a feed: larger text, the composer beside your own avatar), the popover `compact`.
import {
  keepRefusedComment,
  useRefusedComment,
  useUnsentComment,
  withRefusedWords,
} from '@liveworkspace/workbench/lib/refused-comments';
import { isComposingKey } from '@liveworkspace/ui';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useAutoHeight } from '@liveworkspace/workbench/hooks/ui/useAutoHeight';
import { Button, CheckIcon, Chip, IDENTITY_FILL, PictureDisc, identityVars } from '@liveplanner/ui';
import type { CommentMention, CommentThread } from '@liveplanner/project';
import { MentionMenu } from '@liveworkspace/workbench/components/primitives/MentionMenu';
import { useMentionAutocomplete } from '@liveworkspace/workbench/hooks/ui/useMentionAutocomplete';
import {
  MENTION_UNAVAILABLE_HINT,
  useMentionScope,
} from '@/components/canvas/collab/comment/MentionContext';
import { initialsOf } from '@/lib/identity';
import { useOwnPicture } from '@/lib/own-picture';
import { conversationRailClass } from '@/components/plan/threads/timeline-parts';
import { COMPOSER_MAX_PX, COMPOSER_MAX, CommentRow, RAIL_RING } from './CommentRow';

// A card thread's rail (docs/specs/026-plan/items.md "Where it shows"): `through` when the reply composer follows the
// comments, `end` when the last comment ends it (a resolved thread).
type CommentRail = 'through' | 'end';

export type CommentDensity = 'compact' | 'comfortable';

// The send shortcut as this platform names it: ⌘ on Apple devices, Ctrl elsewhere.
function sendShortcutLabel(): string {
  const platform =
    typeof navigator === 'undefined'
      ? ''
      : ((navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
          ?.platform ?? navigator.platform);
  return /mac|iphone|ipad|ipod/i.test(platform) ? '⌘ Enter to send' : 'Ctrl Enter to send';
}

// Anyone who may comment may resolve and reopen (docs/specs/024-agents/agent-presence.md "Comments"). Open: a quiet
// **Resolve** button. Resolved: a green **Resolved** badge with a **Reopen** button beside it.
export function CommentResolveToggle({
  resolved,
  onResolve,
  onUnresolve,
}: {
  resolved: boolean;
  onResolve: () => void;
  onUnresolve: () => void;
}) {
  if (!resolved)
    return (
      <button
        type="button"
        onClick={onResolve}
        className="relative touch-target-y inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        <CheckIcon size={12} />
        Resolve
      </button>
    );
  return (
    <span className="inline-flex items-center gap-1.5">
      <Chip
        icon={<CheckIcon size={11} />}
        className="bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
      >
        Resolved
      </Chip>
      <button
        type="button"
        onClick={onUnresolve}
        className="relative touch-target-y cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        Reopen
      </button>
    </span>
  );
}

// The comments, oldest first. Editors delete any comment; a read-only session only its own (server-enforced too:
// other comments' author ids are redacted to undefined for it, so the match naturally fails).
export function CommentThreadList({
  thread,
  readOnly,
  selfId,
  onDeleteComment,
  onEditComment,
  density = 'compact',
  className = 'max-h-72 overflow-y-auto px-3 py-1',
  canComment = true,
  emptyText,
  rail,
}: {
  thread: Pick<CommentThread, 'comments' | 'resolved'> | undefined;
  readOnly: boolean;
  // Whether this session may write a comment: only then is it invited to start the conversation (a Viewer only
  // looks, docs/specs/013-workspace/share-roles.md).
  canComment?: boolean;
  selfId: string;
  onDeleteComment: (commentId: string) => void;
  // Edit on this person's own comments (a card's threads, docs/specs/026-plan/items.md "Where it shows"); absent, no
  // comment offers it.
  onEditComment?: (commentId: string, text: string, mentions: CommentMention[]) => CommentSent;
  density?: CommentDensity;
  className?: string;
  // What an empty list says, when its host has its own words.
  emptyText?: string;
  // A card thread draws its comments on a rail from the header's disc; absent, none.
  rail?: CommentRail;
}) {
  const resolved = thread?.resolved ?? false;
  const comments = thread?.comments ?? [];
  if (comments.length === 0)
    return (
      <p
        className={`${density === 'comfortable' ? 'py-1 text-[13px]' : 'px-3 py-3 text-xs'} text-slate-500 dark:text-slate-400`}
      >
        {emptyText ??
          (canComment ? 'No comments yet. Start the conversation.' : 'No comments yet.')}
      </p>
    );
  return (
    <ul className={className}>
      {comments.map((c, i) => (
        <CommentRow
          key={c.id}
          comment={c}
          resolved={resolved}
          density={density}
          rail={rail && (rail === 'end' && i === comments.length - 1 ? 'end' : 'through')}
          onDelete={
            !readOnly || (c.authorId !== undefined && c.authorId === selfId)
              ? () => onDeleteComment(c.id)
              : undefined
          }
          onEdit={
            onEditComment && canComment && c.authorId !== undefined && c.authorId === selfId
              ? (text, mentions) => onEditComment(c.id, text, mentions)
              : undefined
          }
        />
      ))}
    </ul>
  );
}

// The composer: a textarea with @-mentions (docs/specs/012-collaboration/comment-mentions.md) that grows with its
// text, and a Comment button that waits for some; Cmd/Ctrl+Enter sends (the hint shows while it has focus), Enter
// alone keeps newline support. `self` draws your own avatar beside it (the item panel's feed).
/** What a composer's `secondary` action reads: the typed text (trimmed), its mentions, and a way to empty the field. */
export interface ComposerDraft {
  text: string;
  mentions: () => CommentMention[];
  clear: () => void;
  /** The text is on its way: a field that goes away meanwhile keeps nothing of it. */
  sending: () => void;
  /** Sent and refused: the words are still in the field, or, its field gone meanwhile, kept for its thread. */
  refused: () => void;
}

// Whether the field is still on screen, asked once an answer comes.
function useIsOpen(): () => boolean {
  const openRef = useRef(true);
  useEffect(() => {
    openRef.current = true;
    return () => void (openRef.current = false);
  }, []);
  return useCallback(() => openRef.current, []);
}

/** What sending a comment answers: nothing where it can't be refused here, or a promise of `false` when it was. */
export type CommentSent = void | Promise<unknown>;

// The composer's quieter action, drawn with the draft (its own component, so what it does to the field on a press is
// handed on as handlers are).
function DraftAction({
  action,
  draft,
}: {
  action: (draft: ComposerDraft) => React.ReactNode;
  draft: ComposerDraft;
}) {
  return action(draft);
}

export function CommentComposer({
  onAddComment,
  fieldRef,
  fieldKey,
  density = 'compact',
  self,
  className,
  placeholder = 'Add a comment…',
  fieldLabel = 'Add a comment',
  submitLabel = 'Comment',
  onCancel,
  onDraft,
  below,
  secondary,
  rail = false,
}: {
  // Answering a promise of `false` (refused, or no connection) puts the words back in the field: they exist nowhere
  // else (docs/specs/026-plan/items.md "Where it shows").
  onAddComment: (text: string, mentions: CommentMention[]) => CommentSent;
  // Lets the host focus the field (the popover does, once placed, on desktop).
  fieldRef?: RefObject<HTMLTextAreaElement | null>;
  // The thread this writes on (commentFieldKey): a comment the server refused comes back here.
  fieldKey?: string;
  density?: CommentDensity;
  self?: { name: string; color: string } | null;
  className?: string;
  // A card thread's starter and reply say their own words (docs/specs/026-plan/items.md "Where it shows").
  placeholder?: string;
  fieldLabel?: string;
  submitLabel?: string;
  // A Cancel beside the send button, which Escape presses too (the thread starter).
  onCancel?: () => void;
  // The draft as it is typed (the starter's title preview).
  onDraft?: (text: string) => void;
  // A line under the field (the starter's title preview).
  below?: React.ReactNode;
  // A quieter action on the bottom row, left of the send button (a card thread's Resolve). A function gets the
  // draft, so the action can send it along (Comment and Resolve): `mentions` reads the picks without spending them,
  // `clear` empties the field once the text is posted.
  secondary?: React.ReactNode | ((draft: ComposerDraft) => React.ReactNode);
  // The end of a card thread's rail, running into your disc.
  rail?: boolean;
}) {
  const [draft, setDraft] = useState('');
  // What is typed is kept for this thread when the field goes away before it is sent (useUnsentComment).
  const words = useRef('');
  const write = (next: string) => {
    words.current = next;
    setDraft(next);
  };
  const [focused, setFocused] = useState(false);
  const ownRef = useRef<HTMLTextAreaElement>(null);
  const ref = fieldRef ?? ownRef;
  const mentionScope = useMentionScope();
  const mention = useMentionAutocomplete({
    value: draft,
    setValue: write,
    scope: mentionScope,
    fieldRef: ref,
    unavailableHint: MENTION_UNAVAILABLE_HINT,
  });
  useUnsentComment(fieldKey, words, mention.peek);
  useRefusedComment<CommentMention>(fieldKey, (refused) => {
    const back = withRefusedWords(refused.text, words.current);
    write(back);
    onDraft?.(back);
    mention.restore(refused.mentions);
  });
  const isOpen = useIsOpen();
  const comfortable = density === 'comfortable';
  // Your own avatar beside the composer wears your Google picture, on your own screen always.
  const { picture: ownPicture } = useOwnPicture();
  // Grows with its text up to COMPOSER_MAX_PX, then scrolls (useAutoHeight).
  useAutoHeight(ref, draft, COMPOSER_MAX);
  // Cancelled, the words go: nothing of them is kept.
  const cancel = () => {
    words.current = '';
    onCancel?.();
  };
  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    const mentions = mention.take(text);
    const sent = onAddComment(text, mentions);
    write('');
    onDraft?.('');
    // A cell's add answers its comment's id, not a promise: its own refusals come back by `fieldKey`.
    if (!(sent instanceof Promise)) return;
    // Refused: the words come back, before anything typed since, to the thread they were written on: this field, or,
    // closed or moved to another thread meanwhile, that thread's when it next opens.
    void sent.then((ok) => {
      if (ok !== false) return;
      if (fieldKey !== undefined) keepRefusedComment(fieldKey, { text, mentions });
      else {
        write(withRefusedWords(text, words.current));
        mention.restore(mentions);
      }
    });
  };
  return (
    <footer
      className={
        className ??
        (comfortable
          ? 'relative flex gap-2.5 pt-1'
          : 'relative border-t border-slate-100 p-2 dark:border-slate-800')
      }
    >
      {mention.open ? (
        <MentionMenu
          items={mention.items}
          highlight={mention.highlight}
          hint={mention.hint}
          onPick={mention.pick}
        />
      ) : null}
      {rail ? <span aria-hidden className={conversationRailClass('into')} /> : null}
      {self ? (
        <PictureDisc
          size={28}
          aria-hidden
          pictureUrl={ownPicture}
          name={self.name}
          style={identityVars(self.color)}
          className={`relative mt-1 text-[10px] font-semibold text-white ${IDENTITY_FILL} ${rail ? RAIL_RING : ''}`}
        >
          {initialsOf(self.name)}
        </PictureDisc>
      ) : null}
      <div className="min-w-0 flex-1">
        <textarea
          ref={ref}
          value={draft}
          onChange={(e) => {
            write(e.target.value);
            onDraft?.(e.target.value);
            mention.onType(e);
          }}
          {...mention.bind}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (isComposingKey(e)) return;
            // The @-mention list, while open, owns Enter / Tab / arrows / Esc.
            if (mention.onKeyDown(e)) return;
            if (onCancel && e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              cancel();
              return;
            }
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder}
          aria-label={fieldLabel}
          rows={comfortable ? 1 : 2}
          style={{ maxHeight: COMPOSER_MAX_PX }}
          className={`block w-full resize-none rounded-lg border border-slate-200 bg-white text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-400/30 motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 ${
            comfortable ? 'px-3 py-2 text-[13px] leading-relaxed' : 'px-2 py-1.5 text-xs'
          }`}
        />
        {below}
        <div className="mt-1.5 flex min-h-6 items-center justify-between gap-2">
          {/* A key combination, so only where there is a keyboard to press it: a touch screen sends with Comment. */}
          <p
            className="text-[11px] text-slate-500 pointer-coarse:invisible dark:text-slate-400"
            aria-live="polite"
          >
            {focused ? sendShortcutLabel() : ''}
          </p>
          <span className="flex items-center gap-1.5">
            {typeof secondary === 'function' ? (
              <DraftAction
                action={secondary}
                draft={{
                  text: draft.trim(),
                  mentions: () => mention.peek(draft.trim()),
                  sending: () => {
                    words.current = '';
                  },
                  refused: () => {
                    if (isOpen()) words.current ||= draft;
                    else if (fieldKey !== undefined)
                      keepRefusedComment(fieldKey, {
                        text: draft.trim(),
                        mentions: mention.peek(draft.trim()),
                      });
                  },
                  clear: () => {
                    mention.take(draft.trim());
                    write('');
                    onDraft?.('');
                  },
                }}
              />
            ) : (
              secondary
            )}
            {onCancel ? (
              <Button
                size="xs"
                variant="ghost"
                onClick={cancel}
                className="px-3 py-1 text-[11px] pointer-coarse:py-2"
              >
                Cancel
              </Button>
            ) : null}
            <Button
              size="xs"
              onClick={submit}
              disabled={!draft.trim()}
              // Keeps the compact density: overrides append after the size scale, so they win.
              className="px-3 py-1 text-[11px] pointer-coarse:py-2"
            >
              {submitLabel}
            </Button>
          </span>
        </div>
      </div>
    </footer>
  );
}
