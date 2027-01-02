// Send to Slide Deck and Send to Infographic on the index (liveworkspace/docs/specs/004-index/send-to.md "Where the
// new document lands"; blueprint "The route"): `POST /document-sends/documents` makes a new, empty livedocuments
// document of the person's own through livedocuments' template door, as New Plan makes a plan, for Describe a
// Document to draft in once it opens. Only the person's read of the source is needed; nothing of it is written.
//
//   POST /document-sends/documents   {kind, name, sourceId, attempt?}   → 201 {item, link}

import {
  isPrivateFile,
  DOCUMENT_SEND_TEMPLATES,
  readDocumentSendAsk,
} from '@liveworkspace/index-client';
import { loadItem } from './access';
import { callAppForJson } from './app-calls';
import { makeOnce } from './attempts';
import { isId } from './codec';
import { KIT_CREATE_TIMEOUT_MS } from './config';
import { appSiteOrigin } from './connection-rows';
import { isDelegate } from './connections';
import type { PersonContext } from './context';
import { badRequest, fail, forbidden, json, notFound, readObject } from './http';
import { overRunLimit } from './kits';
import { isInOwnSpace } from './my-work';
import { getItemRow, toItem } from './rows';

const DOCUMENT_APP = 'livedocuments' as const;

/** POST /document-sends/documents: an empty deck or infographic of the person's own, beside the source when it may be. */
export async function handleDocumentSends(ctx: PersonContext): Promise<Response> {
  const { env, request, segments, person } = ctx;
  if (request.method !== 'POST' || segments.length !== 2 || segments[1] !== 'documents')
    return notFound();
  // An account in person: an app acting for them, an agent or a guest keeps no document of its own here.
  if (isDelegate(person)) return forbidden();
  if (person.kind !== 'account') return forbidden('sign_in_required');
  const limited = await overRunLimit(env, `document-send:${person.id}`);
  if (limited) return limited;
  const ask = readDocumentSendAsk(await readObject(request));
  if (!ask) return badRequest();

  // The source: the person's own read, any level; one they cannot open answers as missing.
  const source = await loadItem(env, ask.sourceId, { person, share: null }, 'view');
  if (source instanceof Response) return source.status === 403 ? notFound() : source;
  if (isPrivateFile(source.row.app)) return badRequest('private_file');
  if (source.row.trashed_at !== null || source.row.archived_at !== null) return notFound();

  // Beside the source in the person's own My Work; at its top when the source is someone else's or a team's.
  const folderId = isInOwnSpace(source.row, person) ? source.row.folder_id : null;
  const template = DOCUMENT_SEND_TEMPLATES[ask.kind];
  const { answer: res } = await makeOnce(
    env,
    person,
    DOCUMENT_APP,
    ['document-send', source.row.id, ask.kind, ask.name],
    ask.attempt,
    (named) =>
      callAppForJson(
        env,
        DOCUMENT_APP,
        '/items/from-template',
        { owner: person.id, folderId, name: ask.name, template, ...named },
        KIT_CREATE_TIMEOUT_MS,
      ),
  );
  const id = res.ok ? res.body.id : undefined;
  const row = isId(id) ? await getItemRow(env, id) : null;
  if (!row || row.owner_id !== person.id || row.app !== DOCUMENT_APP) {
    console.warn('[document-send] not made', { error: res.ok ? 'invalid_item' : res.error });
    return fail(503, 'document_unavailable');
  }
  console.info('[document-send] made', { kind: ask.kind });
  const item = toItem(
    row,
    { level: 'edit', tabId: null, via: 'owner', code: null },
    { lastOpenedAt: null, hiddenFromRecent: false },
    person,
  );
  return json(
    { item, link: `${appSiteOrigin(env, DOCUMENT_APP)}/document/${encodeURIComponent(row.id)}` },
    { status: 201 },
  );
}
