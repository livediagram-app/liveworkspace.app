// Picking a part by pressing it on the page (docs/specs/040-publishing/timed-changes.md "Picking a part"), on a drawn
// page's own document: the part under the pointer, or under Tab, outlined and named; a press or Enter picks it; one
// that can't be picked says why; Escape stops. The listeners go with the document.
import { pickPart, type PartPick, type Site } from '@livesites/design/site';

export type PickHandlers = {
  site: Site;
  picking: boolean;
  onPick: (pick: PartPick) => void;
  onStop: () => void;
};

const MARK = 'data-ls-pick';
export const PICK_CSS = `[${MARK}]{outline:3px solid #0891b2!important;outline-offset:2px!important;box-shadow:0 0 0 2px #fff!important;cursor:pointer!important}
[data-ls-picking] *{cursor:pointer!important}
.ls-pick-name{position:fixed;z-index:2147483647;max-width:min(320px,90vw);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:5px 10px;border-radius:8px;background:#0e7490;color:#fff;font:600 13px/1.3 system-ui,sans-serif;pointer-events:none}`;

/** The section and the part an element of the page belongs to. */
function partAt(
  target: EventTarget | null,
): { section: string; node: string | null; el: Element } | null {
  const el = target as Element | null;
  if (!el || typeof el.closest !== 'function') return null;
  const section = el.closest('[data-section]');
  const id = section?.getAttribute('data-section');
  if (!section || !id) return null;
  const node = el.closest('[data-node]');
  const own = node && node !== section && section.contains(node) ? node : null;
  return { section: id, node: own?.getAttribute('data-node') ?? null, el: own ?? section };
}

export function wirePicking(doc: Document, now: { readonly current: PickHandlers }): void {
  const style = doc.createElement('style');
  style.textContent = PICK_CSS;
  doc.head.append(style);
  const label = doc.createElement('div');
  label.className = 'ls-pick-name';
  label.setAttribute('role', 'status');
  let marked: Element | null = null;
  let onKey: { section: string; node: string } | null = null;

  const clear = () => {
    marked?.removeAttribute(MARK);
    marked = null;
    label.remove();
  };
  const name = (el: Element, pick: PartPick) => {
    clear();
    marked = el;
    el.setAttribute(MARK, '');
    label.textContent = pick.ok ? pick.part.name : pick.why;
    const box = el.getBoundingClientRect();
    label.style.left = `${Math.max(4, box.left)}px`;
    label.style.top = `${box.top > 36 ? box.top - 34 : Math.max(4, box.bottom + 8)}px`;
    doc.body.append(label);
  };
  const sync = () => doc.documentElement.toggleAttribute('data-ls-picking', now.current.picking);
  sync();

  doc.addEventListener('pointerover', (e) => {
    sync();
    if (!now.current.picking) return clear();
    const at = partAt(e.target);
    if (!at) return clear();
    name(at.el, pickPart(now.current.site, at.section, at.node));
  });
  doc.addEventListener('pointerleave', clear);
  // Before the page's own: a link never follows, and a menu never opens, while a part is being picked.
  doc.addEventListener(
    'click',
    (e) => {
      e.preventDefault();
      if (!now.current.picking) return;
      e.stopImmediatePropagation();
      const at = partAt(e.target);
      if (!at) return;
      const pick = pickPart(now.current.site, at.section, at.node);
      if (!pick.ok) name(at.el, pick);
      else clear();
      now.current.onPick(pick);
    },
    true,
  );
  doc.addEventListener('submit', (e) => e.preventDefault(), true);
  doc.addEventListener('keydown', (e) => {
    if (!now.current.picking) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      clear();
      now.current.onStop();
      return;
    }
    const all = [...doc.querySelectorAll('[data-section] [data-node]')].flatMap((el) => {
      const at = partAt(el);
      return at?.node && pickPart(now.current.site, at.section, at.node).ok
        ? [{ el, section: at.section, node: at.node }]
        : [];
    });
    const at = all.findIndex((p) => p.node === onKey?.node && p.section === onKey.section);
    if (e.key === 'Tab') {
      const next = at + (e.shiftKey ? -1 : 1);
      // Past either end it leaves the page, as Tab does.
      if (at === -1 && e.shiftKey) return;
      const to = all[next];
      if (!to) {
        onKey = null;
        return clear();
      }
      e.preventDefault();
      onKey = { section: to.section, node: to.node };
      to.el.scrollIntoView?.({ block: 'nearest' });
      name(to.el, pickPart(now.current.site, to.section, to.node));
    } else if (e.key === 'Enter' && all[at]) {
      e.preventDefault();
      const to = all[at];
      clear();
      now.current.onPick(pickPart(now.current.site, to.section, to.node));
    }
  });
}
