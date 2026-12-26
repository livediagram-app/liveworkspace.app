// Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): what the AI may look through, and how a
// question from the universal search panel is asked. The AI is handed only what the panel's own search could show the
// person for the question's words (the host's lists and the index's `search` view, through the same permission
// checks), each a passage; the answer's citations come back as finds the panel opens as it would the result. Pure of
// React and of any app: each panel hands its own lists, its index and how a find opens.
import { APP_ITEMS, isAppName, siteOfApp } from '@liveworkspace/sites';
import type { App, IndexClient, Item } from '@liveworkspace/index-client';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { ASK_MAX_LABEL_CHARS } from '../limits';
import { contentWords, type AskPassage } from '../passages';
import type { AskOutcome, AskSend } from '../ui/ask-client';

/** The question's words searched one by one, the longest first. */
export const FIND_WORDS_MAX = 4;
/** The index's items asked for each word. */
export const FIND_ITEMS_PER_WORD = 8;
/** The most things one question hands the AI to look through. */
export const FIND_CANDIDATES_MAX = 60;

/** Something the panel's search could show: what a passage is made of, and how it opens. */
export type SearchAskCandidate = {
  /** Unique among the panel's results: an item is `item:<id>` wherever it was found, so it is sent once. */
  key: string;
  label: string;
  /** What it is, Title Case ("Canvas", "Folder", "Help Article"). */
  kind: string;
  /** Where it is ("in Design Team", "on Flow"). */
  hint?: string;
  /** Opens it as its result in search does (and closes the panel). */
  open: () => void;
};

/** A thing the answer cited, under the number the answer shows. */
export type SearchAskFound = SearchAskCandidate & { number: number };

/** How a question from Search ended: the answer with its finds, or a failure in fixed words. */
export type SearchAskOutcome =
  | { type: 'done'; text: string; found: SearchAskFound[]; by: string | null }
  | { type: 'error'; kind: string; message: string };

/** What a panel hands the Ask AI mode: whether it can ask here, and how. */
export type SearchAskDoor = {
  /** Why no AI answers here, said on the row (and Tab then moves the focus as it always did); null when one does. */
  unavailable: string | null;
  /** Asks; `onDelta` is handed each piece of the answer as it arrives. Rejects only when `signal` aborts it. */
  ask: (
    question: string,
    opts: { onDelta: (text: string) => void; signal: AbortSignal },
  ) => Promise<SearchAskOutcome>;
  /** liveknowledge: carry the conversation on in Ask (search-and-ask.md "Ask from Search"). */
  openInAsk?: () => void;
};

export const SEARCH_ASK_WORDS = {
  signedOut: 'Sign in to ask AI.',
  offline: 'Ask AI needs a connection.',
  nothing: (words: string) => `Nothing to look through for “${words}”. Try other words.`,
} as const;

/** The words a question is searched by: its content words, the longest first, or its own words when it has none
 *  (a question of short words, "ux q3"). */
export function findWords(question: string): string[] {
  const words = contentWords(question).sort((a, b) => b.length - a.length);
  if (words.length > 0) return words.slice(0, FIND_WORDS_MAX);
  return [
    ...new Set(
      question
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w !== ''),
    ),
  ].slice(0, FIND_WORDS_MAX);
}

const cut = (text: string) => cutText(text, ASK_MAX_LABEL_CHARS);

/** The passages a question from Search sends: one a thing, saying what it is, its name and where it is. */
export function findPassages(candidates: readonly SearchAskCandidate[]): AskPassage[] {
  return candidates.map((c) => ({
    id: c.key,
    tabId: 'search',
    tabName: cut(c.hint ?? c.kind),
    elementId: null,
    kind: cut(c.kind),
    title: cut(c.label),
    text: `${c.kind}: ${c.label}${c.hint ? ` (${c.hint})` : ''}`,
  }));
}

/** Where a panel's things come from, for one word: its own lists at once, and the index's search where it has one. */
export type FindSources = {
  local: (words: string) => readonly SearchAskCandidate[];
  index?: ((word: string, signal: AbortSignal) => Promise<readonly SearchAskCandidate[]>) | null;
};

/** Everything the panel's search could show for the question's words: the whole question against the host's lists
 *  first, then each word against them, then each word in the index. De-duplicated by key, at most
 *  FIND_CANDIDATES_MAX. An index search that fails is left out. */
export async function gatherCandidates(
  question: string,
  sources: FindSources,
  signal: AbortSignal,
): Promise<SearchAskCandidate[]> {
  const words = findWords(question);
  const fromIndex = sources.index
    ? await Promise.all(
        words.map((word) => sources.index!(word, signal).catch(() => [] as SearchAskCandidate[])),
      )
    : [];
  const out: SearchAskCandidate[] = [];
  const seen = new Set<string>();
  const take = (list: readonly SearchAskCandidate[]) => {
    for (const c of list) {
      if (out.length === FIND_CANDIDATES_MAX) return;
      if (seen.has(c.key)) continue;
      seen.add(c.key);
      out.push(c);
    }
  };
  take(sources.local(question.trim()));
  for (const word of words) take(sources.local(word));
  for (const list of fromIndex) take(list);
  return out;
}

/** An index item as a thing to find: its app's noun, and the app named where it is. */
export function itemCandidate(item: Item, open: (item: Item) => void): SearchAskCandidate {
  const app = isAppName(item.app) ? item.app : null;
  return {
    key: `item:${item.id}`,
    label: item.title || 'Untitled',
    kind: app ? APP_ITEMS[app].noun : 'Item',
    ...(app ? { hint: `in ${siteOfApp(app).name}` } : {}),
    open: () => open(item),
  };
}

/** The index's `search` view for one word (every app's, or `app`'s), as things to find. */
export const indexFinder =
  (client: IndexClient, app: App | null, open: (item: Item) => void) =>
  async (word: string, signal: AbortSignal): Promise<SearchAskCandidate[]> => {
    const page = await client.listItems(
      { view: 'search', q: word, limit: FIND_ITEMS_PER_WORD, ...(app ? { app } : {}) },
      { signal },
    );
    return page.items
      .filter((item) => item.trashedAt === null)
      .slice(0, FIND_ITEMS_PER_WORD)
      .map((item) => itemCandidate(item, open));
  };

/** Which AI answered, for the line under the answer. */
const answeredBy = (outcome: Extract<AskOutcome, { type: 'done' }>): string | null =>
  outcome.provider === 'built-in' ? 'Built-In AI' : outcome.model || null;

/** The finds of an answer: each cited passage's thing, in the order cited. */
export function foundOf(
  outcome: Extract<AskOutcome, { type: 'done' }>,
  candidates: readonly SearchAskCandidate[],
): SearchAskFound[] {
  const byKey = new Map(candidates.map((c) => [c.key, c]));
  const found: SearchAskFound[] = [];
  for (const source of outcome.sources) {
    const thing = byKey.get(source.id);
    if (thing) found.push({ ...thing, number: source.number });
  }
  return found;
}

/** A panel's door to the app's Ask route (`purpose: 'find'`): gathers what may be looked through, sends it, and
 *  reads the answer's citations back as finds. Nothing is sent when nothing was found. */
export function findDoor(input: {
  unavailable: string | null;
  sources: FindSources;
  /** The route's sender, loaded on the first question (the client is not in the panel's first load). */
  loadSend: () => Promise<AskSend>;
  /** `built-in` when the person chose built-in AI over their key (ask.md "Choosing which AI answers"). */
  ai?: () => 'built-in' | 'key';
}): SearchAskDoor {
  return {
    unavailable: input.unavailable,
    ask: async (question, { onDelta, signal }) => {
      const words = question.trim();
      const candidates = await gatherCandidates(words, input.sources, signal);
      signal.throwIfAborted();
      if (candidates.length === 0)
        return { type: 'error', kind: 'nothing', message: SEARCH_ASK_WORDS.nothing(words) };
      const send = await input.loadSend();
      const outcome = await send(
        {
          question: words,
          passages: findPassages(candidates),
          purpose: 'find',
          ...(input.ai?.() === 'built-in' ? { ai: 'built-in' as const } : {}),
        },
        { onDelta, signal },
      );
      if (outcome.type === 'error')
        return { type: 'error', kind: outcome.kind, message: outcome.message };
      return {
        type: 'done',
        text: outcome.text,
        found: foundOf(outcome, candidates),
        by: answeredBy(outcome),
      };
    },
  };
}
