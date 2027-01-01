// POST /api/sites/<id>/notify-action: email a teammate about an action just assigned to them on this site
// (docs/specs/012-collaboration/assigned-actions.md "The email"): @liveworkspace/api-core's route
// (routes/notify-action.ts), which makes every check, bound to this app's people, emails and notifications.

import { createNotifyAction } from '@liveworkspace/api-core/routes/notify-action';
import { isAccountOwner } from '../accounts/client';
import { teamPeople } from '../accounts/notify';
import { getParticipant } from '../accounts/profiles';
import {
  siteItemUrl,
  elementUrl,
  itemReaders,
  pusher,
  pushItemOf,
  pushTag,
} from '../accounts/push';
import { getSiteMeta } from '../db';
import { notifyActionAssigned } from '../email/notifications';
import { badRequest, forbidden, json, notFound } from '../responses';
import { gateEdit, gateRead, readBody, requireOwner, type SiteRouteContext } from './context';

export const handleNotifyAction = createNotifyAction({
  responses: { json, badRequest, forbidden, notFound },
  requireOwner,
  readBody,
  gateRead: (ctx: SiteRouteContext, siteId) => gateRead(ctx, siteId),
  gateEdit: (ctx, siteId) => gateEdit(ctx, siteId),
  isAccount: isAccountOwner,
  badTarget: { message: 'invalid tabId/elementId', said: 'first' },
  readMore: () => ({}),
  itemMeta: (...args) => getSiteMeta(...args),
  teamPeople: (...args) => teamPeople(...args),
  mayRead: (env, item, personId) => itemReaders.mayRead(env, item, personId),
  getParticipant: (...args) => getParticipant(...args),
  push: (env, { item, target, about, ...action }) =>
    pusher.pushActionAssigned(env, {
      ...action,
      item: pushItemOf(item),
      url: target
        ? elementUrl(env, item.id, target.tabId, target.elementId)
        : siteItemUrl(env, item.id),
      tag: pushTag(item.id, about),
    }),
  email: (env, { item, ...action }) =>
    notifyActionAssigned(env, { ...action, site: { id: item.id, name: item.name } }),
});
