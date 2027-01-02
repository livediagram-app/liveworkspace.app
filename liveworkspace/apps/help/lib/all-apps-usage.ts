// Whether the All Apps help may send usage events (liveworkspace/docs/specs/017-help/blueprints/help-centre.md
// "Telemetry"). It is on liveworkspace.app, so it follows the signed-in person's setting, as the site does: asked for
// when the first event is tracked, and nothing goes until the answer is in. Signed out, the browser's own signals decide.

/** The most events held while the setting is asked for: as the telemetry engine holds (TELEMETRY_MAX_BUFFER). */
export const USAGE_HELD_MAX = 25;
const ASK_TIMEOUT_MS = 5_000;

const SESSION_URL = '/api/auth/get-session';
// Any app's read carries the scope every app shares, which holds the setting.
const SETTINGS_URL = '/api/account/settings/livediagram.app';
// The site's own copy of an account's "off" in this browser (apps/site/lib/consent.ts ACCOUNT_TELEMETRY_KEY): written or
// removed as the setting changes there, which is how an open article hears of it.
export const SITE_CHOICE_KEY = 'liveworkspace:telemetry-choice:v1';

/** The browser asks sites not to track (Global Privacy Control or Do Not Track). */
export function browserOptsOut(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.doNotTrack === '1';
}

async function read(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(ASK_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.json();
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Whether the person's setting allows usage events; nobody signed in has none, so it does. Rejects when it can't be
 *  known. The session first: it answers a visitor with no error, and most of help's readers are signed out. */
export async function readUsageSetting(): Promise<boolean> {
  const session = await read(SESSION_URL);
  if (!isObject(session) || !isObject(session['user'])) return true;
  const settings = await read(SETTINGS_URL);
  if (!isObject(settings) || !isObject(settings['all'])) throw new Error('No settings');
  return settings['all']['telemetryEnabled'] !== false;
}

/** Hands each event to `send` only once the person is known to allow it. */
export function createUsageChoice<E>(
  send: (event: E) => void,
  ask: () => Promise<boolean> = readUsageSetting,
) {
  let allowed: boolean | null = null;
  let held: E[] = [];
  let asking = false;
  let listening = false;
  // Counts the times the answer was put in doubt: one asked for before the setting changed doesn't count.
  let doubts = 0;

  // The setting may have changed while the person was in another tab, or in one beside this.
  function listen() {
    if (listening || typeof document === 'undefined') return;
    listening = true;
    const doubt = () => {
      allowed = null;
      doubts += 1;
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') doubt();
    });
    window.addEventListener('storage', (e) => {
      if (e.key === SITE_CHOICE_KEY || e.key === null) doubt();
    });
  }

  async function settle() {
    if (asking) return;
    asking = true;
    let answer: boolean | null;
    let asked: number;
    do {
      asked = doubts;
      answer = await ask().catch(() => null);
    } while (asked !== doubts);
    asking = false;
    allowed = answer;
    const waited = held;
    held = [];
    // Not known: they are dropped, never sent unasked, and the next event asks again.
    if (answer && !browserOptsOut()) waited.forEach(send);
  }

  return function track(event: E): void {
    if (typeof window === 'undefined' || browserOptsOut() || allowed === false) return;
    listen();
    if (allowed) return send(event);
    if (held.length < USAGE_HELD_MAX) held.push(event);
    void settle();
  };
}
