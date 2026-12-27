// A page's labels changed by name over REST (docs/specs/024-agents/knowledgebase-for-agents.md "Labels for agents";
// blueprint docs/specs/030-knowledgebase/blueprints/page-labels.md "Interfaces and contracts"):
//   PUT /api/documents/<id>/pages/<page>/labels  { add?: string[], remove?: string[] }
// Each a label's name (ignoring case) or id. An added label the knowledgebase lacks is made, with the next unused
// colour, as the editor's picker makes one. A labeller's (an Editor or a Participant, in person or through a full
// token), at every AI Editing level: a label is how a page is found, not what it says, so the page's writing,
// verification and Updated stay as they were. Any made label is written first (merged into the labels as stored), then
// the page's ids; the open editors hear both as an editor's own change sends them.
import {
  LABEL_REFUSAL_WORDS,
  MAX_KNOWLEDGEBASE_LABELS,
  MAX_PAGE_LABELS,
  applyPageLabelEdit,
  pageLabelsOf,
  withTabLabels,
  type KnowledgeLabel,
  type PageLabelEditRefusal,
} from '@liveknowledge/document';
import type { PageLabelsResponse } from '@liveknowledge/api-schema';
import { changeKnowledgeLabels } from '../document-room/document-content';
import { readStoredTab } from '../changesets/stored-tab';
import { SUBMIT_ATTEMPTS } from '../changesets/submit';
import { pagesRoomOps, writeTabAtRev } from '../changesets/tab-fields';
import { relayPages } from '../room-client';
import { forbidden, json, notFound } from '../responses';
import { authorOf } from './changesets';
import { labelsPages, requireOwner } from './context';
import { relayKnowledgeSettings } from './knowledge-settings-routes';
import { LABEL_REFUSAL_STATUS } from './knowledge-label-routes';
import type { KnowledgeRoute } from './knowledge-routes';

const invalid = (message: string) => json({ error: 'invalid_body', message }, { status: 400 });

const SEND =
  'Send "add", "remove" or both: lists of label names, at most 100 each, for example { "add": ["Vegan"] }.';

/** The names a body's list holds, or null when it is not a list of strings within the limit. */
function namesOf(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_KNOWLEDGEBASE_LABELS) return null;
  const names = value.filter((v): v is string => typeof v === 'string');
  return names.length === value.length ? names : null;
}

/** The refusal of an edit, in words naming what it stopped at. */
function refusalOf(
  refusal: PageLabelEditRefusal,
  name: string | undefined,
  title: string,
  counts: { carries: number; removes: number; adds: number } | undefined,
  known: readonly string[],
): Response {
  if (refusal === 'page_label_limit' && counts) {
    const { carries, removes, adds } = counts;
    const over = carries - removes + adds - MAX_PAGE_LABELS;
    return json(
      {
        error: refusal,
        message: `A page carries at most ${MAX_PAGE_LABELS} labels. "${title}" has ${carries}, and this ${removes ? `takes off ${removes} and ` : ''}adds ${adds}: take ${over === 1 ? 'one' : over} off first.`,
      },
      { status: 409 },
    );
  }
  const message =
    refusal === 'unknown_label'
      ? known.length
        ? `No label is called "${name ?? ''}". Labels here: ${known.join(', ')}.`
        : 'This knowledgebase has no labels.'
      : name
        ? `"${name}": ${LABEL_REFUSAL_WORDS[refusal]}`
        : LABEL_REFUSAL_WORDS[refusal];
  return json({ error: refusal, message }, { status: LABEL_REFUSAL_STATUS[refusal] });
}

export async function handlePageLabels(route: KnowledgeRoute, tab: string): Promise<Response> {
  const { ctx, document, grant } = route;
  // A Viewer, a Viewer's token and a read-only one never label; a link confined to one page has no labels to change.
  if (!labelsPages(grant) || grant.tabScope !== null) return forbidden();
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const body: unknown = await ctx.request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return invalid(SEND);
  const add = namesOf((body as { add?: unknown }).add);
  const remove = namesOf((body as { remove?: unknown }).remove);
  if (!add || !remove || add.length + remove.length === 0) return invalid(SEND);
  const now = Date.now();
  // Over every attempt: a label one made is there already for the next, which would say it made none.
  const made = new Map<string, KnowledgeLabel>();
  for (let attempt = 1; attempt <= SUBMIT_ATTEMPTS; attempt += 1) {
    const stored = await readStoredTab(ctx.env, document.id, tab);
    if (!stored) return notFound();
    // The edit over the labels as stored now; labels it makes are written in the same turn, so a person's change at
    // the same moment lands too.
    const changed = await changeKnowledgeLabels(
      ctx.env,
      document.id,
      (labels) => {
        const edit = applyPageLabelEdit(labels, stored.tab.labels, { add, remove });
        // Nothing made: no settings write, the page's ids alone.
        return 'refusal' in edit || edit.made.length > 0 ? edit : { refusal: null, edit };
      },
      now,
    );
    if (!changed) return notFound();
    const { result, settings } = changed;
    if ('refusal' in result && result.refusal !== null) {
      console.info('[knowledge] page labels refused', {
        documentId: document.id,
        tabId: tab,
        code: result.refusal,
      });
      return refusalOf(
        result.refusal,
        result.name,
        stored.tab.name,
        result.counts,
        (document.knowledgeSettings.labels ?? []).map((l) => l.name),
      );
    }
    const edit = 'edit' in result ? result.edit : result;
    for (const label of edit.made) made.set(label.id, label);
    if (settings) await relayKnowledgeSettings(ctx.env, document, settings);
    const next = withTabLabels(stored.tab, edit.ids);
    if (next !== stored.tab) {
      const written = await writeTabAtRev(ctx.env, {
        documentId: document.id,
        tabId: tab,
        stored,
        next,
        author: await authorOf(ctx, owner),
        tokenId: ctx.token?.id ?? null,
        tokenName: ctx.token?.name ?? null,
      });
      if (written.kind === 'stale') {
        console.warn('[knowledge] page labels stale-retry', { documentId: document.id, attempt });
        continue;
      }
      if (written.kind === 'too_large')
        return json(
          { error: 'tab_too_large', message: 'The page is too large to change.' },
          { status: 413 },
        );
      await relayPages(
        ctx.env,
        document.id,
        pagesRoomOps(stored.tab, next, ['labels']),
        '[knowledge]',
      );
    }
    console.info('[knowledge] page labels', {
      documentId: document.id,
      tabId: tab,
      added: add.length,
      removed: remove.length,
      made: made.size,
      labels: edit.ids.length,
    });
    return json({
      page: { id: tab, title: stored.tab.name },
      labels: pageLabelsOf(edit.ids, edit.labels).map((l) => l.name),
      made: [...made.values()],
    } satisfies PageLabelsResponse);
  }
  return json(
    { error: 'tab_busy', message: 'The page kept changing; try again.' },
    { status: 409 },
  );
}
