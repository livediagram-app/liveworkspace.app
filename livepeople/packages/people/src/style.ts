// A person's Style (livepeople/docs/specs/006-person/records.md "Style"): a colour and a backdrop, and nothing else.

export const STYLE_COLOURS = [
  'gold',
  'forest',
  'ocean',
  'ember',
  'graphite',
  'sky',
  'navy',
  'copper',
] as const;
export const STYLE_BACKDROPS = ['dots', 'grid', 'lines', 'plain'] as const;

export type PersonStyle = {
  colour: (typeof STYLE_COLOURS)[number];
  backdrop: (typeof STYLE_BACKDROPS)[number];
};

export const DEFAULT_STYLE: PersonStyle = { colour: 'gold', backdrop: 'dots' };

/** The style in `value`, or null where either half isn't one offered. */
export function readStyle(value: unknown): PersonStyle | null {
  if (typeof value !== 'object' || value === null) return null;
  const { colour, backdrop } = value as Record<string, unknown>;
  const c = STYLE_COLOURS.find((name) => name === colour);
  const b = STYLE_BACKDROPS.find((name) => name === backdrop);
  return c && b ? { colour: c, backdrop: b } : null;
}
