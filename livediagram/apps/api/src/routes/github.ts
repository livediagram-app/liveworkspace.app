// livediagram's GitHub App (docs/specs/027-repositories/github-diagrams.md "Connecting", "The App"; blueprint
// "Doors").
//
// Two doors GitHub itself opens, answered before identity: `POST /api/github/webhook`, a signed delivery, and
// `GET /api/github/callback`, where a person lands after signing in to GitHub or installing the App. The state in that
// address is half of a secret; the other half, and whose it is, are in a cookie only the browser that started holds,
// so a link somebody was sent finishes nothing.
//
// And a signed-in person's own: their connections, starting a trip to GitHub, and disconnecting. With the App's
// settings missing every one answers 404.
import type {
  GithubAccountResponse,
  GithubOutcome,
  GithubStartResponse,
} from '@livediagram/api-schema';
import {
  CONNECT_STATE_TTL_MS,
  connectStateHash,
  cookieOf,
  GITHUB_CALLBACK_PATH,
  githubId,
  isUrlSafe,
  newStateSecret,
  readSignedDelivery,
  STATE_SECRET_LENGTH,
  stateCookie,
  stateCookieName,
} from '@liveworkspace/github-app';
import { logRefusal } from '@liveworkspace/api-kit/refusal-log';
import { CONNECT_NEEDS_PRO, connectNeedsPro, documentOf } from '../github/connect-tier';
import { disconnectGithub } from '../github/disconnect';
import {
  GITHUB_COOKIE_PREFIX,
  GITHUB_REPOSITORIES_MAX,
  githubKeepConfig,
  githubOrigin,
  type GithubKeepConfig,
} from '../github/github-config';
import { readHint } from '../github/github-delivery';
import { exchangePersonCode, loginFor } from '../github/github-oauth';
import {
  installationState,
  pushableRepositories,
  userInstallations,
  type GithubCaller,
} from '../github/github-rest';
import { githubInstallation } from '../github/installation-client';
import { getParticipant } from '../liveworkspace/profiles';
import { personStore } from '../person-client';
import type { GithubStateKind } from '../person-store/github-identity';
import { badRequest, forbidden, json, methodNotAllowed, noContent, notFound } from '../responses';
import { reportServerEvent } from '../server-telemetry';
import type { Env } from '../types';
import { readOptionalBody, type RouteContext } from './context';

const WEBHOOK_PATH = '/api/github/webhook';

export const isGithubDoor = (pathname: string): boolean =>
  pathname === WEBHOOK_PATH || pathname === GITHUB_CALLBACK_PATH;

const plain = (status: number, body: Record<string, unknown>): Response =>
  json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function handleGithubDoors(request: Request, env: Env, url: URL): Promise<Response> {
  const config = githubKeepConfig(env);
  if (!config) return notFound();
  if (url.pathname === WEBHOOK_PATH) return webhook(request, env, config);
  return callback(request, env, url, config);
}

// ---------- A delivery --------------------------------------------------------------------------------------------

async function webhook(request: Request, env: Env, config: GithubKeepConfig): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed();
  // Refused networks, the size, the signature on the raw bytes, then the body (@liveworkspace/github-app).
  const signed = await readSignedDelivery(request, env, config.app, json);
  if (signed instanceof Response) return signed;
  const hint = readHint(signed.event ?? '', signed.id, signed.payload);
  if (!hint) return plain(202, { queued: false });
  try {
    await githubInstallation(env, hint.installationId)?.hint(hint);
  } catch (err) {
    console.error('[github-diagrams] webhook', {
      event: signed.event,
      error: String(err).slice(0, 300),
    });
    return plain(502, { error: 'github_delivery_failed' });
  }
  console.info('[github-diagrams] webhook', {
    event: signed.event,
    installationId: hint.installationId,
  });
  return plain(202, { queued: true });
}

// ---------- The way back from GitHub ------------------------------------------------------------------------------

const CODE_MAX = 200;
const PERSON_ID_MAX = 200;
const DOCUMENT_ID = /^[\w-]{1,200}$/;
// Where a trip may come back to: a diagram, or the Explorer.
const RETURN_TO = /^\/(?:document\/[\w-]{1,200})?$/;

function back(
  env: Env,
  returnTo: string,
  outcome: GithubOutcome,
  cookies: string[] = [],
): Response {
  const headers = new Headers({
    Location: `${githubOrigin(env)}${returnTo}#github=${outcome}`,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
}

// The person and the binder a state's cookie holds: `<binder>.<person id>`.
function readBinder(value: string | null): { binder: string; personId: string } | null {
  if (!value) return null;
  const binder = value.slice(0, STATE_SECRET_LENGTH);
  const personId = value.slice(STATE_SECRET_LENGTH + 1);
  if (value[STATE_SECRET_LENGTH] !== '.' || !isUrlSafe(binder, STATE_SECRET_LENGTH)) return null;
  return isUrlSafe(personId, PERSON_ID_MAX) ? { binder, personId } : null;
}

async function callback(
  request: Request,
  env: Env,
  url: URL,
  config: GithubKeepConfig,
): Promise<Response> {
  if (request.method !== 'GET') return methodNotAllowed();
  const failed = (why: string, returnTo = '/', cookies: string[] = []) => {
    console.info('[github-diagrams] connect', { outcome: 'failed', why });
    return back(env, returnTo, 'failed', cookies);
  };
  const secret = url.searchParams.get('state') ?? '';
  if (secret.length !== STATE_SECRET_LENGTH || !isUrlSafe(secret, STATE_SECRET_LENGTH))
    return failed('state');
  const cookie = await stateCookieName(GITHUB_COOKIE_PREFIX, secret);
  const held = readBinder(cookieOf(request, cookie));
  if (!held) return failed('browser');
  const { binder, personId } = held;
  const spent = [`${cookie}=; HttpOnly; Path=${GITHUB_CALLBACK_PATH}; Max-Age=0`];
  const store = personStore(env, personId);
  // Spent before anything else, whatever comes of it.
  const state = await store.spendGithubState(await connectStateHash(secret, binder));
  if (!state) return failed('state', '/', spent);
  const { returnTo, kind } = state;
  // An organisation's owner has to approve the App first.
  if (url.searchParams.get('setup_action') === 'request')
    return back(env, returnTo, 'requested', spent);
  // Asked again here: the space may have moved to Free since, and this is where a repository is connected.
  if (kind === 'connect' && (await connectNeedsPro(env, personId, documentOf(returnTo)))) {
    console.info('[github-diagrams] connect', { outcome: 'needs-pro' });
    return back(env, returnTo, 'needs-pro', spent);
  }
  const code = url.searchParams.get('code') ?? '';
  if (!isUrlSafe(code, CODE_MAX)) return failed('code', returnTo, spent);
  const now = Date.now();
  const tokens = await exchangePersonCode(config.app, code, now);
  if (typeof tokens === 'string') return failed(`exchange-${tokens}`, returnTo, spent);
  const caller = { app: config.app, token: tokens.token };
  const login = await loginFor(caller);
  if (!login) return failed('login', returnTo, spent);
  await store.saveGithubIdentity(login, tokens);
  if (kind === 'sign-in') return back(env, returnTo, 'signed-in', spent);

  const named = url.searchParams.get('installation_id');
  const installationId = named === null ? undefined : githubId(Number(named));
  if (named !== null && installationId === undefined) return failed('query', returnTo, spent);
  // The App already on an account they can reach is connected as it is: GitHub sends nobody back from a page where
  // there is nothing to install. With none, they go on to install it.
  let ids: number[];
  if (installationId === undefined) {
    const list = await userInstallations(caller);
    if (!list.ok) return failed(`installations-${list.why}`, returnTo, spent);
    ids = list.value.filter((i) => !i.suspended).map((i) => i.id);
  } else ids = [installationId];
  const outcomes: string[] = [];
  for (const id of ids) outcomes.push(await connectOne(env, config, caller, personId, id, now));
  console.info('[github-diagrams] connect', { outcomes: outcomes.join(',') || 'none' });
  if (outcomes.includes('connected')) {
    await reportServerEvent(env, 'Github', 'Connected');
    return back(env, returnTo, 'connected', spent);
  }
  if (installationId === undefined && outcomes.every((o) => o === 'no-push')) {
    const next = await begin(env, config, personId, 'connect', returnTo, true, url);
    const headers = new Headers({
      Location: next.url,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    });
    headers.append('Set-Cookie', spent[0]!);
    headers.append('Set-Cookie', next.cookie);
    return new Response(null, { status: 302, headers });
  }
  return back(env, returnTo, outcomes.includes('no-push') ? 'no-push' : 'failed', spent);
}

// One installation connected for a person, with the repositories GitHub says they can push to.
async function connectOne(
  env: Env,
  config: GithubKeepConfig,
  caller: GithubCaller,
  personId: string,
  installationId: number,
  now: number,
): Promise<'connected' | 'no-push' | 'failed'> {
  // The App's own answer that it is installed there, not the address's word.
  const state = await installationState(config.app, installationId, now);
  if (typeof state === 'string' || state.suspended) return 'failed';
  const repositories = await pushableRepositories(caller, installationId, GITHUB_REPOSITORIES_MAX);
  if (!repositories.ok) return repositories.why === 'missing' ? 'no-push' : 'failed';
  if (repositories.value.length === 0) return 'no-push';
  const installation = githubInstallation(env, installationId);
  if (!installation) return 'failed';
  const profile = await getParticipant(env, personId);
  // In their store first: a connection nobody could end would be worse than one to nothing.
  await personStore(env, personId).addGithubInstallation(installationId);
  const saved = await installation.connectPerson({
    installationId,
    account: state.account,
    person: { id: personId, name: profile?.name?.trim() || 'Someone' },
    repositories: repositories.value.map(({ id, fullName, private: hidden, branch }) => ({
      id,
      fullName,
      private: hidden,
      branch,
    })),
  });
  if (saved === 'ok') return 'connected';
  await personStore(env, personId).removeGithubInstallation(installationId);
  return 'failed';
}

// ---------- A person's own ----------------------------------------------------------------------------------------

async function begin(
  env: Env,
  config: GithubKeepConfig,
  personId: string,
  kind: GithubStateKind,
  returnTo: string,
  install: boolean,
  here: URL,
): Promise<{ url: string; cookie: string }> {
  const secret = newStateSecret();
  const binder = newStateSecret();
  await personStore(env, personId).addGithubState(await connectStateHash(secret, binder), {
    kind,
    returnTo,
  });
  const { app } = config;
  const url = install
    ? `${app.web}/apps/${encodeURIComponent(app.slug)}/installations/new?state=${secret}`
    : `${app.web}/login/oauth/authorize?client_id=${encodeURIComponent(app.clientId)}&state=${secret}&redirect_uri=${encodeURIComponent(`${githubOrigin(env)}${GITHUB_CALLBACK_PATH}`)}`;
  const cookie = stateCookie(
    await stateCookieName(GITHUB_COOKIE_PREFIX, secret),
    `${binder}.${personId}`,
    CONNECT_STATE_TTL_MS / 1000,
    here.protocol === 'https:',
  );
  return { url, cookie };
}

/** `/api/github…` for a signed-in person. */
export async function handleGithubRoutes(ctx: RouteContext): Promise<Response> {
  const config = githubKeepConfig(ctx.env);
  if (!config) return notFound();
  const res = await answer(ctx, config);
  if (!res.ok)
    await logRefusal('[github-diagrams] refused', res, {
      method: ctx.request.method,
      door: ctx.segments[2] ?? null,
    });
  return res;
}

async function answer(ctx: RouteContext, config: GithubKeepConfig): Promise<Response> {
  const { env, request, segments, url } = ctx;
  // Connecting an account's repositories is the person's own act: never a guest's, a token's or a workbench's.
  const personId = ctx.token || ctx.workbench ? null : ctx.accountUserId;
  if (!personId) return forbidden();
  if (segments.length === 2) {
    if (request.method !== 'GET') return methodNotAllowed();
    const from = url.searchParams.get('document');
    if (from !== null && !DOCUMENT_ID.test(from)) return badRequest('invalid document');
    const account = await personStore(env, personId).githubAccount();
    const [needsPro, ...views] = await Promise.all([
      connectNeedsPro(env, personId, from),
      ...account.installations.map(async (i) => githubInstallation(env, i)?.view(personId) ?? null),
    ]);
    const body: GithubAccountResponse = {
      login: account.login,
      connections: views.flatMap((v) => (v ? [v] : [])),
      ...(needsPro ? { needsPro } : {}),
    };
    return json(body);
  }
  const kind: GithubStateKind | null =
    segments[2] === 'connect' ? 'connect' : segments[2] === 'sign-in' ? 'sign-in' : null;
  if (segments.length === 3 && kind) {
    if (request.method !== 'POST') return methodNotAllowed();
    const body = await readOptionalBody(request);
    const returnTo = body.returnTo ?? '/';
    if (typeof returnTo !== 'string' || !RETURN_TO.test(returnTo))
      return badRequest('invalid returnTo');
    if (kind === 'connect') {
      const space = await connectNeedsPro(env, personId, documentOf(returnTo));
      if (space) return json({ ...CONNECT_NEEDS_PRO, space }, { status: 403 });
    }
    const install = kind === 'connect' && body.install === true;
    const next = await begin(env, config, personId, kind, returnTo, install, url);
    const start: GithubStartResponse = { url: next.url };
    const res = json(start, { headers: { 'Cache-Control': 'no-store' } });
    res.headers.append('Set-Cookie', next.cookie);
    return res;
  }
  if (segments.length === 4 && segments[2] === 'connections') {
    if (request.method !== 'DELETE') return methodNotAllowed();
    const installationId = githubId(Number(segments[3]));
    if (installationId === undefined) return badRequest('invalid installationId');
    const ended = await disconnectGithub(env, personId, installationId);
    if (ended === 0) return notFound();
    ctx.waitUntil?.(reportServerEvent(env, 'Github', 'Disconnected'));
    return noContent();
  }
  return notFound();
}
