// The Publish panel's doors (docs/specs/040-publishing/blueprints/publish-api.md "Doors"), under
// /api/sites/<id>/publish, answered inside the site's Durable Object after the grant. Who may do what is the
// grant's: a Participant reads the panel, an Editor publishes and rolls back, and only the owner (a grant without a
// share code: the owner, or a team member through the team) changes the address, unpublishes or adds a domain.

import {
  DOMAIN_REFUSAL_TEXT,
  NAME_REFUSAL_TEXT,
  normaliseHostname,
  validateCustomDomain,
  type NameRefusal,
} from '@livesites/site-build';
import {
  PUBLISH_EVENTS_TYPE,
  type PublishEvent,
  type PublishRefusal,
  type PublishStatus,
} from '@livesites/api-schema/publish';
import { getParticipant } from '../accounts/profiles';
import { getSiteMeta, publishablePlacedImageIds } from '../db';
import { json } from '../responses';
import type { Env } from '../types';
import { grantOn, readOptionalBody, type SiteRouteContext } from '../routes/context';
import {
  createCustomHostname,
  deleteCustomHostname,
  dnsRecordsOf,
  domainStateOf,
  DUPLICATE_HOSTNAME,
  findCustomHostname,
  getCustomHostname,
  refreshCustomHostname,
  SaasError,
  type CustomHostname,
  type SaasConfig,
} from './cloudflare-saas';
import { DOMAIN_CHECK_FLOOR_MS } from './constants';
import { readerFor } from '../connected/reader-env';
import { indexFor } from '../index-service';
import { cnameTargetOf, customDomainsOn, ourDomains, publishingOn } from './publish-env';
import { PublishFailure, rollBack, savedSite, type RegistryApi } from './publish-service';
import { publishStatus } from './publish-status';
import { unreachablePlans } from './site-contact';
import { samplePublishWarnings } from '@livesites/edit-operations';
import { publishContextOf } from './publish-context';
import { inTurn, publishRunning, runPublish } from './run-publish';
import { statusFor } from './status-for';
import { handleTimedDoor, isTimedDoor } from './timed/timed-routes';
import { timedStatus } from './timed/timed-status';
import { handleDashboardDoor, isDashboardDoor } from '../visits/dashboard-routes';

const alreadyRunning = () =>
  refuse(409, { error: 'publish_running', message: 'This site is being published already.' });

const domainTaken = () =>
  refuse(409, {
    error: 'domain_taken',
    message: 'That domain is used by another livesites site.',
  });

const takenDown = () =>
  refuse(403, {
    error: 'taken_down',
    message: 'This site was taken down, so a domain can’t be added to it.',
  });

const publishFirst = () =>
  refuse(409, { error: 'not_published', message: 'Publish the site first.' });

/** The name a publish is signed with. */
const nameOf = async (env: Env, userId: string) =>
  (await getParticipant(env, userId).catch(() => null))?.name ?? null;

function refuse(status: number, body: PublishRefusal): Response {
  return json(body, {
    status,
    ...(body.retryAfter ? { headers: { 'Retry-After': String(body.retryAfter) } } : {}),
  });
}

const FORBIDDEN = (message = 'You can’t do that on this site.') =>
  refuse(403, { error: 'forbidden', message });

type Access = { participate: boolean; edit: boolean; manage: boolean; signedIn: boolean };

function accessOf(ctx: SiteRouteContext, siteId: string): Access {
  const grant = grantOn(ctx, siteId);
  const level = grant?.role ?? null;
  // A tab-scoped link reaches one tab, never the whole site.
  const whole = grant !== null && grant.tabScope === null;
  const signedIn = ctx.verifiedUserId !== null;
  const participate = whole && (level === 'participate' || level === 'edit');
  const edit = whole && level === 'edit';
  return {
    participate: participate || edit,
    edit,
    manage: edit && signedIn && grant.shareCode === null,
    signedIn,
  };
}

export function saasOf(
  env: Pick<Env, 'CUSTOM_DOMAINS' | 'SAAS_ZONE_ID' | 'CLOUDFLARE_SAAS_TOKEN'>,
): SaasConfig | null {
  if (!customDomainsOn(env)) return null;
  return { zoneId: env.SAAS_ZONE_ID!, token: env.CLOUDFLARE_SAAS_TOKEN! };
}

type NameRefused = NameRefusal | 'taken';

const nameRefusalText = (reason: NameRefused): string =>
  reason === 'taken' ? 'That address is taken. Try another.' : NAME_REFUSAL_TEXT[reason];

function nameRefusal(reason: NameRefused): Response {
  const message = nameRefusalText(reason);
  return reason === 'taken'
    ? refuse(409, { error: 'name_taken', message })
    : refuse(400, { error: 'name_invalid', reason, message });
}

function failureResponse(err: PublishFailure): Response {
  return refuse(err.status, {
    error: err.error,
    message: err.message,
    ...(err.extra.reason ? { reason: err.extra.reason } : {}),
    ...(err.extra.problems ? { problems: err.extra.problems } : {}),
    ...(err.extra.retryAfter ? { retryAfter: err.extra.retryAfter } : {}),
  });
}

/** Answers /api/sites/<id>/publish/…, or null for any other path. */
export async function handlePublishRoutes(ctx: SiteRouteContext): Promise<Response | null> {
  const { segments, request, env } = ctx;
  if (segments[1] !== 'sites' || segments[3] !== 'publish') return null;
  const siteId = segments[2]!;
  const rest = segments.slice(4).join('/');
  const method = request.method;

  const access = accessOf(ctx, siteId);
  if (!access.participate) return refuse(404, { error: 'not_found', message: 'No such site.' });
  if (!publishingOn(env))
    return refuse(503, { error: 'publishing_off', message: 'Publishing isn’t set up here.' });
  const meta = await getSiteMeta(env, siteId);
  if (!meta) return refuse(404, { error: 'not_found', message: 'No such site.' });
  const { pc, registry, pro } = await publishContextOf(env, siteId, meta);
  const can: PublishStatus['can'] = {
    publish: access.edit && access.signedIn,
    manage: access.manage,
    signedIn: access.signedIn,
  };
  const status = async () => {
    const now = await publishStatus(pc, {
      can,
      customDomainsAvailable: saasOf(env) !== null,
      siteName: meta.name,
    });
    return statusFor(
      { ...now, ...(await timedStatus(env, { live: now.state === 'live', edit: access.edit })) },
      access,
    );
  };

  // A change made: every open editor reads the status again (publishing.md "An open editor keeps up").
  const changed = async () => {
    env.PUBLISH_CHANGED?.();
    return json(await status());
  };

  // Every change needs an account: a guest is asked to sign in, unless signing in would not let them either.
  const needs = (level: 'edit' | 'manage'): Response | null => {
    if (!access.edit) return FORBIDDEN();
    if (!access.signedIn)
      return refuse(403, { error: 'sign_in_required', message: 'Sign in to publish.' });
    if (level === 'manage' && !access.manage) return FORBIDDEN();
    return null;
  };

  try {
    if (rest === '' && method === 'GET') return json(await status());

    if (rest === '' && method === 'POST') {
      const refused = needs('edit');
      if (refused) return refused;
      if (
        env.PUBLISH_RATE_LIMITER &&
        !(await env.PUBLISH_RATE_LIMITER.limit({ key: ctx.verifiedUserId! })).success
      )
        return refuse(429, {
          error: 'publish_limited',
          message: 'Too many publishes. Try again in a minute.',
          retryAfter: 60,
        });
      if (publishRunning(siteId)) return alreadyRunning();
      const body = await readOptionalBody(request);
      const name = typeof body.name === 'string' ? body.name : undefined;
      // A first publish's address may be changed only by the owner later; claiming one is an Editor's first publish.
      pc.pictures = { ...pc.pictures, placed: await publishablePlacedImageIds(env, siteId) };
      // Connected sources are read as the person publishing (connected-content.md "Publishing").
      pc.connected = readerFor(env, ctx.bearer);
      // A file's link is read as a visitor's would be: by nobody, so it says what they will be given.
      pc.visitorIndex = indexFor(env, {
        kind: 'bearer',
        token: null,
        visitor: request.headers.get('CF-Connecting-IP'),
      });
      const by = ctx.verifiedUserId!;
      const byName = await nameOf(env, by);
      const streamed = (request.headers.get('accept') ?? '').includes(PUBLISH_EVENTS_TYPE);
      // The covered parts whose own words show from now on (timed-changes.md "These Words Are Covered").
      const mine = Array.isArray(body.mine)
        ? body.mine.filter((k): k is string => typeof k === 'string').slice(0, 200)
        : [];
      const input = { name, by, byName, ...(mine.length ? { mine } : {}) };
      if (!streamed) {
        const done = await runPublish(env, pc, input, () => {});
        // Only an agent asks for one answer: the Publish panel streams, and shows its own notes. Sample text and
        // buttons with no link are the agent's to hear of (site-for-agents.md "publish_site").
        return json({
          status: await status(),
          warnings: [...done.warnings, ...samplePublishWarnings(done.site)],
        });
      }
      const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();
      const send = (e: PublishEvent) =>
        writer.write(encoder.encode(`${JSON.stringify(e)}\n`)).catch(() => {});
      const run = (async () => {
        try {
          const done = await runPublish(env, pc, input, (e) => void send(e));
          await send({ type: 'done', status: await status(), warnings: done.warnings });
        } catch (err) {
          const f = err instanceof PublishFailure ? err : null;
          if (!f) console.error('[publish] failed', { siteId, reason: String(err) });
          await send({
            type: 'failed',
            error: f?.error ?? 'publish_failed',
            message:
              f?.message ??
              'Publishing didn’t finish. Nothing changed on the live site. Try again.',
            ...(f?.extra.problems ? { problems: f.extra.problems } : {}),
            ...(f?.extra.retryAfter ? { retryAfter: f.extra.retryAfter } : {}),
          });
        } finally {
          await writer.close().catch(() => {});
        }
      })();
      ctx.waitUntil?.(run);
      return new Response(readable, {
        headers: {
          'Content-Type': `${PUBLISH_EVENTS_TYPE}; charset=utf-8`,
          'Cache-Control': 'no-store',
        },
      });
    }

    // The Contact forms whose plan its chooser can no longer edit (section-library.md "Who chose the plan").
    if (rest === 'contact-reach' && method === 'GET') {
      if (!access.edit) return FORBIDDEN();
      const site = await savedSite(pc.db, siteId);
      const unreachable = site ? await unreachablePlans(env, site, meta.ownerId, siteId) : [];
      return json({ unreachable }, { headers: { 'Cache-Control': 'no-store' } });
    }

    // The site dashboard's own reads (site-dashboard.md "Who sees it"): an Editor's, signed in, as publishing is.
    if (isDashboardDoor(rest)) {
      const refused = needs('edit');
      if (refused) return refused;
      const answer = await handleDashboardDoor(rest, method, {
        ctx,
        siteId,
        db: pc.db,
        person: ctx.verifiedUserId!,
      });
      if (answer) return answer;
    }

    if (rest === 'rollback' && method === 'POST') {
      const refused = needs('edit');
      if (refused) return refused;
      const body = await readOptionalBody(request);
      if (typeof body.buildId !== 'string')
        return refuse(400, { error: 'not_found', message: 'Choose a version.' });
      if (publishRunning(siteId)) return alreadyRunning();
      const by = ctx.verifiedUserId!;
      const byName = await nameOf(env, by);
      const buildId = body.buildId;
      await inTurn(siteId, async () => {
        const parts = (await env.TIMED?.partsFor([])) ?? [];
        const back = await rollBack(pc, { buildId, by, byName, parts });
        await env.TIMED?.rolledBack(back.gone);
      });
      return changed();
    }

    if (rest === 'unpublish' && method === 'POST') {
      const refused = needs('manage');
      if (refused) return refused;
      const reg = await registry.site(siteId);
      if (!reg)
        return refuse(409, { error: 'not_published', message: 'This site isn’t published.' });
      await registry.unpublish(siteId);
      return changed();
    }

    // Timed changes (timed-changes.md "Who may do what"): an Editor's, signed in, as publishing is.
    if (isTimedDoor(rest)) {
      const refused = needs('edit');
      if (refused) return refused;
      const person = ctx.verifiedUserId!;
      return await handleTimedDoor(rest, method, {
        ctx,
        env,
        pc,
        hand: async () => ({ id: person, name: await nameOf(env, person) }),
        changed,
      });
    }

    if (rest === 'address' && method === 'GET') {
      if (!access.edit) return FORBIDDEN();
      const name = (new URL(request.url).searchParams.get('name') ?? '').trim().toLowerCase();
      const check = await registry.checkName(name, siteId);
      return json(
        check.ok
          ? { name, ok: true }
          : { name, ok: false, reason: check.reason, message: nameRefusalText(check.reason) },
      );
    }

    if (rest === 'address' && method === 'PUT') {
      const refused = needs('manage');
      if (refused) return refused;
      const body = await readOptionalBody(request);
      const renamed = await registry.changeName(
        siteId,
        typeof body.name === 'string' ? body.name : '',
      );
      if (!renamed.ok) {
        if (renamed.reason === 'not_published') return publishFirst();
        return nameRefusal(renamed.reason);
      }
      return changed();
    }

    if (rest === 'badge' && method === 'PUT') {
      const refused = needs('manage');
      if (refused) return refused;
      if (pro === false)
        return refuse(403, {
          error: 'custom_domain_needs_pro',
          message: 'Hiding "Made with livesites" is part of Pro.',
          owner: meta.ownerId,
        });
      const body = await readOptionalBody(request);
      if (!(await registry.site(siteId))) return publishFirst();
      await registry.setBadge(siteId, body.show !== false);
      return changed();
    }

    if (rest.startsWith('domain')) {
      const saas = saasOf(env);
      if (!saas)
        return refuse(404, { error: 'not_found', message: 'Custom domains aren’t set up here.' });
      return await domainDoor(rest, method, {
        ctx,
        siteId,
        registry,
        saas,
        pro,
        needs,
        status,
        access,
        meta,
      });
    }
  } catch (err) {
    if (err instanceof PublishFailure) return failureResponse(err);
    if (err instanceof SaasError) {
      console.warn('[publish] cloudflare refused', {
        siteId,
        status: err.status,
        code: err.code,
      });
      return refuse(502, {
        error: 'cloudflare_failed',
        message: 'The domain service didn’t answer. Try again in a minute.',
      });
    }
    throw err;
  }
  return refuse(404, { error: 'not_found', message: 'No such door.' });
}

type DomainDeps = {
  ctx: SiteRouteContext;
  siteId: string;
  registry: RegistryApi;
  saas: SaasConfig;
  pro: boolean | null;
  needs: (level: 'edit' | 'manage') => Response | null;
  status: () => Promise<PublishStatus>;
  access: Access;
  meta: { ownerId: string };
};

function domainUpdateOf(h: CustomHostname, target: string) {
  const { state, detail } = domainStateOf(h);
  return { state, detail, records: JSON.stringify(dnsRecordsOf(h, target)) };
}

async function domainDoor(rest: string, method: string, d: DomainDeps): Promise<Response> {
  const { ctx, siteId, registry, saas } = d;
  const target = cnameTargetOf(ctx.env);

  if (rest === 'domain' && method === 'POST') {
    const refused = d.needs('manage');
    if (refused) return refused;
    if (d.pro === false)
      return refuse(403, {
        error: 'custom_domain_needs_pro',
        message: 'Custom domains are part of Pro.',
        owner: d.meta.ownerId,
      });
    const reg = await registry.site(siteId);
    if (!reg?.name) return publishFirst();
    if (reg.state === 'taken-down') return takenDown();
    const body = await readOptionalBody(ctx.request);
    const hostname = normaliseHostname(typeof body.hostname === 'string' ? body.hostname : '');
    const refusal = validateCustomDomain(hostname, ourDomains(ctx.env));
    if (refusal)
      return refuse(400, {
        error: 'domain_invalid',
        reason: refusal,
        message: DOMAIN_REFUSAL_TEXT[refusal],
      });
    const holder = await registry.siteOfHost(hostname);
    if (holder && holder !== siteId) return domainTaken();
    // A different domain the site had goes first.
    if (reg.domain && reg.domain.hostname !== hostname && reg.domain.cfId)
      await deleteCustomHostname(saas, reg.domain.cfId);
    let created: CustomHostname;
    try {
      created = await createCustomHostname(saas, hostname);
    } catch (err) {
      // One a failed earlier attempt left on the zone is adopted, once the registry has said it's no other site's.
      if (!(err instanceof SaasError && err.code === DUPLICATE_HOSTNAME)) throw err;
      const found = await findCustomHostname(saas, hostname);
      if (!found) throw err;
      created = found;
    }
    const set = await registry.setDomain(siteId, {
      hostname,
      cfId: created.id,
      ...domainUpdateOf(created, target),
    });
    if (!set.ok) {
      await deleteCustomHostname(saas, created.id);
      if (set.reason === 'taken_down') return takenDown();
      return set.reason === 'taken' ? domainTaken() : publishFirst();
    }
    return json(await d.status());
  }

  if (rest === 'domain/check' && method === 'POST') {
    // It writes what it finds, so it is an Editor's.
    if (!d.access.edit) return FORBIDDEN();
    const reg = await registry.site(siteId);
    if (!reg?.domain?.cfId)
      return refuse(404, { error: 'not_found', message: 'This site has no custom domain.' });
    const since = Date.now() - (reg.domain.checkedAt ?? 0);
    if (since < DOMAIN_CHECK_FLOOR_MS) {
      const retryAfter = Math.ceil((DOMAIN_CHECK_FLOOR_MS - since) / 1000);
      return json(await d.status(), { headers: { 'Retry-After': String(retryAfter) } });
    }
    // Refreshing asks Cloudflare to look now; its answer can lag, so the read after is what's shown.
    if (reg.domain.state !== 'live')
      await refreshCustomHostname(saas, reg.domain.cfId).catch(() => null);
    const now = await getCustomHostname(saas, reg.domain.cfId);
    await registry.updateDomain(siteId, domainUpdateOf(now, target));
    return json(await d.status());
  }

  if (rest === 'domain' && method === 'DELETE') {
    const refused = d.needs('manage');
    if (refused) return refused;
    const reg = await registry.site(siteId);
    if (reg?.domain?.cfId) await deleteCustomHostname(saas, reg.domain.cfId);
    await registry.removeDomain(siteId);
    return json(await d.status());
  }

  return refuse(404, { error: 'not_found', message: 'No such door.' });
}
