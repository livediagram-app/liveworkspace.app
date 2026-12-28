// A rule's step from another app on this knowledgebase (docs/specs/013-workspace/automations.md "Steps in other
// apps"; liveworkspace blueprint cross-app.md "The door"): Write a Page in a Knowledgebase, as the rule's author,
// through the knowledgebase's own create_page route (routes/knowledge-agent-routes.ts) with the author's grant, so the
// page is made, placed and told to everyone with the knowledgebase open exactly as an Editor's is. The request says
// it is a rule's (`automation` on its identity): the page is stamped Written by a Rule with the rule and the item
// it came from, its Owner is the author, and it is never verified. The pickers' read is the page tree.
import type { DocumentGrant } from '../../index-service';
import type {
  AutomationStepAnswer,
  AutomationStepDoorCall,
  AutomationTargetDescription,
  KbPageStep,
} from '@liveworkspace/index-client';
import { crossAppAuthor, takeCrossAppStep } from '@liveworkspace/automations/room';
import { getParticipant } from '../../person/profiles';
import type { DocumentEnv } from '../../types';
import { readDocumentOutline } from '../document-content';
import type { DocumentRoom } from '../document-room';
import { route } from '../document-room-doors';
import type { RouteIdentity } from '../document-route';
import { readStoredPages } from '../page-tree-store';
import { readStoredTab } from '../../changesets/stored-tab';
import { parseKnowledgeFields } from '@liveknowledge/knowledge';
import { documentTabUrl } from './kit-outline';

// The room's own requests: never on the network, the origin only names them.
const ROOM_ORIGIN = 'https://liveknowledge.internal';

/** The identity the knowledgebase's routes read for a rule's step: the author, on their grant, as a rule. */
export const automationIdentity = (
  author: string,
  grant: DocumentGrant,
  automation: NonNullable<RouteIdentity['automation']>,
): RouteIdentity => ({
  accountUserId: author,
  verifiedUserId: author,
  accountEmail: null,
  owner: author,
  token: null,
  workbench: null,
  teams: null,
  bearer: null,
  grant,
  automation,
});

const asJson = (body: unknown, method: string) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

type AttemptPage = { standing: { id: string; title: string; owned: boolean } } | { id?: string };

/** Where a person's attempt at a page stands (liveworkspace write-up.md "Pressing it again"): the page an earlier try
 *  wrote whose answer was lost, or the id to write it under. One since put in the Trash, or away from here, is passed
 *  over: the next id is a page of its own. No id left, or no attempt named: a new page, as a rule's is. */
async function attemptPage(
  env: DocumentEnv,
  documentId: string,
  newIds: readonly string[] | undefined,
): Promise<AttemptPage> {
  for (const id of newIds ?? []) {
    const stored = await readStoredTab(env, documentId, id);
    if (stored) {
      const owned = parseKnowledgeFields(stored.tab.knowledge).owner !== undefined;
      return { standing: { id, title: stored.tab.name, owned } };
    }
    const held = await env.DOCUMENT_DB.prepare('SELECT 1 AS held FROM tabs WHERE id = ?')
      .bind(id)
      .first('held');
    if (!held) return { id };
  }
  return {};
}

async function writePage(
  room: DocumentRoom,
  env: DocumentEnv,
  documentId: string,
  step: KbPageStep,
  identity: RouteIdentity,
  newIds?: readonly string[],
): Promise<AutomationStepAnswer> {
  const base = `${ROOM_ORIGIN}/api/documents/${encodeURIComponent(documentId)}/pages`;
  // Its Owner is the author: the one who answers for it until someone verifies it.
  const own = async (tab: string) => {
    const owned = await route(
      room,
      documentId,
      new Request(
        `${base}/${encodeURIComponent(tab)}/knowledge`,
        asJson({ owner: identity.owner }, 'PUT'),
      ),
      identity,
    );
    await owned.body?.cancel();
  };
  const wrote = (tab: string, title: string): AutomationStepAnswer => ({
    ok: true,
    text: `Wrote “${title}” in “${step.target.title || 'Untitled'}”`,
    link: documentTabUrl(env, documentId, tab),
  });
  const standing = async (place: AttemptPage): Promise<AutomationStepAnswer | null> => {
    if (!('standing' in place)) return null;
    const { id, title, owned } = place.standing;
    // The earlier try stopped between the page and its Owner.
    if (!owned) await own(id);
    console.info('[automations] page already written', { documentId, tabId: id });
    return wrote(id, title);
  };
  // A page standing is told only to someone who may write here now; the route below refuses anyone else.
  const mayWrite = identity.grant?.level === 'edit';
  const place = await attemptPage(env, documentId, mayWrite ? newIds : undefined);
  const already = await standing(place);
  if (already) return already;
  const id = 'id' in place ? place.id : undefined;
  const made = await route(
    room,
    documentId,
    new Request(
      base,
      asJson(
        {
          title: step.title,
          markdown: step.body,
          ...(step.parent ? { parent: step.parent } : {}),
          ...(id ? { id } : {}),
        },
        'POST',
      ),
    ),
    identity,
  );
  const body = (await made.json().catch(() => null)) as {
    page?: { tab?: string; title?: string };
    error?: string;
    message?: string;
  } | null;
  const tab = body?.page?.tab;
  if (made.status !== 201 || !tab) {
    // Two tries at once: the other wrote the page while this one was being made.
    if (made.status === 409 && id) {
      const now = await standing(await attemptPage(env, documentId, [id]));
      if (now) return now;
    }
    if (made.status === 403) return { ok: false, code: 'no_access', reason: '' };
    // A parent page named that is gone.
    if (made.status === 404)
      return { ok: false, code: 'target_gone', reason: 'The parent page is gone' };
    return { ok: false, code: 'failed', reason: body?.message || "Couldn't write the page" };
  }
  await own(tab);
  return wrote(tab, body.page?.title ?? step.title);
}

export async function itemAutomationStep(
  room: DocumentRoom,
  documentId: string,
  call: AutomationStepDoorCall,
  grant: DocumentGrant,
): Promise<AutomationStepAnswer> {
  room.bindDocument(documentId);
  if (!room.storedSchema()) return { ok: false, code: 'no_access', reason: '' };
  const env = room.requireEnv();
  const author = await crossAppAuthor(call.author, (id) => getParticipant(env, id));
  const identity = automationIdentity(call.author, grant, {
    rule: call.rule.name,
    from: call.from.title,
  });
  return takeCrossAppStep(
    env,
    call,
    { kb_page: (step) => writePage(room, env, documentId, step, identity, call.newIds) },
    author,
  );
}

export async function itemAutomationTarget(
  room: DocumentRoom,
  documentId: string,
): Promise<Pick<AutomationTargetDescription, 'pages'>> {
  const env = room.requireEnv();
  const [outline, tree] = await Promise.all([
    readDocumentOutline(env, documentId),
    readStoredPages(env, documentId),
  ]);
  const parents = new Map(tree.filter((p) => !p.connection).map((p) => [p.id, p.parent ?? null]));
  return {
    pages: outline.tabs
      .filter((t) => parents.has(t.id))
      .map((t) => ({ id: t.id, name: t.name, parent: parents.get(t.id) ?? null })),
  };
}

// The room's doors' shapes, so each of its methods stays a line or two (document-room.ts stays under 800 lines).
export type StepCall = AutomationStepDoorCall;
export type StepAnswer = AutomationStepAnswer;
export type TargetHere = Omit<AutomationTargetDescription, 'app' | 'title'>;
