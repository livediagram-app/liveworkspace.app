// The check page's answers, `/live/_check/<id>` on the app's host (docs/specs/040-publishing/hosting.md "The person
// check", "When it can't be sent"). Its post checks the page to come back to is still the site's own address, has the
// token checked and the kept answers passed on (forms.ts, contact.ts), then drops them and sends the visitor back at
// the form's sent message. When they can't be sent they stay kept and the visitor gets the failed page here
// (failed-page.ts), whose Try Again comes back to the check for a new token. Only the browser that wrote the answers
// is shown them: it holds the entry's key in a cookie.
import {
  CHALLENGE_JS,
  CHALLENGE_WORDS,
  CHECK_CSS_PATH,
  CHECK_PREFIX,
  checkPage,
  checkPageAnswer,
  expiredCheckPage,
  failedPageAnswer,
  siteKeyOf,
  TOKEN_FIELD,
  ZONE_FIELD,
} from './challenge';
import {
  appOrigin,
  backIsTheSites,
  CHECK_ID,
  CHECK_TTL_S,
  markSent,
  readKept,
  rewriteKept,
  type KeptCheck,
} from './check';
import { deliverContact } from './contact';
import type { Env } from './env';
import { failedPage } from './failed-page';
import { fieldsOf, rowsOf, type Row } from './fields';
import {
  MAX_FORM_BYTES,
  MAX_SHOWN_BYTES,
  messageAnchor,
  readForm,
  type Failure,
  type Outcome,
} from './form-post';
import { deliverForm } from './forms';
import { lookupSite } from './lookup';
import { answer, hostCss } from './serve';

/** The cookie that holds an entry's key, sent to that entry's page alone. */
const KEY_COOKIE = 'ls_check';
/** Try Again's fields: the mark of one, each answer as shown (its words, then it), and an answer changed there. */
const TRY = '_try';
const SHOWN_LABEL = '_l';
const SHOWN_VALUE = '_v';
const CHANGED = 'e.';

/** The key cookie for one entry's page, or its removal (`null`). `Lax`: the first visit arrives from the site's. */
function keyCookie(url: URL, key: string | null): string {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return `${KEY_COOKIE}=${key ?? ''}; Path=${url.pathname}; Max-Age=${key ? CHECK_TTL_S : 0}; HttpOnly; SameSite=Lax${secure}`;
}

/** Whether this is the browser that wrote the answers. */
function holdsKey(request: Request, kept: KeptCheck): boolean {
  const cookies = (request.headers.get('cookie') ?? '').split(';').map((c) => c.trim());
  return !!kept.key && cookies.includes(`${KEY_COOKIE}=${kept.key}`);
}

function redirect(security: Headers, to: string, cookie?: string): Response {
  const headers = new Headers(security);
  headers.set('Cache-Control', 'no-store');
  headers.set('Referrer-Policy', 'strict-origin');
  headers.set('Location', to);
  if (cookie) headers.set('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

/** The answers changed on the failed page, by field: only the form's own, and only one that page can change. */
async function changesOf(
  env: Pick<Env, 'SITES_BUCKET'>,
  kept: KeptCheck,
  form: URLSearchParams,
): Promise<Map<string, string>> {
  const changes = new Map<string, string>();
  if (![...form.keys()].some((k) => k.startsWith(CHANGED))) return changes;
  for (const f of await fieldsOf(env.SITES_BUCKET, kept, kept.kind, kept.target)) {
    const value = form.get(`${CHANGED}${f.name}`);
    if (value !== null && f.input) changes.set(f.name, value);
  }
  return changes;
}

/** What Try Again carried of a message no longer kept, to show its writer once more. */
function rowsCarried(form: URLSearchParams): Row[] {
  const rows: Row[] = [];
  let label = '';
  for (const [name, value] of form) {
    if (name === SHOWN_LABEL) label = value;
    else if ((name === SHOWN_VALUE || name.startsWith(CHANGED)) && value.trim())
      rows.push({ name: `${rows.length}`, label, input: null, values: [value] });
  }
  return rows;
}

const failure = (code: Failure['code'], status: number): Failure => ({
  ok: false,
  code,
  status,
  message: CHALLENGE_WORDS.refused,
});

/** The failed page for a kept entry: what was written is on it only for the browser that wrote it (`mine`). */
async function keptFailed(
  env: Pick<Env, 'SITES_BUCKET'>,
  entry: { id: string; kept: KeptCheck; mine: boolean; backOk: boolean; security: Headers },
  failed: Failure,
  written = new URLSearchParams(entry.kept.body),
  changing: ReadonlySet<string> = new Set(),
): Promise<Response> {
  const { id, kept, mine } = entry;
  const errors = failed.errors ?? {};
  const also = new Set([...Object.keys(errors), ...changing]);
  const fields = mine ? await fieldsOf(env.SITES_BUCKET, kept, kept.kind, kept.target) : [];
  const minutes = Math.max(1, Math.ceil((kept.until - Date.now()) / 60_000));
  const html = failedPage({
    kind: kept.kind,
    code: failed.code,
    rows: mine ? rowsOf(written, kept.kind, fields, also) : null,
    errors,
    changing,
    label: kept.label,
    back: entry.backOk ? kept.back : null,
    again: {
      action: `${CHECK_PREFIX}${id}`,
      prefix: CHANGED,
      hidden: [[TRY, kept.kind]],
      carry: { label: SHOWN_LABEL, value: SHOWN_VALUE },
    },
    kept: `${mine ? 'Only this browser can see what you wrote. ' : ''}livesites deletes it in ${minutes === 1 ? 'a minute' : `${minutes} minutes`}.`,
    css: CHECK_CSS_PATH,
  });
  return failedPageAnswer(html, entry.security, failed.status);
}

/** Try Again on an entry whose time ran out: what the page carried goes back on it, else the expired page. Only the
 *  host's own page may have its words shown, since any other could post some of its own. */
function expiredTry(request: Request, env: Env, form: URLSearchParams | null, security: Headers) {
  const own = request.headers.get('origin') === new URL(appOrigin(env)).origin;
  const rows = form?.has(TRY) && own ? rowsCarried(form) : [];
  if (!rows.length) return checkPageAnswer(expiredCheckPage(), security, 410);
  const html = failedPage({
    kind: form?.get(TRY) === 'form' ? 'form' : 'contact',
    code: 'expired',
    rows,
    label: null,
    back: null,
    again: null,
    kept: 'livesites has deleted its copy.',
    css: CHECK_CSS_PATH,
  });
  return failedPageAnswer(html, security, 410);
}

/** Answers `/live/_check/...` on the app's host: the page's two files, the page, and its posts. */
export async function answerCheck(
  request: Request,
  env: Env,
  security: Headers,
): Promise<Response> {
  const url = new URL(request.url);
  const id = url.pathname.slice(CHECK_PREFIX.length);
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (read && id === 'host.css') return hostCss(request, security);
  if (read && id === 'check.js')
    return answer(
      request,
      CHALLENGE_JS,
      {
        path: 'check.js',
        etag: '"check-3"',
        size: null,
        contentType: 'text/javascript; charset=utf-8',
      },
      security,
    );
  if (!read && request.method !== 'POST') {
    const headers = new Headers(security);
    headers.set('Allow', 'GET, HEAD, POST');
    return new Response(null, { status: 405, headers });
  }
  if (!CHECK_ID.test(id)) return checkPageAnswer(expiredCheckPage(), security, 404);
  const key = url.searchParams.get('k');
  if (read && key !== null)
    return redirect(security, url.pathname, CHECK_ID.test(key) ? keyCookie(url, key) : undefined);
  const form = read ? null : ((await readForm(request, MAX_SHOWN_BYTES)) ?? new URLSearchParams());
  const kept = await readKept(env.SITES_KV, id);
  if (!kept) return expiredTry(request, env, form, security);
  const backOk = await backIsTheSites(env, kept);
  if (kept.sent)
    return backOk
      ? redirect(security, `${kept.back}${messageAnchor(kept.section, true)}`)
      : checkPageAnswer(expiredCheckPage(), security, 410);
  if (!form) {
    const siteKey = await siteKeyOf(env.SITES_BUCKET, kept);
    if (!siteKey) return checkPageAnswer(expiredCheckPage(), security, 410);
    const { kind, siteId, label } = kept;
    const html = checkPage({ id, kind, siteId, siteKey, label });
    return checkPageAnswer(html, security, 200, new URL(kept.back).origin);
  }
  const entry = { id, kept, mine: holdsKey(request, kept), backOk, security };
  if (form.has(TRY)) return tryAgain(env, entry, form);
  const token = form.get(TOKEN_FIELD) ?? '';
  // Sent before the widget answered, or where it can't run.
  if (!token) return keptFailed(env, entry, failure('unchecked', 403));
  if (!backOk) {
    console.warn('[host] check back address not the site', { siteId: kept.siteId });
    return keptFailed(env, entry, failure('gone', 410));
  }
  const ip = request.headers.get('cf-connecting-ip');
  const outcome = await deliverKept(env, kept, token, ip, form.get(ZONE_FIELD));
  if (!outcome.ok) return keptFailed(env, entry, outcome);
  await markSent(env.SITES_KV, id, kept);
  const to = `${kept.back}${messageAnchor(kept.section, true)}`;
  return redirect(security, to, keyCookie(url, null));
}

/** Try Again: the answers changed on the page are kept, by their writer alone, and the check page asks for a new
 *  token, since one works once. */
async function tryAgain(
  env: Env,
  entry: Parameters<typeof keptFailed>[1],
  form: URLSearchParams,
): Promise<Response> {
  const { id, kept, mine, security } = entry;
  const changes = mine ? await changesOf(env, kept, form) : new Map<string, string>();
  if (changes.size) {
    const body = new URLSearchParams(kept.body);
    for (const [name, value] of changes) body.set(name, value);
    const names = new Set(changes.keys());
    if (body.toString().length > MAX_FORM_BYTES) {
      const errors = Object.fromEntries([...names].map((n) => [n, 'Make this shorter.']));
      return keptFailed(env, entry, { ...failure('large', 413), errors }, body, names);
    }
    try {
      await rewriteKept(env.SITES_KV, id, { ...kept, body: body.toString() });
    } catch (err) {
      console.warn('[host] check change not kept', { reason: String(err) });
      return keptFailed(env, entry, failure('failed', 502), body, names);
    }
  }
  return redirect(security, `${CHECK_PREFIX}${id}`);
}

/** Passes the kept answers on with their token. */
async function deliverKept(
  env: Env,
  kept: KeptCheck,
  token: string,
  ip: string | null,
  zone: string | null,
): Promise<Outcome> {
  try {
    const site = await lookupSite(env.SITES_KV, kept.siteId);
    if (site?.state !== 'live') return failure('closed', 410);
    const body = new URLSearchParams(kept.body);
    return kept.kind === 'form'
      ? await deliverForm(env, kept, kept.target, body, token, ip, kept.send, zone)
      : await deliverContact(env, kept, kept.target, body, token, ip, kept.send);
  } catch (err) {
    console.error('[host] check crashed', { siteId: kept.siteId, reason: String(err) });
    return failure('failed', 502);
  }
}
