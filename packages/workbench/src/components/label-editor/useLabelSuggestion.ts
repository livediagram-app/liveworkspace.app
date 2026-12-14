// A suggestion shown in place in the label editor (livedocuments docs/specs/007-editor/ai-text-actions.md "The
// suggestion"; liveworkspace/docs/specs/011-workbench/label-editor.md "A suggestion in place"): the words a toolbar
// picks (the selection, or the whole label when nothing is selected), new words painted in their place and marked,
// the editor not editable meanwhile, then either committed as one edit (Accept) or the old words painted back with the
// selection and focus where they were (Discard). While a suggestion shows, the session commits the label as it was,
// so a press away never accepts it. The mark is the CSS highlight `ai-suggestion` (ai-suggestion-highlight.ts).

import { useRef, type RefObject } from 'react';
import {
  runsPlainText,
  sliceRuns,
  spliceRuns,
  type TextRun,
} from '@liveworkspace/model-core/rich-text';
import { markAiSuggestion } from './ai-suggestion-highlight';
import { domSelectionToOffsets, offsetsToDomRange, selectRange } from './rich-text-dom';

/** The suggestion in force: the label as it was, as shown, and where the new words are. */
export type LabelPreview = {
  start: number;
  end: number;
  original: TextRun[];
  shown: TextRun[];
  length: number;
};

/** What the label editor hands its toolbar for a suggestion in place. */
export type LabelSuggestion = {
  /** The words to change: the selection, or the whole label when nothing is selected; marked in place. */
  pick: () => { start: number; end: number; runs: TextRun[]; all: TextRun[] };
  /** The new words painted over [start, end), marked; whether they overflow the editor's box. */
  preview: (start: number, end: number, runs: TextRun[]) => { overflows: boolean };
  /** The old words painted back while `on`, the new ones again after. */
  showOriginal: (on: boolean) => void;
  /** The new words kept, committed as one edit (the editing ends with it). */
  accept: () => void;
  /** The old words back, with the selection and focus. */
  discard: () => void;
  /** The editor's node, for its room. */
  editor: () => HTMLElement | null;
};

export function useLabelSuggestion({
  editorRef,
  runsRef,
  selectionRef,
  previewRef,
  paintRuns,
  refreshActive,
  currentRuns,
  commitNow,
}: {
  editorRef: RefObject<HTMLDivElement | null>;
  runsRef: { current: TextRun[] };
  selectionRef: { current: { start: number; end: number } | null };
  previewRef: { current: LabelPreview | null };
  paintRuns: () => void;
  refreshActive: () => void;
  currentRuns: () => TextRun[];
  commitNow: () => void;
}): LabelSuggestion {
  // Marks [start, end) of the editor's words, or nothing.
  const mark = (start: number, end: number) => {
    const el = editorRef.current;
    markAiSuggestion(el && end > start ? offsetsToDomRange(el, start, end) : null);
  };
  const editable = (on: boolean) => {
    const el = editorRef.current;
    if (el) el.contentEditable = on ? 'true' : 'false';
  };
  const paint = (runs: TextRun[]) => {
    runsRef.current = runs;
    paintRuns();
  };
  // The range last picked, for a Discard before any suggestion showed.
  const pickedRef = useRef<{ start: number; end: number } | null>(null);

  return {
    pick: () => {
      const el = editorRef.current;
      const all = currentRuns();
      const len = runsPlainText(all).length;
      const sel = (el ? domSelectionToOffsets(el) : null) ?? selectionRef.current;
      const start = sel && sel.start !== sel.end ? Math.min(sel.start, sel.end) : 0;
      const end = sel && sel.start !== sel.end ? Math.max(sel.start, sel.end) : len;
      pickedRef.current = { start, end };
      selectionRef.current = { start, end };
      mark(start, end);
      return { start, end, runs: sliceRuns(all, start, end), all };
    },
    preview: (start, end, runs) => {
      const original = previewRef.current?.original ?? currentRuns();
      const shown = spliceRuns(original, start, end, runs);
      const length = runsPlainText(runs).length;
      previewRef.current = { start, end, original, shown, length };
      paint(shown);
      editable(false);
      mark(start, start + length);
      // The editor grows with its words; the box it sits in (its session wrapper) is the element's.
      const el = editorRef.current;
      const over = (n: HTMLElement | null | undefined) =>
        !!n && n.scrollHeight > n.clientHeight + 1;
      return { overflows: over(el) || over(el?.parentElement) };
    },
    showOriginal: (on) => {
      const p = previewRef.current;
      if (!p) return;
      paint(on ? p.original : p.shown);
      mark(p.start, on ? p.end : p.start + p.length);
    },
    accept: () => {
      const p = previewRef.current;
      if (!p) return;
      previewRef.current = null;
      paint(p.shown);
      editable(true);
      markAiSuggestion(null);
      commitNow();
    },
    discard: () => {
      const p = previewRef.current;
      previewRef.current = null;
      if (p) paint(p.original);
      editable(true);
      markAiSuggestion(null);
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      const at = p ?? pickedRef.current;
      if (at) selectRange(offsetsToDomRange(el, at.start, at.end));
      refreshActive();
    },
    editor: () => editorRef.current,
  };
}
