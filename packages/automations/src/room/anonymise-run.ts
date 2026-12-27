// An Audit Trail run with a closed account's name off it (liveworkspace/docs/specs/018-automations/automations.md "When
// an account closes"), in every app: `ids` are the person's as the app's runs name them (an account id, or
// liveplanner's hashed plan person), `as` who their lines name instead.
import { ANONYMISED_NAME, type Anonymised } from '@liveworkspace/index-app';

// The person's names as whole words, longest first (so a name holding a shorter one goes whole): never a run of
// letters inside another word ("Al" in "Already") or a longer name ("Al" in "Alan").
const regexEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function namePattern(names: ReadonlySet<string>): RegExp {
  const alternatives = [...names].sort((a, b) => b.length - a.length).map(regexEscape);
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${alternatives.join('|')})(?![\\p{L}\\p{N}_])`, 'gu');
}

/** A run's body with the person's lines, the trigger they made, naming `as`: the line's person, and their name in its
 *  text and the run's other lines (a Send Email to whoever triggered it). Unchanged when no line is theirs. */
export function anonymiseRun(
  text: string,
  ids: readonly string[],
  as: { id: string; name: string },
): Anonymised<string> {
  if (!ids.some((id) => text.includes(id))) return { value: text, changed: false };
  const theirs = (id: unknown) => typeof id === 'string' && ids.includes(id);
  let run: { steps?: unknown };
  try {
    run = JSON.parse(text) as { steps?: unknown };
  } catch {
    return { value: text, changed: false };
  }
  if (!run || !Array.isArray(run.steps)) return { value: text, changed: false };
  type Line = { by?: { id?: unknown; name?: unknown }; text?: unknown };
  const lines = run.steps as Line[];
  const names = new Set<string>();
  for (const line of lines)
    if (theirs(line?.by?.id) && typeof line.by!.name === 'string' && line.by!.name)
      names.add(line.by!.name);
  if (!lines.some((l) => theirs(l?.by?.id))) return { value: text, changed: false };
  const pattern = names.size > 0 ? namePattern(names) : null;
  const steps = lines.map((line) => {
    if (!line || typeof line !== 'object') return line;
    const said = line.text;
    const renamed =
      typeof said === 'string' && pattern ? said.replace(pattern, ANONYMISED_NAME) : null;
    return {
      ...line,
      ...(renamed !== null ? { text: renamed } : {}),
      ...(theirs(line.by?.id) ? { by: as } : {}),
    };
  });
  return { value: JSON.stringify({ ...run, steps }), changed: true };
}
