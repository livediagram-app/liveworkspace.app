// A class or entity row's type, read from its text by every importer that meets one (PlantUML, draw.io).

/**
 * The colon between a member's name and its type (`login(user: string): bool`), or -1. The first outside brackets,
 * so a parameter's own type is never taken for the member's, and never half of a `::` (`id: std::string`).
 */
export function memberTypeColon(text: string): number {
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]!;
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') depth = Math.max(0, depth - 1);
    else if (c === ':' && text[i + 1] === ':') i += 1;
    else if (c === ':' && depth === 0) return i;
  }
  return -1;
}
