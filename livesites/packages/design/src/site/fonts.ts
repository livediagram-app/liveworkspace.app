// The faces a site's Theme pairs (docs/specs/030-site/theme-studio.md "Type"): a closed list, every family on Google
// Fonts under the SIL Open Font License 1.1, loaded from fonts.googleapis.com by the editor and by a published page,
// never bundled. Pure data, then the helpers that read it.

/** `condensed` faces are tall and narrow, `display` rounded ones and those with a character of their own. */
export type SiteFontCategory = 'serif' | 'sans' | 'condensed' | 'display' | 'mono';

export type SiteFont = {
  /** Stable id stored in the theme: the family in kebab case. */
  readonly id: string;
  readonly label: string;
  readonly category: SiteFontCategory;
  /** The weights it is loaded in (and a theme's weight snaps to). */
  readonly weights: readonly number[];
  /** CSS font-family: the family, then a system face of the same character. */
  readonly stack: string;
  /** The family's name in the Google Fonts CSS API. */
  readonly family: string;
  /** A text face: drawn for paragraphs at 16px and up it stays easy to read, so it may be a theme's body face. A face
   *  without it (display, condensed, hairline-contrast or monospaced) is for headings only. */
  readonly text: boolean;
  /** No longer offered (theme-studio.md "Fonts no longer offered"): a site already set in it keeps it and is drawn in
   *  it, and nothing hands it out. */
  readonly retired?: true;
  /** The nearest face on offer to a retired one, named when it is asked for. */
  readonly instead?: string;
};

const SERIF = 'ui-serif, Georgia, serif';
const SANS = 'ui-sans-serif, system-ui, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

function font(
  id: string,
  label: string,
  category: SiteFontCategory,
  weights: number[],
  text = false,
): SiteFont {
  const fallback = category === 'serif' ? SERIF : category === 'mono' ? MONO : SANS;
  return { id, label, category, weights, stack: `'${label}', ${fallback}`, family: label, text };
}

const TEXT = true;

const retired = (f: SiteFont, instead: string): SiteFont => ({ ...f, retired: true, instead });

export const SITE_FONTS: readonly SiteFont[] = [
  font('fraunces', 'Fraunces', 'serif', [400, 500, 600, 700]),
  font('playfair-display', 'Playfair Display', 'serif', [400, 600, 700, 800]),
  font('dm-serif-display', 'DM Serif Display', 'serif', [400]),
  font('instrument-serif', 'Instrument Serif', 'serif', [400]),
  font('cormorant-garamond', 'Cormorant Garamond', 'serif', [400, 500, 600, 700]),
  font('newsreader', 'Newsreader', 'serif', [400, 500, 600, 700], TEXT),
  font('eb-garamond', 'EB Garamond', 'serif', [400, 500, 600, 700]),
  font('source-serif-4', 'Source Serif 4', 'serif', [400, 600, 700], TEXT),
  font('lora', 'Lora', 'serif', [400, 500, 600, 700], TEXT),
  font('libre-caslon-text', 'Libre Caslon Text', 'serif', [400, 700], TEXT),
  font('bitter', 'Bitter', 'serif', [400, 500, 600, 700], TEXT),
  font('marcellus', 'Marcellus', 'serif', [400]),
  font('inter', 'Inter', 'sans', [400, 500, 600, 700, 800], TEXT),
  font('dm-sans', 'DM Sans', 'sans', [400, 500, 700], TEXT),
  font('manrope', 'Manrope', 'sans', [400, 500, 600, 700, 800], TEXT),
  font('space-grotesk', 'Space Grotesk', 'sans', [400, 500, 700]),
  font('archivo', 'Archivo', 'sans', [400, 500, 700, 800, 900], TEXT),
  font('ibm-plex-sans', 'IBM Plex Sans', 'sans', [400, 500, 600, 700], TEXT),
  font('work-sans', 'Work Sans', 'sans', [400, 500, 600, 700], TEXT),
  font('outfit', 'Outfit', 'sans', [400, 500, 600, 700], TEXT),
  font('plus-jakarta-sans', 'Plus Jakarta Sans', 'sans', [400, 500, 600, 700, 800], TEXT),
  font('red-hat-display', 'Red Hat Display', 'sans', [500, 700, 800]),
  font('figtree', 'Figtree', 'sans', [400, 500, 600, 700], TEXT),
  font('instrument-sans', 'Instrument Sans', 'sans', [400, 500, 600, 700], TEXT),
  font('anton', 'Anton', 'condensed', [400]),
  font('barlow-condensed', 'Barlow Condensed', 'condensed', [500, 600, 700]),
  font('nunito', 'Nunito', 'display', [400, 600, 700, 800], TEXT),
  font('bricolage-grotesque', 'Bricolage Grotesque', 'display', [400, 500, 700, 800]),
  font('ibm-plex-mono', 'IBM Plex Mono', 'mono', [400, 500, 600]),
  font('jetbrains-mono', 'JetBrains Mono', 'mono', [400, 500, 700]),
  retired(font('syne', 'Syne', 'display', [400, 600, 700, 800]), 'red-hat-display'),
  retired(font('unbounded', 'Unbounded', 'display', [400, 600, 700, 800]), 'nunito'),
  retired(font('bebas-neue', 'Bebas Neue', 'condensed', [400]), 'barlow-condensed'),
  retired(font('space-mono', 'Space Mono', 'mono', [400, 700]), 'jetbrains-mono'),
];

const BY_ID = new Map(SITE_FONTS.map((f) => [f.id, f]));
export const DEFAULT_SITE_FONT = 'inter';

/** The faces on offer for headings: every one but the retired. */
export const HEADING_FONTS: readonly SiteFont[] = SITE_FONTS.filter((f) => !f.retired);

export function siteFont(id: string | undefined): SiteFont {
  return (id && BY_ID.get(id)) || BY_ID.get(DEFAULT_SITE_FONT)!;
}

export function isSiteFont(id: unknown): id is string {
  return typeof id === 'string' && BY_ID.has(id);
}

/** The faces a theme's body may use: the text faces, each readable for paragraphs (theme-studio.md "Readable type"). */
export const BODY_FONTS: readonly SiteFont[] = HEADING_FONTS.filter((f) => f.text);

export function isBodyFont(id: unknown): id is string {
  return typeof id === 'string' && !!BY_ID.get(id)?.text;
}

/** The face a body set in `id` is drawn in: `id` when it is a text face, else the text face of the same character
 *  (a serif for a serif, Inter for the rest), so a display, condensed or monospaced face never sets paragraphs. */
export function bodyFontId(id: string | undefined): string {
  if (isBodyFont(id)) return id;
  return siteFont(id).category === 'serif' ? 'source-serif-4' : DEFAULT_SITE_FONT;
}

/** The loaded weight nearest `weight`. */
export function snapWeight(fontId: string, weight: number): number {
  const ws = siteFont(fontId).weights;
  let best = ws[0]!;
  for (const w of ws) if (Math.abs(w - weight) < Math.abs(best - weight)) best = w;
  return best;
}

/** The Google Fonts stylesheet address for these faces, each in all its weights, or in the ones `weights` names for it
 *  (snapped to the face's own). Empty for none. */
export function googleFontsHref(
  ids: Iterable<string>,
  weights?: Readonly<Record<string, readonly number[]>>,
): string {
  const families = [...new Set(ids)]
    .map((id) => BY_ID.get(id))
    .filter((f): f is SiteFont => !!f)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((f) => {
      const name = f.family.replace(/ /g, '+');
      const asked = weights?.[f.id]?.map((w) => snapWeight(f.id, w));
      const used = asked ? [...new Set(asked)].sort((a, b) => a - b) : f.weights;
      return used.length === 1 && used[0] === 400
        ? `family=${name}`
        : `family=${name}:wght@${used.join(';')}`;
    });
  return families.length
    ? `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`
    : '';
}
