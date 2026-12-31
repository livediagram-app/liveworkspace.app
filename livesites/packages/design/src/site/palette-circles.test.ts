// The palette's custom properties as a browser reads them, element by element (docs/specs/030-site/site-model.md
// "The words follow the overlay", "Rendering"): no two on one element refer to each other, and on every overlay a
// main button keeps its fill and the words read. A whole page is rendered and its rules matched to its elements, since
// one element takes rules from two places: its own, and the overlaid box it sits in.
import { describe, expect, it } from 'vitest';
import {
  PALETTE_ROLES,
  THEME_PRESETS,
  contrastRatio,
  darkPalette,
  isDark,
  paletteVariables,
  mix,
  renderSitePage,
  type ColourRef,
  type NodeProps,
  type SectionKind,
  type Site,
  type SiteBackground,
  type SiteNode,
  type SiteTheme,
} from './index';

// --- A page's elements and the rules that reach them --------------------------------------------------------------

type El = { tag: string; classes: string[]; style: string; parent: El | null };
type Rule = { selector: string; decls: [string, string][]; query: string };

const VOID = new Set(['img', 'input', 'source', 'hr', 'br', 'meta', 'link']);
function elementsOf(html: string): El[] {
  const out: El[] = [];
  const open: El[] = [];
  for (const [, close, tag, attrs, self] of html.matchAll(
    /<(\/?)([a-z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>/gi,
  )) {
    if (close) {
      open.pop();
      continue;
    }
    const attr = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(attrs!)?.[1] ?? '';
    const el = {
      tag: tag!.toLowerCase(),
      classes: attr('class').split(' ').filter(Boolean),
      style: attr('style'),
      parent: open.at(-1) ?? null,
    };
    out.push(el);
    if (!self && !VOID.has(el.tag)) open.push(el);
  }
  expect(open).toEqual([]);
  return out;
}

/** Splits at `sep` outside brackets and quotes. */
function split(s: string, sep: string): string[] {
  const out = [''];
  let depth = 0;
  let quote = '';
  for (const c of s) {
    if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    if (c === sep && !depth && !quote) out.push('');
    else out[out.length - 1] += c;
  }
  return out;
}
const declsOf = (s: string): [string, string][] =>
  split(s, ';').flatMap((d) => {
    const at = d.indexOf(':');
    return at < 0 ? [] : [[d.slice(0, at).trim(), d.slice(at + 1).trim()] as [string, string]];
  });

/** Every rule that sets one of the site's custom properties, a colour or a background, in order. */
function rulesOf(css: string, query = ''): Rule[] {
  const out: Rule[] = [];
  let from = 0;
  while (from < css.length) {
    const brace = css.indexOf('{', from);
    if (brace < 0) break;
    let depth = 1;
    let end = brace + 1;
    for (; depth; end++) depth += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
    const head = css.slice(from, brace).trim();
    const body = css.slice(brace + 1, end - 1);
    if (/^@(layer|container|media|supports)/.test(head))
      out.push(...rulesOf(body, head.startsWith('@layer') ? query : head));
    else if (!head.startsWith('@')) {
      const decls = declsOf(body).filter(([k]) => /^(--ls-|color$|background$)/.test(k));
      if (decls.length)
        for (const selector of split(head, ','))
          out.push({ selector: selector.trim(), decls, query });
    }
    from = end;
  }
  return out;
}

/** Whether a compound selector fits an element by its tag and classes; a state (`:hover`) is taken as on. */
function fits(compound: string, el: El): boolean {
  for (const [, name, inner] of compound.matchAll(/:(is|where|not)\(((?:[^()]|\([^()]*\))*)\)/g)) {
    const any = split(inner!, ',').some((s) => fits(s, el));
    if (any === (name === 'not')) return false;
  }
  const bare = compound.replace(/:[\w-]+\((?:[^()]|\([^()]*\))*\)/g, '');
  const tag = /^[a-z][\w-]*/i.exec(bare)?.[0];
  if (tag && tag !== el.tag) return false;
  return [...bare.matchAll(/\.([\w-]+)/g)].every(([, c]) => el.classes.includes(c!));
}
/** Whether a selector reaches an element, its ancestors with it. A pseudo-element is its own; the page around the root
 *  (`html`) is always there, and so is an editor frame's dark class. */
function reaches(selector: string, el: El): boolean {
  if (selector.includes('::')) return false;
  const steps = split(selector.replace(/\s*>\s*/g, ' > ').replace(/^html |\.ls-dark/g, ''), ' ');
  const from = (i: number, at: El | null): boolean => {
    if (!at || !fits(steps[i]!, at)) return false;
    if (i === 0) return true;
    if (steps[i - 1] === '>') return from(i - 2, at.parent);
    for (let up = at.parent; up; up = up.parent) if (from(i - 1, up)) return true;
    return false;
  };
  return from(steps.length - 1, el);
}

/** Finds the rules that reach an element, in order. A node's rules are looked up by its class (`.n-<id>`), its own or
 *  its parent's, so a page of thousands of nodes is matched in one pass. */
function matcher(rules: readonly Rule[]): (el: El) => Rule[] {
  const byNode = new Map<string, number[]>([['', []]]);
  rules.forEach((r, i) => {
    const key = /\.(n-[\w-]+)/.exec(r.selector)?.[1] ?? '';
    const at = byNode.get(key);
    if (at) at.push(i);
    else byNode.set(key, [i]);
  });
  const nodeOf = (el: El | null) => el?.classes.find((c) => c.startsWith('n-'));
  return (el) =>
    ['', nodeOf(el), nodeOf(el.parent)]
      .flatMap((k) => (k === undefined ? [] : (byNode.get(k) ?? [])))
      .sort((a, b) => a - b)
      .map((i) => rules[i]!)
      .filter((r) => reaches(r.selector, el));
}

const refsOf = (value: string) => [...value.matchAll(/var\((--ls-[\w-]+)/g)].map((m) => m[1]!);

/** The first circle among an element's custom properties, as `--a > --b > --a`, or null. Every declaration that can
 *  reach the element counts, at any width and in light or dark, whichever would win. */
function circleIn(decls: readonly [string, string][]): string | null {
  const refs = new Map<string, Set<string>>();
  for (const [k, v] of decls) {
    if (!k.startsWith('--ls-')) continue;
    const to = refs.get(k) ?? new Set<string>();
    for (const r of refsOf(v)) to.add(r);
    refs.set(k, to);
  }
  const done = new Set<string>();
  const visit = (name: string, path: string[]): string | null => {
    const at = path.indexOf(name);
    if (at >= 0) return [...path.slice(at), name].join(' > ');
    if (done.has(name)) return null;
    for (const to of refs.get(name) ?? []) {
      const found = visit(to, [...path, name]);
      if (found) return found;
    }
    done.add(name);
    return null;
  };
  for (const name of refs.keys()) {
    const found = visit(name, []);
    if (found) return found;
  }
  return null;
}

/** Every circle on a page, each with the element it is on. */
function circlesOn(site: Site, editor: boolean): string[] {
  const { html, css } = renderSitePage(site, 'home', { editor });
  const rules = rulesOf(css).filter((r) => r.decls.some(([k]) => k.startsWith('--ls-')));
  const rulesFor = matcher(rules);
  const out: string[] = [];
  for (const el of elementsOf(html)) {
    const decls = [...declsOf(el.style), ...rulesFor(el).flatMap((r) => r.decls)];
    const circle = circleIn(decls);
    if (circle) out.push(`.${el.classes.join('.')}: ${circle}`);
  }
  return out;
}

// --- Sites to draw ------------------------------------------------------------------------------------------------

let ids = 0;
const node = (type: SiteNode['type'], props: NodeProps = {}, children?: SiteNode[]): SiteNode => ({
  id: `x${ids++}`,
  type,
  props,
  ...(children ? { children } : {}),
});
const content = () => [
  node('text', { text: 'Bread at dawn', textStyle: 'h1' }),
  node('text', { text: 'New', textStyle: 'small', color: { token: 'accent' } }),
  node('text', { text: 'Quiet', color: { token: 'muted' } }),
  node('button', { text: 'Order' }),
  node('link', { text: 'More' }),
  node('icon', { icon: 'quote' }),
];
const siteOf = (
  sections: { root: SiteNode; kind?: SectionKind; pageId?: string }[],
  theme: SiteTheme,
): Site => ({
  v: 1,
  settings: { name: 'Harbour' },
  theme,
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: sections.map(({ root, kind = 'hero', pageId = 'home' }, i) => ({
    id: `s${i}`,
    pageId,
    kind,
    root,
  })),
});

const LIGHT_TINT = '#f5f1ea';
const DARK_TINT = '#101418';
const OVERLAYS: readonly (ColourRef | undefined)[] = [
  undefined,
  ...PALETTE_ROLES.map((token) => ({ token })),
  { hex: LIGHT_TINT },
  { hex: DARK_TINT },
];
const nameOf = (o: ColourRef | undefined) => (!o ? 'none' : 'token' in o ? o.token : o.hex);
const over = (bgOverlay: ColourRef | undefined, bgOverlayOpacity?: number): NodeProps => ({
  bgMedia: 'picture',
  bgArt: 'peaks',
  ...(bgOverlay ? { bgOverlay } : {}),
  ...(bgOverlayOpacity === undefined ? {} : { bgOverlayOpacity }),
});
const GROUNDS: readonly (SiteBackground | undefined)[] = [
  undefined,
  ...PALETTE_ROLES.map((token) => ({ token })),
  { kind: 'gradient', from: { token: 'text' }, to: { token: 'accent' } },
  { kind: 'pattern', pattern: 'dots', ground: { token: 'text' } },
  { kind: 'design', design: 'aurora' },
];

/** For one overlay: on a section and on a group, over each ground, with every ground on a card inside it; and with every
 *  other overlay on a group inside it, itself holding a card, and one inside another with nothing between. */
function sectionsFor(overlay: ColourRef | undefined): SiteNode[] {
  const cards = () => GROUNDS.map((background) => node('stack', { background }, content()));
  const nested = () =>
    OVERLAYS.flatMap((o) => [
      node('stack', over(o), [...content(), ...cards().slice(0, 4)]),
      node('stack', { ...over(o), background: { token: 'text' } }, [
        node('stack', over(overlay), content()),
      ]),
    ]);
  return GROUNDS.flatMap((background) => [
    node('section', { ...over(overlay), background }, [
      ...content(),
      ...cards(),
      ...(background ? [] : nested()),
    ]),
    node('section', { background }, [
      node('stack', { ...over(overlay), background }, [
        ...content(),
        ...cards(),
        ...(background ? [] : nested()),
      ]),
    ]),
  ]);
}

describe('no two palette properties on one element refer to each other', () => {
  it('names a circle, a longer one and one through a fallback', () => {
    expect(circleIn([['--ls-a', 'var(--ls-b)']])).toBeNull();
    expect(
      circleIn([
        ['--ls-a', 'var(--ls-b)'],
        ['--ls-b', 'var(--ls-a)'],
      ]),
    ).toBe('--ls-a > --ls-b > --ls-a');
    expect(
      circleIn([
        ['--ls-t', 'var(--ls-a)'],
        ['--ls-a', 'color-mix(in srgb,var(--ls-b) 82%,transparent)'],
        ['--ls-b', 'var(--ls-z,var(--ls-a))'],
      ]),
    ).toBe('--ls-a > --ls-b > --ls-a');
  });

  it('matches a rule to the elements it reaches', () => {
    const [host, bg, inner] = elementsOf(
      '<section class="n-r"><div class="ls-bg"></div><div class="ls-in"></div></section>',
    ) as [El, El, El];
    const sel = '.n-r>:where(:not(.ls-bg))';
    expect([host, bg, inner].map((el) => reaches(sel, el))).toEqual([false, false, true]);
    expect(reaches('.n-r :is(.ls-sec,.ls-in)', inner)).toBe(true);
    expect(reaches('.ls-field .ls-in', inner)).toBe(false);
    expect(reaches('.n-r .ls-in::before', inner)).toBe(false);
    expect(reaches('.n-r :where(input,select)', inner)).toBe(false);
  });

  // One light preset and one dark one: a preset changes a page's rules only by which band rules it draws.
  const light = THEME_PRESETS.find((p) => !isDark(p.theme.palette.background))!;
  const dark = THEME_PRESETS.find((p) => isDark(p.theme.palette.background))!;
  for (const overlay of OVERLAYS)
    it(`holds on a ${nameOf(overlay)} overlay, over every ground, nested in every other`, () => {
      const root = sectionsFor(overlay);
      for (const { theme } of [light, dark]) {
        const site = siteOf(
          root.map((r) => ({ root: r })),
          { ...theme, darkMode: 'system' },
        );
        expect(circlesOn(site, false)).toEqual([]);
      }
    });

  it('holds in every preset, in the header, the footer and a section, in light and dark', () => {
    for (const { id, theme } of THEME_PRESETS)
      for (const darkMode of ['off', 'system', 'always'] as const) {
        const box = (overlay: ColourRef | undefined, background?: SiteBackground) =>
          node('section', { ...over(overlay), background }, [
            ...content(),
            node('nav'),
            node('stack', { background: { token: 'surface' } }, content()),
          ]);
        const site = siteOf(
          [
            {
              root: box({ token: 'accent' }, { token: 'text' }),
              kind: 'header',
              pageId: '@header',
            },
            ...OVERLAYS.map((o) => ({ root: box(o) })),
            {
              root: box({ token: 'accent' }, { token: 'text' }),
              kind: 'footer',
              pageId: '@footer',
            },
          ],
          { ...theme, darkMode },
        );
        for (const editor of [false, true])
          expect(circlesOn(site, editor), `${id} ${darkMode}`).toEqual([]);
      }
  });
});

// --- The colours it comes to --------------------------------------------------------------------------------------

type Vars = Record<string, string | null>;
/** A value with its variables read; null where one is unset. */
function read(value: string, get: (name: string) => string | null): string | null {
  const ref = /^var\((--ls-[\w-]+)(?:,(.*))?\)$/.exec(value);
  if (ref) return get(ref[1]!) ?? (ref[2] ? read(ref[2], get) : null);
  const veil = /^color-mix\(in srgb,(.*) ([\d.]+)%,transparent\)$/.exec(value);
  if (veil) {
    const c = read(veil[1]!, get);
    return c && `${c} ${veil[2]}`;
  }
  if (/^#[0-9a-f]{3}$/i.test(value)) return value.replace(/[0-9a-f]/gi, '$&$&');
  return value === 'initial' ? null : value;
}

/** What each element with one of `classes` is drawn in at Desktop: its fill, and its colour. */
function paintedOn(site: Site) {
  const { html, css } = renderSitePage(site, 'home');
  const rulesFor = matcher(
    rulesOf(css).filter((r) => !r.query && !/:(hover|focus|active)/.test(r.selector)),
  );
  type Painted = { vars: Vars; color: string | null; fill: string | null };
  const done = new Map<El, Painted>();
  const page: Painted = { vars: {}, color: null, fill: null };
  for (const el of elementsOf(html)) {
    const parent = el.parent ? done.get(el.parent)! : page;
    const own = new Map(declsOf(el.style));
    for (const r of rulesFor(el)) for (const [k, v] of r.decls) own.set(k, v);
    const vars = Object.create(parent.vars) as Vars;
    const reading: string[] = [];
    const settled = new Set<string>();
    // As a browser: every property in a circle is unset.
    const circle = new Set<string>();
    const get = (name: string): string | null => {
      if (settled.has(name) || !own.has(name)) return vars[name] ?? null;
      if (reading.includes(name)) {
        for (const n of reading.slice(reading.indexOf(name))) circle.add(n);
        return null;
      }
      reading.push(name);
      const value = own.get(name)!;
      const got = value === 'inherit' ? (parent.vars[name] ?? null) : read(value, get);
      reading.pop();
      settled.add(name);
      return (vars[name] = circle.has(name) ? null : got);
    };
    for (const k of own.keys()) if (k.startsWith('--')) get(k);
    const colour = own.get('color');
    done.set(el, {
      vars,
      color: (colour && colour !== 'inherit' && read(colour, get)) || parent.color,
      fill: own.has('background') ? read(own.get('background')!, get) : null,
    });
  }
  return (id: string) => [...done].find(([el]) => el.classes.includes(`n-${id}`))![1];
}

/** A light custom colour just light enough for white to lose, one just dark enough for it to win, and a pastel on
 *  which a palette's muted words fall short. */
const MID_TINTS = ['#777777', '#757575', '#d9c6d6'];
const TINTS = [...OVERLAYS, ...MID_TINTS.map((hex) => ({ hex }))];

/** A colour as drawn on `tint`: a see-through one laid over it. */
const on = (colour: string, tint: string) => {
  const [hex, share] = colour.split(' ');
  return share ? mix(tint, hex!, Number(share) / 100) : hex!;
};

describe('on every overlay, in every preset, light and dark, at no strength, half and the most', () => {
  for (const preset of THEME_PRESETS)
    for (const mode of ['light', 'dark'] as const)
      it(`${preset.id}, ${mode}`, () => {
        const theme: SiteTheme = { ...preset.theme, darkMode: 'off' };
        if (mode === 'dark') theme.palette = darkPalette(preset.theme);
        for (const overlay of TINTS)
          for (const strength of [0, 50, 90]) {
            const kids = content();
            const group = content();
            const site = siteOf(
              [
                { root: node('section', over(overlay, strength), kids) },
                { root: node('section', {}, [node('stack', over(overlay, strength), group)]) },
              ],
              theme,
            );
            const at = paintedOn(site);
            for (const [heading, eyebrow, quiet, button, link] of [kids, group]) {
              const say = `${nameOf(overlay)} at ${strength}`;
              const b = at(button!.id);
              expect(b.fill, `${say}: the button's fill`).toMatch(/^#[0-9a-f]{6}$/i);
              expect(contrastRatio(b.color!, b.fill!), `${say}: its label`).toBeGreaterThanOrEqual(
                4.5,
              );
              if (!overlay || strength === 0) continue;
              const tint = 'token' in overlay ? theme.palette[overlay.token] : overlay.hex;
              const words = at(heading!.id).color!;
              const wordsRatio = contrastRatio(words, tint);
              const quietRatio = contrastRatio(on(at(quiet!.id).color!, tint), tint);
              expect(wordsRatio, `${say}: the words`).toBeGreaterThanOrEqual(4.5);
              expect(quietRatio, `${say}: the quieter words`).toBeGreaterThanOrEqual(4.5);
              if ('hex' in overlay) {
                // Accent words too, save a light palette's own accent on a pastel, drawn as the palette has it.
                const p = theme.palette;
                if (overlay.hex !== '#d9c6d6' || isDark(p.background))
                  expect(
                    contrastRatio(at(link!.id).color!, tint),
                    `${say}: accent words`,
                  ).toBeGreaterThanOrEqual(4.5);
                // A light palette's own colours, exactly, on a pale tint.
                if (overlay.hex === LIGHT_TINT && !isDark(p.background))
                  expect([words, at(quiet!.id).color, b.fill, b.color, at(link!.id).color]).toEqual(
                    [p.text, p.muted, p.accent, p['accent-ink'], p.accent],
                  );
              } else if (overlay.token === 'accent') {
                // An Accent overlay: words, accent words and the button's fill are the accent's own ink.
                const ink = theme.palette['accent-ink'];
                expect([words, at(eyebrow!.id).color, b.fill, b.color]).toEqual([
                  ink,
                  ink,
                  ink,
                  tint,
                ]);
              }
            }
          }
      });

  it('draws the dark ink of a dark palette, near black where the palette has none', () => {
    const inkOf = (background: string, text: string) =>
      paletteVariables({ ...THEME_PRESETS[0]!.theme.palette, background, text })[
        '--ls-tint-light-text'
      ];
    expect(inkOf('#101014', '#eeeeee')).toBe('#101014');
    expect(inkOf('#333344', '#eeeeee')).toBe('#111111');
    expect(inkOf('#eeeeee', '#222222')).toBe('#222222');
  });
});
