// A site's name before anyone names it. Its own leaf module, apart from the template catalogue in
// templates.ts: the editor reads it on every load, and importing it from there drew the whole catalogue and
// its builders into the editor's first load. The identifier keeps the fork's `design` (the code's word for the item).
export const UNTITLED_DESIGN_NAME = 'Untitled site';

// The names a site copied in from livedesign (a `.livedesign` file or an export) carries while still unnamed there:
// it still counts as untitled here, so the first label still names it.
const LEGACY_UNTITLED_NAMES: ReadonlySet<string> = new Set(['Untitled design', 'Untitled diagram']);

export function isUntitledDesignName(name: string): boolean {
  return name === UNTITLED_DESIGN_NAME || LEGACY_UNTITLED_NAMES.has(name);
}
