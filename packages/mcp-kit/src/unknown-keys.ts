// Unknown arguments refused, never dropped (liveworkspace/docs/specs/021-mcp/mcp.md "Unknown arguments refused" and
// each product's docs/specs/015-api/mcp-server.md): a tool's zod schema strips a key it does not know, so a misspelt
// scope (`tabId` where the field is `tab`, `page` for `pageId`) was dropped without a word and the call ran wider than
// asked, on every tab. A key a tool does not take is now refused, naming the one it most likely meant and every
// argument the tool has, before anything runs.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

// Edit distance between two keys, two letters swapped counting as one edit ("roel" for "role"), for one a letter or
// two off a known one. Keys are short, so the whole table is cheap.
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        best = Math.min(best, d[i - 2]![j - 2]! + 1);
      d[i]![j] = best;
    }
  }
  return d[a.length]![b.length]!;
}

// A key with its "Id" or "Ids" ending and plural "s" taken off, in lower case: `tabId`, `tabs` and `tab` all read `tab`.
const stem = (key: string) =>
  key
    .toLowerCase()
    .replace(/_?ids?$/, '')
    .replace(/s$/, '');

/** The known key an unknown one most likely meant (same stem, or a letter or two off); null when near none. */
export function meantKey(key: string, known: readonly string[]): string | null {
  if (known.includes(key)) return null;
  const lower = key.toLowerCase();
  const same = known.find((k) => k.toLowerCase() === lower);
  if (same) return same;
  const root = stem(key);
  const stemmed = root ? known.filter((k) => stem(k) === root) : [];
  if (stemmed.length === 1) return stemmed[0]!;
  let best: string | null = null;
  let least = 3;
  for (const k of known) {
    const d = distance(lower, k.toLowerCase());
    if (d < least && d < Math.max(2, k.length / 2)) {
      least = d;
      best = k;
    }
  }
  return best;
}

/**
 * The refusal for the first key in `args` that is not one of `known`, or null when every key is known. It names the
 * key, says it was not used, the key it most likely meant and every argument the tool takes.
 */
export function unknownKeyRefusal(args: unknown, known: readonly string[]): string | null {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return null;
  const stray = Object.keys(args).filter((k) => !known.includes(k));
  if (stray.length === 0) return null;
  const takes = known.length ? `It takes: ${known.join(', ')}.` : 'It takes no arguments.';
  const first = stray[0]!;
  const meant = meantKey(first, known);
  const named =
    stray.length === 1
      ? `"${first}" is not an argument of this tool`
      : `${stray.map((k) => `"${k}"`).join(', ')} are not arguments of this tool`;
  return `${named}, so nothing was done${meant ? `; did you mean "${meant}"?` : '.'} ${takes}`;
}

// The keys a registered tool's input schema takes, or null when it takes any (a loose object, a non-object schema).
type ZodLike = { _zod?: { def?: { type?: string; shape?: object; catchall?: ZodLike } } };
export function knownKeys(schema: unknown): string[] | null {
  const def = (schema as ZodLike | undefined)?._zod?.def;
  if (!def || def.type !== 'object' || !def.shape) return null;
  const catchall = def.catchall?._zod?.def?.type;
  if (catchall && catchall !== 'never') return null;
  return Object.keys(def.shape);
}

type InputCheck = (
  tool: { inputSchema?: unknown },
  args: unknown,
  name: string,
) => Promise<unknown>;

/**
 * Wrap the SDK's input check on this server so a call with a key its tool's schema does not take is refused as a
 * tool error (unknownKeyRefusal), before the schema would strip it. Call it before any other wrapper that repairs
 * the input first (that one then runs first). A tool with a loose schema takes any key and is not checked.
 */
export function refuseUnknownKeys(server: McpServer): void {
  const target = server as unknown as { validateToolInput?: InputCheck };
  const check = target.validateToolInput;
  if (typeof check !== 'function') return;
  target.validateToolInput = function (tool, args, name) {
    const known = knownKeys(tool?.inputSchema);
    const refusal = known ? unknownKeyRefusal(args, known) : null;
    if (refusal) return Promise.reject(new Error(refusal));
    return check.call(this, tool, args, name);
  };
}
