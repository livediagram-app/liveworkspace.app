// The shared components (docs/specs/009-elements/components.md), bound to a design's elements, and what making and
// placing one asks.
import { cutText } from '@liveworkspace/model-core/text-cut';
import { COMPONENT_NAME_MAX, isInstance } from '@liveworkspace/design-model/components';
import type * as model from '@liveworkspace/design-model/components';
import type { Element } from './element-union';
import type { ShapeElement } from './element-types';

export * from '@liveworkspace/design-model/components';

export type DesignComponent = model.CanvasComponent<Element>;
export type ComponentLibrary = model.ComponentLibrary<Element>;
export type ComponentLookup = model.ComponentLookup<Element>;
export type InstanceElement = model.InstanceElement<ShapeElement>;

/** How long the editor waits after a main's last change before saving it. */
export const COMPONENT_SAVE_DEBOUNCE_MS = 400;

/** What a copy of `ids` takes when some are an open edit session's (docs/specs/009-elements/components.md "Editing the
 *  main"): an instance copied with its members leaves them behind, since its copy draws the main they stand for.
 *  Copied too, they joined the session as new elements of the main, and every instance drew the component twice.
 *  Members copied without their instance are taken. The same set when nothing is left behind. */
export function withoutHeldMembers(
  elements: readonly Element[],
  ids: ReadonlySet<string>,
): ReadonlySet<string> {
  let sessions: Set<string> | null = null;
  for (const el of elements)
    if (isInstance(el) && el.componentEditBy && ids.has(el.id)) (sessions ??= new Set()).add(el.id);
  if (!sessions) return ids;
  const out = new Set(ids);
  for (const el of elements)
    if (el.componentMember && sessions.has(el.componentMember.instanceId)) out.delete(el.id);
  return out;
}

/** A name as stored: whitespace collapsed, trimmed, at most COMPONENT_NAME_MAX characters. */
export function clampComponentName(name: string): string {
  return cutText(name.replace(/\s+/g, ' ').trim(), COMPONENT_NAME_MAX).trim();
}

/** The name Make Component gives: `Component <n>`, n one more than the library's size, unique in it. */
export function nextComponentName(library: Iterable<DesignComponent>): string {
  const names = new Set<string>();
  let count = 0;
  for (const c of library) {
    names.add(c.name);
    count += 1;
  }
  let n = count + 1;
  while (names.has(`Component ${n}`)) n += 1;
  return `Component ${n}`;
}

/** The mains the palette's band offers: not archived, newest first. */
export function placeableComponents(library: Iterable<DesignComponent>): DesignComponent[] {
  return [...library].filter((c) => !c.archived).sort((a, b) => b.updatedAt - a.updatedAt);
}
