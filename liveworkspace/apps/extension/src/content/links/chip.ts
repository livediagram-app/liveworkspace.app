// Paste as (extension.md "Live links"): pasting one of our item URLs into a field leaves the URL in and offers, by the
// caret, Title Link (the item's name, linked) or Plain URL. Typing, Escape or a click elsewhere puts it away.
import { parseItemLink, type ItemLink } from '../../shared/apps';
import { h } from './dom';
import { markElement } from './icons';
import type { Layer } from './layer';
import { fieldHints, looksLikeMarkdown, pastedRange, titleLinkHtml, titleLinkText } from './paste';
import { placeAbove } from './place';

export const CHIP_MS = 10_000;
const TEXT_INPUTS = new Set(['text', 'search', 'url', '']);

type Field = HTMLInputElement | HTMLTextAreaElement;

/** The browser's editing command, which keeps the field's undo and tells the page's editor; false where refused. */
function edit(command: 'insertText' | 'insertHTML', value: string): boolean {
  try {
    return (
      typeof document.execCommand === 'function' && document.execCommand(command, false, value)
    );
  } catch {
    return false;
  }
}

/** The field a paste went into: a plain text field, or the editable root of a rich editor. */
export function pasteTarget(
  target: EventTarget | null,
): { field: Field } | { editor: HTMLElement } | null {
  if (target instanceof HTMLTextAreaElement) return { field: target };
  if (target instanceof HTMLInputElement && TEXT_INPUTS.has(target.type)) return { field: target };
  if (target instanceof HTMLElement && target.isContentEditable) {
    let root = target;
    while (root.parentElement?.isContentEditable) root = root.parentElement;
    return { editor: root };
  }
  return null;
}

/** The pasted text as one of our item links, or null: one URL and nothing else. */
export function pastedLink(text: string): { url: string; link: ItemLink } | null {
  const url = text.trim();
  if (!url || /\s/.test(url)) return null;
  const link = parseItemLink(url);
  return link ? { url, link } : null;
}

/** The last text node under `root` holding `url`, as a range over it (the whole link when an editor already made one). */
export function rangeOfUrl(root: HTMLElement, url: string): Range | null {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let hit: { node: Text; at: number } | null = null;
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const at = (n as Text).data.lastIndexOf(url);
    if (at >= 0) hit = { node: n as Text, at };
  }
  if (!hit) return null;
  const range = document.createRange();
  const a = hit.node.parentElement?.closest('a');
  if (a && root.contains(a) && a.textContent === url) range.selectNode(a);
  else {
    range.setStart(hit.node, hit.at);
    range.setEnd(hit.node, hit.at + url.length);
  }
  return range;
}

type Deps = {
  layer: Layer;
  scheme: () => 'light' | 'dark';
  title: (link: ItemLink) => Promise<string | null>;
  signal: AbortSignal;
};

export function createChip({ layer, scheme, title, signal }: Deps) {
  let shown: { chip: HTMLElement; timer: ReturnType<typeof setTimeout> } | null = null;

  function hide() {
    if (!shown) return;
    clearTimeout(shown.timer);
    shown.chip.remove();
    shown = null;
  }

  function replace(target: { field: Field } | { editor: HTMLElement }, url: string, name: string) {
    if ('field' in target) {
      const { field } = target;
      const range = pastedRange(field.value, url, field.selectionEnd ?? field.value.length);
      if (!range) return;
      const text = titleLinkText(name, url, looksLikeMarkdown(field.value, fieldHints(field)));
      field.focus();
      field.setSelectionRange(range.start, range.end);
      if (!edit('insertText', text)) {
        field.setRangeText(text, range.start, range.end, 'end');
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }
    const range = rangeOfUrl(target.editor, url);
    if (!range) return;
    target.editor.focus();
    const selection = getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    edit('insertHTML', titleLinkHtml(name, url));
  }

  function caretBox(target: { field: Field } | { editor: HTMLElement }) {
    if ('editor' in target) {
      const r = getSelection()?.rangeCount
        ? getSelection()?.getRangeAt(0).getBoundingClientRect()
        : null;
      if (r && (r.width || r.height || r.top)) return r;
      return target.editor.getBoundingClientRect();
    }
    return target.field.getBoundingClientRect();
  }

  function show(target: { field: Field } | { editor: HTMLElement }, url: string, link: ItemLink) {
    hide();
    let name: string | null = null;
    const titleButton = h(
      'button',
      { type: 'button', class: 'btn primary', disabled: true },
      'Title Link',
    );
    const plain = h('button', { type: 'button', class: 'btn' }, 'Plain URL');
    const chip = h(
      'div',
      { class: 'chip', role: 'group', 'aria-label': 'Paste as' },
      markElement(link.app, scheme(), 18),
      'Paste as',
      titleButton,
      plain,
    );
    // The field keeps focus and its caret while the person picks.
    chip.addEventListener('mousedown', (e) => e.preventDefault());
    titleButton.addEventListener('click', () => {
      if (name) replace(target, url, name);
      hide();
    });
    plain.addEventListener('click', hide);
    layer.setScheme(scheme());
    layer.frame.append(chip);
    shown = { chip, timer: setTimeout(hide, CHIP_MS) };
    const { left, top } = placeAbove(
      caretBox(target),
      { width: chip.offsetWidth || 260, height: chip.offsetHeight || 40 },
      { width: innerWidth, height: innerHeight },
    );
    chip.style.left = `${left}px`;
    chip.style.top = `${top}px`;
    void title(link).then(
      (t) => {
        if (shown?.chip !== chip) return;
        if (!t) return hide();
        name = t;
        titleButton.disabled = false;
        titleButton.setAttribute('aria-label', `Title Link: ${t}`);
      },
      () => shown?.chip === chip && hide(),
    );
  }

  document.addEventListener(
    'paste',
    (e) => {
      const target = pasteTarget(e.target);
      const pasted = target && pastedLink(e.clipboardData?.getData('text/plain') ?? '');
      if (!target || !pasted) return;
      // After the page's own paste has put the URL in.
      setTimeout(() => show(target, pasted.url, pasted.link), 0);
    },
    { capture: true, signal },
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (!shown || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      hide();
    },
    { capture: true, signal },
  );
  document.addEventListener(
    'mousedown',
    (e) => {
      if (shown && e.target !== layer.host) hide();
    },
    { capture: true, signal },
  );
  // The page scrolling moves the caret away; a field scrolling to show what was pasted doesn't.
  addEventListener('scroll', (e) => e.target === document && hide(), {
    capture: true,
    passive: true,
    signal,
  });

  return { show, hide, isShown: () => Boolean(shown) };
}
