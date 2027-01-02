// A press in a corner the sheet has cut away under the device's body (docs/specs/004-interface-design/
// device-preview.md "Selecting under the body"): the browser gives it to what is behind, so it is handed on to the
// page at the nearest point that is drawn, and selects the section beneath.
import type { PointerEvent as ReactPointerEvent } from 'react';

export function pressInCorner(e: ReactPointerEvent<HTMLElement>): void {
  // Only a press on the wrap itself: on the page, a pin or a toolbar, it is theirs already.
  if (e.target !== e.currentTarget || e.button !== 0) return;
  const host = e.currentTarget.querySelector<HTMLElement>('[data-site-frame]');
  const sheet = host?.parentElement;
  if (!host?.shadowRoot || !sheet) return;
  const box = host.getBoundingClientRect();
  if (
    e.clientX < box.left ||
    e.clientX > box.right ||
    e.clientY < box.top ||
    e.clientY > box.bottom
  )
    return;
  const middle = box.top + box.height / 2;
  const sections = [...host.shadowRoot.querySelectorAll<HTMLElement>('[data-section]')];
  const beneath = e.clientY < middle ? sections[0] : sections.at(-1);
  if (!beneath) return;
  e.stopPropagation();
  beneath.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      composed: true,
      cancelable: true,
      button: 0,
      detail: e.detail,
      clientX: e.clientX,
      clientY: e.clientY,
      shiftKey: e.shiftKey,
      pointerType: e.pointerType,
      pointerId: e.pointerId,
    }),
  );
}
