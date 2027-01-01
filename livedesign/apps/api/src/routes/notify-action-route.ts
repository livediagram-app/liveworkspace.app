// POST /api/designs/<id>/notify-action: email a teammate about an action just assigned to them on this design
// (docs/specs/012-collaboration/assigned-actions.md "The email"): @liveworkspace/api-core's route
// (routes/notify-action.ts), which makes every check, bound to this app's people, emails and notifications.

import { createNotifyAction } from '@liveworkspace/api-core/routes/notify-action';
import { isAccountOwner } from '../accounts/client';
import { teamPeople } from '../accounts/notify';
import { getParticipant } from '../accounts/profiles';
import { designUrl, elementUrl, itemReaders, pusher, pushItemOf, pushTag } from '../accounts/push';
import { getDesignMeta } from '../db';
import { notifyActionAssigned } from '../email/notifications';
import { badRequest, forbidden, json, notFound } from '../responses';
import { gateEdit, gateRead, readBody, requireOwner, type DesignRouteContext } from './context';

export const handleNotifyAction = createNotifyAction({
  responses: { json, badRequest, forbidden, notFound },
  requireOwner,
  readBody,
  gateRead: (ctx: DesignRouteContext, designId) => gateRead(ctx, designId),
  gateEdit: (ctx, designId) => gateEdit(ctx, designId),
  isAccount: isAccountOwner,
  badTarget: { message: 'invalid tabId/elementId', said: 'first' },
  readMore: () => ({}),
  itemMeta: (...args) => getDesignMeta(...args),
  teamPeople: (...args) => teamPeople(...args),
  mayRead: (env, item, personId) => itemReaders.mayRead(env, item, personId),
  getParticipant: (...args) => getParticipant(...args),
  push: (env, { item, target, about, ...action }) =>
    pusher.pushActionAssigned(env, {
      ...action,
      item: pushItemOf(item),
      url: target
        ? elementUrl(env, item.id, target.tabId, target.elementId)
        : designUrl(env, item.id),
      tag: pushTag(item.id, about),
    }),
  email: (env, { item, ...action }) =>
    notifyActionAssigned(env, { ...action, design: { id: item.id, name: item.name } }),
});
