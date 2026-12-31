// The contrast check of a whole site (docs/specs/030-site/site-model.md "Contrast check"): every pair of colours its
// sections' words and icons are drawn in (drawn-text.ts), in each palette visitors see, against WCAG 2.2 AA, with the
// palette's own pairs (contrast.ts) a new section would draw. `read_site`, `change_site` and Style all read
// `siteContrast` and fix with `fixSiteContrast`, so they never disagree. Pure.
import { setPropsAt } from './breakpoints';
import { contrastRatio, isDark, mix } from './colour';
import {
  checkPalette,
  fixPalette,
  nearestPassing,
  palettePasses,
  type ContrastPair,
} from './contrast';
import {
  SWAP,
  drawnPairs,
  type BandRules,
  type DrawnPair,
  type DrawnSize,
  type DrawnUse,
  type Paint,
} from './drawn-text';
import { updateNode } from './edit';
import { editTheme } from './theme-edit';
import { bandDarkVariables, darkPalette, paletteVariables, textStyleSpec } from './theme';
import { sectionRoot } from './tree';
import {
  BREAKPOINTS,
  PALETTE_ROLES,
  TEXT_STYLES,
  type Breakpoint,
  type ColourRef,
  type PaletteRole,
  type SectionKind,
  type Site,
  type SiteNode,
  type SiteSection,
  type SiteTheme,
  type ThemePalette,
} from './types';

/** The palettes a site is seen in. */
export type SiteScheme = 'light' | 'dark';

/** The palettes visitors see: the light one, the dark one too where it follows their system, or the dark one alone. */
export function drawnSchemes(theme: Pick<SiteTheme, 'darkMode'>): readonly SiteScheme[] {
  if (theme.darkMode === 'always') return ['dark'];
  return theme.darkMode === 'system' ? ['light', 'dark'] : ['light'];
}

/** Words (or an icon) that are hard to read, and where. */
export type ContrastPlace = {
  section: SiteSection;
  node: SiteNode;
  /** What it says; null for an icon, empty for the navigation. */
  words: string | null;
};

/** One pair of colours that fails, with every place that draws it. */
export type ContrastFail = {
  /** The same for the same pair as the theme changes. */
  key: string;
  scheme: SiteScheme;
  /** The palette's own pair, when it is one (so its label names it). */
  pair?: ContrastPair;
  ratio: number;
  min: number;
  /** Where it is drawn, the first on the site first; empty for a pair of the palette no section draws yet. */
  places: ContrastPlace[];
};

const LARGE_PX = 24;
const LARGE_BOLD_PX = 18.66;

/** The ratio words at `size` need: 3 for large text (24px, or 18.66px and bold) and for a mark, else 4.5. */
function minFor(theme: SiteTheme): (size: DrawnSize, bp: Breakpoint) => number {
  const large = new Set<string>();
  for (const id of TEXT_STYLES) {
    const s = textStyleSpec(theme, id);
    for (const bp of BREAKPOINTS)
      if (s[bp] >= LARGE_PX || (s[bp] >= LARGE_BOLD_PX && s.weight >= 700)) large.add(`${id}${bp}`);
  }
  return (size, bp) => (size === 'mark' || large.has(`${size}${bp}`) ? 3 : 4.5);
}

/** Which band rules a palette is drawn with (render-page.ts headerBandCss, bandDarkCss). */
const rulesFor = (theme: SiteTheme, scheme: SiteScheme): BandRules =>
  isDark(theme.palette.background) ? 'header' : scheme === 'dark' ? 'swap' : 'plain';

const paletteOf = (theme: SiteTheme, scheme: SiteScheme) =>
  scheme === 'dark' ? darkPalette(theme) : theme.palette;

/** The colour a paint comes to in a palette, each worked out once. */
function painter(palette: ThemePalette): (p: Paint) => string {
  const roots = new Map<string, string>();
  for (const [k, v] of Object.entries(paletteVariables(palette))) roots.set(k.slice(5), v);
  for (const [k, v] of Object.entries(bandDarkVariables(palette)))
    roots.set(`${SWAP}${k.slice(5)}`, v);
  const done = new Map<string, string>();
  const read = (p: Paint): string => {
    if ('hex' in p) return p.hex;
    if ('root' in p) return roots.get(p.root)!;
    let hex = done.get(p.key);
    if (!hex) done.set(p.key, (hex = mix(read(p.under), read(p.over), p.t)));
    return hex;
  };
  return read;
}

// A section's pairs, by its tree: a site's edits replace the trees they change, so a theme edit walks none again.
const walked = new WeakMap<SiteNode, Map<string, DrawnPair[]>>();
function pairsOf(root: SiteNode, kind: SectionKind, rules: BandRules): DrawnPair[] {
  let by = walked.get(root);
  if (!by) walked.set(root, (by = new Map<string, DrawnPair[]>()));
  const key = `${kind}|${rules}`;
  let pairs = by.get(key);
  if (!pairs) by.set(key, (pairs = drawnPairs({ root, kind }, rules)));
  return pairs;
}

/** The sections drawn, a component's tree once (its first use), in the site's order. */
function drawnSections(site: Site): { section: SiteSection; root: SiteNode }[] {
  const pages = new Set(site.pages.map((p) => p.id));
  const seen = new Set<SiteNode>();
  const out: { section: SiteSection; root: SiteNode }[] = [];
  for (const section of site.sections) {
    const root = sectionRoot(site, section);
    if (seen.has(root) || !(pages.has(section.pageId) || section.pageId.startsWith('@'))) continue;
    seen.add(root);
    out.push({ section, root });
  }
  return out;
}

const palettePairKey = (p: ContrastPair) => `$${p.fg}|$${p.bg}`;

/** Every pair of colours that fails, worst first. `schemes` is the palettes visitors see unless given (the dark one
 *  before it is turned on, say). */
export function siteContrast(
  site: Site,
  schemes: readonly SiteScheme[] = drawnSchemes(site.theme),
): ContrastFail[] {
  const min = minFor(site.theme);
  const sections = drawnSections(site);
  const fails = new Map<string, ContrastFail>();
  const placedIn = new Map<string, Set<SiteNode>>();
  for (const scheme of schemes) {
    const palette = paletteOf(site.theme, scheme);
    const own = new Map<string, ContrastPair>();
    for (const r of checkPalette(palette)) {
      const { ratio, pass, ...pair } = r;
      own.set(palettePairKey(pair), pair);
      if (pass) continue;
      const key = `${scheme}|${palettePairKey(pair)}`;
      fails.set(key, { key, scheme, pair, ratio, min: pair.min, places: [] });
    }
    const read = painter(palette);
    const ratios = new Map<string, number>();
    const rules = rulesFor(site.theme, scheme);
    for (const { section, root } of sections) {
      for (const p of pairsOf(root, section.kind, rules)) {
        const colours = `${p.fg.key}|${p.bg.key}`;
        let ratio = ratios.get(colours);
        if (ratio === undefined)
          ratios.set(colours, (ratio = contrastRatio(read(p.fg), read(p.bg))));
        const need = min(p.size, p.bp);
        if (ratio >= need) continue;
        const key = `${scheme}|${colours}`;
        let fail = fails.get(key);
        if (!fail) {
          const pair = own.get(colours);
          fail = { key, scheme, ...(pair ? { pair } : {}), ratio, min: need, places: [] };
          fails.set(key, fail);
        }
        if (need > fail.min) fail.min = need;
        let placed = placedIn.get(key);
        if (!placed) placedIn.set(key, (placed = new Set<SiteNode>()));
        for (const u of p.uses) {
          if (placed.has(u.node)) continue;
          placed.add(u.node);
          fail.places.push({ section, node: u.node, words: u.words });
        }
      }
    }
  }
  return [...fails.values()].sort((a, b) => a.ratio / a.min - b.ratio / b.min);
}

// --- Fixing -------------------------------------------------------------------------------------------------------

/** A theme's colours tested against every pair the site draws and the palette's own: which fail. */
function failingUnder(site: Site, theme: SiteTheme): Set<string> {
  return new Set(siteContrast({ ...site, theme }).map((f) => f.key));
}

/** The theme with one scheme's palette replaced. The dark one is written as the theme's own dark pair, unless the
 *  theme's palette is the dark one already. */
function withPalette(theme: SiteTheme, scheme: SiteScheme, palette: ThemePalette): SiteTheme {
  return scheme === 'light' || (!theme.dark && isDark(theme.palette.background))
    ? editTheme(theme, { palette })
    : editTheme(theme, { dark: palette });
}

/** The theme with `fail` fixed by moving one unlocked palette colour in lightness, its words' first, or null when that
 *  would break a pair that passes. */
function fixByPalette(site: Site, fail: ContrastFail, before: ReadonlySet<string>) {
  const { theme } = site;
  const locks = theme.locks ?? [];
  const palette = paletteOf(theme, fail.scheme);
  const [, fg, bg] = fail.key.split('|').map((k) => k.replace(/^\$/, ''));
  const role = (r: string | undefined) =>
    PALETTE_ROLES.find((x) => x === r && !locks.includes(x)) ?? null;
  // The ground moves only for a pair of the palette itself: never the whole site's page colour for one line.
  const sides = [
    [role(fg), bg],
    [fail.pair ? role(bg) : null, fg],
  ] as const;
  for (const [move, against] of sides) {
    const other = palette[against as PaletteRole];
    if (!move || !other) continue;
    const hex = nearestPassing(palette[move], other, fail.min);
    if (!hex) continue;
    const moved = { ...palette, [move]: hex };
    // As it is, else with the colours that go with it put right too (a lifted accent's button words turned dark).
    for (const tried of [moved, fixPalette(moved, [...locks, move])]) {
      const next = withPalette(theme, fail.scheme, tried);
      const after = failingUnder(site, next);
      if (!after.has(fail.key) && [...after].every((k) => before.has(k))) return next;
    }
  }
  return null;
}

/** The inks tried for words that fail, the one made for their ground first. */
const INKS: readonly ColourRef[] = [
  { token: 'text' },
  { token: 'background' },
  { token: 'accent-ink' },
  { token: 'accent' },
  { hex: '#ffffff' },
  { hex: '#000000' },
];
const INK_FOR: Readonly<Record<string, PaletteRole>> = {
  $background: 'text',
  $surface: 'text',
  $text: 'background',
  $muted: 'background',
  $accent: 'accent-ink',
  '$accent-ink': 'accent',
  [`$${SWAP}text`]: 'background',
};

/** What judging a theme's colours needs, worked out once for every word a fix looks at. */
type Judge = {
  min: ReturnType<typeof minFor>;
  seen: { read: (p: Paint) => string; rules: BandRules }[];
};
const judgeOf = (theme: SiteTheme): Judge => ({
  min: minFor(theme),
  seen: drawnSchemes(theme).map((scheme) => ({
    read: painter(paletteOf(theme, scheme)),
    rules: rulesFor(theme, scheme),
  })),
});

/** The node with its own colour changed, at each width it fails, to one that reads in every palette visitors see; the
 *  same node when none does, or when its colour is not its own (a form box's typed words). */
function recolour({ min, seen }: Judge, root: SiteNode, kind: SectionKind, node: SiteNode) {
  const at = seen.map(({ read, rules }) => ({
    read,
    uses: pairsOf(root, kind, rules).flatMap((pair) =>
      pair.uses.filter((use) => use.node === node && use.own).map((use) => ({ pair, use })),
    ),
  }));
  const reads = (fg: Paint, bg: Paint, need: number, read: (p: Paint) => string) =>
    contrastRatio(read(fg), read(bg)) >= need;
  type Drawn = { pair: DrawnPair; use: DrawnUse; read: (p: Paint) => string };
  const drawn = (bp: Breakpoint): Drawn[] =>
    at.flatMap(({ read, uses }) =>
      uses.filter((u) => u.use.bp === bp).map((u) => ({ ...u, read })),
    );
  const passes = (d: Drawn) => reads(d.pair.fg, d.pair.bg, min(d.pair.size, d.pair.bp), d.read);
  const fits = (d: Drawn, ink: ColourRef) => {
    const pair = d.use.inked(ink);
    return !!pair && reads(pair.fg, pair.bg, min(d.pair.size, d.pair.bp), d.read);
  };
  const failing = BREAKPOINTS.filter((bp) => !drawn(bp).every(passes));
  if (!failing.length) return node;
  const inksAt = (bp: Breakpoint) => {
    const first = INK_FOR[drawn(bp)[0]?.pair.bg.key ?? ''];
    const order = first
      ? [{ token: first }, ...INKS.filter((i) => !('token' in i) || i.token !== first)]
      : INKS;
    return order.filter((ink) => drawn(bp).every((d) => fits(d, ink)));
  };
  // One ink for every width where it can be, so a word is not recoloured on a phone alone for nothing.
  let next = node;
  const everywhere = inksAt(failing[0]!).find((ink) =>
    BREAKPOINTS.every((bp) => drawn(bp).every((d) => fits(d, ink))),
  );
  if (everywhere) {
    for (const bp of BREAKPOINTS) next = setPropsAt(next, bp, { color: everywhere });
    return next;
  }
  // Else each width that fails its own, and the widths that read left as they are: the colour they had is written
  // where a change above would reach them.
  const had = (bp: Breakpoint): ColourRef | undefined => {
    const o = node.overrides;
    if (bp === 'desktop') return node.props.color;
    const tablet = o?.tablet?.color ?? node.props.color;
    return bp === 'tablet' ? tablet : (o?.phone?.color ?? tablet);
  };
  for (const bp of BREAKPOINTS) {
    const color = failing.includes(bp) ? (inksAt(bp)[0] ?? had(bp)) : (had(bp) ?? inksAt(bp)[0]);
    if (color) next = setPropsAt(next, bp, { color });
  }
  return next;
}

export type ContrastFix = {
  site: Site;
  /** Failing pairs that now pass. */
  fixed: number;
  /** Those nothing here can fix, to be said plainly. */
  left: ContrastFail[];
};

/** The site with its failing pairs fixed (Fix All), or one of them (`only`, a `ContrastFail.key`). A palette colour is
 *  moved where that breaks no pair that passes; else the failing words take a colour of their own that reads. */
export function fixSiteContrast(site: Site, only?: string): ContrastFix {
  const start = siteContrast(site);
  const wanted = (f: ContrastFail) => only === undefined || f.key === only;
  let out = site;
  let fails = start;
  const settle = (next: Site) => {
    out = next;
    fails = siteContrast(out);
  };
  // A palette that fails its own pairs is put right as a whole first: one colour moved can depend on another.
  if (only === undefined && !palettePasses(site.theme.palette)) {
    const palette = fixPalette(site.theme.palette, site.theme.locks ?? []);
    const theme = editTheme(site.theme, { palette });
    const had = new Set(start.map((f) => f.key));
    if (palettePasses(palette) && [...failingUnder(site, theme)].every((k) => had.has(k)))
      settle({ ...site, theme });
  }
  for (const key of start.filter(wanted).map((f) => f.key)) {
    const fail = fails.find((f) => f.key === key);
    if (!fail) continue;
    const theme = fixByPalette(out, fail, new Set(fails.map((f) => f.key)));
    if (theme) {
      settle({ ...out, theme });
      continue;
    }
    let next = out;
    const judge = judgeOf(out.theme);
    for (const place of fail.places) {
      const section = place.section;
      const to = recolour(judge, sectionRoot(out, section), section.kind, place.node);
      if (to !== place.node) next = updateNode(next, section.id, place.node.id, () => to);
    }
    if (next !== out) settle(next);
  }
  const left = fails.filter(wanted);
  const before = start.filter(wanted).length;
  return { site: out, fixed: Math.max(0, before - left.length), left };
}
