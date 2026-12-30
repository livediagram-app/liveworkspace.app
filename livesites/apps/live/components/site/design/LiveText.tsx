'use client';
// A typed setting that changes the canvas as it is typed and is one undo step for the whole edit (PropEditor.live;
// site-editor.md "Right panel"): Escape puts it back, Enter in a one-line field ends it. It follows a change made
// elsewhere (an undo, a peer, the canvas's own typing) while it is not being typed into. A box of several lines grows
// with its words, up to eight lines.
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isComposingKey } from '@livesites/ui';
import type { NodeProps } from '@livesites/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { INPUT, INSIDE_BOX, INSIDE_INPUT, InsideLabel } from './fields';

export function LiveText({
  value,
  field,
  editor,
  base,
  multiline,
  label,
  id,
  placeholder,
  toValue,
  inputMode,
  type,
  inside = false,
}: {
  value: string;
  field: keyof NodeProps;
  editor: PropEditor;
  base?: boolean;
  /** A box of several lines, Enter a new line; else one line, Enter ends the edit. */
  multiline?: boolean;
  label: string;
  id?: string;
  placeholder?: string;
  toValue?: (typed: string) => NodeProps;
  inputMode?: 'numeric' | 'url' | 'email';
  type?: 'text' | 'url';
  /** Its label inside its box: before a line, over a box of several lines (fields.tsx InsideLabel). */
  inside?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const typing = useRef<{ start: string; draft: string } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!typing.current) setDraft(value);
  }, [value]);
  // A box as tall as its words (at least three lines, at most eight), so nothing hides behind a scrollbar.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 8 * 20 + 14)}px`;
  }, [draft]);
  // A field taken away mid-edit (the selection moved on) ends its edit as it stands.
  const end = useLatest(editor.live.end);
  useEffect(
    () => () => {
      const t = typing.current;
      if (t) end.current(field, t.draft === t.start);
    },
    [field, end],
  );
  const common = {
    id,
    'aria-label': label,
    value: draft,
    placeholder,
    inputMode,
    spellCheck: multiline ? true : undefined,
    onFocus: () => {
      typing.current = { start: value, draft: value };
    },
    onChange: (e: { currentTarget: { value: string } }) => {
      const next = e.currentTarget.value;
      setDraft(next);
      typing.current = { start: typing.current?.start ?? value, draft: next };
      editor.live.set(field, toValue ? toValue(next) : { [field]: next }, base);
    },
    onBlur: () => {
      const t = typing.current;
      typing.current = null;
      if (t) editor.live.end(field, t.draft === t.start);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      if (isComposingKey(e.nativeEvent)) return;
      if (e.key === 'Escape') {
        // Back to how it was when typing began, and out of the field: one Escape, nothing left behind.
        e.stopPropagation();
        const t = typing.current;
        typing.current = null;
        if (t) {
          setDraft(t.start);
          editor.live.cancel(field);
        }
        e.currentTarget.blur();
      } else if (e.key === 'Enter' && !multiline) {
        e.currentTarget.blur();
      }
    },
  };
  if (inside)
    return multiline ? (
      <div className={`${INSIDE_BOX} flex-col items-stretch gap-0.5 py-1.5`}>
        <InsideLabel htmlFor={id} lead={false}>
          {label}
        </InsideLabel>
        <textarea
          ref={box}
          rows={3}
          {...common}
          className={`${INSIDE_INPUT} block resize-none leading-5`}
        />
      </div>
    ) : (
      <div className={`${INSIDE_BOX} h-8`}>
        <InsideLabel htmlFor={id}>{label}</InsideLabel>
        <input type={type ?? 'text'} {...common} className={`${INSIDE_INPUT} h-full`} />
      </div>
    );
  return multiline ? (
    <textarea
      ref={box}
      rows={3}
      {...common}
      className={`${INPUT} block h-auto resize-none py-1.5 leading-5`}
    />
  ) : (
    <input type={type ?? 'text'} {...common} className={INPUT} />
  );
}
