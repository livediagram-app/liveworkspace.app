// The pictures a tab's data names, as the plan serves them (docs/specs/030-forms/forms.md "A tab-scoped Editor's
// pictures"): plan-room/image-grants.ts formServesImage serves a picture wherever a tab's stored JSON holds
// `"imageId":<id>` (a form's cover, a Picture block, an image element on any kind of tab), so the scoped writer's
// checks read every `imageId` key, at any depth, the same way. Pure: the api's saves and the room use it.
import { IMAGE_ID_MAX } from './plan-room/image-grants';

const asId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= IMAGE_ID_MAX;

/** Every `imageId` string `value` holds, at any depth (a tab, a form, a room op), each once. */
export function tabImageIds(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (Array.isArray(value)) {
    for (const v of value) tabImageIds(v, out);
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, v] of Object.entries(value)) {
      if (key === 'imageId' && asId(v)) out.add(v);
      else if (typeof v === 'object' && v !== null) tabImageIds(v, out);
    }
  }
  return out;
}

/**
 * `value` without the pictures in `drop`: an image element keeps its place with no picture (`imageId: null`, its
 * empty face), anything else (a form's cover, a Picture block) loses the key. The rest is kept as it is, unchanged
 * parts by reference.
 */
export function withoutTabImageIds<T>(value: T, drop: ReadonlySet<string>): T {
  if (drop.size === 0) return value;
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      let changed = false;
      const next = v.map((x) => {
        const y = walk(x);
        if (y !== x) changed = true;
        return y;
      });
      return changed ? next : v;
    }
    if (typeof v !== 'object' || v === null) return v;
    let out: Record<string, unknown> | null = null;
    for (const [key, x] of Object.entries(v)) {
      if (key === 'imageId' && typeof x === 'string' && drop.has(x)) {
        out ??= { ...(v as Record<string, unknown>) };
        if ((v as { type?: unknown }).type === 'image') out[key] = null;
        else delete out[key];
        continue;
      }
      const y = walk(x);
      if (y !== x) {
        out ??= { ...(v as Record<string, unknown>) };
        out[key] = y;
      }
    }
    return out ?? v;
  };
  return walk(value) as T;
}
