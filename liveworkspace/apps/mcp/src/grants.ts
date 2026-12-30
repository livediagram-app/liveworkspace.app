// Which apps a connection may reach (liveworkspace/docs/specs/021-mcp/mcp.md "Sign-in and per-app consent"): the
// consent page's ticks, kept by the token's SHA-256 (never the token) as long as a client registration. A token with
// no record, one pasted from Settings, reaches every app. A record only ever narrows: an app it does not name is
// refused until the person approves again.
import { CLIENT_TTL } from '@liveworkspace/mcp-kit/oauth';
import { APPS, type AppId, type AppSpec } from './apps';

async function tokenKey(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return `apps:${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** The apps a grant names, as far as they are apps; null when it names none (then every app). */
function grantedApps(value: unknown): AppSpec[] | null {
  if (!Array.isArray(value)) return null;
  const specs = APPS.filter((spec) => value.includes(spec.app));
  return specs.length > 0 ? specs : null;
}

// How a record marks an app the page offered and the person cleared: "!livesites". It is no app's name, so nothing that
// reads the record for the apps it allows can take it for one.
const CLEARED = '!';

/**
 * Keeps a grant's ticked apps (the consent page sends `apps`) and, marked, the ones it `offered` that were cleared, so
 * a refusal can say which it was. Every app ticked keeps nothing: that is the default.
 */
export async function keepGrant(
  kv: KVNamespace,
  token: string,
  apps: unknown,
  offered?: unknown,
): Promise<void> {
  const specs = grantedApps(apps);
  if (!specs || specs.length === APPS.length) return;
  const cleared = (grantedApps(offered) ?? []).filter((spec) => !specs.includes(spec));
  const record = [...specs.map((s) => s.app), ...cleared.map((s) => `${CLEARED}${s.app}`)];
  await kv.put(await tokenKey(token), JSON.stringify(record), { expirationTtl: CLIENT_TTL });
}

// The apps every approval page has offered. A record from before clearing was marked leaves one of these out only when
// it was cleared; any other app it leaves out was never on the page (livesites, until Work Tracker 2100).
const ALWAYS_OFFERED: ReadonlySet<AppId> = new Set([
  'livediagram',
  'livedocuments',
  'liveplanner',
  'livedesign',
  'liveknowledge',
]);

/** What a connection may reach, and which of the apps it may not were never offered to the person. */
export type Grant = { allowed: AppSpec[]; notOffered: ReadonlySet<AppId> };

// Read per request; kept per isolate a minute, so a burst of calls reads KV once.
const ALLOWED_TTL_MS = 60 * 1000;
const MAX_KEPT = 500;
const kept = new Map<string, { at: number; grant: Grant }>();

/** The store holding a token's ticked apps couldn't be read; the entry answers 503 rather than widening the grant. */
export class GrantUnreadable extends Error {
  constructor(cause: unknown) {
    super('grant unreadable', { cause });
    this.name = 'GrantUnreadable';
  }
}

export async function grantOf(kv: KVNamespace, token: string): Promise<Grant> {
  const key = await tokenKey(token);
  const hit = kept.get(key);
  if (hit && Date.now() - hit.at < ALLOWED_TTL_MS) return hit.grant;
  // A failed read throws rather than reading as no record: no record is every app, so a store failure would widen a
  // connection the person narrowed (the entry answers 503).
  let stored: unknown;
  try {
    stored = await kv.get<unknown>(key, 'json');
  } catch (err) {
    throw new GrantUnreadable(err);
  }
  const record: unknown[] = Array.isArray(stored) ? stored : [];
  const allowed = grantedApps(record) ?? [...APPS];
  const grant: Grant = {
    allowed,
    notOffered: new Set(
      APPS.filter(
        (spec) =>
          !allowed.includes(spec) &&
          !record.includes(`${CLEARED}${spec.app}`) &&
          !ALWAYS_OFFERED.has(spec.app),
      ).map((spec) => spec.app),
    ),
  };
  if (kept.size >= MAX_KEPT) kept.clear();
  kept.set(key, { at: Date.now(), grant });
  return grant;
}

export async function allowedApps(kv: KVNamespace, token: string): Promise<AppSpec[]> {
  return (await grantOf(kv, token)).allowed;
}

/** Why a connection is refused an app the MCP serves, and what the person can do about it. */
export function refusalWords(spec: AppSpec, notOffered?: ReadonlySet<AppId>): string {
  return notOffered?.has(spec.app)
    ? `This connection may not reach ${spec.kind} items: it was approved before ${spec.app} was offered. Connect again to add ${spec.app}.`
    : `This connection may not reach ${spec.kind} items: ${spec.app} was left unticked when it was approved. Connect again and tick ${spec.app}.`;
}

/**
 * `allowed` narrowed to one app: an app's old MCP address serves only that app (mcp.md "The app MCPs fold in"). It
 * only ever narrows; no app leaves `allowed` as it is.
 */
export function narrowedApps(allowed: readonly AppSpec[], app: string | null): AppSpec[] {
  if (app === null) return [...allowed];
  return allowed.filter((spec) => spec.app === app);
}
