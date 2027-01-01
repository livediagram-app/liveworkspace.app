// POST /api/documents/<id>/notify-action: email a teammate about an action just assigned to them on this document
// (docs/specs/012-collaboration/assigned-actions.md "The email"): @liveworkspace/api-core's route
// (routes/notify-action.ts), which makes every check, bound to this app's people, emails and notifications.

import { createNotifyAction } from '@liveworkspace/api-core/routes/notify-action';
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

export const handleNotifyAction = createNotifyAction({
  responses: { json, badRequest, forbidden, notFound },
  requireOwner,
  readBody,
  gateRead: (ctx: DocumentRouteContext, documentId) => gateRead(ctx, documentId),
  gateEdit: (ctx, documentId) => gateEdit(ctx, documentId),
  isAccount: isAccountOwner,
  badTarget: { message: 'bad tabId/elementId', said: 'after' },
  readMore: ({ due }) => {
    if (due === undefined || due === null || due === '') return { due: null };
    return typeof due === 'string' && DUE_DAY.test(due) ? { due } : 'bad due';
  },
  itemMeta: (...args) => getDocumentMeta(...args),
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
});
