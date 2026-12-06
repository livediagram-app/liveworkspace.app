// The hover card's timing (extension.md "Live links"): it opens after a short pause on a link, or when the link takes
// focus; it stays while the pointer moves onto it; Escape, a scroll or leaving closes it.
import type { LinkCard } from '../../background/links';
import type { ItemLink } from '../../shared/apps';
import { renderCard, type CardActions, type CardView } from './card';
import { linkOf } from './find';
import type { Layer } from './layer';
import { placeBelow } from './place';

export const OPEN_DELAY_MS = 300;
export const CLOSE_DELAY_MS = 250;
const CARD_TTL_MS = 30_000;

type Deps = {
  layer: Layer;
  scheme: () => 'light' | 'dark';
  read: (href: string) => Promise<LinkCard | null>;
  actions: (a: HTMLAnchorElement, link: ItemLink, close: () => void) => CardActions;
  signal: AbortSignal;
};

export function createHover({ layer, scheme, read, actions, signal }: Deps) {
  const cache = new Map<string, { at: number; read: Promise<LinkCard | null> }>();
  let current: { a: HTMLAnchorElement; link: ItemLink; card: HTMLElement } | null = null;
  let opening: ReturnType<typeof setTimeout> | null = null;
  let closing: ReturnType<typeof setTimeout> | null = null;

  const stop = (t: ReturnType<typeof setTimeout> | null) => t && clearTimeout(t);

  function readCard(href: string) {
    const held = cache.get(href);
    if (held && Date.now() - held.at < CARD_TTL_MS) return held.read;
    const next = read(href);
    cache.set(href, { at: Date.now(), read: next });
    next.catch(() => cache.delete(href));
    if (cache.size > 50) cache.delete(cache.keys().next().value as string);
    return next;
  }

  function paint(view: CardView) {
    if (!current) return;
    const card = renderCard(view, scheme(), actions(current.a, current.link, close));
    card.addEventListener('pointerenter', () => stop(closing));
    card.addEventListener('pointerleave', () => closeSoon());
    layer.setScheme(scheme());
    current.card.replaceWith(card);
    current.card = card;
    position();
  }

  function position() {
    if (!current) return;
    const r = current.a.getBoundingClientRect();
    const { left, top } = placeBelow(
      r,
      { width: current.card.offsetWidth || 380, height: current.card.offsetHeight || 300 },
      { width: innerWidth, height: innerHeight },
    );
    current.card.style.left = `${left}px`;
    current.card.style.top = `${top}px`;
  }

  function open(a: HTMLAnchorElement, link: ItemLink) {
    if (current?.a === a) return;
    close();
    const placeholder = document.createElement('div');
    layer.frame.append(placeholder);
    current = { a, link, card: placeholder };
    paint({ state: 'loading', link });
    const mine = current;
    readCard(a.href).then(
      (view) => current === mine && paint(view ?? { state: 'failed', link }),
      () => current === mine && paint({ state: 'failed', link }),
    );
  }

  function close() {
    stop(opening);
    stop(closing);
    current?.card.remove();
    current = null;
  }

  function closeSoon() {
    stop(closing);
    closing = setTimeout(close, CLOSE_DELAY_MS);
  }

  function openSoon(a: HTMLAnchorElement, link: ItemLink) {
    stop(closing);
    if (current?.a === a) return;
    stop(opening);
    opening = setTimeout(() => open(a, link), OPEN_DELAY_MS);
  }

  const on = { capture: true, passive: true, signal };
  document.addEventListener(
    'pointerover',
    (e) => {
      const found = linkOf(e.target);
      if (found) openSoon(found.a, found.link);
    },
    on,
  );
  document.addEventListener(
    'pointerout',
    (e) => {
      const found = linkOf(e.target);
      if (!found) return;
      // Moving within the link (onto its badge) is staying.
      if (e.relatedTarget instanceof Node && found.a.contains(e.relatedTarget)) return;
      stop(opening);
      if (current) closeSoon();
    },
    on,
  );
  document.addEventListener(
    'focusin',
    (e) => {
      const found = linkOf(e.target);
      if (found) openSoon(found.a, found.link);
    },
    on,
  );
  document.addEventListener(
    'focusout',
    (e) => {
      if (!linkOf(e.target)) return;
      stop(opening);
      // Focus moving into the card keeps it open.
      if (e.relatedTarget !== layer.host) closeSoon();
    },
    on,
  );
  layer.host.addEventListener('focusin', () => stop(closing), { signal });
  layer.host.addEventListener(
    'focusout',
    (e) => {
      if (e.relatedTarget !== current?.a) closeSoon();
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && current) close();
    },
    { capture: true, signal },
  );
  addEventListener('scroll', () => current && close(), { capture: true, passive: true, signal });
  addEventListener('resize', () => current && close(), { passive: true, signal });

  return { open, close, isOpen: () => Boolean(current) };
}
