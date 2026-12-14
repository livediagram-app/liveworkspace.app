// The words an AI suggestion is about, marked in place without touching the text (livedocuments
// docs/specs/007-editor/ai-text-actions.md "The suggestion"): the CSS Custom Highlight `ai-suggestion`, styled by the
// app's `::highlight(ai-suggestion)` rule. One at a time on a page. A browser without the Highlight API marks nothing.

type HighlightRegistry = {
  set: (name: string, h: unknown) => void;
  delete: (name: string) => void;
};
type HighlightCtor = new (...ranges: Range[]) => unknown;

export const AI_SUGGESTION_HIGHLIGHT = 'ai-suggestion';

/** Marks `range` as the suggestion's words, or clears the mark. */
export function markAiSuggestion(range: Range | null): void {
  const registry = (globalThis.CSS as unknown as { highlights?: HighlightRegistry } | undefined)
    ?.highlights;
  const Highlight = (globalThis as unknown as { Highlight?: HighlightCtor }).Highlight;
  if (!registry || !Highlight) return;
  if (range) registry.set(AI_SUGGESTION_HIGHLIGHT, new Highlight(range));
  else registry.delete(AI_SUGGESTION_HIGHLIGHT);
}
