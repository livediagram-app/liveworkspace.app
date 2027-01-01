// The Edit | Walk switch's morph, its DOM half (docs/specs/007-editor/toolbar-layout.md "Switching morphs the
// strip"; the numbers are lib/strip-morph.ts). Two steps, one measure each:
//
// 1. `captureStrip`, once React has rendered the switch and before it changes the DOM (StripMorph's
//    getSnapshotBeforeUpdate; the old strip is still on screen): the outgoing card's box and a still copy of it, to
//    fade out. Mid-morph (a quick second press) the box is the bar as drawn.
// 2. `playStripMorph`, in StripMorph's componentDidUpdate once the incoming strip is laid out, before it paints: a
//    bar behind the card resizes from the old box to the new, the card's contents clipped to it; the copy fades and
//    slides out, the new contents slide in from the other side; the toggle rides the bar's start edge and its pill
//    glides.
//
// Transform and opacity, plus the bar's own size (an absolute box with nothing in it, so nothing else re-lays out).
// The card's layout never changes, so nothing that measures the strip (its names, crowding, the corners) sees a
// frame of the morph. Reduced motion captures nothing, so the switch is instant.
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import {
  arriveDelayMs,
  contentShift,
  morphFrames,
  STRIP_MORPH_EASE,
  STRIP_MORPH_MS,
  STRIP_IN_MS,
  STRIP_OUT_MS,
  type Box,
  type StripSide,
} from '@/lib/strip-morph';
import { CARD_CLASS } from './ToolbarPalette';

// `hold`: the outgoing strip as it stood, toggle and all, shown still in its place while the incoming one settles.
export type StripSnapshot = {
  box: Box;
  ghost: HTMLElement;
  radius: number;
  hold?: HTMLElement;
  zoom?: number;
  // The pointer was on the toggle as it was pressed: the incoming strip then keeps the toggle where it was (holdPlace).
  onToggle?: boolean;
};

const CARD = '[data-tour-id="palette"]';
const ROOT = '[data-toolbar-palette]';
const SURFACE = 'data-strip-morph-surface';
const GHOST = 'data-strip-morph-ghost';
// Attributes a copy must not carry: ids and anchors other code finds the strip by, the split view's slide, and the bar's
// buttons, which the strip under it counts to see how many fit (useBarFold): a strip measured mid-morph counted the
// copy's with its own and never folded again (Work Tracker 2181).
const STRIPPED = [
  'id',
  'data-tour-id',
  'data-toolbar-palette',
  'data-floating-panel',
  'data-split-chrome',
  'data-edit-walk',
  'data-edit-walk-toggle',
  'data-region',
  'data-category-bar-button',
  'data-category-bar-more',
];

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

const zoomOf = (el: HTMLElement): number => {
  const zoom = (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom;
  return typeof zoom === 'number' && zoom > 0 ? zoom : 1;
};

// The strip on screen inside `scope` (one editor's canvas; a split view has two), or null when none shows.
export function visibleStripCard(scope: ParentNode | null | undefined): HTMLElement | null {
  if (!scope) return null;
  for (const root of scope.querySelectorAll<HTMLElement>(ROOT)) {
    if (root.getClientRects().length === 0) continue;
    const card = root.querySelector<HTMLElement>(CARD);
    if (card) return card;
  }
  return null;
}

/** Step 1: the outgoing strip, read before the switch commits. Null when there is nothing to morph from. */
export function captureStrip(scope: ParentNode | null | undefined): StripSnapshot | null {
  if (prefersReducedMotion()) return null;
  const card = visibleStripCard(scope);
  if (!card) return null;
  // Mid-morph, the bar as drawn is what the eye sees, so the next morph starts from there.
  const surface = card.closest(ROOT)?.querySelector<HTMLElement>(`[${SURFACE}]`);
  const box = boxOf(surface ?? card);
  if (box.width <= 0) return null;
  const ghost = card.cloneNode(true) as HTMLElement;
  ghost.querySelectorAll(`[${GHOST}]`).forEach((n) => n.remove());
  for (const el of [ghost, ...ghost.querySelectorAll<HTMLElement>('*')])
    for (const name of STRIPPED) el.removeAttribute(name);
  const hold = ghost.cloneNode(true) as HTMLElement;
  // The ghost's toggle and its divider stay hidden: the incoming strip's own ride the bar's edge instead.
  const toggle = card.querySelector<HTMLElement>(':scope > [data-edit-walk-toggle]');
  if (toggle) {
    const i = [...card.children].indexOf(toggle);
    for (const n of [ghost.children[i], ghost.children[i + 1]])
      if (n instanceof HTMLElement) n.style.visibility = 'hidden';
  }
  const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0;
  const onToggle = toggle?.matches(':hover') ?? false;
  return { box, ghost, radius, hold, zoom: zoomOf(card), onToggle };
}

// The outgoing strip held still where it stood (fixed to the viewport, at its own zoom), unseen by assistive tech and
// the pointer. Answers its removal.
function holdStrip(from: StripSnapshot): () => void {
  const hold = from.hold;
  if (!hold) return () => {};
  const zoom = from.zoom ?? 1;
  hold.setAttribute('aria-hidden', 'true');
  hold.inert = true;
  Object.assign(hold.style, {
    position: 'fixed',
    margin: '0',
    left: `${from.box.left / zoom}px`,
    top: `${from.box.top / zoom}px`,
    width: `${from.box.width / zoom}px`,
    height: `${from.box.height / zoom}px`,
    zoom: String(zoom),
    animation: 'none',
    pointerEvents: 'none',
    zIndex: 'var(--z-toolbar)',
  });
  document.body.append(hold);
  return () => hold.remove();
}

/** Step 2: play the morph onto the incoming strip. Returns a cancel that puts everything back. */
export function playStripMorph(
  scope: ParentNode | null | undefined,
  from: StripSnapshot,
  to: StripSide,
): () => void {
  const first = visibleStripCard(scope);
  const firstRoot = first?.closest<HTMLElement>(ROOT);
  if (!first || !firstRoot) return () => {};
  // The strip may draw its card afresh as it settles (the avatar strip giving way to a swipe rail, or back): the
  // morph follows the card on screen, never one that left the page (measured detached, its box is all zeros, and
  // the held place and the morph went to a card no one sees, so the toggle jumped as the new card showed).
  let card: HTMLElement = first;
  let root: HTMLElement = firstRoot;
  // The card's own fade-in (the floating chrome's arrival) would replay on a strip coming back from hidden: off
  // for good, so it neither plays now nor restarts when the morph ends.
  card.style.animation = 'none';
  // Measured from a ResizeObserver's first call: it comes after the incoming strip's own settling (its names, its
  // crowding, its snapped width, whose observers run first) and still before the first paint, so the box is the
  // one the strip lands on and no frame shows it unmorphed.
  let stop: (() => void) | null = null;
  let cancelled = false;
  let frame = 0;
  // Experiment (no header bar): the strip's place is settled a frame or two after its size, as it measures its room
  // beside the menu box and the corner card and may shift left (stripRoomBesideMenu). Measured before then, the bar
  // and the toggle rode from a place the card then left (the toggle jumped ~180 px at 1280 px). So the incoming card
  // waits, unseen behind a still copy of the outgoing strip, until its left edge holds still for a frame (at most
  // SETTLE_FRAMES_MAX), and the morph starts there.
  const shown = card.style.getPropertyValue('opacity');
  let unhold = () => {};
  let unplace = () => {};
  const reveal = () => {
    unhold();
    card.style.setProperty('opacity', shown);
  };
  // The card on screen now: the one drawn afresh where the strip replaced it, unseen like the first until it settles.
  const follow = (): boolean => {
    if (card.isConnected) return false;
    const next = visibleStripCard(scope);
    const nextRoot = next?.closest<HTMLElement>(ROOT);
    if (!next || !nextRoot) return false;
    card = next;
    root = nextRoot;
    card.style.animation = 'none';
    card.style.setProperty('opacity', '0');
    return true;
  };
  const settle = (left: number, frames: number) => {
    frame = requestAnimationFrame(() => {
      if (cancelled) return;
      const moved = follow();
      const now = card.getBoundingClientRect().left;
      if ((moved || Math.abs(now - left) > 0.5) && frames < SETTLE_FRAMES_MAX) {
        settle(now, frames + 1);
        return;
      }
      reveal();
      if (from.onToggle) unplace = holdPlace(card, root, from.box);
      stop = startMorph(card, root, from, to);
    });
  };
  const ro = new ResizeObserver(() => {
    ro.disconnect();
    if (cancelled) return;
    // Meanwhile the outgoing strip stays where it stood, so nothing blinks.
    unhold = holdStrip(from);
    follow();
    card.style.setProperty('opacity', '0');
    settle(card.getBoundingClientRect().left, 0);
  });
  ro.observe(card);
  return () => {
    cancelled = true;
    ro.disconnect();
    cancelAnimationFrame(frame);
    reveal();
    stop?.();
    unplace();
  };
}

// The toggle stays under the pointer (toolbar-layout.md "The toggle holds its place"). Pressed with the pointer, the
// incoming strip starts where the outgoing one started, so the toggle does not move, even where the two strips differ
// in width and so in their centred place (55 px at 1800 px wide). It stays there, a `translate` on the card, while
// the pointer is on the strip or one of its popovers is open; once the pointer is elsewhere it glides to its centred
// place on the morph's timing. Kept inside the root's room (between the menu card and the corner card). Answers an
// instant drop, for the next switch, a resize or an unmount.
export function holdPlace(card: HTMLElement, root: HTMLElement, from: Box): () => void {
  const at = card.getBoundingClientRect();
  const zoom = zoomOf(card);
  const room = root.getBoundingClientRect();
  const pad = getComputedStyle(root);
  const min = room.left + (parseFloat(pad.paddingLeft) || 0) * zoom;
  const max = room.right - (parseFloat(pad.paddingRight) || 0) * zoom - at.width;
  // A strip whose look and actions swipe (a tablet's avatar strip, filling the gap between the menu card and the
  // corner card) cannot move right without running under the corner card, so where the old start lies beyond its room
  // it keeps its right edge and starts there instead, its rail that much shorter (it swipes anyway): the toggle stays
  // under the pointer at 768 to 1024 px too.
  const shrinks = from.left > max && card.querySelector(':scope > [data-strip-rail]') !== null;
  // Filling its room, a strip's bounds can cross by a fraction of a pixel; only a strip that moves needs them.
  if (!shrinks && max < min) return () => {};
  const dx = ((shrinks ? from.left : Math.min(Math.max(from.left, min), max)) - at.left) / zoom;
  if (Math.abs(dx) < 0.5) return () => {};
  const prop = shrinks ? 'margin-left' : 'translate';
  const frameOf = (px: number): Keyframe =>
    shrinks ? { marginLeft: `${px}px` } : { translate: `${px}px` };
  card.style.setProperty(prop, `${dx}px`);
  let pointerIn = true;
  let done = false;
  const drop = () => {
    if (done) return;
    done = true;
    document.removeEventListener('pointermove', onMove, true);
    document.removeEventListener('pointerout', onOut, true);
    window.removeEventListener('resize', drop);
    observer.disconnect();
    card.style.removeProperty(prop);
  };
  const glide = () => {
    if (done || pointerIn || root.hasAttribute(POPOVER_OPEN)) return;
    drop();
    if (prefersReducedMotion()) return;
    card.animate([frameOf(dx), frameOf(0)], {
      duration: STRIP_MORPH_MS,
      easing: STRIP_MORPH_EASE,
    });
  };
  // Captured on the document, as the strip's own handlers stop a press from reaching the canvas.
  const onMove = (e: PointerEvent) => {
    pointerIn = e.target instanceof Node && root.contains(e.target);
    glide();
  };
  // The pointer leaving the window, or a finger lifting.
  const onOut = (e: PointerEvent) => {
    if (e.relatedTarget) return;
    pointerIn = false;
    glide();
  };
  const observer = new MutationObserver(glide);
  observer.observe(root, { attributes: true, attributeFilter: [POPOVER_OPEN] });
  document.addEventListener('pointermove', onMove, true);
  document.addEventListener('pointerout', onOut, true);
  window.addEventListener('resize', drop);
  return drop;
}

// Set on the strip's root while one of its popovers is open (stripRootLayout).
const POPOVER_OPEN = 'data-strip-popover';

// The most frames the incoming strip is held unseen while its place settles (about 160 ms at 60 Hz).
const SETTLE_FRAMES_MAX = 10;

function startMorph(
  card: HTMLElement,
  root: HTMLElement,
  from: StripSnapshot,
  to: StripSide,
): () => void {
  const toBox = boxOf(card);
  const zoom = zoomOf(card);
  const rootBox = root.getBoundingClientRect();
  const frames = morphFrames(from.box, toBox, rootBox, zoom, from.radius);
  const shift = contentShift(to);
  const timing = { duration: STRIP_MORPH_MS, easing: STRIP_MORPH_EASE };
  const animations: Animation[] = [];
  const restore: (() => void)[] = [];
  const setStyle = (el: HTMLElement, styles: Partial<Record<string, string>>) => {
    const was: Record<string, string> = {};
    for (const [k, v] of Object.entries(styles)) {
      was[k] = el.style.getPropertyValue(k);
      el.style.setProperty(k, v ?? '');
    }
    restore.push(() => {
      for (const [k, v] of Object.entries(was)) el.style.setProperty(k, v);
    });
  };

  // The bar: the card's own surface, drawn behind the contents and resized; the card's surface steps aside.
  const surface = document.createElement('div');
  surface.setAttribute(SURFACE, '');
  surface.setAttribute('aria-hidden', 'true');
  surface.className = CARD_CLASS;
  const [s0, s1] = frames.surface;
  Object.assign(surface.style, {
    position: 'absolute',
    margin: '0',
    padding: '0',
    pointerEvents: 'none',
    boxSizing: 'border-box',
    left: `${s1.left}px`,
    top: `${s1.top}px`,
    width: `${s1.width}px`,
    height: `${s1.height}px`,
  });
  root.prepend(surface);
  restore.push(() => surface.remove());
  animations.push(
    surface.animate(
      [
        {
          left: `${s0.left}px`,
          top: `${s0.top}px`,
          width: `${s0.width}px`,
          height: `${s0.height}px`,
        },
        {
          left: `${s1.left}px`,
          top: `${s1.top}px`,
          width: `${s1.width}px`,
          height: `${s1.height}px`,
        },
      ],
      timing,
    ),
  );
  setStyle(card, {
    position: 'relative',
    background: 'transparent',
    'border-color': 'transparent',
    'box-shadow': 'none',
  });
  animations.push(
    card.animate([{ clipPath: frames.clip[0] }, { clipPath: frames.clip[1] }], timing),
  );

  // The outgoing contents: a still copy where the old card stood, fading and sliding toward the side they leave.
  const ghost = from.ghost;
  ghost.setAttribute(GHOST, '');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  const border = getComputedStyle(card);
  Object.assign(ghost.style, {
    position: 'absolute',
    margin: '0',
    left: `${frames.ride - (parseFloat(border.borderLeftWidth) || 0)}px`,
    top: `${(from.box.top - toBox.top) / zoom - (parseFloat(border.borderTopWidth) || 0)}px`,
    width: `${from.box.width / zoom}px`,
    height: `${from.box.height / zoom}px`,
    background: 'transparent',
    borderColor: 'transparent',
    boxShadow: 'none',
    animation: 'none',
    pointerEvents: 'none',
    opacity: '0',
  });
  card.append(ghost);
  restore.push(() => ghost.remove());
  animations.push(
    ghost.animate(
      [
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 0, transform: `translateX(${shift.leave}px)` },
      ],
      { duration: STRIP_OUT_MS, easing: 'cubic-bezier(0.4, 0, 1, 1)' },
    ),
  );

  // The toggle (and the divider after it) ride the bar's start edge; its pill glides to the side now on.
  const toggle = card.querySelector<HTMLElement>(':scope > [data-edit-walk-toggle]');
  const riders = toggle
    ? [toggle, toggle.nextElementSibling].filter((n): n is HTMLElement => n instanceof HTMLElement)
    : [];
  if (frames.ride !== 0)
    for (const rider of riders)
      animations.push(
        rider.animate(
          [{ transform: `translateX(${frames.ride}px)` }, { transform: 'translateX(0)' }],
          timing,
        ),
      );
  const pill = toggle?.querySelector<HTMLElement>(':scope > span[aria-hidden]');
  if (pill) {
    const was = to === 'walk' ? 0 : 1;
    const now = 1 - was;
    animations.push(
      pill.animate(
        [{ transform: `translateX(${was * 100}%)` }, { transform: `translateX(${now * 100}%)` }],
        timing,
      ),
    );
  }

  // The incoming contents slide in from the other side, a small cascade.
  let i = 0;
  for (const child of card.children) {
    if (!(child instanceof HTMLElement) || child === ghost || riders.includes(child)) continue;
    animations.push(
      child.animate(
        [
          { opacity: 0, transform: `translateX(${shift.arrive}px)` },
          { opacity: 1, transform: 'translateX(0)' },
        ],
        {
          duration: STRIP_IN_MS,
          delay: arriveDelayMs(i),
          easing: STRIP_MORPH_EASE,
          fill: 'backwards',
        },
      ),
    );
    i += 1;
  }

  // One clock for every part (toolbar-layout.md "One clock"): started on their own, the riders' transform (run by the
  // compositor) could begin a frame after the bar's size on a busy device, and the toggle drifted off the bar's edge
  // until it caught up.
  const now = document.timeline?.currentTime ?? null;
  if (now !== null) for (const a of animations) a.startTime = now;

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    for (const a of animations) a.cancel();
    for (const undo of restore.reverse()) undo();
  };
  void Promise.all(animations.map((a) => a.finished)).then(finish, () => {});
  return finish;
}
