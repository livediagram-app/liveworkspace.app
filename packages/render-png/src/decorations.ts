// Words both underlined and struck through, for resvg (liveworkspace/docs/specs/021-mcp/mcp.md "Seeing a picture"). It
// reads the two lines together on a `<text>`, but on a `<tspan>` (one stretch of a label in several styles) it draws
// neither, where a browser draws both. So such a text is drawn twice in the same place: once with the underline, then
// again with only those stretches showing, struck through.

const BOTH = 'text-decoration="underline line-through"';
// A stretch holding words alone (a line's own tspan holds others, and is left as it is).
const LEAF = /<tspan([^<>]*)>([^<]*)<\/tspan>/g;
const TEXT_END = '</text>';

const without = (attributes: string, name: 'fill' | 'text-decoration') =>
  attributes.replace(new RegExp(` ${name}="[^"]*"`), '');

const struckAlone = (text: string): string =>
  text.replace(LEAF, (_tag, attributes: string, words: string) =>
    attributes.includes(BOTH)
      ? `<tspan${attributes.replace(BOTH, 'text-decoration="line-through"')}>${words}</tspan>`
      : `<tspan${without(without(attributes, 'text-decoration'), 'fill')} fill="none">${words}</tspan>`,
  );

/** `svg` with both lines drawn on every stretch that has both; the same string when none has. */
export function bothDecorations(svg: string): string {
  let out = '';
  let from = 0;
  for (let at = svg.indexOf(BOTH); at >= 0; at = svg.indexOf(BOTH, Math.max(from, at + 1))) {
    if (!svg.startsWith('<tspan', svg.lastIndexOf('<', at))) continue;
    const start = svg.lastIndexOf('<text', at);
    const end = svg.indexOf(TEXT_END, at);
    // A stretch in no text is drawn by nothing.
    if (start < from || end < 0) break;
    const text = svg.slice(start, end + TEXT_END.length);
    out +=
      svg.slice(from, start) +
      text.replaceAll(BOTH, 'text-decoration="underline"') +
      struckAlone(text);
    from = end + TEXT_END.length;
  }
  return from ? out + svg.slice(from) : svg;
}
