// Re-pointing references after elements or tabs get fresh ids, for every product's model. This is the reference half
// of every "same elements, fresh ids" path (import re-mint, AI merge, a duplicated tab or file): each of those used to
// re-list the reference kinds itself, and each one that forgot a kind left the copy wired to the original. The walk
// is the same in every product; which fields hold an element id is the product's, so each binds its own list
// (its duplicate.ts). Reads nothing of a product's element union.

// An arrow end: pinned to an element, hung off another arrow, or free (anything else is left alone).
type End = { kind: string; elementId?: string; arrowId?: string };

function remapEnd<T extends End>(end: T, idMap: ReadonlyMap<string, string>): T {
  if (end.kind === 'pinned' && end.elementId !== undefined) {
    const mapped = idMap.get(end.elementId);
    return mapped ? { ...end, elementId: mapped } : end;
  }
  if (end.kind === 'on-arrow' && end.arrowId !== undefined) {
    const mapped = idMap.get(end.arrowId);
    return mapped ? { ...end, arrowId: mapped } : end;
  }
  return end;
}

// Re-point element-to-element references after a caller has renamed some element ids (old to new in `idMap`): an
// arrow's ends pinned to an element or hung off another arrow (docs/specs/008-canvas/arrow-to-arrow.md), and on any
// other element each of `refFields` that names an element (a mind node's parent, a portal's partner, an attached
// badge's host, ...). A reference whose target isn't in the map is left alone. Element links are deliberately NOT
// touched: a link names its tab as well as its element, and that is still the source tab.
export function remapElementRefs<E extends { type: string }>(
  elements: E[],
  idMap: ReadonlyMap<string, string>,
  refFields: readonly string[],
): E[] {
  if (idMap.size === 0) return elements;
  return elements.map((el) => {
    if (el.type === 'arrow') {
      const arrow = el as E & { from: End; to: End };
      const from = remapEnd(arrow.from, idMap);
      const to = remapEnd(arrow.to, idMap);
      return from === arrow.from && to === arrow.to ? el : { ...el, from, to };
    }
    let moved: Record<string, string> | null = null;
    for (const field of refFields) {
      const id = (el as Record<string, unknown>)[field];
      const mapped = typeof id === 'string' ? idMap.get(id) : undefined;
      if (mapped) (moved ??= {})[field] = mapped;
    }
    return moved ? { ...el, ...moved } : el;
  });
}

// A link as the walks below read it: every product's link union has these on the kinds that name a tab.
type LinkLike = { kind: string; tabId?: string; elementId?: string; pageId?: string };
type Linked = { link?: LinkLike; cellStyles?: readonly (readonly unknown[] | null)[] };

// An element with every link it holds put through `change`: its own, and each of a table's cells' (`cellStyles`,
// docs/specs/008-canvas/canvas-and-palette.md "Per-cell links"). The same element when no link changed. A cell's link
// was once left out of both walks below, so a copied file's tables opened the ORIGINAL's tabs.
function withLinks<E extends object>(el: E, change: (link: LinkLike) => LinkLike): E {
  const { link, cellStyles } = el as Linked;
  const nextLink = link ? change(link) : link;
  let nextCells: unknown[] | null = null;
  if (Array.isArray(cellStyles)) {
    cellStyles.forEach((row, r) => {
      if (!Array.isArray(row)) return;
      let nextRow: unknown[] | null = null;
      row.forEach((cell: { link?: LinkLike } | null, c) => {
        const next = cell?.link ? change(cell.link) : undefined;
        if (!next || next === cell!.link) return;
        nextRow ??= [...(row as unknown[])];
        nextRow[c] = { ...cell, link: next };
      });
      if (!nextRow) return;
      nextCells ??= [...(cellStyles as unknown[])];
      nextCells[r] = nextRow;
    });
  }
  if (nextLink === link && !nextCells) return el;
  return {
    ...el,
    ...(nextLink !== link ? { link: nextLink } : {}),
    ...(nextCells ? { cellStyles: nextCells } : {}),
  };
}

// An element link (an element's own, or a table cell's) pointing AT a copied element follows the copy. `tabId` is the
// tab the copies land on, when that may not be the one they came from (a paste): the link then names it, since the
// copy it now points at is there. Without it the tab is left as it is, which is right for a copy within its tab.
export function remapElementLinks<E extends object>(
  el: E,
  idMap: ReadonlyMap<string, string>,
  tabId?: string,
): E {
  return withLinks(el, (link) => {
    const mapped =
      link.kind === 'element' && link.elementId !== undefined
        ? idMap.get(link.elementId)
        : undefined;
    if (mapped === undefined) return link;
    return { ...link, elementId: mapped, ...(tabId !== undefined ? { tabId } : {}) };
  });
}

// A screen link (an element's own, or a table cell's) to the page it was copied from goes to that page's copy
// (livedesign/docs/specs/007-editor/wireframe-pages.md "Screen links"). A link to any other page is left alone.
export function remapPageLinks<E extends object>(el: E, fromPageId: string, toPageId: string): E {
  return withLinks(el, (link) =>
    link.kind === 'page' && link.pageId === fromPageId ? { ...link, pageId: toPageId } : link,
  );
}

// Re-point tab and element links after a whole file is copied with fresh tab ids (old to new in `tabIdMap`), so the
// copy's internal navigation lands on its own tabs instead of the source's. A Tab Window's tab (`windowTabId`,
// docs/specs/009-elements/tab-window.md) is re-pointed the same way, so the copy's windows show the copy's tabs rather
// than "This tab isn't available", and so is each table cell's link. Links to another file or a url leave the file, so
// they survive unchanged. Shared by the editor's Explorer duplicate and the api's copy route, which drifted apart when
// each owned a copy of this walk: the api's copies kept pointing at the source.
export function remapTabLinks<E extends object>(
  elements: E[],
  tabIdMap: ReadonlyMap<string, string>,
): E[] {
  return elements.map((el) => {
    const next = withLinks(el, (link) => {
      const tabId =
        (link.kind === 'tab' || link.kind === 'element') && link.tabId !== undefined
          ? tabIdMap.get(link.tabId)
          : undefined;
      return tabId ? { ...link, tabId } : link;
    });
    const { windowTabId } = el as { windowTabId?: string };
    const shown = windowTabId ? tabIdMap.get(windowTabId) : undefined;
    return shown ? { ...next, windowTabId: shown } : next;
  });
}
