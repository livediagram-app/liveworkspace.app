// A layout for a palette strip in jsdom, which has none: every button in the strip's card is BUTTON_PX wide, one after
// another, and the card and the groups in it span their buttons. The menu box and the corner card stand at their
// corners, `menu` and `corner` px wide. Each editor's strip tests use it to check what a narrow strip gives up
// (docs/specs/007-editor/toolbar-layout.md "The strip's room").
import { vi } from 'vitest';

export const BUTTON_PX = 40;

/** Lays the strip out in a window `width` wide, and returns what puts the real layout back. */
export function layOutStrip({
  width,
  menu,
  corner,
}: {
  width: number;
  menu: number;
  corner: number;
}): () => void {
  const was = window.innerWidth;
  window.innerWidth = width;
  const chrome = document.createElement('div');
  for (const name of ['data-toolbar-menu', 'data-corner-row']) {
    const box = document.createElement('div');
    box.setAttribute(name, '');
    chrome.append(box);
  }
  document.body.append(chrome);
  const buttonsOf = (el: Element) =>
    el.matches('button') ? 1 : el.querySelectorAll('button').length;
  const rect = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-toolbar-menu')) return new DOMRect(12, 12, menu, 46);
      if (this.hasAttribute('data-corner-row'))
        return new DOMRect(width - 12 - corner, 12, corner, 46);
      const card = this.closest('[data-tour-id="palette"]');
      if (!card) return new DOMRect(0, 0, 0, 0);
      const first = this.matches('button') ? this : this.querySelector('button');
      const at = first ? [...card.querySelectorAll('button')].indexOf(first) : 0;
      return new DOMRect(at * BUTTON_PX, 12, buttonsOf(this) * BUTTON_PX, 46);
    });
  const scroll = vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (
    this: Element,
  ) {
    return buttonsOf(this) * BUTTON_PX;
  });
  return () => {
    rect.mockRestore();
    scroll.mockRestore();
    chrome.remove();
    window.innerWidth = was;
  };
}
