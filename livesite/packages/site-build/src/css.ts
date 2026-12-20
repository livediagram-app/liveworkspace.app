// One stylesheet for the whole site (blueprint site-build.md "CSS"): every page's CSS from the renderer, split into
// top-level rules and merged in page order, each identical rule once, after the build's own base. `@charset` and
// `@import` are dropped: a published page loads nothing from anywhere else. Pure.

/** The top-level rules of a stylesheet: a rule set, or a whole at-rule with its block. Comments are dropped. */
export function splitRules(css: string): string[] {
  const rules: string[] = [];
  let depth = 0;
  let start = 0;
  let quote: string | null = null;
  let i = 0;
  let buf = '';
  const flush = (end: number) => {
    const rule = (buf + css.slice(start, end)).trim();
    buf = '';
    if (rule) rules.push(rule);
    start = end;
  };
  while (i < css.length) {
    const c = css[i]!;
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      i++;
      continue;
    }
    if (c === '/' && css[i + 1] === '*') {
      const close = css.indexOf('*/', i + 2);
      const end = close === -1 ? css.length : close + 2;
      // Keep what came before the comment, skip the comment itself.
      buf += css.slice(start, i);
      start = end;
      i = end;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '{') depth++;
    else if (c === '}') {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        flush(i + 1);
      }
    } else if (c === ';' && depth === 0) {
      // A statement at-rule (`@charset`, `@import`, `@layer a, b;`).
      flush(i + 1);
    }
    i++;
  }
  flush(css.length);
  return rules.map((r) => r.replace(/\s+/g, ' '));
}

const DROPPED = /^@(charset|import|namespace)\b/i;

/** The rules of `sheets`, in order, each identical rule once. */
export function mergeCss(sheets: readonly string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const sheet of sheets) {
    for (const rule of splitRules(sheet)) {
      if (DROPPED.test(rule) || seen.has(rule)) continue;
      seen.add(rule);
      out.push(rule);
    }
  }
  return out.join('\n');
}

/** The `style` attributes the renderer left on a page, moved into rules on `[data-node]` (or a generated class when
 *  the element has no node id), so the page needs no inline styles. Answers the page without them and the rules. */
export function hoistInlineStyles(
  html: string,
  styleTags: readonly {
    start: number;
    end: number;
    nodeId: string | null;
    style: string;
    raw: string;
  }[],
  classFor: (style: string) => string,
): { html: string; css: string } {
  if (styleTags.length === 0) return { html, css: '' };
  let out = '';
  let at = 0;
  const rules: string[] = [];
  for (const t of styleTags) {
    let selector: string;
    let replacement = t.raw.replace(/\sstyle\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, '');
    if (t.nodeId) {
      selector = `[data-node="${t.nodeId.replace(/["\\]/g, '')}"]`;
    } else {
      const cls = classFor(t.style);
      selector = `.${cls}`;
      replacement = /\sclass\s*=\s*"/i.test(replacement)
        ? replacement.replace(/(\sclass\s*=\s*")/i, `$1${cls} `)
        : replacement.replace(/^<([a-zA-Z0-9-]+)/, `<$1 class="${cls}"`);
    }
    rules.push(`${selector}{${importantDeclarations(t.style)}}`);
    out += html.slice(at, t.start) + replacement;
    at = t.end;
  }
  out += html.slice(at);
  return { html: out, css: rules.join('\n') };
}

/** Declarations made `!important`, so a hoisted inline style still wins as it did inline. Splits on `;` outside
 *  parentheses (a `url(data:…;base64,…)` stays whole). */
export function importantDeclarations(style: string): string {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const c of style) {
    if (c === '(') depth++;
    else if (c === ')') depth = Math.max(0, depth - 1);
    if (c === ';' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += c;
  }
  parts.push(cur);
  return parts
    .map((d) => d.trim())
    .filter((d) => d.includes(':'))
    .map((d) => (/!important\s*$/i.test(d) ? d : `${d} !important`))
    .join(';');
}
