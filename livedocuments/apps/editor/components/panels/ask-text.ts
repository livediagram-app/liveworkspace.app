// What Ask AI reads of an element beyond its label and a table's cells (docs/specs/013-workspace/ask-ai.md "What is
// read"): a picture's description, so a picture's words (an imported PDF page's, among them) answer questions. Pure.
import type { TabPassageOptions } from '@liveworkspace/ask/ui';

type PassageElement = Parameters<NonNullable<TabPassageOptions['textOf']>>[0];

/** A picture's alt text; nothing for any other element. */
export function askTextOf(element: PassageElement): string[] {
  if (element.type !== 'image' || !('alt' in element)) return [];
  return typeof element.alt === 'string' ? [element.alt] : [];
}

export const ASK_PASSAGE_OPTIONS: TabPassageOptions = { textOf: askTextOf };
