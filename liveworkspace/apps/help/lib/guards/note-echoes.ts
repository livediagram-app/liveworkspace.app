import { APP_ORDER, isAppId, type AppId } from '@liveworkspace/help-registry';

// Notes that say the same thing (liveworkspace/docs/specs/017-help/help-centre.md "Write it once"). An article for
// several apps writes what they share once, with the app's words (`<AppName />`, `<Cli />`, `<Noun />`, `<Per>`)
// filling in the differences, and keeps <AppNote> for what is really different. Two notes side by side that read the
// same once each app's own words are taken out are one sentence written several times: the reader of All Apps saw
// it once per app, in a box each. A note that names every app the article applies to is not a note at all.

/** One <AppNote> in a page's source: the apps it names, its text, and where it starts. */
export interface SourceNote {
  apps: AppId[];
  text: string;
  line: number;
}

/** A finding: the rule broken, the line, and what to do. */
export interface Echo {
  rule: 'echo' | 'every-app';
  line: number;
  message: string;
}

const NOTE = /<AppNote\b([^>]*)>([\s\S]*?)<\/AppNote>/g;

/** The runs of notes that sit side by side in a page's source (nothing but blank lines between them), each run in
 *  the order written. A lone note is a run of one. */
export function noteRuns(source: string): SourceNote[][] {
  const runs: SourceNote[][] = [];
  let run: SourceNote[] = [];
  let end = -1;
  for (const m of source.matchAll(NOTE)) {
    const at = m.index;
    const apps = appsOf(m[1] ?? '');
    const note: SourceNote = {
      apps,
      text: m[2] ?? '',
      line: source.slice(0, at).split('\n').length,
    };
    if (run.length > 0 && source.slice(end, at).trim() !== '') {
      runs.push(run);
      run = [];
    }
    run.push(note);
    end = at + m[0].length;
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

function appsOf(attrs: string): AppId[] {
  const m = /\bapps?="([^"]*)"/.exec(attrs);
  if (!m) return [];
  return (m[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(isAppId);
}

// Each app's own words, which differ between two notes that say the same thing: its name and command, the word for
// its work, and what it calls the parts of that work.
const APP_WORDS =
  /\b(?:live(?:diagram|planner|documents|design|huddle|knowledge)|liveworkspace|canvas(?:es)?|plans?|documents?|designs?|spaces?|knowledgebases?|boards?|diagrams?|decks?|articles?|cards?|elements?|shapes?|slides?|pages?|tabs?|diagram|plan|doc|design|knowledge|huddle)\b/g;

/** A note's words with each app's own taken out: lower case, no markup, the app words as one token. */
export function normalise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\]\([^)]*\)/g, ' ')
    .replace(/@livediagram\/cli/g, ' ')
    .replace(APP_WORDS, ' app ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** How alike two notes read, 0 to 1: the share of their words they have in common (a multiset Dice score). */
export function likeness(a: readonly string[], b: readonly string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const w of a) counts.set(w, (counts.get(w) ?? 0) + 1);
  let shared = 0;
  for (const w of b) {
    const n = counts.get(w) ?? 0;
    if (n > 0) {
      shared++;
      counts.set(w, n - 1);
    }
  }
  return (2 * shared) / (a.length + b.length);
}

/** Past this, two notes side by side are one sentence written twice. */
export const ECHO_LIKENESS = 0.75;

/** Notes this short are a word or two of difference, never worth a box: always written once. */
const SHORT = 6;

/** What is wrong with a page's notes, given the apps its article applies to. */
export function findEchoes(source: string, articleApps: readonly AppId[]): Echo[] {
  const echoes: Echo[] = [];
  const every = articleApps.length > 1 ? articleApps : [];
  for (const run of noteRuns(source)) {
    for (const note of run)
      if (every.length > 0 && every.every((a) => note.apps.includes(a)))
        echoes.push({
          rule: 'every-app',
          line: note.line,
          message: `<AppNote app="${note.apps.join(',')}"> names every app the article applies to: write it as plain text`,
        });
    const words = run.map((n) => normalise(n.text));
    for (let i = 0; i < run.length; i++)
      for (let j = i + 1; j < run.length; j++) {
        const score = likeness(words[i]!, words[j]!);
        const short = Math.max(words[i]!.length, words[j]!.length) <= SHORT;
        if (score >= ECHO_LIKENESS || (short && score >= 0.5)) {
          echoes.push({
            rule: 'echo',
            line: run[j]!.line,
            message: `<AppNote app="${run[j]!.apps.join(',')}"> says what the ${run[i]!.apps.join(',')} note on line ${run[i]!.line} says (${Math.round(score * 100)}% alike once each app's words are out): write it once with <AppName />, <Cli />, <Noun /> or <Per>`,
          });
        }
      }
  }
  return echoes;
}

export { APP_ORDER };
