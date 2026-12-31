// Organisations that turned Community publishing off (liveworkspace/docs/specs/007-community/community.md "An
// organisation turns publishing off"). The switch is accounts'; what it last said is kept here, one row an organisation,
// so every public read can leave out its posts without asking anybody. Accounts nudges this service as a switch
// changes, with no key: the nudge names an organisation and nothing else, and accounts is asked what is true. The sweep
// asks about the organisations of the posts it checks, so a lost nudge is caught there.

import { bindingFetch } from '@liveworkspace/auth-client/binding-fetch';
import { ORGANISATIONS_TIMEOUT_MS } from './config';
import { accountsUrl, type Env } from './env';
import { badRequest, json, noContent, notFound } from './http';

const ID = /^[A-Za-z0-9_-]{1,128}$/;

/** Asks accounts about these organisations (at most its 100 a call) and keeps what it says; false when it can't say, and
 *  then nothing changes. */
export async function refreshOrganisations(env: Env, ids: readonly string[]): Promise<boolean> {
  if (ids.length === 0) return true;
  let organisations: unknown;
  try {
    const res = await bindingFetch(env.ACCOUNTS)(
      `${accountsUrl(env)}/api/account/community/organisations`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organisations: ids }),
        signal: AbortSignal.timeout(ORGANISATIONS_TIMEOUT_MS),
      },
    );
    if (!res.ok) throw new Error(`accounts answered ${res.status}`);
    ({ organisations } = (await res.json()) as { organisations?: unknown });
  } catch (error) {
    console.warn('[community] organisations unanswered', { error: String(error) });
    return false;
  }
  if (!Array.isArray(organisations)) return false;
  const known = (organisations as { id?: unknown; off?: unknown; at?: unknown }[]).flatMap((o) =>
    typeof o?.id === 'string' && typeof o.off === 'boolean' && Number.isFinite(o.at)
      ? [[o.id, o.off ? 1 : 0, o.at]]
      : [],
  );
  if (known.length === 0) return true;
  await env.COMMUNITY_DB.prepare(
    `INSERT INTO organisations (id, publishing_off, changed_at)
     SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]')
       FROM json_each(?) WHERE true
     ON CONFLICT (id) DO UPDATE SET publishing_off = excluded.publishing_off, changed_at = excluded.changed_at
       WHERE excluded.changed_at >= organisations.changed_at`,
  )
    .bind(JSON.stringify(known))
    .run();
  return true;
}

/** Whether nothing may be published for this organisation. One last heard to be off is asked about again first, so a
 *  switch just turned back on is never held up by a nudge that was lost; accounts silent, it stays off. */
export async function organisationOff(env: Env, organisation: string | null): Promise<boolean> {
  if (!organisation || !(await heardOff(env, organisation))) return false;
  await refreshOrganisations(env, [organisation]);
  return heardOff(env, organisation);
}

async function heardOff(env: Env, organisation: string): Promise<boolean> {
  const row = await env.COMMUNITY_DB.prepare(
    'SELECT publishing_off FROM organisations WHERE id = ?',
  )
    .bind(organisation)
    .first<{ publishing_off: number }>();
  return row?.publishing_off === 1;
}

/** `POST /organisations/<id>/publishing`: accounts' nudge that a switch changed. */
export async function handleOrganisationPublishing(
  request: Request,
  env: Env,
  path: string,
): Promise<Response> {
  const [, id, what, ...rest] = path.split('/').filter(Boolean);
  if (request.method !== 'POST' || what !== 'publishing' || rest.length > 0) return notFound();
  if (!id || !ID.test(id)) return badRequest('invalid_organisation');
  // Anyone could send one, so each organisation has a budget; it can only ever make this service ask what is true.
  if (env.COMMUNITY_RATE_LIMITER) {
    const { success } = await env.COMMUNITY_RATE_LIMITER.limit({ key: `organisation:${id}` });
    if (!success) return json({ error: 'rate_limited' }, { status: 429 });
  }
  if (!(await refreshOrganisations(env, [id])))
    return json({ error: 'accounts_unavailable' }, { status: 503 });
  console.info('[community] organisation asked');
  return noContent();
}
