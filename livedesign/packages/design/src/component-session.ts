// The edit session (docs/specs/009-elements/components.md "Editing the main: the edit session"): a main put on the
// tab as plain elements at an instance's place and scale, edited with the ordinary tools, derived back into the main
// after each change, and folded away on Done. The session is data on the tab (`componentEditBy` on the instance,
// `componentMember` on each member), so it survives a reload, reaches peers and moves with undo. Pure.
import type { Endpoint } from '@liveworkspace/design-model/arrow-types';
import { detachChip } from '@liveworkspace/element-model/attachment';
import { freeDanglingEnds } from '@liveworkspace/element-model/arrow-free-ends';
import { endpointPosition, elementIndexFor } from '@liveworkspace/element-model/geometry';
import type { Element, ShapeElement } from './index';
import {
  isInstance,
  mayGoInComponent,
  type ComponentMember,
  type DesignComponent,
  type InstanceElement,
} from './components';
import { instanceScale, resolveInstance } from './component-resolve';
import { applyComponentPatch, diffComponent } from './component-patch';
import { isPointerTip } from '@liveworkspace/element-model/pointer-note';
import { stepFontPx } from '@liveworkspace/element-model/chip';

/** The instances on a tab with an edit session open. */
export function activeComponentSessions(elements: readonly Element[]): InstanceElement[] {
  return elements.filter((e): e is InstanceElement => isInstance(e) && !!e.componentEditBy);
}

/** An instance with its edit session open: hidden on the canvas, its members drawn in its place. */
export function isEditedInstance(el: Element): boolean {
  return isInstance(el) && !!el.componentEditBy;
}

/** The members of one session, in array order. */
export function sessionMembers(elements: readonly Element[], instanceId: string): Element[] {
  return elements.filter((e) => e.componentMember?.instanceId === instanceId);
}

/** Starts a session: the instance hidden (`componentEditBy`), the main's elements after it as plain elements at its
 *  place and scale, without its overrides, each marked as a member. Ids are `<instanceId>-<elementId>`, made unique
 *  against the tab. Returns `elements` when the instance is not there or already has a session. */
export function startComponentEdit(
  elements: Element[],
  instanceId: string,
  main: DesignComponent,
  by: string,
): Element[] {
  const at = elements.findIndex((e) => e.id === instanceId);
  const instance = elements[at];
  if (at < 0 || !isInstance(instance) || instance.componentEditBy) return elements;
  const taken = new Set(elements.map((e) => e.id));
  const ids = new Map<string, string>();
  for (const m of main.elements) {
    let id = `${instanceId}-${m.id}`;
    for (let n = 2; taken.has(id); n += 1) id = `${instanceId}-${m.id}-${n}`;
    taken.add(id);
    ids.set(m.id, id);
  }
  // The members are the main: the instance's turn and fade stay off them, or the derive would bake its opacity
  // into the main and fade every other instance.
  const members = resolveInstance({ ...instance, rotation: 0, opacity: undefined }, main, {
    overrides: false,
    ids: (id) => ids.get(id) ?? id,
  }).map((el, i) => {
    const member: ComponentMember = { instanceId, elementId: main.elements[i]!.id };
    return { ...el, componentMember: member };
  });
  const out = [...elements];
  out[at] = { ...instance, componentEditBy: by };
  out.splice(at + 1, 0, ...members);
  return out;
}

/** Marks every element `next` adds over `prev` (allowed in a main, not already marked) as a member of the one
 *  session `by` has open on the tab, so what its person draws during the session joins it. What anyone else adds
 *  (a Participant's sticky, a second Editor's shape) stays theirs: stamped, a Participant's add was refused by the
 *  room and an Editor's was folded into someone else's main. Returns `next` when nothing joins, or when `by` has no
 *  session, or more than one, open. */
export function stampSessionMembers(
  prev: readonly Element[],
  next: Element[],
  by: string,
): Element[] {
  const sessions = activeComponentSessions(next).filter((s) => s.componentEditBy === by);
  if (sessions.length !== 1) return next;
  const instanceId = sessions[0]!.id;
  const before = new Set(prev.map((e) => e.id));
  let out: Element[] | null = null;
  next.forEach((el, i) => {
    if (before.has(el.id) || el.componentMember || !mayGoInComponent(el)) return;
    out ??= [...next];
    out[i] = { ...el, componentMember: { instanceId, elementId: el.id } };
  });
  return out ?? next;
}

/** Ends every session a change broke. One whose members were on the tab in `prev` and are all gone from `next`
 *  (the person deleted the last one) loses its instance at once, as Done would with no members left; one whose
 *  instance is gone (its page deleted, say) loses the members left, which would stay as loose parts nothing folds
 *  away. The main keeps its last derived state. Returns `next` when no session ended. */
export function endBrokenSessions(prev: readonly Element[], next: Element[]): Element[] {
  const sessions = activeComponentSessions(prev);
  if (sessions.length === 0) return next;
  const there = new Set(next.map((e) => e.id));
  const ended = new Set<string>();
  for (const s of sessions) {
    if (!there.has(s.id)) {
      ended.add(s.id);
      continue;
    }
    const had = sessionMembers(prev, s.id).length > 0;
    if (had && sessionMembers(next, s.id).length === 0) ended.add(s.id);
  }
  if (ended.size === 0) return next;
  const kept = next.filter(
    (e) => !ended.has(e.id) && !(e.componentMember && ended.has(e.componentMember.instanceId)),
  );
  return kept.length === next.length ? next : lettingGo(kept, next);
}

// `kept`, which left some of `was` behind, holding on to none of it: an arrow end pinned to an element that went is
// freed where it was drawn, and a badge or pointer note on one stays where it is, let go. An arrow someone else drew
// to a member named an element that was gone once the session was done, and was drawn (and saved) at the canvas
// origin; a badge put on one was deleted with it as a deleted host's marks are.
function lettingGo(kept: Element[], was: readonly Element[]): Element[] {
  const there = new Set(kept.map((e) => e.id));
  const onKept = kept.map((e) => {
    const host = (e as { attachedTo?: unknown }).attachedTo;
    return e.type !== 'arrow' && typeof host === 'string' && !there.has(host) ? detachChip(e) : e;
  });
  return freeDanglingEnds(onKept, was);
}

/** The main as the session's members now stand: each member back in the frame's space (at the instance's scale),
 *  under the main element id it stands for; arrow ends pinned to a member re-target that id, to anything else turn
 *  free. The frame stays as made. Null with no members. */
export function deriveComponentFromSession(
  elements: readonly Element[],
  instanceId: string,
  main: DesignComponent,
  now: number,
): DesignComponent | null {
  const instance = elements.find((e) => e.id === instanceId);
  if (!isInstance(instance)) return null;
  const members = sessionMembers(elements, instanceId);
  if (members.length === 0) return null;
  const { sx, sy } = instanceScale(instance, main);
  const ix = instance.x;
  const iy = instance.y;
  const toMain = new Map(members.map((m) => [m.id, m.componentMember!.elementId] as const));
  const index = elementIndexFor(elements);
  const back = (p: { x: number; y: number }) => ({ x: (p.x - ix) / sx, y: (p.y - iy) / sy });
  const mapEnd = (end: Endpoint): Endpoint => {
    if (end.kind === 'pinned') {
      const id = toMain.get(end.elementId);
      return id
        ? { ...end, elementId: id }
        : { kind: 'free', ...back(endpointPosition(end, index)) };
    }
    if (end.kind === 'on-arrow') {
      const id = toMain.get(end.arrowId);
      return id ? { ...end, arrowId: id } : { kind: 'free', ...back(endpointPosition(end, index)) };
    }
    if (end.kind === 'free') return { kind: 'free', ...back(end) };
    return end;
  };
  const unscale = (v: { dx: number; dy: number }) => ({ dx: v.dx / sx, dy: v.dy / sy });
  const derived: Element[] = members.map((member) => {
    // A badge or pointer note put on something outside the session is let go, as Make Component lets one go: a main
    // naming a tab element put it on that element in the next session, and so moved it in every instance.
    const on = (member as { attachedTo?: unknown }).attachedTo;
    const m = typeof on === 'string' && !toMain.has(on) ? detachChip(member) : member;
    const bare = { ...(m as Record<string, unknown>) };
    for (const f of ['componentMember', 'layerId', 'locked', 'commentThread', 'addedBy'])
      delete bare[f];
    bare.id = m.componentMember!.elementId;
    if (m.type === 'arrow') {
      return {
        ...bare,
        from: mapEnd(m.from),
        to: mapEnd(m.to),
        ...(m.curveOffset ? { curveOffset: unscale(m.curveOffset) } : {}),
        ...(m.elbowOffset ? { elbowOffset: unscale(m.elbowOffset) } : {}),
        ...(m.curvePoints ? { curvePoints: m.curvePoints.map(unscale) } : {}),
      } as Element;
    }
    const b = m;
    const host = (b as { attachedTo?: unknown }).attachedTo;
    const tip = (b as { pointerTip?: unknown }).pointerTip;
    const chip = b.type === 'shape' ? b.shape : null;
    // A badge is the size of its text wherever it is (the settle refits it), so it comes back by its centre at its
    // own size; a step's number is half its disc, so it is read again at the disc's size in the main. Divided by the
    // scale as any box, opening a session on a resized instance shrank every badge and grew every step's number.
    if (chip === 'badge') {
      const c = back({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
      return {
        ...bare,
        x: c.x - b.width / 2,
        y: c.y - b.height / 2,
        ...(typeof host === 'string' && toMain.has(host) ? { attachedTo: toMain.get(host) } : {}),
      } as Element;
    }
    const width = b.width / sx;
    const height = b.height / sy;
    return {
      ...bare,
      x: (b.x - ix) / sx,
      y: (b.y - iy) / sy,
      width,
      height,
      ...(chip === 'step' ? { textSize: stepFontPx(Math.min(width, height)) } : {}),
      ...(isPointerTip(tip) ? { pointerTip: { x: tip.x / sx, y: tip.y / sy } } : {}),
      ...(typeof host === 'string' && toMain.has(host) ? { attachedTo: toMain.get(host) } : {}),
    } as Element;
  });
  return { ...main, elements: derived, updatedAt: now };
}

/** Done: the members removed and the instance shown again. With no members left the instance goes too (the person
 *  deleted everything in it). */
export function finishComponentEdit(elements: Element[], instanceId: string): Element[] {
  const hasMembers = elements.some((e) => e.componentMember?.instanceId === instanceId);
  const out: Element[] = [];
  for (const el of elements) {
    if (el.componentMember?.instanceId === instanceId) continue;
    if (el.id === instanceId && isInstance(el)) {
      if (!hasMembers) continue;
      const shown = { ...el } as ShapeElement;
      delete shown.componentEditBy;
      out.push(shown);
      continue;
    }
    out.push(el);
  }
  return lettingGo(out, elements);
}

/** The elements of a tab as a copy of it in the same design takes them: each open session folded away, so the copy
 *  shows the instance, as the main now draws it. Its members are the main being edited, not the tab's: copied along,
 *  they lay over the copied instance as loose elements. The same array with no session open. */
export function withSessionsFolded(elements: Element[]): Element[] {
  return activeComponentSessions(elements).reduce(
    (out, session) => finishComponentEdit(out, session.id),
    elements,
  );
}

/** The elements of a tab read from a file, each open session kept as it was drawn: its members plain elements, its
 *  hidden instance gone. The file does not carry the main, and the session's person may be nobody here, so left open
 *  the instance was hidden with nobody able to finish it. The same array with no session open. */
export function withSessionsAsDrawn(elements: Element[]): Element[] {
  const hidden = new Set(activeComponentSessions(elements).map((s) => s.id));
  if (hidden.size === 0 && !elements.some((e) => e.componentMember)) return elements;
  const out: Element[] = [];
  for (const el of elements) {
    if (hidden.has(el.id)) continue;
    if (!el.componentMember) {
      out.push(el);
      continue;
    }
    const plain = { ...el };
    delete plain.componentMember;
    out.push(plain);
  }
  return lettingGo(out, elements);
}

/** The main to save after a derive: only what the session changed since it last derived (`since`, the main it was
 *  started from at first), laid over the main as it is now. Saving the whole derived main put back the session's old
 *  copy of every element, so a peer's or an agent's change to an element the session never touched was reverted and
 *  an element they added was removed. Null when the session changed nothing. */
export function sessionChangeOnto(
  current: DesignComponent,
  since: DesignComponent,
  derived: DesignComponent,
  now: number,
): DesignComponent | null {
  const patch = diffComponent(since, derived);
  return patch ? applyComponentPatch(current, patch, now) : null;
}
