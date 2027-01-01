// Agent changesets over REST (docs/specs/024-agents/agent-changesets.md; blueprint "Interfaces and
// contracts"):
//   POST /api/sites/<id>/tabs/<tabId>/changesets          refused: a site has no drawn elements to change
//   GET  /api/sites/<id>/changesets[?tab=&limit=]         the history, newest first
//   GET  /api/sites/<id>/changesets/<changesetId>         one, with its result lines
//   POST /api/sites/<id>/changesets/<changesetId>/revert  its inverse, as a new changeset
//
// The routes are @liveworkspace/api-core's (routes/changesets.ts); this binds them to this api's store, gates, submit
// and revert.

import { createChangesetRoutes } from '@liveworkspace/api-core/routes/changesets';
import {
  CHANGESET_LIST_DEFAULT,
  CHANGESET_LIST_MAX,
  NO_ELEMENTS_WORDS,
} from '@livesites/api-schema';
import { frontDoorOf } from '../changesets/front-door';
import { revertChangeset } from '../changesets/revert';
import {
  getChangeset,
  getChangesetPart,
  getSite,
  listChangesets,
  type ChangesetRecord,
} from '../db';
import { getParticipant } from '../accounts/profiles';
import { elementsRetired, json, notFound } from '../responses';
import { refreshAgentPresence } from '../room-client';
import type { SiteDTO } from '../types';
import {
  agentLevel,
  deniedEdit,
  gateEdit,
  gateGrant,
  gateRead,
  grantOn,
  missingSite,
  requireOwner,
  type SiteRouteContext,
} from './context';

export const { handleChangesetRoutes, refreshAfterWrite, refreshAfterRead, authorOf } =
  createChangesetRoutes<SiteRouteContext, SiteDTO, ChangesetRecord, never>({
    collection: 'sites',
    logId: 'siteId',
    limits: { default: CHANGESET_LIST_DEFAULT, max: CHANGESET_LIST_MAX },
    json,
    notFound,
    access: {
      requireOwner,
      gateRead,
      gateGrant,
      grantOn,
      gateWrite: gateEdit,
      deniedWrite: deniedEdit,
      writeRefusal: () => null,
      missingItem: missingSite,
      shownLevel: async (ctx, site, tabId) =>
        agentLevel(ctx, site.id, tabId, !!ctx.token?.readOnly),
    },
    store: {
      getItem: (...args) => getSite(...args),
      getChangeset: (...args) => getChangeset(...args),
      getChangesetPart: (...args) => getChangesetPart(...args),
      listChangesets: (...args) => listChangesets(...args),
      getParticipant: (...args) => getParticipant(...args),
    },
    submit: {
      // A changeset drew elements, and a site has none to draw (docs/specs/024-agents/site-for-agents.md "No drawn
      // elements"): refused, writing nothing, after the same gate as before, so it says nothing of a site out of reach.
      retired: (siteId, tabId) => {
        console.info('[changeset] elements-retired', { siteId, tabId });
        return elementsRetired(NO_ELEMENTS_WORDS);
      },
    },
    revert: ({ ctx, item, ...call }) =>
      revertChangeset({
        ...call,
        env: ctx.env,
        site: item,
        tokenName: ctx.token?.name ?? null,
        frontDoor: frontDoorOf(ctx.request),
      }),
    noteWrite: null,
    recordView: () => null,
    agentFields: () => ({}),
    showAgent: (env, siteId, agent) => refreshAgentPresence(env, { siteId, ...agent }),
  });
