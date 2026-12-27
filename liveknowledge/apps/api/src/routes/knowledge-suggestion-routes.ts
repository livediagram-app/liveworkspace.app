// Edits suggested by agents over REST (docs/specs/030-knowledgebase/insights.md "Edits suggested by agents";
// docs/specs/024-agents/knowledgebase-for-agents.md `suggest_edit`):
//   POST /api/documents/<id>/pages/<tab>/suggestions   { reason, after, before? }: a Participant or an Editor, or
//                                                      an agent of one holding `suggest`
//   GET  /api/documents/<id>/suggestions               every role
//   POST /api/documents/<id>/suggestions/<sid>/accept  an Editor of the whole knowledgebase, in person: applied
//                                                      through the article write, in their name
//   POST /api/documents/<id>/suggestions/<sid>/dismiss the same
// A suggestion changes nothing until it is accepted, and accepting never verifies the page (nor unverifies it). Each
// of the three tells the open editors and arms the outbox (suggestions-changed.ts), so the page's marks and the
// owner's Inbox row follow (insights.md "On the page", "In the owner's Inbox").
import { readFrontMatter } from '@liveknowledge/document';
import { noteActivity } from '../knowledge/page-activity';
import { SUGGESTION_ADDED_EVENT } from '@liveknowledge/document/automations';
import { hearsKnowledge, queueSuggestion } from '../document-room/automations/knowledge-events';
import { routeWho } from '../document-room/automations/knowledge-who';
import { levelAtLeast, type SuggestEditRequest } from '@liveknowledge/api-schema';
import { appendTableRows, replacePassage } from '@liveknowledge/knowledge';
import { readStoredTab } from '../changesets/stored-tab';
import { notePageWrite } from '../knowledge/page-authors';
import { acceptedSuggestionWriter } from '../knowledge/page-writer';
import { submitPages } from '../changesets/pages';
import { noteSuggestionsChanged } from '../knowledge/suggestions-changed';
import { accountOf, readerOf } from '../knowledge/knowledge-caller';
import { pageFlowOf, pageMarkdownOf } from '../knowledge/page-read';
import { galleryPictures, newPictureIds, storedPictures } from '../knowledge/page-pictures';
import { grantOwnImages } from '../db/image-grants';
import {
  SUGGESTIONS_MAX_PENDING,
  SUGGESTION_MAX_CHARS,
  SUGGESTION_MAX_REASON_CHARS,
  addSuggestion,
  countSuggestions,
  listSuggestions,
  mintSuggestionId,
  readSuggestion,
  removeSuggestion,
  suggestionOf,
  type StoredSuggestion,
} from '../knowledge/suggestions';
import { getParticipant } from '../person/profiles';
import { conflict, forbidden, json, methodNotAllowed, noContent, notFound } from '../responses';
import type { DocumentDTO } from '../types';
import { authorOf } from './changesets';
import { requireOwner } from './context';
import type { KnowledgeRoute } from './knowledge-routes';

const refused = (status: number, error: string, message: string) =>
  json({ error, message }, { status });

// A suggestion already accepted, dismissed or pruned: its own code, so the Inbox reads it as already answered
// (one-explorer-contracts.md "Suggested edits").
const gone = () =>
  refused(404, 'suggestion_not_found', 'This suggestion was already accepted or dismissed.');

const PASSAGE_WORDS = {
  passage_not_found:
    'The page does not hold that passage. Send "before" exactly as the page reads now (read the page again), or leave it out to append.',
  passage_ambiguous:
    'The page holds that passage more than once. Send a longer "before" that sits in one place only.',
} as const;

const WOULD_EMPTY =
  "This removes all of the page's writing. Suggest a smaller passage, or ask a person to move the page to the Trash.";

/** Whether a page's Markdown holds no writing once a passage is out of it: nothing left but its title's front matter,
 *  headings and blank lines. Read line by line, never with one pattern over the whole. */
function emptied(markdown: string): boolean {
  // Past the front matter the page's title rides in, when the Markdown opens with it.
  const lines = (readFrontMatter(markdown)?.body ?? markdown).split('\n');
  return lines.every((line) => {
    const text = line.trim();
    return text === '' || text.startsWith('#');
  });
}

const titleOf = (document: DocumentDTO, tab: string) =>
  document.tabs.find((t) => t.id === tab)?.name ?? '';

/** The pending suggestions of pages the knowledgebase still holds, newest first. */
export async function pendingSuggestions(route: KnowledgeRoute, now: number) {
  const known = new Set(route.document.tabs.map((t) => t.id));
  return (await listSuggestions(route.ctx.env, now))
    .filter((s) => known.has(s.tab))
    .map((s) => suggestionOf(s, titleOf(route.document, s.tab)));
}

export async function handleSuggest(route: KnowledgeRoute, tab: string): Promise<Response> {
  const { ctx, document, grant } = route;
  // A Viewer, or a Viewer's agent, never suggests; nor does a visitor with no account to answer for it.
  if (!levelAtLeast(grant.role, 'participate') || !accountOf(ctx)) return forbidden();
  const body = (await ctx.request.json().catch(() => null)) as Partial<SuggestEditRequest> | null;
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
  const after = typeof body?.after === 'string' ? body.after.trim() : '';
  const before = typeof body?.before === 'string' ? body.before.trim() : '';
  if (!reason)
    return refused(400, 'no_reason', 'Send "reason": why the page should change, in a sentence.');
  if (reason.length > SUGGESTION_MAX_REASON_CHARS)
    return refused(
      400,
      'reason_too_long',
      `A reason is at most ${SUGGESTION_MAX_REASON_CHARS} characters.`,
    );
  // An empty "after" with "before" removes that passage (knowledgebase-for-agents.md "Removing a passage with
  // suggest_edit"); with neither there is nothing to suggest.
  if (!after && !before)
    return refused(
      400,
      'no_change',
      'Send "after": the Markdown to put in place of "before", or to append when "before" is left out. An empty "after" with "before" removes that passage.',
    );
  if (reason.length + before.length + after.length > SUGGESTION_MAX_CHARS)
    return refused(
      400,
      'suggestion_too_long',
      `A suggestion is at most ${SUGGESTION_MAX_CHARS.toLocaleString('en')} characters: suggest a smaller passage, or several suggestions.`,
    );
  const now = Date.now();
  // The page is read for a passage to replace, or for pictures to check against what it shows.
  const pictured = newPictureIds(after).length > 0;
  const stored = before || pictured ? await readStoredTab(ctx.env, document.id, tab) : null;
  if ((before || pictured) && !stored) return notFound();
  // Its pictures are the suggesting person's to place, checked now (knowledgebase-for-agents.md "Pictures in a page's
  // Markdown"): accepting places them as they are.
  // The suggesting person claims them as they suggest them (images.md "Placement grants"): accepted, the page serves
  // them to everyone who reads it; never accepted, a claim on a picture the page does not place serves nothing.
  let claim: { ids: string[]; person: string } | null = null;
  if (pictured) {
    const caller = ctx.resolveOwner();
    if (caller === null) return forbidden();
    const ids = newPictureIds(after, stored!.tab);
    const found = await galleryPictures(ctx, caller)(ids);
    if ('refusal' in found)
      return refused(found.refusal.status, found.refusal.code, found.refusal.message);
    claim = { ids, person: caller };
  }
  if (before) {
    const found = replacePassage(pageMarkdownOf(stored!.tab, document.tabs), before, after);
    if ('refusal' in found) return refused(400, found.refusal, PASSAGE_WORDS[found.refusal]);
    // A removal never empties a page: clearing one is a person's (its Trash), never one accepted suggestion.
    if (!after && emptied(found.markdown)) return refused(400, 'would_empty_page', WOULD_EMPTY);
  }
  const reader = readerOf(ctx);
  const agent =
    reader.kind === 'agent'
      ? reader.name
      : ((await getParticipant(ctx.env, accountOf(ctx)!))?.name ?? 'Someone');
  const suggestion: StoredSuggestion = {
    id: mintSuggestionId(),
    tab,
    agent,
    reason,
    kind: !before ? 'append' : after ? 'replace' : 'remove',
    before,
    after,
    createdAt: now,
  };
  if (!(await addSuggestion(ctx.env, suggestion)))
    return refused(
      409,
      'suggestions_full',
      `This knowledgebase already has ${SUGGESTIONS_MAX_PENDING} suggestions waiting for an Editor. Try again once some are accepted or dismissed.`,
    );
  if (claim && claim.ids.length > 0) await grantOwnImages(ctx.env, claim.ids, claim.person, now);
  // Agent Suggested a Change (docs/specs/013-workspace/automations.md): an agent's suggestion alone.
  if (reader.kind === 'agent' && hearsKnowledge(ctx.env, SUGGESTION_ADDED_EVENT))
    queueSuggestion(ctx.env, {
      id: suggestion.id,
      tab,
      reason,
      who: await routeWho(ctx),
    });
  await noteSuggestionsChanged(ctx.env, document.id, [tab]);
  // Recent's log (sidebar-views.md "The activity log"): a stream of suggestions folds as saves do.
  await noteActivity(ctx.env, {
    tabs: [tab],
    kind: 'suggested',
    who: {
      id: accountOf(ctx) ?? ctx.resolveOwner() ?? agent,
      ...(reader.kind === 'agent' ? { agent } : { name: agent }),
    },
    now,
  });
  console.info('[knowledge] suggested', {
    documentId: document.id,
    tabId: tab,
    suggestionId: suggestion.id,
    kind: suggestion.kind,
    chars: before.length + after.length,
  });
  return json(
    {
      suggestion: suggestionOf(suggestion, titleOf(document, tab)),
      pending: await countSuggestions(ctx.env, now),
    },
    { status: 201 },
  );
}

// How many times an accept works its change out again when the page was saved between its read and its write.
const ACCEPT_ATTEMPTS = 3;

async function handleAccept(route: KnowledgeRoute, id: string): Promise<Response> {
  const { ctx } = route;
  const owner = requireOwner(ctx);
  if (owner instanceof Response) return owner;
  const author = await authorOf(ctx, owner);
  for (let attempt = 1; attempt <= ACCEPT_ATTEMPTS; attempt += 1) {
    // Read again each time: another Editor's accept is one of the saves that may have come between.
    const suggestion = await readSuggestion(ctx.env, id, Date.now());
    if (!suggestion) return gone();
    const answered = await acceptOnce(route, suggestion, owner, author);
    if (answered) return answered;
  }
  return conflict('tab_busy');
}

/** The suggestion applied to the page as it is now, or null when the page was saved meanwhile. */
async function acceptOnce(
  route: KnowledgeRoute,
  suggestion: StoredSuggestion,
  owner: string,
  author: Awaited<ReturnType<typeof authorOf>>,
): Promise<Response | null> {
  const { ctx, document } = route;
  const { id } = suggestion;
  const stale = (message: string) => {
    console.info('[knowledge] suggestion stale', { documentId: document.id, suggestionId: id });
    return refused(409, 'suggestion_stale', message);
  };
  const stored = await readStoredTab(ctx.env, document.id, suggestion.tab);
  if (!stored) return stale('The page this suggestion was for is gone. Dismiss it.');
  const flow = pageFlowOf(stored.tab);
  let article: { article?: string; markdown: string; mode: 'replace' | 'append' };
  // Rows for a table already on the page join it: appended alone, rows with no header read as a line of pipes.
  const withRows =
    suggestion.kind === 'append'
      ? appendTableRows(pageMarkdownOf(stored.tab, document.tabs), suggestion.after)
      : null;
  if (withRows !== null) {
    article = { ...(flow ? { article: flow } : {}), markdown: withRows, mode: 'replace' };
  } else if (suggestion.kind === 'append') {
    article = { ...(flow ? { article: flow } : {}), markdown: suggestion.after, mode: 'append' };
  } else {
    const next = replacePassage(
      pageMarkdownOf(stored.tab, document.tabs),
      suggestion.before,
      suggestion.after,
    );
    if ('refusal' in next)
      return stale(
        'The passage this suggestion replaces has changed since it was made. Open the page to make the change by hand, or dismiss the suggestion.',
      );
    // The page shrank to the passage since: accepting the removal now would empty it.
    if (suggestion.kind === 'remove' && emptied(next.markdown))
      return stale(
        'Removing this passage now would leave the page with no writing. Open the page to change it by hand, or dismiss the suggestion.',
      );
    article = { ...(flow ? { article: flow } : {}), markdown: next.markdown, mode: 'replace' };
  }
  // One change in the acceptor's name, through the write every article write takes (changesets/pages.ts): it
  // touches the writing alone, so the page's verified state is as it was.
  const result = await submitPages({
    env: ctx.env,
    document,
    tabId: suggestion.tab,
    request: { article },
    author,
    tokenId: ctx.token?.id ?? null,
    pictures: storedPictures(ctx.env),
    baseRev: stored.rev,
  });
  if ('error' in result.body && result.body.error === 'tab_moved') return null;
  if (result.status !== 200 || !('tab' in result.body))
    return json(result.body, { status: result.status });
  // The words are the agent's, the acceptance the Editor's (verification.md "Made by a person or an agent").
  await notePageWrite(ctx.env, suggestion.tab, acceptedSuggestionWriter(owner, suggestion.agent));
  await removeSuggestion(ctx.env, id);
  await noteSuggestionsChanged(ctx.env, document.id, [suggestion.tab]);
  console.info('[knowledge] suggestion accepted', {
    documentId: document.id,
    tabId: suggestion.tab,
    suggestionId: id,
    rev: result.body.tab.rev,
  });
  return json({ tab: result.body.tab });
}

/** Null when the path is none of the whole-knowledgebase suggestion routes. */
export async function handleSuggestionRoutes(route: KnowledgeRoute): Promise<Response | null> {
  const { ctx, grant } = route;
  const { segments, request } = ctx;
  if (segments[3] !== 'suggestions') return null;
  if (segments.length === 4) {
    if (request.method !== 'GET') return methodNotAllowed();
    return json({ suggestions: await pendingSuggestions(route, Date.now()) });
  }
  const id = segments[4];
  if (segments.length !== 6 || !id) return null;
  if (segments[5] !== 'accept' && segments[5] !== 'dismiss') return null;
  if (request.method !== 'POST') return methodNotAllowed();
  // An Editor of the whole knowledgebase (insights.md "Share roles", Work Tracker 1362): a Participant's agent
  // suggests, and someone who may change every page decides; never a link confined to one page.
  if (grant.role !== 'edit' || grant.tabScope !== null) return forbidden();
  // A suggestion is for a person to accept or dismiss (knowledgebase-for-agents.md `suggest_edit`): an agent that
  // accepted one would rewrite a page it may not, a Verified one included.
  if (ctx.token)
    return refused(
      403,
      'needs_a_person',
      'A person accepts or dismisses a suggestion, never an agent.',
    );
  if (segments[5] === 'accept') return handleAccept(route, id);
  const dismissed = await readSuggestion(ctx.env, id, Date.now());
  await removeSuggestion(ctx.env, id);
  if (dismissed) await noteSuggestionsChanged(ctx.env, route.document.id, [dismissed.tab]);
  console.info('[knowledge] suggestion dismissed', {
    documentId: route.document.id,
    suggestionId: id,
  });
  return noContent();
}
