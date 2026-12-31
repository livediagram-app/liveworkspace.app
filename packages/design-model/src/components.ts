// Components (docs/specs/009-elements/components.md): a piece of a design made once and used on many screens. A main
// (`CanvasComponent`) lives in the design's component library, never on a tab; an instance is ONE element
// (`shape: 'instance'`) that draws its main inside its box, with overrides as fields on it. This module holds the
// vocabulary: types, limits, the instance test, what may go in a main, names and the refs a tab holds. Pure.
//
// Why this is not a group again (the spec's "Why this is not a group again"): nothing on a tab lists the elements of
// a component, so no select, drag, delete, lock, layer or clipboard path branches on one.
import { remapTabLinks } from '@liveworkspace/model-core/id-remap';
import type { Element } from './element-union';
import type { ShapeElement } from './element-types';

/** The instance's shape kind. */
export const INSTANCE_SHAPE = 'instance' as const;
/** Elements one main may hold. */
export const MAX_COMPONENT_ELEMENTS = 200;
/** Mains one design's library may hold (archived ones included). */
export const MAX_COMPONENTS = 200;
/** A main's JSON, at most. */
export const MAX_COMPONENT_BYTES = 256 * 1024;
/** Overrides one instance may carry. */
export const MAX_COMPONENT_OVERRIDES = 200;
/** A main's name, at most (the tab name cap). */
export const COMPONENT_NAME_MAX = 60;
/** A main's id, at most. */
export const COMPONENT_ID_MAX = 64;
/** The separator between an instance's id and its main's element id in a resolved element's id. Never minted. */
export const INSTANCE_ID_SEPARATOR = '/';

/** What an instance changes about one element of its main, without detaching. */
export type ComponentOverride = {
  label?: string;
  fillColor?: string;
  strokeColor?: string;
  textColor?: string;
  iconId?: string;
};

/** The override fields, in the order the Overrides section lists them. */
export const COMPONENT_OVERRIDE_FIELDS = [
  'label',
  'fillColor',
  'strokeColor',
  'textColor',
  'iconId',
] as const satisfies readonly (keyof ComponentOverride)[];

/** An element of an open edit session: the instance it is editing and the main element it stands for. */
export type ComponentMember = { instanceId: string; elementId: string };

/** A main: a name, a frame (its own box, top-left at 0, 0) and the elements it is made of, in the frame's space. */
export type CanvasComponent<E = Element> = {
  id: string;
  name: string;
  width: number;
  height: number;
  elements: E[];
  updatedAt: number;
  // Taken out of the palette's band; instances already placed keep drawing it.
  archived?: boolean;
};

/** The design's mains by id. */
export type ComponentLibrary<E = Element> = ReadonlyMap<string, CanvasComponent<E>>;

/** Finds a main by id, or undefined when the library has none (or has not loaded). */
export type ComponentLookup<E = Element> = (componentId: string) => CanvasComponent<E> | undefined;

export type InstanceElement<S = ShapeElement> = S & {
  shape: typeof INSTANCE_SHAPE;
  componentId: string;
};

/** Whether an element is an instance (with a main to draw). */
export function isInstance<E extends Element>(
  el: E | undefined | null,
): el is InstanceElement<Extract<E, { type: 'shape' }>> {
  return (
    !!el && el.type === 'shape' && el.shape === INSTANCE_SHAPE && typeof el.componentId === 'string'
  );
}

/** Whether an element may go into a main: everything but images, videos and embeds, link cards, tab windows and
 *  instances (an instance in a selection is detached first). Their content lives outside the tab. */
export function mayGoInComponent(el: Element): boolean {
  if (el.type === 'image' || el.type === 'video' || el.type === 'link-card') return false;
  if (el.type === 'shape' && (el.shape === 'tab-window' || el.shape === INSTANCE_SHAPE))
    return false;
  return true;
}

/** The mains a tab's instances use, each once, in first-use order. */
export function componentRefIds(elements: readonly Element[]): string[] {
  const seen = new Set<string>();
  for (const el of elements) if (isInstance(el)) seen.add(el.componentId);
  return [...seen];
}

/** The mains a stored tab body (`tabs.data` JSON) uses; [] for a body that does not parse. */
export function componentRefIdsFromData(data: string): string[] {
  // Most bodies hold no instance: skip the parse for them.
  if (!data.includes('"componentId"')) return [];
  try {
    const parsed = JSON.parse(data) as { elements?: unknown };
    return Array.isArray(parsed.elements) ? componentRefIds(parsed.elements as Element[]) : [];
  } catch {
    return [];
  }
}

/** A lookup over a library map (or nothing). */
export function libraryLookup<E = Element>(
  library: ComponentLibrary<E> | undefined | null,
): ComponentLookup<E> {
  return (id) => library?.get(id);
}

/** The library as a map, from a list (later entries win). */
export function libraryOf<E = Element>(
  components: readonly CanvasComponent<E>[],
): Map<string, CanvasComponent<E>> {
  return new Map(components.map((c) => [c.id, c] as const));
}

/** The library's mains in a copy of a whole item, the tab and element links on their elements re-pointed as the
 *  tabs' are: Detach and an edit session give each back to its element, so left alone they opened the ORIGINAL's
 *  tabs. */
export function remapComponentTabLinks<E extends Element>(
  components: readonly CanvasComponent<E>[],
  tabIdMap: ReadonlyMap<string, string>,
): CanvasComponent<E>[] {
  return components.map((main) => ({
    ...main,
    elements: remapTabLinks(main.elements, tabIdMap),
  }));
}
