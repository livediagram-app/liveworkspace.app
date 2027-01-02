// The verbs the CLI handles itself (blueprint CLI55): guides, the skill, the api escape hatch, and auth.

import { readAnswer, type FileAnswer, type TextAnswer } from './answer';
import { isApiTokenFormat } from '@liveworkspace/api-kit/api-token';
import type { ApiClient } from '@liveworkspace/api-client';
import type { CurrentTokenResponse } from '@liveworkspace/api-schema/api-tokens';
import { CliError } from '../cli-error';
import {
  envTokenVariable,
  forgetCredential,
  storeCredential,
  storedCredential,
  tokenOf,
  type CredentialSource,
} from '../credentials';
import type { DebugLog } from '../debug';
import { EXIT } from '../exit-codes';
import { inputReader } from '../input';
import type { CliIo } from '../io';
import { discover, loginWithBrowser, loginWithDevice } from '../oauth';
import type { CliProduct } from '../product';
import type { Profile } from '../profiles';

// A product's guides and its skill, as its agent-verbs export them.
export type Guides = {
  names: readonly string[];
  topics: Readonly<Record<string, { summary: string; text: string }>>;
};
export type Skill = {
  name: string;
  directories: readonly { path: string; agent: string }[];
  render: () => string;
};

// The narrowest the topic column prints; a longer topic widens it.
const TOPIC_COLUMN = 12;

export function guideOf(
  product: Pick<CliProduct, 'name'>,
  guides: Guides,
  topic: string | undefined,
): { text: string } {
  if (topic !== undefined && guides.names.includes(topic))
    return { text: guides.topics[topic]!.text };
  const width = Math.max(TOPIC_COLUMN, ...guides.names.map((t) => t.length + 2));
  return {
    text: [
      `Guides: ${product.name} guide <topic>`,
      ...guides.names.map((t) => `  ${t.padEnd(width)}${guides.topics[t]!.summary}`),
    ].join('\n'),
  };
}

const expandHome = (io: CliIo, dir: string) =>
  dir.startsWith('~/') ? `${io.homedir}${dir.slice(1)}` : dir;

export async function installSkill(
  io: CliIo,
  product: Pick<CliProduct, 'name'>,
  skill: Skill,
  to: string | undefined,
): Promise<{ path: string }> {
  if (!to)
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: 'skill install needs --to <dir>, the skills directory of your agent',
      lines: skill.directories.map((d) => `${d.path.padEnd(20)}${d.agent}`),
      hint: `${product.name} skill install --to ${skill.directories[0]!.path}`,
    });
  const dir = `${expandHome(io, to)}/${skill.name}`;
  const path = `${dir}/SKILL.md`;
  const existing = await io.files.read(path);
  if (existing !== null && !new RegExp(`^---\\n(?:.*\\n)*?name: ${skill.name}\\n`).test(existing))
    throw new CliError({
      exit: EXIT.rejected,
      code: 'invalid_value',
      message: `${path} holds another skill; not overwritten`,
      hint: 'choose another directory with --to',
    });
  await io.files.mkdir(dir);
  await io.files.write(path, skill.render());
  return { path };
}

const API_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

// `api <method> <path>`: any route on the active host, the token never leaving it (CLI53); a whole-tab
// save is refused (I4).
export async function callApi(
  io: CliIo,
  { product, collection }: { product: Pick<CliProduct, 'name'>; collection: string },
  api: ApiClient,
  input: { method: string; path: string; body?: string },
): Promise<TextAnswer | FileAnswer> {
  const method = input.method.toUpperCase();
  const usage = (message: string, hint = `${product.name} api --help`) =>
    new CliError({ exit: EXIT.usage, code: 'usage', message, hint });
  if (!API_METHODS.includes(method))
    throw usage(`${input.method} is not one of ${API_METHODS.join(', ')}`);
  if (/^[a-z]+:/i.test(input.path) || input.path.startsWith('//'))
    throw usage(`${input.path} is a URL; give a path under /api, such as /${collection}`);
  const path = `/${input.path.replace(/^\/+/, '').replace(/^api\//, '')}`;
  const wholeTab = new RegExp(`^/${collection}/[^/]*/tabs/[^/]*/?$`);
  if (method === 'PUT' && wholeTab.test(path.split('?')[0]!))
    throw usage(
      'the CLI never saves a whole tab; change a tab with a changeset',
      `${product.name} guide edit`,
    );
  const body = input.body === undefined ? undefined : await inputReader(io)(input.body);
  const res = await api.fetch(path, { method, ...(body ? { body } : {}) });
  return readAnswer(res);
}

// A token from stdin (`--with-token`): never read from a terminal, and only an API token (`lwt_`, or an `lvd_` one
// carried over from the old livediagram.app).
async function tokenFromStdin(io: CliIo, product: Pick<CliProduct, 'name'>): Promise<string> {
  if (io.stdinIsTTY)
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: '--with-token reads the token from stdin, not a terminal',
      hint: `printf %s "$TOKEN" | ${product.name} auth login --with-token`,
    });
  const token = (await io.readStdin()).trim();
  if (!isApiTokenFormat(token))
    throw new CliError({
      exit: EXIT.rejected,
      code: 'invalid_value',
      message: 'that is not an API token (lwt_…)',
    });
  return token;
}

type LoginInput = { withToken?: boolean; device?: boolean };

// Sign in (blueprint "Credentials"): a token by the browser (default), the device grant (`--device`) or stdin
// (`--with-token`); checked with the api, stored, and the token it replaces revoked.
export async function login(
  io: CliIo,
  product: CliProduct,
  profile: Profile,
  api: (token: string) => ApiClient,
  input: LoginInput,
  oauthIssuer: string | undefined,
  log: DebugLog,
): Promise<{ host: string; account: string }> {
  if (input.withToken && input.device)
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: 'give --with-token or --device, not both',
    });
  let token: string;
  if (input.withToken) token = await tokenFromStdin(io, product);
  else {
    if (!oauthIssuer)
      throw new CliError({
        exit: EXIT.auth,
        code: 'auth',
        message: `${profile.host} offers no browser sign-in`,
        hint: `create a token in Settings › API Tokens, then pipe it to: ${product.name} auth login --with-token`,
      });
    const server = await discover(io, oauthIssuer, log);
    token = input.device
      ? await loginWithDevice(io, server, log, product)
      : await loginWithBrowser(io, server, log, product);
  }
  const current = await api(token).json<CurrentTokenResponse>('/tokens/current');
  // The token this login replaces, read before the store overwrites it, to revoke once the new one is kept.
  const stored = await storedCredential(io, product, profile.name);
  const previous =
    stored && stored.tokenId !== current.tokenId
      ? await tokenOf(io, product, profile.name, stored).catch(() => null)
      : null;
  await storeCredential(
    io,
    product,
    profile.name,
    {
      host: profile.host,
      tokenId: current.tokenId,
      accountName: current.accountName,
      role: current.role,
      expiresAt: current.expiresAt,
    },
    token,
    log,
  );
  if (stored && stored.tokenId !== current.tokenId) {
    const revoked = previous
      ? await api(previous.token)
          .fetch('/tokens/current', { method: 'DELETE' })
          .catch(() => null)
      : null;
    if (!revoked?.ok)
      io.stderr(
        'warning: the previous token could not be revoked; revoke it in Settings › API Tokens\n',
      );
  }
  return { host: profile.host, account: current.accountName ?? current.accountId };
}

const TOKEN_EXPIRY_WARN_DAYS = 14;
const DAY_MS = 86_400_000;

export async function status(
  io: CliIo,
  product: Pick<CliProduct, 'name'>,
  profile: Profile,
  api: ApiClient,
  source: CredentialSource,
) {
  const current = await api.json<CurrentTokenResponse>('/tokens/current');
  const days =
    current.expiresAt === null ? null : Math.floor((current.expiresAt - io.now()) / DAY_MS);
  if (days !== null && days < TOKEN_EXPIRY_WARN_DAYS)
    io.stderr(`this token expires in ${days} days: ${product.name} auth login to renew\n`);
  return {
    host: profile.host,
    account: current.accountName ?? current.accountId,
    token: current.tokenName ?? current.tokenId,
    role: current.role,
    expires:
      current.expiresAt === null
        ? 'never'
        : `${new Date(current.expiresAt).toISOString().slice(0, 10)} (in ${days} days)`,
    source,
  };
}

// Revokes the stored token, then forgets it; a 401 forgets too (CLI38). The env token is not the CLI's.
export async function logout(
  io: CliIo,
  product: CliProduct,
  profile: Profile,
  api: ApiClient,
  source: CredentialSource,
) {
  if (source === 'env')
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: `${envTokenVariable(io, product)} is set; it is not the CLI's to revoke`,
      hint: `unset ${envTokenVariable(io, product)}, or revoke the token in Settings › API Tokens`,
    });
  const res = await api.fetch('/tokens/current', { method: 'DELETE' });
  if (!res.ok && res.status !== 401 && res.status !== 404)
    throw new CliError({
      exit: EXIT.failure,
      code: 'server',
      message: `${profile.host} failed (HTTP ${res.status})`,
      hint: 'retry shortly',
    });
  await forgetCredential(io, product, profile.name);
  return { host: profile.host };
}
