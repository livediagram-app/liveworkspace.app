// Insert Link Here (extension.md "Command bar"): the field the person was typing in before the bar opened gets a
// link to the chosen item. A text field gets the URL; a rich editor gets a link titled with the item's name. The
// browser's own editing commands go first, so the page's editor sees ordinary input and its Undo takes it back.

export type FieldTarget = {
  kind: 'field';
  el: HTMLInputElement | HTMLTextAreaElement;
  start: number;
  end: number;
};
export type RichTarget = { kind: 'rich'; el: HTMLElement; range: Range | null };
export type Target = FieldTarget | RichTarget;

const TEXT_INPUTS = new Set(['', 'text', 'search', 'url']);

/** The focused element, through any open shadow roots (a closed one keeps its focus to itself). */
export function deepActive(doc: Document = document): Element | null {
  let el: Element | null = doc.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
}

/** A rich editor: the browser's own answer, or the attribute where a DOM has no isContentEditable (jsdom). */
const isEditable = (el: HTMLElement) =>
  (el.isContentEditable as boolean | undefined) ??
  el.closest('[contenteditable]:not([contenteditable="false"])') !== null;

/** The editable the page had focused, and where its caret or selection was; null when there was none. */
export function rememberTarget(doc: Document = document): Target | null {
  const el = deepActive(doc);
  if (!el) return null;
  if (
    el instanceof HTMLTextAreaElement ||
    (el instanceof HTMLInputElement && TEXT_INPUTS.has(el.type))
  ) {
    if (el.readOnly || el.disabled) return null;
    const end = el.value.length;
    return { kind: 'field', el, start: el.selectionStart ?? end, end: el.selectionEnd ?? end };
  }
  if (el instanceof HTMLElement && isEditable(el)) {
    const selection = doc.getSelection();
    const range = selection && selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    return {
      kind: 'rich',
      el,
      range: range && el.contains(range.commonAncestorContainer) ? range : null,
    };
  }
  return null;
}

/** Puts focus and the caret back where they were. */
export function restoreTarget(target: Target): void {
  target.el.focus({ preventScroll: true });
  if (target.kind === 'field') {
    try {
      target.el.setSelectionRange(target.start, target.end);
    } catch {
      // A type that keeps no selection: focus alone.
    }
    return;
  }
  if (target.range) {
    const selection = target.el.ownerDocument.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(target.range);
  }
}

export const escapeHtml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function exec(doc: Document, command: string, value: string): boolean {
  try {
    return typeof doc.execCommand === 'function' && doc.execCommand(command, false, value);
  } catch {
    return false;
  }
}

/** Inserts the link at the remembered caret. True when it went in. */
export function insertLink(target: Target, link: { url: string; title: string }): boolean {
  if (!target.el.isConnected) return false;
  const doc = target.el.ownerDocument;
  restoreTarget(target);
  if (target.kind === 'field') {
    const el = target.el;
    const before = el.value;
    if (exec(doc, 'insertText', link.url) && el.value !== before) return true;
    el.setRangeText(link.url, target.start, target.end, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  const html = `<a href="${escapeHtml(link.url)}">${escapeHtml(link.title || link.url)}</a>`;
  const before = target.el.innerHTML;
  if (exec(doc, 'insertHTML', html) && target.el.innerHTML !== before) return true;
  // No editing command (or the editor refused it): put the link in by hand and tell the editor.
  const range = target.range ?? endOf(target.el);
  const a = doc.createElement('a');
  a.href = link.url;
  a.textContent = link.title || link.url;
  range.deleteContents();
  range.insertNode(a);
  const after = doc.createRange();
  after.setStartAfter(a);
  after.collapse(true);
  const selection = doc.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(after);
  target.el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertLink' }));
  return true;
}

function endOf(el: HTMLElement): Range {
  const range = el.ownerDocument.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  return range;
}
