// Selectors for the picture (docs/specs/030-site/site-picture.md "How it draws"): what the site's own stylesheets write,
// read once and matched right to left. A pseudo-class of a moment (hover, focus, target) or one not known never
// matches, so its rule draws nothing.
import { splitTop } from './css-parse';
import { elementsOf, isEl, type PictureEl } from './html-tree';

type Simple = (el: PictureEl) => boolean;
type Compound = {
  tests: Simple[];
  /** How it joins the compound to its left. */
  join: ' ' | '>' | '+' | '~' | '';
};
export type Pseudo = 'before' | 'after' | 'details-content' | null;
export type Selector = {
  compounds: Compound[];
  specificity: number;
  pseudo: Pseudo;
  /** A class, tag or `*` its last compound needs, to look rules up by. */
  key: string;
};

const isPart = (name: string): name is Exclude<Pseudo, null> =>
  name === 'before' || name === 'after' || name === 'details-content';
const NAME = /[\w-]/;
const SPEC = { id: 10_000, cls: 100, tag: 1 };
const nameAt = (s: string, i: number): string => {
  let end = i;
  while (end < s.length && NAME.test(s[end]!)) end++;
  return s.slice(i, end);
};
/** The bracket's insides from its opening at `i`. */
const inside = (s: string, i: number): string => {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === '(' || s[k] === '[') depth++;
    else if ((s[k] === ')' || s[k] === ']') && --depth === 0) return s.slice(i + 1, k);
  }
  return s.slice(i + 1);
};

const siblings = (el: PictureEl) => (el.parent ? elementsOf(el.parent) : [el]);

function nthTest(arg: string, ofType: boolean): Simple {
  const a = arg.replace(/\s+/g, '').replace('odd', '2n+1').replace('even', '2n');
  const m = /^(?:([+-]?\d*)n)?([+-]?\d+)?$/.exec(a);
  if (!m) return () => false;
  const step = m[1] === undefined ? 0 : m[1] === '' || m[1] === '+' ? 1 : Number(`${m[1]}`) || -1;
  const start = Number(m[2] ?? 0);
  return (el) => {
    const n = ofType
      ? siblings(el)
          .filter((x) => x.tag === el.tag)
          .indexOf(el) + 1
      : el.index + 1;
    return step === 0 ? n === start : (n - start) / step >= 0 && (n - start) % step === 0;
  };
}

function attrTest(body: string): Simple {
  const eq = body.indexOf('=');
  if (eq < 0) return (el) => el.attrs.has(body.trim());
  const op = '^$*~'.includes(body[eq - 1]!) ? body[eq - 1]! : '';
  const name = body.slice(0, op ? eq - 1 : eq).trim();
  const want = body
    .slice(eq + 1)
    .trim()
    .replace(/^["']|["']$/g, '');
  return (el) => {
    const v = el.attrs.get(name);
    if (v === undefined) return false;
    if (op === '^') return v.startsWith(want);
    if (op === '$') return v.endsWith(want);
    if (op === '*') return v.includes(want);
    if (op === '~') return v.split(/\s+/).includes(want);
    return v === want;
  };
}

/** `:has(...)`: a relative selector tried on the element's children (`>`), its next siblings (`+`) or all under it. */
function hasTest(arg: string): Simple {
  const parts = splitTop(arg, ',').map((p) => {
    const one = p.trim();
    const join = one[0] === '>' || one[0] === '+' || one[0] === '~' ? one[0] : ' ';
    return { join, sel: parseSelector(join === ' ' ? one : one.slice(1).trim()) };
  });
  const under = (el: PictureEl, sel: Selector, within: PictureEl): boolean =>
    el.kids.some((k) => isEl(k) && (matches(k, sel, within) || under(k, sel, within)));
  return (el) =>
    parts.some(({ join, sel }) => {
      if (!sel) return false;
      if (join === ' ') return under(el, sel, el);
      if (join === '>') {
        // `>.a>.b`: the first compound is a child of the element.
        if (sel.compounds.length === 1) return elementsOf(el).some((k) => matches(k, sel, el));
        return under(el, { ...sel, compounds: rooted(sel, el) }, el);
      }
      const after = siblings(el).slice(el.index + 1);
      return (join === '+' ? after.slice(0, 1) : after).some((k) => matches(k, sel, null));
    });
}
/** A selector's compounds with its first held to a child of `el`. */
const rooted = (sel: Selector, el: PictureEl): Compound[] =>
  sel.compounds.map((c, i) =>
    i === 0 ? { ...c, tests: [...c.tests, (x: PictureEl) => x.parent === el] } : c,
  );

type Read = { tests: Simple[]; specificity: number; pseudo: Pseudo; key: string; end: number };

function pseudoTest(name: string, arg: string): { test: Simple; specificity: number } | Pseudo {
  if (isPart(name)) return name;
  const list = () => splitTop(arg, ',').map((p) => parseSelector(p.trim()));
  const most = (all: (Selector | null)[]) => Math.max(0, ...all.map((s) => s?.specificity ?? 0));
  const any = (all: (Selector | null)[]) => (el: PictureEl) =>
    all.some((s) => !!s && matches(el, s, null));
  switch (name) {
    case 'where':
      return { test: any(list()), specificity: 0 };
    case 'is': {
      const all = list();
      return { test: any(all), specificity: most(all) };
    }
    case 'not': {
      const all = list();
      const hit = any(all);
      return { test: (el) => !hit(el), specificity: most(all) };
    }
    case 'has':
      return { test: hasTest(arg), specificity: SPEC.cls };
    case 'first-child':
      return { test: (el) => el.index === 0, specificity: SPEC.cls };
    case 'last-child':
      return { test: (el) => el.index === siblings(el).length - 1, specificity: SPEC.cls };
    case 'only-child':
      return { test: (el) => siblings(el).length === 1, specificity: SPEC.cls };
    case 'nth-child':
      return { test: nthTest(arg, false), specificity: SPEC.cls };
    case 'nth-of-type':
      return { test: nthTest(arg, true), specificity: SPEC.cls };
    case 'first-of-type':
      return { test: nthTest('1', true), specificity: SPEC.cls };
    case 'empty':
      return { test: (el) => el.kids.length === 0 && !el.svg, specificity: SPEC.cls };
    case 'checked':
      return { test: (el) => el.attrs.has('checked'), specificity: SPEC.cls };
    case 'root':
      return { test: (el) => el.parent === null, specificity: SPEC.cls };
    default:
      return { test: () => false, specificity: 0 };
  }
}

function readCompound(s: string, from: number): Read {
  const out: Read = { tests: [], specificity: 0, pseudo: null, key: '*', end: from };
  let i = from;
  while (i < s.length) {
    const c = s[i]!;
    if (c === '*') i++;
    else if (c === '.' || c === '#') {
      const name = nameAt(s, i + 1);
      i += name.length + 1;
      if (c === '.') {
        out.tests.push((el) => el.classes.has(name));
        out.specificity += SPEC.cls;
        out.key = `.${name}`;
      } else {
        out.tests.push((el) => el.attrs.get('id') === name);
        out.specificity += SPEC.id;
      }
    } else if (c === '[') {
      const body = inside(s, i);
      i += body.length + 2;
      out.tests.push(attrTest(body));
      out.specificity += SPEC.cls;
    } else if (c === ':') {
      while (s[i] === ':') i++;
      const name = nameAt(s, i);
      i += name.length;
      let arg = '';
      if (s[i] === '(') {
        arg = inside(s, i);
        i += arg.length + 2;
      }
      const read = pseudoTest(name, arg);
      if (typeof read === 'string') out.pseudo = read;
      else if (read) {
        out.tests.push(read.test);
        out.specificity += read.specificity;
      }
    } else if (NAME.test(c)) {
      const name = nameAt(s, i).toLowerCase();
      i += name.length;
      out.tests.push((el) => el.tag === name);
      out.specificity += SPEC.tag;
      if (out.key === '*') out.key = name;
    } else break;
  }
  out.end = i;
  return out;
}

/** A selector read, or null for one this does not read. */
export function parseSelector(s: string): Selector | null {
  const compounds: Compound[] = [];
  let specificity = 0;
  let pseudo: Pseudo = null;
  let key = '*';
  let i = 0;
  let join: Compound['join'] = '';
  while (i < s.length) {
    const read = readCompound(s, i);
    if (read.end === i) return null;
    compounds.push({ tests: read.tests, join });
    ({ key, pseudo } = read);
    specificity += read.specificity;
    i = read.end;
    let space = false;
    while (s[i] === ' ' || s[i] === '\n') {
      space = true;
      i++;
    }
    if (i >= s.length) break;
    if (s[i] === '>' || s[i] === '+' || s[i] === '~') {
      join = s[i] as Compound['join'];
      i++;
      while (s[i] === ' ') i++;
    } else if (space) join = ' ';
    else return null;
  }
  return compounds.length ? { compounds, specificity, pseudo, key } : null;
}

/** Whether `el` matches, looking no higher than `within` (a `:has()`'s own element) when given. */
export function matches(el: PictureEl, sel: Selector, within: PictureEl | null): boolean {
  const at = (x: PictureEl, i: number): boolean => {
    const c = sel.compounds[i]!;
    if (!c.tests.every((t) => t(x))) return false;
    if (i === 0) return true;
    if (c.join === '>')
      return !!x.parent && (x.parent !== within || !within) && at(x.parent, i - 1);
    if (c.join === '+' || c.join === '~') {
      const before = siblings(x).slice(0, x.index);
      const tried = c.join === '+' ? before.slice(-1) : before;
      return tried.some((s) => at(s, i - 1));
    }
    for (let up = x.parent; up && up !== within; up = up.parent) if (at(up, i - 1)) return true;
    return false;
  };
  return at(el, sel.compounds.length - 1);
}
