// Screen links inside a component (docs/specs/009-elements/components.md "Screen links"): an element made into a
// main keeps its link, and every instance of that main plays it. The prototype's hotspots, the Flow view and the
// instance's link marker read the links here, as the instance draws its members. Pure and linear: one pass over the
// tab, one lookup and one resolve per instance whose main carries a link.
import type { Element } from './index';
import { isScreenLink, type ScreenLink } from './page-link';
import { isInstance, type ComponentLookup, type DesignComponent } from './components';
import { resolveInstance } from './component-resolve';

// A main's elements with a screen link, memoised by the main's object: a main is replaced, never changed in place.
const linkedCache = new WeakMap<DesignComponent, readonly Element[]>();
function linkedMembers(main: DesignComponent): readonly Element[] {
  let got = linkedCache.get(main);
  if (!got) {
    got = main.elements.filter((el) => isScreenLink(el.link));
    linkedCache.set(main, got);
  }
  return got;
}

// The main an instance plays links from: none while its edit session is open, as its members are then on the tab
// themselves, links and all.
function playingMain(el: Element, lookup: ComponentLookup | undefined): DesignComponent | null {
  if (!lookup || !isInstance(el) || el.componentEditBy) return null;
  const main = lookup(el.componentId);
  return main && linkedMembers(main).length > 0 ? main : null;
}

/** The screen links an instance plays, its main's elements' in the main's order; none for anything else. */
export function instanceScreenLinks(el: Element, lookup?: ComponentLookup): ScreenLink[] {
  const main = playingMain(el, lookup);
  return main ? linkedMembers(main).map((m) => m.link as ScreenLink) : [];
}

/**
 * The tab's elements with, right after each instance whose main has linked elements, those elements as the instance
 * draws them (placed, turned and layered with it; ids `<instance>/<element>`), so each is a hotspot and a Flow view
 * arrow of its own, painted over the instance. `elements` itself when no instance plays a link.
 */
export function withInstanceScreenLinks(
  elements: Element[],
  lookup: ComponentLookup | undefined,
): Element[] {
  if (!lookup) return elements;
  let out: Element[] | null = null;
  elements.forEach((el, i) => {
    const main = playingMain(el, lookup);
    if (!main) {
      out?.push(el);
      return;
    }
    out ??= elements.slice(0, i);
    out.push(el);
    const linked = new Set(linkedMembers(main).map((m) => m.id));
    // Resolved with the instance's turn, as an export draws it, so each hotspot covers its member where it shows.
    for (const member of resolveInstance(el as Parameters<typeof resolveInstance>[0], main, {
      rotate: true,
    })) {
      const source = member.id.slice(el.id.length + 1);
      if (linked.has(source)) out.push(member);
    }
  });
  return out ?? elements;
}
