// POST /api/documents/<id>/notify-action: email a teammate about an action just assigned to them on this document
// (docs/specs/012-collaboration/assigned-actions.md "The email"): @liveworkspace/api-core's route
// (routes/notify-action.ts), which makes every check, bound to this app's people, emails and notifications.

import {
  createActionNotices,
  createNotifyAction,
  type ActionNoticeBindings,
} from '@liveworkspace/api-core/routes/notify-action';
import type { DocumentEnv, DocumentDTO } from '../types';
import { isAccountOwner } from '../person/owner';
import { teamPeople } from '../person/notify';
import { getParticipant } from '../person/profiles';
import { documentUrl, elementUrl, itemReaders, pusher, pushItemOf, pushTag } from '../person/push';
import { getDocumentMeta } from '../db';
import { notifyActionAssigned } from '../email/notifications';
import { badRequest, forbidden, json, notFound } from '../responses';
import { gateEdit, gateRead, readBody, requireOwner, type DocumentRouteContext } from './context';

// The action's due day: a calendar day, as the action holds it.
const DUE_DAY = /^\d{4}-\d{2}-\d{2}$/;

type Item = Pick<DocumentDTO, 'id' | 'ownerId' | 'name'> & { teamId: string | null };

// Who is told of an assignment, and how, whichever way it comes: asked for (below), or a page's Save.
const notices: ActionNoticeBindings<DocumentEnv, Item, { due: string | null }> = {
  teamPeople: (...args) => teamPeople(...args),
  mayRead: (env, item, personId) => itemReaders.mayRead(env, item, personId),
  getParticipant: (...args) => getParticipant(...args),
  push: (env, { item, target, about, ...action }) =>
    pusher.pushActionAssigned(env, {
      ...action,
      item: pushItemOf(item),
      url: target
        ? elementUrl(env, item.id, target.tabId, target.elementId)
        : documentUrl(env, item.id),
      tag: pushTag(item.id, about),
    }),
  email: (env, { item, ...action }) =>
    notifyActionAssigned(env, { ...action, document: { id: item.id, name: item.name } }),
};

/** Tells of an assignment that waited in a page's draft, at its Save (tell-of-save.ts). */
export const tellAssigned = createActionNotices(notices);

/** A due day as the email names it, or null for anything else. */
export const dueDayOf = (due: unknown): string | null =>
  typeof due === 'string' && DUE_DAY.test(due) ? due : null;

export const handleNotifyAction = createNotifyAction<
  DocumentRouteContext,
  Item,
  { due: string | null }
>({
  ...notices,
  responses: { json, badRequest, forbidden, notFound },
  requireOwner,
  readBody,
  gateRead: (ctx: DocumentRouteContext, documentId) => gateRead(ctx, documentId),
  gateEdit: (ctx, documentId) => gateEdit(ctx, documentId),
  isAccount: isAccountOwner,
  badTarget: { message: 'bad tabId/elementId', said: 'after' },
  readMore: ({ due }) => {
    if (due === undefined || due === null || due === '') return { due: null };
    const day = dueDayOf(due);
    return day ? { due: day } : 'bad due';
  },
  itemMeta: (...args) => getDocumentMeta(...args),
});
