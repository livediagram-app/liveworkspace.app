// Names and outlines made safe in the generated Markdown (docs/specs/027-repositories/blueprints/repository-link.md
// "INDEX.md", RL32): names escaped, code spans and fences one backtick longer than the longest run inside.

const longestRun = (text: string) =>
  Math.max(0, ...[...text.matchAll(/`+/g)].map(([run]) => run.length));

export function markdownText(text: string): string {
  return text
    .replace(/[\\`*_[\]<>#|~]|&(?=#?\w+;)/g, '\\$&')
    .replace(/^([+-]|\d+\.)/, (marker) =>
      marker.length === 1 ? `\\${marker}` : `${marker.slice(0, -1)}\\.`,
    );
}

// Words on one line: white space folded, and what draws as nothing or turns the line's direction left out (the joiner
// inside an emoji stays).
export function plainLine(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/(?!\u200d)[\p{Cc}\p{Cf}]/gu, '')
    .trim();
}

// Drawn as nothing, and it ends the run of text GitHub reads a mention, a reference or an address from.
const BREAK = '\u200b';

// A diagram's words in a GitHub comment (blueprints/link-review.md "The comment"): `markdownText` on one line, and none
// of what GitHub makes of plain text there, which a backslash does not stop: a mention, an issue or commit, a bare
// address, an emoji's name, maths.
export function commentText(text: string): string {
  return markdownText(plainLine(text))
    .replace(/@/g, `@${BREAK}`)
    .replace(/#(?=\d)/g, `#${BREAK}`)
    .replace(/GH-(?=\d)/gi, `$&${BREAK}`)
    .replace(/\/(?:pull|issues|discussions)\/(?=\d)/gi, `$&${BREAK}`)
    .replace(/:(?=[\w+\\-]+:)/g, `:${BREAK}`)
    .replace(/:\/\//g, `:${BREAK}//`)
    .replace(/www\./gi, (www) => `${www.slice(0, -1)}${BREAK}.`)
    .replace(/(?<!\w)[0-9a-f]{7,}(?!\w)/gi, (id) => id.replace(/.{6}(?=.)/g, `$&${BREAK}`))
    .replace(/\$/g, '<span>$$</span>')
    .replaceAll(BREAK, '&#8203;');
}

export function codeSpan(text: string): string {
  const ticks = '`'.repeat(longestRun(text) + 1);
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${ticks}${pad}${text}${pad}${ticks}`;
}

export function fenceFor(text: string): string {
  return '`'.repeat(Math.max(3, longestRun(text) + 1));
}
