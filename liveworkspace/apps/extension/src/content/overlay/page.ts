// What the overlay tells liveworkspace about the page, only when the person asks (extension.md "What it may
// reach"): its title and link, and the text they selected or else the page's own text, trimmed.
import { cutText } from '@liveworkspace/model-core/text-cut';
import type { AskContext } from '../../background/ask';

/** The most page text Ask AI or a summary is sent. */
export const PAGE_TEXT_LIMIT = 8000;

/** Runs of whitespace as one space or one blank line, and no more than `limit` characters. */
export function trimText(text: string, limit = PAGE_TEXT_LIMIT): string {
  const tidy = text
    .replace(/[ \t\f\v\u00a0]+/g, ' ')
    .replace(/ *\n[\s]*\n */g, '\n\n')
    .replace(/ *\n */g, '\n')
    .trim();
  return tidy.length > limit ? `${cutText(tidy, limit - 1).trimEnd()}…` : tidy;
}

export function selectedText(win: Window = globalThis.window): string {
  return win.getSelection?.()?.toString().trim() ?? '';
}

export function pageContext(
  doc: Document = document,
  selection = selectedText(doc.defaultView ?? window),
): AskContext {
  const picked = selection.trim();
  const text = picked || doc.body?.innerText || doc.body?.textContent || '';
  return {
    title: doc.title || doc.location?.hostname || '',
    url: doc.location?.href ?? '',
    text: trimText(text),
    selection: Boolean(picked),
  };
}
