// The typefaces an SVG's text asks for, and those it is drawn in (liveworkspace/docs/specs/021-mcp/mcp.md "An SVG logo"):
// Inter, and the fonts the app's own editor offers. Any other is drawn in Inter, and the answer names it.
import type { Shape } from './allow';

/** The faces for the families the app has a font for, by the name it was asked in; nothing for one it does not have. */
export type FontSource = (
  families: readonly string[],
) => Promise<ReadonlyMap<string, Uint8Array[]>>;

// Names a system's own sans serif, which Inter is as good as.
const ANY_SANS = new Set(['sans-serif', 'system-ui', 'ui-sans-serif', '-apple-system', 'inherit']);

// The first family in a `font-family` list, without its quotes.
function firstOf(list: string): string {
  const first = (list.split(',')[0] ?? '').trim();
  return first.replace(/^["']|["']$/g, '').trim();
}

// A `font` shorthand's families: what follows its size.
function ofShorthand(font: string): string | null {
  const parts = font.split(/\s+/);
  const size = parts.findIndex((p) => /^[\d.]/.test(p) && /[a-z%]/i.test(p));
  return size < 0 ? null : parts.slice(size + 1).join(' ');
}

/** The first family asked for by each piece of text, each once, Inter and the system's own left out. */
export function familiesIn(root: Shape): string[] {
  const found = new Map<string, string>();
  const visit = (shape: Shape, above: string, inText: boolean) => {
    const own = shape.style.get('font-family') ?? shape.attrs.get('font-family');
    const short = shape.style.get('font') ?? null;
    const family = own ?? (short ? ofShorthand(short) : null) ?? above;
    const text = inText || shape.tag === 'text';
    if (text && shape.children.some((c) => typeof c === 'string' && c.trim())) {
      const name = firstOf(family);
      if (name && !ANY_SANS.has(name.toLowerCase()) && name.toLowerCase() !== 'inter')
        found.set(name.toLowerCase(), name);
    }
    for (const c of shape.children) if (typeof c !== 'string') visit(c, family, text);
  };
  visit(root, '', false);
  return [...found.values()];
}
