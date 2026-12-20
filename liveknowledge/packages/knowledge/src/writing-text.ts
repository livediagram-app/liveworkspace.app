// The plain text of a page's writing, block by block: what search indexes, what Ask quotes and what the context
// budget measures. Markdown is `articleToMarkdown`'s job (@liveknowledge/document); this is the words alone, with no
// syntax to match by accident and no renderer of its own.
import { articleBlockText } from '@liveworkspace/article/article-html';
import type { ArticleFlow } from '@liveknowledge/document';

/** A block's text as read: the platform's one (`articleBlockText`). */
export const blockText = articleBlockText;

/** A page's writing as plain text, a block a line, blocks without words left out. */
export function writingText(flow: Pick<ArticleFlow, 'blocks'>): string {
  const lines: string[] = [];
  for (const block of flow.blocks) {
    const text = blockText(block).trim();
    if (text) lines.push(text);
  }
  return lines.join('\n');
}
