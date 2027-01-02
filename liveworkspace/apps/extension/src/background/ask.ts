// Ask AI from the side panel (extension.md "Side panel" "Ask"): a question about the page and the workspace, answered by
// the platform's Ask route (ask.md "The route", `POST /api/ask` on an app's api, the same in every app) as the person,
// streamed back over the panel's port. The passages are the page's text (only what the person chose to send) and the
// workspace's best matches: items whose titles hold the question's words, and passages of the person's knowledgebases.
// The route answers only from them and cites them by number; the citations come back as source chips.
import {
  ASK_MAX_ONE_PASSAGE_CHARS,
  ASK_MAX_PASSAGE_CHARS,
  contentWords,
  isAskEvent,
  type AskEvent,
  type AskPassage,
  type AskRequestBody,
} from '@liveworkspace/ask';
import type { Item } from '@liveworkspace/index-client';
import { isAppName, type AppName } from '@liveworkspace/sites';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { appNoun, itemUrl } from '../shared/apps';
import type {
  AskContext,
  AskHistoryTurn,
  AskQuestion,
  AskReply,
  AskSourceChip,
} from '../shared/ask';
import { appOrigin } from '../shared/env';
import { RpcError } from '../shared/rpc';
import type { Api } from './api';

export type { AskContext } from '../shared/ask';

export const ASK_PORT = 'ask';
export const ASK_PENDING_KEY = 'pendingAsk';

/** A question left for the side panel of `windowId` (any window's, when it names none). */
export type PendingAsk = {
  question?: string;
  context?: AskContext;
  at: number;
  windowId?: number;
};

/** The app whose Ask route answers: every app's route is the same; livedocuments calls what it reads a document. */
export const ASK_APP: AppName = 'livedocuments';

/** The page's text goes in passages of the route's own size, at most this many (16,000 characters), leaving the rest
 *  of the route's 24,000 for the workspace's matches. */
export const PAGE_PASSAGES_MAX = 8;
/** The question's words looked for in item titles (one index search each, since the index ANDs its words), and the
 *  items kept of each. */
export const SEARCH_WORDS_MAX = 3;
export const SEARCH_ITEMS_PER_WORD = 4;
/** The knowledgebases searched (the person's most recent), and the passages kept of each. */
export const KNOWLEDGEBASES_SEARCHED = 2;
export const KNOWLEDGE_HITS_KEPT = 4;

const PAGE_TAB = 'page';

/** Where each passage sends a reader, by passage id. */
type Sources = Map<string, AskSourceChip>;

/** The page's text as passages, cut at the route's size for one, at most PAGE_PASSAGES_MAX. */
export function pagePassages(context: AskContext): AskPassage[] {
  const text = context.text.trim();
  const title = cutText(context.title || 'This page', 200);
  const kind = context.selection ? 'Selection' : 'Web Page';
  const base = { tabId: PAGE_TAB, tabName: title, elementId: null, kind, title };
  if (!text) return [{ id: 'page-1', ...base, text: `${title}\n${context.url}` }];
  const out: AskPassage[] = [];
  for (
    let at = 0;
    at < text.length && out.length < PAGE_PASSAGES_MAX;
    at += ASK_MAX_ONE_PASSAGE_CHARS
  ) {
    out.push({
      id: `page-${out.length + 1}`,
      ...base,
      text: text.slice(at, at + ASK_MAX_ONE_PASSAGE_CHARS),
    });
  }
  return out;
}

function itemPassage(item: Item & { app: AppName }): AskPassage {
  const title = item.title || 'Untitled';
  const noun = appNoun(item.app);
  return {
    id: `item:${item.id}`,
    tabId: item.id,
    tabName: cutText(title, 200),
    elementId: null,
    kind: noun,
    title: cutText(title, 200),
    text: `A ${noun.toLowerCase()} in the workspace named “${title}”, last changed ${new Date(item.updatedAt).toISOString().slice(0, 10)}.`,
  };
}

type KnowledgeHit = {
  tab: string;
  title: string;
  snippet?: string;
  text?: string;
  firstBlock?: string;
};

/** The workspace's best matches for a question: items by title, and passages of the person's knowledgebases. Every read
 *  is bounded, and one that fails is left out: Ask still answers from the page. */
export async function workspacePassages(
  api: Api,
  question: string,
  signal?: AbortSignal,
): Promise<{ passages: AskPassage[]; sources: Sources }> {
  const words = contentWords(question)
    .sort((a, b) => b.length - a.length)
    .slice(0, SEARCH_WORDS_MAX);
  const none = () => [] as Item[];
  const [found, kbs] = await Promise.all([
    Promise.all(
      words.map((q) =>
        api.index
          .listItems({ view: 'all', q, limit: SEARCH_ITEMS_PER_WORD }, { signal })
          .then((page) => page.items, none),
      ),
    ),
    api.index
      .listItems(
        { view: 'recent', app: 'liveknowledge', limit: KNOWLEDGEBASES_SEARCHED },
        { signal },
      )
      .then((page) => page.items, none),
  ]);
  const hits = await Promise.all(
    kbs.slice(0, KNOWLEDGEBASES_SEARCHED).map((kb) =>
      api
        .app<{ results?: KnowledgeHit[] }>(
          'liveknowledge',
          `/documents/${encodeURIComponent(kb.id)}/search?q=${encodeURIComponent(question.slice(0, 200))}`,
          { signal },
        )
        .then(
          (r) => ({ kb, results: (r.results ?? []).slice(0, KNOWLEDGE_HITS_KEPT) }),
          () => ({ kb, results: [] as KnowledgeHit[] }),
        ),
    ),
  );

  const passages: AskPassage[] = [];
  const sources: Sources = new Map();
  for (const { kb, results } of hits) {
    for (const hit of results) {
      const text = (hit.text || hit.snippet || hit.firstBlock || '')
        .replace(/<\/?mark>/g, '')
        .trim();
      if (!text) continue;
      const id = `kb:${kb.id}:${hit.tab}:${passages.length}`;
      const title = cutText(hit.title || 'Untitled', 200);
      passages.push({
        id,
        tabId: hit.tab,
        tabName: title,
        elementId: null,
        kind: 'Knowledge Page',
        title,
        text: text.slice(0, ASK_MAX_ONE_PASSAGE_CHARS),
      });
      sources.set(id, {
        title,
        url: `${itemUrl('liveknowledge', kb.id)}#t=${encodeURIComponent(hit.tab)}`,
        app: 'liveknowledge',
        itemId: kb.id,
      });
    }
  }
  const seen = new Set<string>();
  for (const item of found.flat()) {
    if (seen.has(item.id) || !isAppName(item.app)) continue;
    seen.add(item.id);
    const passage = itemPassage({ ...item, app: item.app });
    passages.push(passage);
    sources.set(passage.id, {
      title: item.title || 'Untitled',
      url: itemUrl(item.app, item.id),
      app: item.app,
      itemId: item.id,
    });
  }
  return { passages, sources };
}

/** Passages within the route's total, in the order given (the page's first). */
function bounded(passages: AskPassage[]): AskPassage[] {
  const out: AskPassage[] = [];
  let total = 0;
  for (const p of passages) {
    if (total + p.text.length > ASK_MAX_PASSAGE_CHARS) break;
    total += p.text.length;
    out.push(p);
  }
  return out;
}

/** One question to the Ask route, its events handed to `onEvent` as they arrive. A refusal before the stream opens (no
 *  AI on this server, the day's built-in questions used) is an RpcError `refused`. */
export async function streamAsk(
  api: Api,
  body: AskRequestBody,
  onEvent: (event: AskEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await api.raw(`${appOrigin(ASK_APP)}/api/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const refusal = (await res.json().catch(() => null)) as { message?: string } | null;
    const message = refusal?.message || 'Ask AI isn’t available right now.';
    if (res.status === 401) throw new RpcError('signed_out', message, 401);
    throw new RpcError(
      res.status >= 500 && res.status !== 503 ? 'failed' : 'refused',
      message,
      res.status,
    );
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  const flush = (block: string) => {
    const data = block
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n');
    if (!data) return;
    let event: unknown = null;
    try {
      event = JSON.parse(data);
    } catch {
      // A line that is not an event is skipped, as an EventSource would.
    }
    if (isAskEvent(event)) onEvent(event);
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value.replace(/\r\n/g, '\n');
    // One event per block ended by a blank line.
    let end = buffer.indexOf('\n\n');
    while (end >= 0) {
      flush(buffer.slice(0, end));
      buffer = buffer.slice(end + 2);
      end = buffer.indexOf('\n\n');
    }
  }
  if (buffer.trim()) flush(buffer);
}

/** An answer's citations taken out: "[1]", "[2][3]", "[1, 4]". */
export const withoutCitations = (text: string) =>
  text
    .replace(/\s*\[\d{1,3}(?:\s*,\s*\d{1,3})*\]/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

const historyOf = (turns: AskHistoryTurn[] | undefined) =>
  (Array.isArray(turns) ? turns : [])
    .filter((t) => typeof t?.question === 'string' && typeof t?.answer === 'string')
    .slice(-9);

/** Answers one question: its passages, the stream, then the sources the answer cited. */
export async function answer(
  api: Api,
  ask: AskQuestion,
  post: (reply: AskReply) => void,
  signal?: AbortSignal,
) {
  const question = ask.question.trim();
  if (!question) return post({ type: 'error', message: 'Ask a question first.' });
  const page = ask.context ? pagePassages(ask.context) : [];
  const pageChip: AskSourceChip = {
    title: ask.context?.selection ? 'Selection' : 'This Page',
    url: ask.context?.url ?? null,
    app: null,
    itemId: null,
  };
  const sources: Sources = new Map(page.map((p) => [p.id, pageChip]));
  const workspace = await workspacePassages(api, question, signal);
  for (const [id, source] of workspace.sources) sources.set(id, source);
  const passages = bounded([...page, ...workspace.passages]);
  if (!passages.length)
    return post({
      type: 'error',
      message: 'Nothing in your workspace matches that. Add this page and ask again.',
    });
  let finished = false;
  await streamAsk(
    api,
    { question, passages, turns: historyOf(ask.history) },
    (event) => {
      if (event.type === 'delta') return post({ type: 'delta', text: event.text });
      finished = true;
      if (event.type === 'error') return post({ type: 'error', message: event.message });
      // One chip per place, in the order the answer first cites them.
      const chips: AskSourceChip[] = [];
      const named = new Set<string>();
      for (const cited of event.sources) {
        const chip = sources.get(cited.id);
        if (!chip) continue;
        const key = `${chip.itemId ?? 'page'}:${chip.url ?? ''}`;
        if (named.has(key)) continue;
        named.add(key);
        chips.push(chip);
      }
      post({ type: 'sources', sources: chips });
      post({ type: 'done' });
    },
    signal,
  );
  if (!finished && !signal?.aborted)
    post({ type: 'error', message: 'The answer stopped before it finished. Ask again.' });
}

/** The panel's port: each question answered in turn; a new one, or the panel closing, stops the one before. */
export function serveAsk(api: Api, port: chrome.runtime.Port) {
  let running: AbortController | null = null;
  const post = (reply: AskReply, mine: AbortController) => {
    if (mine.signal.aborted) return;
    try {
      port.postMessage(reply);
    } catch {
      // The panel closed between the event and the post.
    }
  };
  port.onMessage.addListener((message: unknown) => {
    const ask = message as AskQuestion | null;
    if (typeof ask?.question !== 'string') return;
    running?.abort();
    const mine = new AbortController();
    running = mine;
    answer(api, ask, (reply) => post(reply, mine), mine.signal).catch((error: unknown) => {
      post(
        {
          type: 'error',
          message:
            error instanceof Error && error.name !== 'AbortError'
              ? error.message
              : 'Ask AI isn’t available right now.',
        },
        mine,
      );
    });
  });
  port.onDisconnect.addListener(() => running?.abort());
}
