// Where the keys go when the words being typed went (docs/specs/004-interface-design/site-editor.md "The next keys do
// nothing"): an unseen read-only text box takes the focus. Every key handler of the editor already leaves a text field
// alone, whatever order they listen in, so words typed on run no shortcut and none of them needs to know of this. Read
// only and without an input mode, so a phone's keyboard closes.

const EVENTS = ['keydown', 'keypress', 'keyup', 'paste', 'cut', 'copy'] as const;
export const HELD_KEYS_ATTR = 'data-held-keys';

/** Holds the keys until a pointer press, Escape or Tab, or until something else takes the focus. */
export function holdKeys(): void {
  const box = document.createElement('textarea');
  box.setAttribute(HELD_KEYS_ATTR, '');
  box.setAttribute('aria-label', 'Typing ended');
  box.readOnly = true;
  box.tabIndex = -1;
  box.inputMode = 'none';
  // 16 px, so a phone does not zoom in to it.
  box.style.cssText =
    'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px;pointer-events:none;resize:none';
  let over = false;
  const release = () => {
    if (over) return;
    over = true;
    window.removeEventListener('pointerdown', release, true);
    box.remove();
  };
  for (const type of EVENTS) box.addEventListener(type, (e) => e.stopPropagation());
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') release();
    // Left to the browser, Backspace in a read-only field goes back a page in some.
    if (e.key === 'Backspace') e.preventDefault();
  });
  // Another window in front takes the focus for a while and gives it back: the keys are still held then.
  box.addEventListener('blur', () => {
    if (document.activeElement !== box) release();
  });
  window.addEventListener('pointerdown', release, true);
  document.body.appendChild(box);
  box.focus({ preventScroll: true });
}
