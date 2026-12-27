'use client';

// A look or a layout shown on the tab while the pointer rests on a tile (the style tiles, Tidy Up's tiles), and taken
// off again: present-only, never an undo step, never saved. What a colleague changes meanwhile stays: taking a preview
// off undoes only what the preview drew, field by field, never the tab as it stood when the hover began.

import { useRef, type MutableRefObject } from 'react';

type PreviewElement = { id: string };
type PreviewTab<E> = { id: string; elements: E[] };

const same = (a: unknown, b: unknown) =>
  a === b ||
  (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));

/** `el` with every field that still reads as `from` has it read as `to` has it. A field someone changed since keeps
 *  their value. */
function carriedOver<E extends PreviewElement>(el: E, from: E, to: E): E {
  if (el === from) return to;
  const now = el as Record<string, unknown>;
  const was = from as Record<string, unknown>;
  const next = to as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(now), ...Object.keys(next)])) {
    const source = same(now[key], was[key]) ? next : now;
    if (key in source) out[key] = source[key];
  }
  return out as E;
}

/** The elements with each one `from` names carried over to its counterpart in `to`; one that is new since is left, and
 *  one gone since stays gone. `to` itself when nothing else changed. */
export function withPreviewSwapped<E extends PreviewElement>(
  now: readonly E[],
  from: readonly E[],
  to: E[],
): E[] {
  const fromById = new Map(from.map((el) => [el.id, el] as const));
  const toById = new Map(to.map((el) => [el.id, el] as const));
  const out = now.map((el) => {
    const a = fromById.get(el.id);
    const b = toById.get(el.id);
    return a && b ? carriedOver(el, a, b) : el;
  });
  return out.length === to.length && out.every((el, i) => el === to[i]) ? to : out;
}

export function useTabPreview<E extends PreviewElement, T extends PreviewTab<E>>(deps: {
  // The live tabs mirror. Written beside each tick: it otherwise follows React state a render late, and a sweep
  // across tiles leaves one and enters the next faster than that, so the next preview would start from the last.
  tabsRef: MutableRefObject<T[]>;
  // Present-only mutator (no history).
  tickTabs: (mapTabs: (tabs: T[]) => T[]) => void;
  // On while a preview is on screen, so autosave leaves it alone.
  previewingRef: MutableRefObject<boolean>;
}) {
  const { tabsRef, tickTabs, previewingRef } = deps;
  const shownRef = useRef<{ tabId: string; was: E[]; drawn: E[] } | null>(null);

  const elementsOf = (tabId: string): E[] =>
    tabsRef.current.find((t) => t.id === tabId)?.elements ?? [];

  // Mapped over the tab as it is when the write lands, not as this hook last saw it.
  const write = (tabId: string, map: (elements: E[]) => E[]) => {
    const mapTabs = (tabs: T[]) =>
      tabs.map((t) => (t.id === tabId ? { ...t, elements: map(t.elements) } : t));
    tabsRef.current = mapTabs(tabsRef.current);
    tickTabs(mapTabs);
  };

  /** Takes the preview off. Nothing to do when none is shown. */
  const end = () => {
    const shown = shownRef.current;
    if (!shown) return;
    shownRef.current = null;
    // What is left is saved, or a colleague's and saved by them, so autosave may run again.
    previewingRef.current = false;
    write(shown.tabId, (els) => withPreviewSwapped(els, shown.drawn, shown.was));
  };

  /** The tab's elements with no preview on them. */
  const originals = (tabId: string): E[] => {
    const shown = shownRef.current;
    const now = elementsOf(tabId);
    return shown?.tabId === tabId ? withPreviewSwapped(now, shown.drawn, shown.was) : now;
  };

  /** Shows `draw` of the tab's own elements, in place of any preview already shown. */
  const show = (tabId: string, draw: (elements: E[]) => E[]) => {
    if (shownRef.current && shownRef.current.tabId !== tabId) end();
    const before = shownRef.current;
    const was = originals(tabId);
    const drawn = draw(was);
    shownRef.current = { tabId, was, drawn };
    previewingRef.current = true;
    write(tabId, (els) =>
      withPreviewSwapped(
        before ? withPreviewSwapped(els, before.drawn, before.was) : els,
        was,
        drawn,
      ),
    );
  };

  return { show, end, originals };
}
