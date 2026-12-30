// The section an earlier send wrote whose answer never reached the index (liveworkspace send-to-knowledge.md "Sending
// again"): it timed out, or the connection went, after the page was written. The person was told the send failed and
// presses Insert again, so the page that holds the section is the answer rather than a second copy. The index names
// the page of each send of this place it has on record (`known`, one entry a send); a page holding the very same
// section more often than that holds one it never heard of. Changed words are never taken for the same.
import { articleFromMarkdown, savedArticlesOf, type ArticleBlock } from '@liveknowledge/document';
import type { KnowledgeSendDoorCall } from '@liveworkspace/index-client';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import type { DocumentEnv } from '../types';
import { readStoredTab, type StoredTab } from '../changesets/stored-tab';

type WriteCall = Extract<KnowledgeSendDoorCall, { op: 'write' }>;

// Pages of one name looked at: a knowledgebase seldom holds two.
const PAGES_CHECKED_MAX = 10;

// The writing as it reads: each block's kind and words. A picture's zone is not writing.
const wordsOf = (blocks: readonly ArticleBlock[]): string[] =>
  blocks.flatMap((b) => {
    if (b.type === 'zone') return [];
    const { id: _id, ...rest } = b;
    const style = 'style' in b ? b.style : undefined;
    return [
      'runs' in b
        ? JSON.stringify([b.type, style ?? null, b.runs.map((r) => r.text).join('')])
        : JSON.stringify(rest),
    ];
  });

// How many times `section` stands in `page`, end to end.
function timesIn(page: readonly string[], section: readonly string[]): number {
  let times = 0;
  for (let at = 0; at + section.length <= page.length; at += 1) {
    if (!section.every((words, i) => page[at + i] === words)) continue;
    times += 1;
    at += section.length - 1;
  }
  return times;
}

async function candidates(
  env: DocumentEnv,
  documentId: string,
  call: WriteCall,
): Promise<StoredTab[]> {
  if ('page' in call.place) {
    const held = await readStoredTab(env, documentId, call.place.page);
    return held ? [held] : [];
  }
  const { title, parent } = call.place.newPage;
  const { results } = await env.DOCUMENT_DB.prepare(
    `SELECT t.id FROM tabs t JOIN document_tabs d ON d.tab_id = t.id
     WHERE d.document_id = ? AND t.name = ? AND instr(t.data, ?) > 0 LIMIT ?`,
  )
    .bind(
      documentId,
      capStoredName(title, null, 'tab'),
      JSON.stringify(call.sentFrom.link).slice(1, -1),
      PAGES_CHECKED_MAX,
    )
    .all<{ id: string }>();
  const pages = await Promise.all(results.map((r) => readStoredTab(env, documentId, r.id)));
  return pages.filter((p): p is StoredTab => !!p && (p.tab.parent ?? null) === (parent ?? null));
}

/** The page already holding this send's section unheard, or null when it is to be written. */
export async function standingSection(
  env: DocumentEnv,
  documentId: string,
  call: WriteCall,
  markdown: string,
): Promise<{ id: string; title: string } | null> {
  if (!call.known) return null;
  const read = articleFromMarkdown(markdown);
  if (!('blocks' in read)) return null;
  const section = wordsOf(read.blocks);
  if (section.length === 0) return null;
  for (const { tab } of await candidates(env, documentId, call)) {
    const heard = call.known.filter((id) => id === tab.id).length;
    const flow = Object.values(savedArticlesOf(tab))[0];
    if (flow && timesIn(wordsOf(flow.blocks), section) > heard)
      return { id: tab.id, title: tab.name };
  }
  return null;
}
