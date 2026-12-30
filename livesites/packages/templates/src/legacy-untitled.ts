// A site's name before anyone names it. Its own leaf module: the editor reads it on every load.
export const UNTITLED_SITE_NAME = 'Untitled site';

// The names a site copied in from livedesign (a `.livedesign` file or an export) carries while still unnamed there:
// it still counts as untitled here, so the first label still names it.
const LEGACY_UNTITLED_NAMES: ReadonlySet<string> = new Set(['Untitled design', 'Untitled diagram']);

export function isUntitledSiteName(name: string): boolean {
  return name === UNTITLED_SITE_NAME || LEGACY_UNTITLED_NAMES.has(name);
}
