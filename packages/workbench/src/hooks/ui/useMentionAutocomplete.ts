// The `@` suggestion list for a comment box, the one every editor with mentions binds (liveworkspace/docs/specs/
// 011-workbench/mention-picking.md; each product's docs/specs/012-collaboration/comment-mentions.md "Writing a
// mention"). Framework-light on purpose: the box keeps its own draft; this watches the text before the caret for an
// `@query`, filters the candidates, and on a pick writes the `@handle` into the field and remembers who was picked, so
// the send can keep the mentions still in the text.

import { useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { mentionsInText, type CommentMention } from '@liveworkspace/model-core/comment-mentions';
import { isComposingKey } from '@liveworkspace/ui';
import {
  matchCandidates,
  mentionQueryAt,
  pickedMention,
  type MentionPick,
} from '../../lib/mention-pick';

/** Someone a comment may mention: `pending` for an invited person. */
export type MentionCandidate = CommentMention & { memberId: string; pending: boolean };

/** Who can be mentioned. `available` is false where there is no team to mention from: the list then shows a hint. */
export type MentionScope = { candidates: MentionCandidate[]; available: boolean };

type Field = HTMLInputElement | HTMLTextAreaElement;

// Writes a pick as the browser's own edit: its caret is right before the next key is read, Undo takes it back in one
// step, and its `input` event is the box's ordinary typing. False when the browser did not write it whole (no such
// command, or a `maxLength` in the way).
function typed(field: Field, { from, to, insert }: MentionPick): boolean {
  const want = field.value.slice(0, from) + insert + field.value.slice(to);
  field.setSelectionRange(from, to);
  // Deprecated, and still the only edit of a field that keeps its undo history; every browser has it.
  const command = (document as { execCommand?: Document['execCommand'] }).execCommand;
  return command?.call(document, 'insertText', false, insert) === true && field.value === want;
}

export function useMentionAutocomplete({
  value,
  setValue,
  scope,
  fieldRef,
  unavailableHint,
}: {
  value: string;
  setValue: (next: string) => void;
  scope: MentionScope;
  fieldRef: RefObject<Field | null>;
  // What the list says where nobody can be mentioned, in the product's own word for its item.
  unavailableHint: string;
}) {
  const [caret, setCaret] = useState<number | null>(null);
  // The `@` position the user dismissed with Esc; the list stays shut for it.
  const [dismissed, setDismissed] = useState<number | null>(null);
  // The highlighted row. Typing (onType) starts it from the top again; the
  // caret tracking that follows every key release and click leaves it alone,
  // or the key-up after an arrow press would undo the press.
  const [highlight, setHighlight] = useState(0);
  const [picked, setPicked] = useState<CommentMention[]>([]);
  // Whether an input method is composing a word in the field.
  const composing = useRef(false);

  const query = caret === null ? null : mentionQueryAt(value, caret);
  const live = query !== null && query.start !== dismissed;
  const queryText = live && query ? query.text : null;
  const items = useMemo(
    () => (queryText === null ? [] : matchCandidates(scope.candidates, queryText)),
    [queryText, scope.candidates],
  );
  const hint = live && !scope.available ? unavailableHint : null;
  const open = items.length > 0 || hint !== null;
  const active = Math.min(highlight, Math.max(0, items.length - 1));

  const pick = (index: number) => {
    const c = items[index];
    const field = fieldRef.current;
    if (!c || !field) return;
    // Leaving the field ends a composition with its letters kept; picked under it, the words would be written twice.
    if (composing.current) field.blur();
    field.focus();
    // The field's own words and caret, not this render's: a key that landed since is kept.
    const text = field.value;
    const at = field.selectionStart!;
    const asked = mentionQueryAt(text, at);
    if (!asked) return;
    const put = pickedMention(text, asked.start, at, c.handle);
    const end = put.from + put.insert.length;
    if (!typed(field, put)) {
      const next = text.slice(0, put.from) + put.insert + text.slice(put.to);
      flushSync(() => setValue(next));
      field.setSelectionRange(end, end);
    }
    setCaret(end);
    setHighlight(0);
    const { pending: _pending, ...mention } = c;
    setPicked((cur) => [...cur, mention]);
  };

  // Returns true when the key was the list's (the composer must not also
  // act on it: Enter picks rather than sends while the list is open).
  const onKeyDown = (e: KeyboardEvent<Field>): boolean => {
    if (!open || !query || isComposingKey(e)) return false;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setDismissed(query.start);
      return true;
    }
    if (items.length === 0) return false;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setHighlight((active + step + items.length) % items.length);
      return true;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      pick(active);
      return true;
    }
    return false;
  };

  // Keep the caret in step with the field (clicks, key releases). Only the
  // caret: see the highlight above.
  const track = (e: { currentTarget: Field }) => {
    setCaret(e.currentTarget.selectionStart);
  };
  // The field's text changed: follow the caret and start the list afresh.
  const onType = (e: { currentTarget: Field }) => {
    track(e);
    setHighlight(0);
  };
  const onCompositionStart = () => {
    composing.current = true;
  };
  const onCompositionEnd = () => {
    composing.current = false;
  };

  // On send: the mentions still in the text, and a fresh start.
  const peek = (text: string): CommentMention[] => mentionsInText(text, picked);
  const take = (text: string): CommentMention[] => {
    const kept = peek(text);
    setPicked([]);
    setDismissed(null);
    return kept;
  };

  // A refused comment's picks, back with its words (@liveworkspace/workbench/lib/refused-comments).
  const restore = (mentions: readonly CommentMention[]) =>
    setPicked((cur) => [...cur, ...mentions]);

  return {
    open,
    items,
    highlight: active,
    hint,
    pick,
    onKeyDown,
    onType,
    bind: {
      onSelect: track,
      onClick: track,
      onKeyUp: track,
      onCompositionStart,
      onCompositionEnd,
    },
    peek,
    take,
    restore,
  };
}
