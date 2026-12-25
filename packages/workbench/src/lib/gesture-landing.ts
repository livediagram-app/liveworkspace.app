// A gesture's release over a board that moved on (each editor's docs/specs/008-canvas/drag-preview.md "On release the
// preview becomes the document in one change"). A gesture works on the board as it found it, so what it made of an
// element is that old element with its new place. Written whole, it took away whatever a collaborator did to the same
// element while the drag lasted (a comment, a new label), and the next save stored the loss for everyone.
//
// So each changed element lands field by field: what the gesture changed is taken from it, the rest from the element
// as it is now. Pure, and run once, on release; an element nobody else touched lands as it was made.

type Fields = Record<string, unknown>;

/** `made` (what the gesture made of `found`) laid over `now`, the same element as it is on release. */
export function landOnElement<E extends object>(made: E, found: E | undefined, now: E): E {
  if (!found || now === found) return made;
  const [m, f] = [made as Fields, found as Fields];
  const out: Fields = { ...(now as Fields) };
  for (const k of new Set([...Object.keys(f), ...Object.keys(m)])) {
    if (m[k] === f[k] && k in m === k in f) continue;
    if (k in m) out[k] = m[k];
    else delete out[k];
  }
  return out as E;
}

/** A gesture's overlay ready to land on `now`, `found` being the board the gesture was laid over. */
export function landOverlay<
  E extends { readonly id: string },
  O extends { readonly changed: ReadonlyMap<string, E> },
>(overlay: O, found: readonly E[], now: readonly E[]): O {
  if (found === now || overlay.changed.size === 0) return overlay;
  const was = new Map<string, E>();
  for (const el of found) if (overlay.changed.has(el.id)) was.set(el.id, el);
  const changed = new Map(overlay.changed);
  for (const el of now) {
    const made = overlay.changed.get(el.id);
    if (made) changed.set(el.id, landOnElement(made, was.get(el.id), el));
  }
  return { ...overlay, changed };
}
