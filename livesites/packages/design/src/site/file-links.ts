// The one site link a file already has on a site (docs/specs/030-site/video-and-embeds.md "AI tools"): a file added
// again keeps it, so adding never piles public links up on the file.

/** What the index lists of a link, as far as this asks. */
type ListedLink = {
  code: string;
  level: string;
  tabId: string | null;
  siteId?: string;
  public?: boolean;
};

/** The codes the site's embeds of `itemId` hold with this tab choice (null: every tab), wherever they sit in it. */
export function heldFileCodes(site: unknown, itemId: string, tabId: string | null): string[] {
  const codes = new Set<string>();
  const walk = (v: unknown): void => {
    if (!v || typeof v !== 'object') return;
    const e = v as { kind?: unknown; itemId?: unknown; code?: unknown; tab?: { id?: unknown } };
    if (
      e.kind === 'file' &&
      e.itemId === itemId &&
      typeof e.code === 'string' &&
      e.code &&
      (e.tab?.id ?? null) === tabId
    )
      codes.add(e.code);
    Object.values(v).forEach(walk);
  };
  walk(site);
  return [...codes];
}

/** The first of `codes` that the file still lists as this site's own view link with this tab choice. */
export function standingSiteLink(
  links: readonly ListedLink[],
  codes: readonly string[],
  siteId: string,
  tabId: string | null,
): string | null {
  const standing = links.find(
    (l) =>
      codes.includes(l.code) &&
      l.siteId === siteId &&
      l.level === 'view' &&
      !l.public &&
      l.tabId === tabId,
  );
  return standing?.code ?? null;
}
