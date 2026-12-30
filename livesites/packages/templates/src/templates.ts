// The fork's template kinds (docs/specs/030-site/section-library.md "The fork's template kinds"): ids an old link, an
// agent, a rule or a kit may still carry. None builds anything of its own: each is an alias for the site template
// closest to it (site/kind-sites.ts).
export const TEMPLATE_KINDS = [
  'blank',
  'blank-wireframe-browser',
  'blank-wireframe-laptop',
  'blank-wireframe-tablet',
  'blank-wireframe-phone',
  'wireframe-website',
  'wireframe-launch-site',
  'wireframe-company-site',
  'wireframe-online-store',
  'wireframe-portfolio',
  'wireframe-event-site',
  'wireframe-blog',
] as const;
export type TemplateKind = (typeof TEMPLATE_KINDS)[number];

// Kinds retired for a better one, by their old id: whatever names one makes its replacement.
const RETIRED_TEMPLATE_KINDS: Readonly<Record<string, TemplateKind>> = {
  'browser-wireframe': 'wireframe-website',
  'blank-illustration': 'blank',
};

/** The kind an id names: itself, a retired kind's replacement, else null. For an id that arrives as a plain string
 *  from outside (a link, an agent, a seed). */
export function templateKindOf(value: unknown): TemplateKind | null {
  if (typeof value !== 'string') return null;
  const kind = TEMPLATE_KINDS.find((k) => k === value);
  if (kind) return kind;
  return Object.hasOwn(RETIRED_TEMPLATE_KINDS, value) ? RETIRED_TEMPLATE_KINDS[value]! : null;
}
