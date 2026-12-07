// A rule's body as `rule add` and `rule set` read it from a file or stdin (docs/specs/013-workspace/automations.md
// "Agents"): the JSON object itself, or what `rule get` printed, so `rule get … > rule.json` then `rule set … rule.json`
// round-trips. `rule get` prints the rule's line, then the body; under --json it prints `{ line, rule }`.

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** The rule object `text` holds, or null when it holds none. */
export function ruleBodyOf(text: string): Record<string, unknown> | null {
  let value = parsed(text);
  // `rule get`'s text: its line, then the body from the first line that opens an object.
  if (value === undefined) {
    const at = text.search(/^\{/m);
    value = at > 0 ? parsed(text.slice(at)) : undefined;
  }
  if (!isObject(value)) return null;
  // `rule get --json`: the body is its `rule`.
  if (isObject(value.rule) && isObject(value.line) && !('trigger' in value)) return value.rule;
  return value;
}
