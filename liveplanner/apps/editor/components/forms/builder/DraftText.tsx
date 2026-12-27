'use client';

// Text edited in place in the form builder (docs/specs/030-forms/forms.md "Building a form"): the heading, a prompt,
// help text, an option. What is typed is kept here and saved when typing pauses (one undo step a pause, not one a
// key) and when the field is left; a change arriving from elsewhere shows when this field is not being typed in.
import { isComposingKey } from '@liveworkspace/ui';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useSaveOnLeave } from '@liveworkspace/workbench/hooks/ui/useSaveOnLeave';

// How long typing pauses before it is saved. Safe range 250..1000 ms.
const DRAFT_SAVE_MS = 500;

export type DraftTextHandle = { focus: () => void; flush: () => void };

export const DraftText = forwardRef<
  DraftTextHandle,
  {
    value: string;
    onSave: (text: string) => void;
    placeholder?: string;
    maxLength: number;
    multiline?: boolean;
    disabled?: boolean;
    className?: string;
    label: string;
    onKeyDown?: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>, text: string) => void;
    // What is pasted, and what the field holds as it lands. True: the paste was taken, so the field does not take it.
    onPaste?: (text: string, draft: string) => boolean;
    autoFocus?: boolean;
    selectOnFocus?: boolean;
  }
>(function DraftText(
  {
    value,
    onSave,
    placeholder,
    maxLength,
    multiline = false,
    disabled = false,
    className = '',
    label,
    onKeyDown,
    onPaste,
    autoFocus,
    selectOnFocus,
  },
  ref,
) {
  const [draft, setDraft] = useState(value);
  const saved = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const kept = useLatest(value);
  useEffect(() => {
    if (timer.current === null && value !== saved.current) {
      saved.current = value;
      setDraft(value);
    }
  }, [value]);
  // Bumped as the field is left: once what it saved has come back in `value`, text the caller did not take (a repeated
  // option, an emptied one) gives way to what is kept, so the field never shows a value nothing holds.
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!left || timer.current !== null || document.activeElement === input.current) return;
    saved.current = kept.current;
    setDraft(kept.current);
  }, [left, kept]);
  const flush = (text = draft) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (text === saved.current) return;
    saved.current = text;
    onSave(text);
  };
  // A pending save is not lost when the field goes (a question deselected mid-word).
  const flushRef = useLatest(flush);
  useEffect(() => () => flushRef.current(), [flushRef]);
  // Nor when the page goes, or is hidden.
  useSaveOnLeave(() => {
    if (timer.current !== null) flush();
  });
  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus(),
    flush: () => flushRef.current(),
  }));
  // A multi-line field grows with what is typed. The height is a border box, so its borders are added to the text's
  // scroll height; without them a field with an underline came up a pixel short and showed a scrollbar.
  useLayoutEffect(() => {
    const el = input.current;
    if (!multiline || !el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [draft, multiline]);
  const classes = `w-full bg-transparent outline-none placeholder:text-slate-400 dark:placeholder:text-slate-400 ${className}`;
  const props = {
    value: draft,
    placeholder,
    maxLength,
    disabled,
    autoFocus,
    'aria-label': label,
    onChange: (e: { target: { value: string } }) => {
      setDraft(e.target.value);
      if (timer.current) clearTimeout(timer.current);
      const text = e.target.value;
      timer.current = setTimeout(() => flushRef.current(text), DRAFT_SAVE_MS);
    },
    onBlur: () => {
      flush();
      setLeft((n) => n + 1);
    },
    onFocus: selectOnFocus
      ? (e: { target: { select: () => void } }) => e.target.select()
      : undefined,
    onKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      // An input method's keys are its own: no save, and no caller's Enter (a new option) or Backspace.
      if (isComposingKey(e)) return;
      if (e.key === 'Enter' && !multiline) flush();
      onKeyDown?.(e, draft);
    },
    onPaste: onPaste
      ? (e: React.ClipboardEvent) => {
          if (onPaste(e.clipboardData.getData('text'), draft)) e.preventDefault();
        }
      : undefined,
  };
  return multiline ? (
    <textarea
      ref={input}
      rows={1}
      {...props}
      className={`${classes} resize-none overflow-hidden`}
    />
  ) : (
    <input ref={input} type="text" {...props} className={classes} />
  );
});
