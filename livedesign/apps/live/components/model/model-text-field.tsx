'use client';

// A text part's words in the Part panel (docs/specs/032-model/model-pages.md "The Part panel"): the model follows as
// they are typed, a moment after each pause, and the whole run is one step to undo, closed on Enter or leaving the
// field. While it has the caret, what is typed stays; out of it, it shows the words as they are (an undo, a peer).
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { isComposingKey } from '@liveworkspace/ui';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useSaveOnLeave } from '@liveworkspace/workbench/hooks/ui/useSaveOnLeave';

// How long after the last key the model follows, ms.
const FOLLOW_MS = 220;

export function ModelTextField({
  text,
  max,
  disabled,
  inputRef,
  onType,
  onDone,
}: {
  text: string;
  max: number;
  disabled: boolean;
  // The field (the panel focuses it for Edit Text and a double-click).
  inputRef: RefObject<HTMLInputElement | null>;
  // The words so far, drawn live; resolves once they are on the model.
  onType: (text: string) => Promise<void>;
  // The run is over: one step to undo.
  onDone: () => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sent = useRef(text);
  useEffect(() => {
    sent.current = text;
    const el = inputRef.current;
    if (el && document.activeElement !== el && el.value !== text) el.value = text;
  }, [text, inputRef]);

  // How many runs of words are still being drawn on to the model.
  const drawing = useRef(0);
  const send = (value: string) => {
    const words = value.trim();
    if (!words || words === sent.current) return Promise.resolve();
    sent.current = words;
    drawing.current += 1;
    return onType(words).finally(() => {
      drawing.current -= 1;
    });
  };
  const doneRef = useLatest(onDone);
  const sendRef = useLatest(send);
  // The words waiting for a pause, drawn now: the panel gone (another part picked, its page left) or the page hidden
  // runs no blur, and dropped them.
  const held = useRef('');
  const flush = useCallback(() => {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
    void sendRef.current(held.current).then(() => doneRef.current());
  }, [sendRef, doneRef]);
  useEffect(() => flush, [flush]);
  useSaveOnLeave(flush);
  // Words are drawn a moment after they are typed, longer than a closing page lives: it asks first while any wait, as
  // it does for any other change not saved yet.
  useEffect(() => {
    const ask = (e: BeforeUnloadEvent) => {
      if (timer.current !== null || drawing.current > 0) e.preventDefault();
    };
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, []);

  return (
    <input
      type="text"
      aria-label="Text"
      maxLength={max}
      disabled={disabled}
      defaultValue={text}
      ref={inputRef}
      onChange={(e) => {
        const value = e.target.value;
        if (timer.current) clearTimeout(timer.current);
        held.current = value;
        timer.current = setTimeout(() => {
          timer.current = null;
          void send(value);
        }, FOLLOW_MS);
      }}
      onKeyDown={(e) => {
        if (isComposingKey(e)) return;
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        e.stopPropagation();
      }}
      onBlur={(e) => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        const el = e.target;
        void send(el.value).then(() => {
          onDone();
          // Emptied: the words stay as they were.
          if (!el.value.trim()) el.value = sent.current;
        });
      }}
      className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
    />
  );
}
