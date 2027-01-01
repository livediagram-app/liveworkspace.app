// The free addresses of livesites' own example sites (docs/specs/040-publishing/hosting.md "Example sites"): the three
// the landing page shows. Each is answered by the host from files shipped with its deploy, belongs to no account and
// is a reserved name, so nobody can claim, edit or unpublish it. Every list of them reads this one.

export const EXAMPLE_SITE_NAMES = ['harbourandhearth', 'northwind', 'okaforlowe'] as const;
export type ExampleSiteName = (typeof EXAMPLE_SITE_NAMES)[number];

/** An example site as the host's build packs it (@livesites/example-sites) and the host reads it. */
export type PackedSite = {
  /** The build's files by path, each with its type and its content's hash. */
  files: Record<string, { type: string; hash: string; body: string }>;
  /** Its pictures (SVG) by their content's SHA-256. */
  media: Record<string, string>;
  /** Its font files (WOFF2, base64) by their content's SHA-256. */
  fonts: Record<string, string>;
};
