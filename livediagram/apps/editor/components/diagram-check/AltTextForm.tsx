'use client';

// The field a missing description opens in place (docs/specs/008-canvas/diagram-check.md "Alt text"): type the words,
// or let AI write them to read and change, then Save. Nothing is written until Save, which is one undo step.

import { useSettle } from '@liveworkspace/workbench/hooks/ui/useSettle';
import { useEffect, useId, useRef, useState } from 'react';
import { AiRefusal } from '@liveworkspace/ask/ai-turns';
import { lucideSparkles } from '@liveworkspace/icons/lucide';
import { Button, isComposingKey, lucideGlyph } from '@liveworkspace/ui';
import { AI_ALT_TEXT_MAX, AI_ALT_TEXT_WORDS } from '@livediagram/api-schema';

const SparkleIcon = /* @__PURE__ */ lucideGlyph(lucideSparkles, 14);

export type AltTextFormProps = {
  /** What it describes: "picture" or "tab". */
  target: 'picture' | 'tab';
  initial: string;
  onSave: (text: string) => void;
  onCancel: () => void;
  /** Write with AI, or null where it is not offered (No AI, signed out, Offline). */
  writeWithAi: (() => Promise<string>) | null;
};

export function AltTextForm({ target, initial, onSave, onCancel, writeWithAi }: AltTextFormProps) {
  const [text, setText] = useState(initial);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // A field opened by a press is where the person meant to type.
  useEffect(() => field.current?.focus(), []);
  useSettle(() => {
    if (text !== initial) onSave(text);
  });
  const fieldId = useId();
  const errorId = useId();
  const label = target === 'picture' ? 'Describe this picture' : 'Describe this tab';
  const write = async () => {
    if (!writeWithAi) return;
    setWriting(true);
    setError(null);
    try {
      setText(await writeWithAi());
    } catch (err) {
      setError(err instanceof AiRefusal ? err.message : AI_ALT_TEXT_WORDS.offline);
    } finally {
      setWriting(false);
    }
  };
  return (
    <form
      className="mt-2 flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(text);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || isComposingKey(e)) return;
        // Escape closes the field, not Tools.
        e.stopPropagation();
        onCancel();
      }}
    >
      <label htmlFor={fieldId} className="text-xs font-medium text-slate-700 dark:text-slate-200">
        {label}
      </label>
      <textarea
        id={fieldId}
        value={text}
        rows={2}
        maxLength={AI_ALT_TEXT_MAX}
        ref={field}
        aria-describedby={error ? errorId : undefined}
        aria-busy={writing}
        disabled={writing}
        placeholder={
          target === 'picture' ? 'What the picture shows, in a sentence' : 'What this tab shows'
        }
        onChange={(e) => setText(e.target.value)}
        className="w-full resize-none rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 dark:placeholder:text-slate-400"
      />
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-red-700 dark:text-red-300">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {writeWithAi ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="mr-auto"
            disabled={writing}
            onClick={() => void write()}
          >
            <SparkleIcon size={14} />
            {writing ? 'Writing…' : 'Write with AI'}
          </Button>
        ) : null}
        <Button type="button" variant="secondary" size="xs" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="xs" disabled={writing}>
          Save
        </Button>
      </div>
    </form>
  );
}
