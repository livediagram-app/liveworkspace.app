// How pasted HTML is read into the writing (docs/specs/007-editor/article-pages.md "Writing", Paste, in livedocuments
// and liveknowledge): the parts of each product's parse rules (its lib/article/article-schema.ts) that read what
// another editor or a web page wrote. One copy, so a paste reads the same in both.
import type { StyleParseRule } from 'prosemirror-model';

// The elements that start a line of their own in pasted code: a page that draws code writes each line as one of
// these, or as a span set to `display: block`.
const CODE_LINE_TAGS = new Set(['DIV', 'P', 'LI', 'OL', 'UL', 'TR', 'SECTION']);
const isCodeLine = (el: Element): boolean =>
  CODE_LINE_TAGS.has(el.tagName) || (el as HTMLElement).style?.display === 'block';

/** A pasted code block's text, its lines kept however the page wrote them: line breaks, `<br>`s, or an element a line. */
export function pastedCodeText(pre: Element): string {
  let out = '';
  // Whether `out` ends at a line break, kept as it grows: asked of `out` itself, each line would read all before it.
  let broken = false;
  // The line ended with an element: what comes next starts another.
  let due = false;
  const add = (text: string) => {
    if (due) out += '\n';
    if (text) broken = text.endsWith('\n');
    else if (due) broken = true;
    due = false;
    out += text;
  };
  const read = (parent: Element) => {
    const nodes = Array.from(parent.childNodes);
    const lined = nodes.some((n) => n.nodeType === 1 && isCodeLine(n as Element));
    nodes.forEach((node, i) => {
      if (node.nodeType === 3) {
        const text = (node.textContent ?? '').replace(/\r\n?/g, '\n');
        // The page's own line breaks between its lines are not lines of the code.
        if (text && !(lined && text.trim() === '' && text.includes('\n'))) add(text);
      } else if (node.nodeType === 1) {
        const el = node as Element;
        if (el.tagName === 'BR') {
          // One closing its line only gives the line its height.
          const closes = parent !== pre && isCodeLine(parent) && i === nodes.length - 1;
          add(closes ? '' : '\n');
          due = closes;
        } else if (isCodeLine(el)) {
          if (out && !broken) due = true;
          const before = out.length;
          read(el);
          if (out.length > before && !broken) due = true;
        } else read(el);
      }
    });
  };
  read(pre);
  return out;
}

// Word's list paragraphs (`<p style="mso-list:l0 level2 lfo1">`): no list markup, the level in the style and the
// marker typed out in a span Word marks `mso-list:Ignore`.
export const WORD_MARKER = 'span[style*="mso-list:Ignore" i]';

/** The list a Word list paragraph belongs to and its level, or null for a paragraph Word says is in none
 *  (`mso-list:none`, a list style with its numbering taken off). */
export function wordListItem(el: Element): { list: 'numbered' | 'bullet'; level: number } | null {
  const style = (el.getAttribute('style') ?? '').toLowerCase();
  if (/mso-list:\s{0,4}none/.test(style)) return null;
  const level = Number(/level(\d{1,2})/.exec(style)?.[1] ?? 1);
  const marker = el.querySelector(WORD_MARKER)?.textContent?.replace(/\s/g, '') ?? '';
  return {
    list: isNumberedMarker(marker) ? 'numbered' : 'bullet',
    level: Math.min(4, Math.max(0, level - 1)),
  };
}

// A numbered marker is numbers or letters with a "." or ")" after them ("1.", "b)", "iv.", "1.2."), in brackets
// ("(a)"), or a bare number ("1", "1.2"); anything else (·, o, §, a dash) is a bullet.
const isNumberedMarker = (marker: string): boolean =>
  /^\(?[0-9a-z]{1,9}(\.[0-9a-z]{1,9}){0,8}[.)]$/i.test(marker) ||
  /^\d{1,9}(\.\d{1,9}){0,8}$/.test(marker);

const CHECKBOX = 'input[type=checkbox]';
const ITEM_CHECKBOX = ['', 'p > ', 'label > ', 'div > ', 'p > label > ']
  .map((within) => `:scope > ${within}${CHECKBOX}`)
  .join(', ');

/** Whether a pasted list item is a to-do, and ticked: it holds a checkbox (straight in it, or in the paragraph or label
 *  its words are in), or is marked as one (Google Docs). Null for any other item. */
export function pastedTodo(li: Element): { checked: boolean } | null {
  const box = li.querySelector(ITEM_CHECKBOX);
  if (box) return { checked: (box as HTMLInputElement).checked };
  return li.getAttribute('role') === 'checkbox'
    ? { checked: li.getAttribute('aria-checked') === 'true' }
    : null;
}

const BESIDE_BLANK = /^(P|DIV|H[1-6]|UL|OL|PRE|BLOCKQUOTE|TABLE|HR)$/;

/** Whether a pasted `<br>` stands between blocks, as Google Docs writes an empty paragraph, rather than in a line. */
export function isBlankLine(br: Element): boolean {
  if (/^(LI|TD|TH)$/.test(br.parentElement?.tagName ?? '')) return false;
  const beside = (way: 'previousSibling' | 'nextSibling'): boolean => {
    let node = br[way];
    while (node && (node.nodeName === 'BR' || (node.nodeType !== 1 && !node.textContent?.trim())))
      node = node[way];
    return node !== null && BESIDE_BLANK.test(node.nodeName);
  };
  return beside('previousSibling') && beside('nextSibling');
}

// A line's decorations share one property, so each rule leaves the others their turn.
const decoration = (line: 'underline' | 'line-through'): StyleParseRule[] =>
  ['text-decoration', 'text-decoration-line'].map((style) => ({
    style,
    consuming: false,
    getAttrs: (value) => value.split(/\s/).includes(line) && null,
  }));

/** The styles pasted text is underlined, struck, raised and lowered with, where the page used no tag for it. */
export const UNDERLINE_STYLES = decoration('underline');
export const STRIKE_STYLES = decoration('line-through');
export const SUP_STYLES: StyleParseRule[] = [{ style: 'vertical-align=super' }];
export const SUB_STYLES: StyleParseRule[] = [{ style: 'vertical-align=sub' }];
