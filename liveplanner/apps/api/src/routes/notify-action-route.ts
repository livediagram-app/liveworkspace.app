// POST /api/projects/<id>/notify-action: email a teammate about an action just assigned to them on this plan
// (docs/specs/012-collaboration/assigned-actions.md "The email"): @liveworkspace/api-core's route
// (routes/notify-action.ts), which makes every check, bound to this app's people, emails and notifications.

import { createNotifyAction } from '@liveworkspace/api-core/routes/notify-action';
import { isAccountId } from '@liveworkspace/auth-client';
import { teamPeople } from '../person/notify';
import { getParticipant } from '../person/profiles';
import { elementUrl, itemReaders, pusher, pushItemOf, pushTag } from '../person/push';
import { getProjectMeta } from '../db';
import { appBaseUrl } from '../email/client';
import { notifyActionAssigned } from '../email/notifications';
import { badRequest, forbidden, json, notFound } from '../responses';
import { gateEdit, gateRead, readBody, requireOwner, type PlanRouteContext } from './context';

export const handleNotifyAction = createNotifyAction({
  responses: { json, badRequest, forbidden, notFound },
  requireOwner,
  readBody,
  gateRead: (ctx: PlanRouteContext, projectId) => gateRead(ctx, projectId),
  gateEdit: (ctx, projectId) => gateEdit(ctx, projectId),
  isAccount: isAccountId,
  badTarget: null,
  readMore: () => ({}),
  itemMeta: (...args) => getProjectMeta(...args),
  teamPeople: (...args) => teamPeople(...args),
  mayRead: (env, item, personId) => itemReaders.mayRead(env, item, personId),
  getParticipant: (...args) => getParticipant(...args),
  push: (env, { item, target, about, ...action }) =>
    pusher.pushActionAssigned(env, {
      ...action,
      item: pushItemOf(item),
      url: target
        ? elementUrl(env, item.id, target.tabId, target.elementId)
        : `${appBaseUrl(env)}/project/${encodeURIComponent(item.id)}`,
      tag: pushTag(item.id, about),
    }),
  email: (env, { item, ...action }) =>
    notifyActionAssigned(env, { ...action, project: { id: item.id, name: item.name } }),
});
