// An SVG's own style sheet and style attributes, read by a tokenizer and written onto its elements, so nothing after
// this reads a style sheet and none is ever drawn from. Selectors by type, class and id, alone or nested; a rule this
// does not read (a media query, an imported sheet, a font, a pseudo-class) is left out, as a picture has no use for it.
import { SVG_MAX_SELECTORS, SVG_MAX_STYLED } from './limits';
import { SvgRefusal } from './refusal';
import type { SvgElement } from './xml';

export type Declaration = { name: string; value: string; important: boolean };
type Compound = { tag: string | null; id: string | null; classes: string[] };
type Step = Compound & { child: boolean };
// A selector longer than this names nothing a logo has.
const STEPS_MAX = 8;
type Rule = { steps: Step[]; weight: number; declarations: Declaration[] };

// Comments out, each found once.
function withoutComments(css: string): string {
  let out = '';
  let from = 0;
  for (let at = css.indexOf('/*'); at >= 0; at = css.indexOf('/*', from)) {
    out += `${css.slice(from, at)} `;
    const end = css.indexOf('*/', at + 2);
    if (end < 0) return out;
    from = end + 2;
  }
  return out + css.slice(from);
}

// Where the first of `stops` is from `at`, past any string or brackets; the end when there is none.
function until(css: string, at: number, stops: string): number {
  let depth = 0;
  for (let i = at; i < css.length; i++) {
    const c = css[i]!;
    if (c === '\\') i++;
    else if (c === '"' || c === "'") {
      const end = css.indexOf(c, i + 1);
      if (end < 0) return css.length;
      i = end;
    } else if (depth === 0 && stops.includes(c)) return i;
    else if (c === '(') depth++;
    else if (c === ')' && depth > 0) depth--;
  }
  return css.length;
}

/** The declarations of a style attribute or a rule's body. */
export function declarationsOf(css: string): Declaration[] {
  const out: Declaration[] = [];
  const text = withoutComments(css);
  for (let at = 0; at < text.length;) {
    const end = until(text, at, ';');
    const part = text.slice(at, end);
    at = end + 1;
    const colon = part.indexOf(':');
    if (colon < 0) continue;
    const name = part.slice(0, colon).trim().toLowerCase();
    let value = part.slice(colon + 1).trim();
    const bang = value.lastIndexOf('!');
    const important =
      bang >= 0 &&
      value
        .slice(bang + 1)
        .trim()
        .toLowerCase() === 'important';
    if (important) value = value.slice(0, bang).trim();
    if (name && value) out.push({ name, value, important });
  }
  return out;
}

const isWord = (c: string | undefined) => c !== undefined && /[\w\-\u0080-\uffff]/.test(c);

// One selector's steps, outermost first; null for one this does not read.
function stepsOf(selector: string): Step[] | null {
  const steps: Step[] = [];
  let child = false;
  for (let i = 0; i < selector.length;) {
    const c = selector[i]!;
    if (c === ' ' || c === '\n' || c === '\t' || c === '\r' || c === '\f') {
      i++;
      continue;
    }
    if (c === '>') {
      if (steps.length === 0 || child) return null;
      child = true;
      i++;
      continue;
    }
    const step: Step = { tag: null, id: null, classes: [], child };
    const from = i;
    const word = () => {
      const start = i;
      while (isWord(selector[i])) i++;
      return selector.slice(start, i);
    };
    if (selector[i] === '*') i++;
    else if (isWord(selector[i])) step.tag = word();
    while (selector[i] === '.' || selector[i] === '#') {
      const kind = selector[i++];
      const name = word();
      if (!name) return null;
      if (kind === '.') step.classes.push(name);
      else if (step.id !== null && step.id !== name) return null;
      else step.id = name;
    }
    if (i === from) return null;
    steps.push(step);
    child = false;
    if (steps.length > STEPS_MAX || step.classes.length > STEPS_MAX) return null;
  }
  return steps.length > 0 && !child ? steps : null;
}

const weightOf = (steps: readonly Step[]) =>
  steps.reduce(
    (sum, s) => sum + (s.id === null ? 0 : 10_000) + s.classes.length * 100 + (s.tag ? 1 : 0),
    0,
  );

/** A style sheet's rules, at-rules left out whole. */
export function rulesOf(sheet: string): Rule[] {
  const css = withoutComments(sheet).replaceAll('<!--', ' ').replaceAll('-->', ' ');
  const rules: Rule[] = [];
  let selectors = 0;
  for (let at = 0; at < css.length;) {
    const open = until(css, at, '{;');
    const head = css.slice(at, open).trim();
    if (css[open] !== '{') {
      // An @import, or a stray word: over at its `;`.
      at = open + 1;
      continue;
    }
    if (head.startsWith('@')) {
      // An @media, @font-face or @keyframes: past its matching brace.
      let depth = 1;
      let i = open + 1;
      while (i < css.length && depth > 0) {
        i = until(css, i, '{}');
        if (css[i] === '{') depth++;
        else depth--;
        i++;
      }
      at = i;
      continue;
    }
    const close = until(css, open + 1, '}');
    const declarations = declarationsOf(css.slice(open + 1, close));
    at = close + 1;
    for (const selector of head.split(',')) {
      if (++selectors > SVG_MAX_SELECTORS)
        throw new SvgRefusal(
          'svg_too_complex',
          `That SVG is too complex to draw: its style sheet has more than ${SVG_MAX_SELECTORS} selectors.`,
          'simplify it, or send a PNG of it',
        );
      const steps = stepsOf(selector);
      if (steps) rules.push({ steps, weight: weightOf(steps), declarations });
    }
  }
  return rules;
}

type Seen = { name: string; id: string | null; classes: ReadonlySet<string> };

const fits = (step: Compound, el: Seen) =>
  (step.tag === null || step.tag === el.name) &&
  (step.id === null || step.id === el.id) &&
  step.classes.every((c) => el.classes.has(c));

// Whether the last of `chain` (an element and what holds it, outermost first) is what the steps name. Every place a step
// could sit is carried on, in one pass over the chain a step, so nothing is tried twice.
function matches(steps: readonly Step[], chain: readonly Seen[]): boolean {
  if (!fits(steps[steps.length - 1]!, chain[chain.length - 1]!)) return false;
  let places = [chain.length - 1];
  for (let s = steps.length - 1; s > 0 && places.length > 0; s--) {
    const above = steps[s - 1]!;
    const tried = steps[s]!.child
      ? places.map((p) => p - 1).filter((p) => p >= 0)
      : Array.from({ length: Math.max(...places) }, (_, p) => p);
    places = tried.filter((p) => fits(above, chain[p]!));
  }
  return places.length > 0;
}

/** Writes the rules onto the elements they name, `set` told each one's declarations in the order they win: the sheet's
 *  by weight and place, then the style attribute's, then the important ones the same way. */
export function applyStyles(
  root: SvgElement,
  rules: readonly Rule[],
  set: (el: SvgElement, declarations: readonly Declaration[]) => void,
): void {
  // By what the last step asks for, so an element is tried against its own rules, not every one.
  const byKey = new Map<string, { rule: Rule; order: number }[]>();
  rules.forEach((rule, order) => {
    const last = rule.steps[rule.steps.length - 1]!;
    const key =
      last.id !== null
        ? `#${last.id}`
        : last.classes.length > 0
          ? `.${last.classes[0]!}`
          : (last.tag ?? '*');
    const held = byKey.get(key);
    if (held) held.push({ rule, order });
    else byKey.set(key, [{ rule, order }]);
  });
  let styled = 0;
  const visit = (el: SvgElement, above: readonly Seen[]) => {
    const seen: Seen = {
      name: el.name ?? '',
      id: el.attrs.get('id') ?? null,
      classes: new Set((el.attrs.get('class') ?? '').split(/\s+/).filter(Boolean)),
    };
    const chain = [...above, seen];
    const keys = [
      '*',
      seen.name,
      ...(seen.id === null ? [] : [`#${seen.id}`]),
      ...Array.from(seen.classes, (c) => `.${c}`),
    ];
    const tried = keys.flatMap((key) => byKey.get(key) ?? []);
    const won = tried
      .filter(({ rule }) => matches(rule.steps, chain))
      .sort((a, b) => a.rule.weight - b.rule.weight || a.order - b.order)
      .flatMap(({ rule }) => rule.declarations);
    const inline = el.attrs.get('style');
    const all = inline ? [...won, ...declarationsOf(inline)] : won;
    styled += all.length + keys.length + tried.length;
    if (styled > SVG_MAX_STYLED)
      throw new SvgRefusal(
        'svg_too_complex',
        'That SVG is too complex to draw: its style sheet sets too much on too many elements.',
        'simplify it, or send a PNG of it',
      );
    if (all.length > 0)
      set(el, [...all.filter((d) => !d.important), ...all.filter((d) => d.important)]);
    for (const child of el.children) if (typeof child !== 'string') visit(child, chain);
  };
  visit(root, []);
}
