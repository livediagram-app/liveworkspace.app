// Paste as (extension.md "Live links"): what Title Link puts in place of a pasted item URL. A rich editor takes a
// link named by the item's title; a plain field takes `[Title](url)` when it reads as Markdown, else `Title (url)`.

/** Hints from a field's own words that it takes Markdown: GitHub, GitLab, forums and the like name it. */
const MARKDOWN_HINT =
  /markdown|\bmd\b|comment[-_]?(?:body|field)|js-comment|commit[-_]?message|issue[-_]?body/i;
/** Markdown already written in the field's text. */
const MARKDOWN_TEXT = /\]\(|^#{1,6} |^[-*] |^\d+\. |\*\*[^*]+\*\*|`{3}|^> /m;

/** Whether a plain field reads as Markdown: what it says about itself, or what is already in it. */
export function looksLikeMarkdown(value: string, hints: string): boolean {
  return MARKDOWN_HINT.test(hints) || MARKDOWN_TEXT.test(value);
}

/** The words of an element and its two nearest parents that say what it is (id, name, class, placeholder, label). */
export function fieldHints(el: Element | null): string {
  const words: string[] = [];
  for (let n: Element | null = el, i = 0; n && i < 3; n = n.parentElement, i++) {
    for (const attr of ['id', 'name', 'class', 'placeholder', 'aria-label', 'data-testid']) {
      const v = n.getAttribute(attr);
      if (v) words.push(v);
    }
  }
  return words.join(' ');
}

/** The text a plain field gets for Title Link. */
export function titleLinkText(title: string, url: string, markdown: boolean): string {
  const name = title.trim() || url;
  // Backslashes first, then brackets, so a title's own `\` can never undo an escape; a URL's parentheses are
  // percent-encoded so they cannot close the link early.
  if (markdown)
    return `[${name.replace(/[\\[\]]/g, '\\$&')}](${url.replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))})`;
  return `${name} (${url})`;
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

/** The markup a rich editor gets for Title Link. */
export function titleLinkHtml(title: string, url: string): string {
  return `<a href="${escapeHtml(url)}">${escapeHtml(title.trim() || url)}</a>`;
}

/** Where a pasted URL now sits in a field's value: the last copy ending at or before the caret. */
export function pastedRange(
  value: string,
  url: string,
  caret: number,
): { start: number; end: number } | null {
  const start = value.lastIndexOf(url, Math.max(0, caret - url.length));
  return start < 0 ? null : { start, end: start + url.length };
}
