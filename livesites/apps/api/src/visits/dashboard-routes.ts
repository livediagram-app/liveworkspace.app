// The site dashboard's doors (docs/specs/040-publishing/blueprints/site-dashboard.md "Doors"), under
// /api/sites/<id>/publish. publish-routes.ts has already held the caller to an Editor of the whole site, signed in.

import { PUBLISH_ERRORS, type PublishRefusal } from '@livesites/api-schema/publish';
import type { SiteAnswers, SiteVisits } from '@livesites/api-schema/site-visits';
import { readerFor } from '../connected/reader-env';
import { savedSite } from '../publish/publish-service';
import { ensurePublishSchema } from '../publish/publish-schema';
import { json, methodNotAllowed } from '../responses';
import { readOptionalBody, type SiteRouteContext } from '../routes/context';
import { deadLinks } from './dead-links';
import { siteAnswers } from './form-answers';

const DOORS = ['visits', 'answers', 'answers/seen', 'dead-links'] as const;
type Door = (typeof DOORS)[number];
export const isDashboardDoor = (rest: string): rest is Door =>
  (DOORS as readonly string[]).includes(rest);

const SECTION = /^[A-Za-z0-9_-]{1,100}$/;
const NO_STORE = { headers: { 'Cache-Control': 'no-store' } };

export async function handleDashboardDoor(
  door: Door,
  method: string,
  {
    ctx,
    siteId,
    db,
    person,
  }: { ctx: SiteRouteContext; siteId: string; db: D1Database; person: string },
): Promise<Response> {
  const { env } = ctx;
  const counts = env.VISITS;
  if (door === 'answers/seen') {
    if (method !== 'POST') return methodNotAllowed();
    const { sectionId } = await readOptionalBody(ctx.request);
    if (typeof sectionId !== 'string' || !SECTION.test(sectionId))
      return json(
        {
          error: 'not_found' satisfies (typeof PUBLISH_ERRORS)[number],
          message: 'Choose a form.',
        } satisfies PublishRefusal,
        { status: 400 },
      );
    counts?.markSeen(person, sectionId);
    return new Response(null, { status: 204 });
  }
  if (method !== 'GET') return methodNotAllowed();
  if (door === 'visits') {
    if (!counts)
      return json(
        {
          error: 'publishing_off',
          message: 'Visits aren’t counted here.',
        } satisfies PublishRefusal,
        { status: 503 },
      );
    return json(counts.read() satisfies SiteVisits, NO_STORE);
  }
  const site = await savedSite(db, siteId);
  if (door === 'answers') {
    const answers: SiteAnswers = site
      ? await siteAnswers(
          site,
          counts?.answers(person) ?? new Map(),
          readerFor(env, ctx.token || ctx.workbench ? null : ctx.bearer),
        )
      : { forms: [] };
    return json(answers, NO_STORE);
  }
  if (!site) return json({ links: [], checkedAt: null }, NO_STORE);
  await ensurePublishSchema(db);
  return json(
    await deadLinks(db, site, {
      mayAsk: async () =>
        !env.UNFURL_RATE_LIMITER ||
        (await env.UNFURL_RATE_LIMITER.limit({ key: `links:${person}` })).success,
    }),
    NO_STORE,
  );
}
