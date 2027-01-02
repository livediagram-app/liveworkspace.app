// The words typed into a node on the canvas (docs/specs/004-interface-design/site-editor.md "The frame"), read from its
// child nodes. Not `innerText`: that gives the words as their style shows them, so a line styled in capitals would be
// saved in capitals. The line breaks are the ones `innerText` gives. Pure.

/** The blocks browsers put lines in while typing and pasting, and the line breaks each needs round it. */
const BLOCK_BREAKS: Record<string, number> = { DIV: 1, P: 2 };

/** Whether an element's own style draws a new line in its words as one (a text does, a button or a link does not).
 *  Read it before the element is editable: browsers change `white-space` while it is. */
export function keepsLines(el: HTMLElement): boolean {
  const space = getComputedStyle(el).whiteSpace;
  return space !== 'normal' && space !== 'nowrap';
}

/** `el`'s words with their line breaks, in their own capitals. `lines`: see keepsLines. */
export function readWords(el: Node, lines: boolean): string {
  let out = '';
  // Line breaks the blocks just passed need before the next words: the most any of them asks for, never their sum.
  let need = 0;
  const add = (text: string) => {
    if (need && out) out += '\n'.repeat(need);
    need = 0;
    out += text;
  };
  const walk = (parent: Node) => {
    for (let n = parent.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === Node.TEXT_NODE) {
        const data = (n as Text).data;
        const text = lines ? data : data.replace(/[\r\n]/g, ' ');
        // Spaces alone between two blocks draw nothing.
        if (need ? /[^ \t]/.test(text) : text) add(text);
      } else if (n.nodeName === 'BR') add('\n');
      else {
        const breaks = BLOCK_BREAKS[n.nodeName] ?? 0;
        need = Math.max(need, breaks);
        walk(n);
        need = Math.max(need, breaks);
      }
    }
  };
  walk(el);
  // Runs of spaces draw as one, and none at a line's ends. Two passes, so each is linear.
  return out.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n');
}

/** Words as they are saved: at most one blank line in a row, nothing at either end. */
export const tidyWords = (words: string): string => words.replace(/\n{3,}/g, '\n\n').trim();
