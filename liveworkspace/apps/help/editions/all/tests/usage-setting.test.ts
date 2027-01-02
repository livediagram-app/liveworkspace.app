// @vitest-environment jsdom
// The All Apps help follows the person's own usage setting (017-help/help-centre.md "Telemetry"): no event goes before it
// is known, and none at all when it is off.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNT_TELEMETRY_KEY } from '../../../../site/lib/consent';
import { SITE_CHOICE_KEY, USAGE_HELD_MAX } from '@/lib/all-apps-usage';

type Answer = () => Response | Promise<Response>;
let session: Answer;
let settings: Answer;
let asked: string[];
let sent: { app: string; events: { category: string; action: string; type: string | null }[] }[];

const signedIn: Answer = () => Response.json({ user: { id: 'user_ada' } });
const signedOut: Answer = () => Response.json(null);
const setting =
  (telemetryEnabled?: boolean): Answer =>
  () =>
    Response.json({ all: telemetryEnabled === undefined ? {} : { telemetryEnabled }, app: {} });

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_TELEMETRY_ENABLED', 'true');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  asked = [];
  sent = [];
  session = signedIn;
  settings = setting();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).endsWith('/events')) {
        sent.push(JSON.parse(init?.body as string) as (typeof sent)[number]);
        return new Response(null, { status: 204 });
      }
      asked.push(String(url));
      return url === '/api/auth/get-session' ? session() : settings();
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const load = async () => (await import('@/lib/bindings/all')).helpTrack;
const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
// What has left for the telemetry service, the batch timer run out.
const events = async () => {
  await settle();
  await vi.advanceTimersByTimeAsync(11_000);
  return sent.flatMap((b) => b.events.map((e) => `${e.category}·${e.action}·${e.type}`));
};
const comeBack = () => document.dispatchEvent(new Event('visibilitychange'));

describe('the All Apps help’s usage events', () => {
  it('sends none when a signed-in person turned them off in Settings', async () => {
    settings = setting(false);
    const track = await load();
    track('Help', 'View', 'boards');
    track('Help', 'Helpful', 'boards');
    expect(await events()).toEqual([]);
    track('Help', 'Searched', 'Found');
    expect(await events()).toEqual([]);
    // Asked once.
    expect(asked).toEqual(['/api/auth/get-session', '/api/account/settings/livediagram.app']);
  });

  it('sends them, as liveworkspace.app, for someone signed in who left them on', async () => {
    const track = await load();
    track('Help', 'View', 'boards');
    track('Help', 'Helpful', 'boards');
    expect(await events()).toEqual(['Help·View·boards', 'Help·Helpful·boards']);
    expect(sent[0]!.app).toBe('liveworkspace.app');
  });

  it('holds them until the setting is known, and only so many', async () => {
    let answer: (r: Response) => void = () => undefined;
    settings = () => new Promise<Response>((done) => (answer = done));
    const track = await load();
    for (let n = 0; n < USAGE_HELD_MAX + 5; n++) track('Help', 'View', `a${n}`);
    expect(await events()).toEqual([]);
    answer(await setting(true)());
    expect(await events()).toHaveLength(USAGE_HELD_MAX);
  });

  it('sends nothing when it can’t be known, and asks again with the next event', async () => {
    for (const fail of [
      () => new Response(null, { status: 503 }),
      () => Promise.reject(new TypeError('offline')),
      () => Response.json({}),
    ] as Answer[]) {
      settings = fail;
      const track = await load();
      track('Help', 'View', 'boards');
      expect(await events()).toEqual([]);
      settings = setting(true);
      track('Help', 'Helpful', 'boards');
      expect(await events()).toEqual(['Help·Helpful·boards']);
      vi.resetModules();
      sent = [];
    }
    session = () => new Response(null, { status: 500 });
    const track = await load();
    track('Help', 'View', 'boards');
    expect(await events()).toEqual([]);
  });

  it('goes by the browser signed out, as before, asking for nobody’s settings', async () => {
    session = signedOut;
    settings = setting(false);
    const track = await load();
    track('Help', 'View', 'boards');
    expect(await events()).toEqual(['Help·View·boards']);
    expect(asked).toEqual(['/api/auth/get-session']);
  });

  it.each([{ globalPrivacyControl: true }, { doNotTrack: '1' }])(
    'sends and asks nothing when the browser says %o, signed in or not',
    async (signal) => {
      vi.stubGlobal('navigator', { ...signal });
      const track = await load();
      track('Help', 'View', 'boards');
      expect(await events()).toEqual([]);
      expect(asked).toEqual([]);
    },
  );

  it('follows a change made in another tab from the next event', async () => {
    expect(SITE_CHOICE_KEY).toBe(ACCOUNT_TELEMETRY_KEY);
    const track = await load();
    track('Help', 'View', 'boards');
    expect(await events()).toHaveLength(1);
    settings = setting(false);
    window.dispatchEvent(new StorageEvent('storage', { key: SITE_CHOICE_KEY }));
    track('Help', 'Helpful', 'boards');
    expect(await events()).toHaveLength(1);
    settings = setting(true);
    comeBack();
    track('Help', 'Helpful', 'boards');
    expect(await events()).toHaveLength(2);
  });

  it('asks nothing in a build with telemetry off', async () => {
    vi.stubEnv('NEXT_PUBLIC_TELEMETRY_ENABLED', 'false');
    const track = await load();
    track('Help', 'View', 'boards');
    expect(await events()).toEqual([]);
    expect(asked).toEqual([]);
  });
});
