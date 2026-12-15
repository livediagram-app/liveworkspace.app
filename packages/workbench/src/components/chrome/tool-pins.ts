// The tools a person pinned to the bottom-right bar (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Pinning a
// tool"; blueprint FM13): pure reading and writing of the `pinnedTools` preference. No storage and no React here: the
// editor (usePublishPinnedTools, pinned-tools-host.ts) hands the app's value in and writes the next one back through the app's own store.

/** One mode's pins: the tools pinned, in the order pinned, and the default tools unpinned. */
export type PinnedToolsScope = { on: readonly string[]; off: readonly string[] };
/** Every mode's pins, by mode (`all` in an app without modes). */
export type PinnedTools = Readonly<Record<string, PinnedToolsScope>>;

/** The preference key, the same in every app. */
export const PINNED_TOOLS_KEY = 'pinnedTools';
/** The one scope of an app without modes. */
export const PINNED_TOOLS_ALL = 'all';
/** The most ids one list keeps (the bar folds long before this). */
export const PINNED_TOOLS_MAX_IDS = 24;
/** The most modes kept. */
export const PINNED_TOOLS_MAX_SCOPES = 8;
/** The longest id or mode name kept. */
export const PINNED_TOOLS_MAX_ID = 64;

const NONE: PinnedTools = {};
const EMPTY: PinnedToolsScope = { on: [], off: [] };

function ids(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const id of raw) {
    if (typeof id !== 'string' || id.length === 0 || id.length > PINNED_TOOLS_MAX_ID) continue;
    if (out.includes(id)) continue;
    out.push(id);
    if (out.length === PINNED_TOOLS_MAX_IDS) break;
  }
  return out;
}

/** The stored value, checked: anything malformed reads as nothing pinned (the defaults show). */
export function readPinnedTools(raw: unknown): PinnedTools {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return NONE;
  const out: Record<string, PinnedToolsScope> = {};
  let scopes = 0;
  for (const [scope, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (scopes === PINNED_TOOLS_MAX_SCOPES) break;
    if (!scope || scope.length > PINNED_TOOLS_MAX_ID) continue;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const { on, off } = entry as { on?: unknown; off?: unknown };
    out[scope] = { on: ids(on), off: ids(off) };
    scopes += 1;
  }
  return out;
}

/** What shows in a mode: the default tools not unpinned and not pinned again, in their own order, then those pinned, in
 *  the order pinned. Ids only: the caller keeps those its Tools offers here. */
export function pinnedToolIds(
  scope: PinnedToolsScope | undefined,
  defaults: readonly string[],
): string[] {
  const { on, off } = scope ?? EMPTY;
  const kept = defaults.filter((id) => !off.includes(id) && !on.includes(id));
  return [...new Set([...kept, ...on])];
}

/** The pins with `id` pinned or unpinned in `scope`. Pinning puts it last (taking it off `off`); unpinning takes it out
 *  of `on`, and a default tool is put on `off` so the default stays overridden. */
export function setToolPinned(
  all: PinnedTools,
  scope: string,
  id: string,
  pinned: boolean,
  isDefault: boolean,
): PinnedTools {
  const was = all[scope] ?? EMPTY;
  const on = was.on.filter((x) => x !== id);
  const off = was.off.filter((x) => x !== id);
  const next: PinnedToolsScope = pinned
    ? { on: [...on, id].slice(-PINNED_TOOLS_MAX_IDS), off }
    : { on, off: isDefault ? [...off, id].slice(-PINNED_TOOLS_MAX_IDS) : off };
  const rest = Object.fromEntries(Object.entries(all).filter(([k]) => k !== scope));
  // The mode written last is kept, the oldest dropped first past the cap.
  const kept = Object.entries(rest).slice(-(PINNED_TOOLS_MAX_SCOPES - 1));
  return { ...Object.fromEntries(kept), [scope]: next };
}

/** A tool's name with the ellipsis that says it opens outside Tools dropped ("Search…" pins as "Search"). */
export const toolName = (label: string): string => label.replace(/…$/, '');
