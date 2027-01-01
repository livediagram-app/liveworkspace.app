// A connected source's exact identity (docs/specs/050-connected-content/connected-content.md "What a rule may
// publish"): everything its link says about what is shown (the item or folder, the part, the fields, how it shows and
// how many), read as the site's own parser reads it, so a link stored one way and read another is one source. Its name
// and a form's button words say nothing about what is shown, and are left out.
import { isConnectedKind, parseSource, type SectionSource } from '@livesites/design/site';

// `featured` is what a deck's read adds to its link from its Show, which is in the key.
const WORDS: ReadonlySet<string> = new Set(['name', 'submit', 'featured']);

const sorted = (v: unknown): unknown =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(
        Object.entries(v)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([k, x]) => [k, sorted(x)]),
      )
    : v;

export const sourceKey = (source: SectionSource): string =>
  JSON.stringify(sorted(Object.fromEntries(Object.entries(source).filter(([k]) => !WORDS.has(k)))));

/** The sources a site connects, by key, from a site as stored or as sent: nothing in it is trusted. */
export function sourceKeysOf(site: unknown): Set<string> {
  const keys = new Set<string>();
  const sections = (site as { sections?: unknown } | null | undefined)?.sections;
  if (!Array.isArray(sections)) return keys;
  for (const s of sections as ({ kind?: unknown; source?: unknown } | null)[]) {
    if (!s?.source || typeof s.kind !== 'string' || !isConnectedKind(s.kind)) continue;
    const source = parseSource(s.kind, s.source);
    if (source) keys.add(sourceKey(source));
  }
  return keys;
}
