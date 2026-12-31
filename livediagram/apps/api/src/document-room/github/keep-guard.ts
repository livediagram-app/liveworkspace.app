// Read only, on the server (docs/specs/027-repositories/github-diagrams.md "Read only, on the server"): while a
// diagram is kept in GitHub, every statement the document's code runs is checked here, so a write path nobody thought
// of is refused rather than let through. Only a database made for the holder, a comment, a sync or an anonymise
// passes (keep-env.ts), and the holder's is checked at each statement too: a save still in flight when their pull
// request starts being made does not land.

/** Thrown by a content write on a kept diagram; the room's route answers it as 423. */
export class KeptInGithubError extends Error {
  constructor() {
    super('this diagram is kept in GitHub');
    this.name = 'KeptInGithubError';
  }
}

/** Whether `err` is that refusal, from here or from across an RPC call, which keeps only its name and words. */
export const isKeptInGithub = (err: unknown): boolean =>
  err instanceof Error &&
  (err.name === 'KeptInGithubError' || err.message.includes('kept in GitHub'));

const WRITES = /\b(?:into|update|from)\s+["'`[]?(tabs|document_tabs|document)\b/gi;
const VERB = /\b(?:insert|update|delete|replace)\b/i;

// The statements are the code's own, a few dozen texts, so each is read once.
const known = new Map<string, boolean>();
const KNOWN_MAX = 500;

/** Whether a statement changes what the diagram shows: a tab, a tab's place, or the deck. A write that only names
 *  one in a subquery reads as a write too: the guard errs toward refusing. */
export function writesContent(query: string): boolean {
  const seen = known.get(query);
  if (seen !== undefined) return seen;
  const answer = readsAsContentWrite(query);
  if (known.size >= KNOWN_MAX) known.clear();
  known.set(query, answer);
  return answer;
}

function readsAsContentWrite(query: string): boolean {
  if (/^\s*(?:select|pragma)\b/i.test(query) || !VERB.test(query)) return false;
  for (const [match, table] of query.matchAll(WRITES)) {
    const reads = /^from/i.test(match);
    // A row deleted from the table, never a subquery that reads it.
    if (reads && !new RegExp(`\\bdelete\\s+from\\s+["'\`[]?${table}\\b`, 'i').test(query)) continue;
    if (table!.toLowerCase() !== 'document') return true;
    if (/\bpresentation\b/i.test(query)) return true;
  }
  return false;
}
