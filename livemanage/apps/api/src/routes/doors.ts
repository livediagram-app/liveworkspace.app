// The doors the platform's own services knock on, each with its key, and the two an outside caller reaches with a secret
// or an email's link. There is none for a person's text: nothing in a file is read into search or a knowledgebase.
import { readFile } from '@livemanage/people';
import { starterFile } from '@livemanage/templates';
import { clientRateKey } from '@liveworkspace/api-kit/client-ip';
import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { serveItemHook, serveItemOptOut } from '@liveworkspace/automations/room';
import {
  handleInternalItems,
  importItemAs,
  itemFromTemplate,
  type ImportInput,
} from '@liveworkspace/index-app';
import { notifier } from '../email';
import { INDEX_APP, indexService } from '../index-service';
import { json, methodNotAllowed, notFound } from '../responses';
import type { Env } from '../types';
import { reportPhotos } from '../media';
import { roomOf } from './context';

const titleOf = (name: string) => capStoredName(name, null, 'person') || 'Untitled';

const importFor = (env: Env, input: ImportInput, source: 'import' | 'template' = 'import') =>
  importItemAs(
    indexService.clientFor(env, { kind: 'delegate', personId: input.owner, teams: [] }),
    INDEX_APP,
    input,
    {
      read: (file) => {
        const content = readFile(file);
        if (!content) return { ok: false, failure: 'invalid_file' };
        // It could name anyone's picture, and nobody is here to have been shown it.
        content.details.photo = null;
        return { ok: true, content };
      },
      title: titleOf,
      tabIds: async () => [],
      write: async (id, content, name) => {
        const start = { name, owner: input.owner, team: null };
        if (!(await roomOf(env, id).create(id, start, content)))
          throw new Error('person_not_empty');
      },
    },
    undefined,
    source,
  );

export const internalItems = (
  request: Request,
  env: Env,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<Response> =>
  handleInternalItems(request, {
    key: serviceKeys(env, 'INDEX_KEY'),
    exportKey: serviceKeys(env, 'MEDIA_KEY'),
    driveKey: serviceKeys(env, 'DRIVE_KEY'),
    dataExportKey: serviceKeys(env, 'DATA_EXPORT_KEY'),
    communityKey: serviceKeys(env, 'COMMUNITY_KEY'),
    waitUntil,
    verifyGrant: (grant, id) => indexService.verifyGrant(env, grant, id),
    handlers: {
      purge: async (id) => {
        await roomOf(env, id).purge(id);
        await reportPhotos(env, id, []).catch((error: unknown) =>
          console.warn('[media] photos not let go', { error: String(error) }),
        );
      },
      standing: (id, standing) => roomOf(env, id).takeStanding(id, standing),
      revoke: (id, codes) => roomOf(env, id).revoked(id, codes),
      renamed: (id, title) => roomOf(env, id).takeName(id, titleOf(title)),
      copy: async (from, to, tabId, copier, title) => {
        const text = tabId === null ? await roomOf(env, from).exportFile(from) : null;
        const file = text && readFile(text);
        if (!file || !copier.by) return 'not_found';
        const start = { name: titleOf(title ?? file.name), owner: copier.by, team: null };
        await roomOf(env, to).create(to, start, file);
        return { tabs: 0, items: file.records.length };
      },
      notice: async (id, notice) => {
        if (notice.type !== 'shared') await roomOf(env, id).joined(id, notice.personId);
      },
      accessRequested: (id, notice) =>
        Promise.all([
          notifier.notifyAccessRequested({ ...env, DB: undefined } as never, id, notice),
          roomOf(env, id).accessRequested(id, {
            id: notice.requesterId,
            name: notice.requesterName,
            requestId: notice.requestId,
          }),
        ]),
      accessGranted: (id, notice) => notifier.notifyAccessGranted(env, id, notice),
      anonymise: (id, personId, guestIds) => roomOf(env, id).anonymise(id, personId, guestIds),
      import: (input) => importFor(env, input),
      fromTemplate: (input) =>
        itemFromTemplate(input, starterFile, (file) => importFor(env, file, 'template')),
      // Never a picture of one: a card names who it is and stops there.
      export: async (id, { format, ifVersion }) =>
        format === 'file' ? roomOf(env, id).exported(id, ifVersion) : { status: 'not_found' },
    },
  });

const answers = { notFound, methodNotAllowed, json };

export const automationHook = (request: Request, env: Env): Promise<Response> =>
  serveItemHook(request, {
    limiter: env.WRITE_RATE_LIMITER,
    network: clientRateKey,
    answers,
    hook: (id, ruleId, call) => roomOf(env, id).incomingHook(id, ruleId, call),
  });

export const emailOptOut = (request: Request, env: Env): Promise<Response> =>
  serveItemOptOut(request, {
    limiter: env.WRITE_RATE_LIMITER,
    network: clientRateKey,
    answers,
    optOut: (id, token) => roomOf(env, id).emailOptOut(id, token),
  });
