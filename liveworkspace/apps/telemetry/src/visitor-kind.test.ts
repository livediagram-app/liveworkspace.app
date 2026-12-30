import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleIngest } from './ingest';
import { testEnv } from './test-env';
import { visitorKindOf } from './visitor-kind';

const CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const AMAZON = 16509;
const HOME = 2856; // BT

type Look = { userAgent?: string | null; language?: string | null; asn?: number; score?: number };

function requestFrom(
  { userAgent = CHROME, language = 'en-GB', asn = HOME, score }: Look,
  body = '',
) {
  const headers: Record<string, string> = {
    Origin: 'https://livediagram.app',
    'CF-Connecting-IP': '203.0.113.9',
  };
  if (userAgent !== null) headers['User-Agent'] = userAgent;
  if (language !== null) headers['Accept-Language'] = language;
  const request = new Request('https://liveworkspace.app/api/telemetry/events', {
    method: 'POST',
    headers,
    body,
  });
  const cf = { asn, ...(score !== undefined && { botManagement: { score } }) };
  return Object.defineProperty(request, 'cf', { value: cf, configurable: true });
}

describe('whether a new visitor is likely a person', () => {
  it.each<[string, Look, string]>([
    ['a normal browser', {}, 'Real'],
    ['a named crawler', { userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }, 'Bot'],
    ['one of our own test browsers', { userAgent: `${CHROME} LiveworkspaceBot/1.0` }, 'Bot'],
    // One weak signal alone never makes a bot.
    ['a VPN: a normal browser on a data centre’s network', { asn: AMAZON }, 'Real'],
    ['a browser that asks for no language', { language: null }, 'Real'],
    ['no user agent, on a home network', { userAgent: null }, 'Real'],
    // Two together do.
    ['a data centre and no language', { asn: AMAZON, language: null }, 'Bot'],
    ['a data centre and a script’s user agent', { asn: AMAZON, userAgent: 'curl/8.7' }, 'Bot'],
    ['no language and no user agent', { userAgent: null, language: null }, 'Bot'],
    // Cloudflare's score decides when there is one.
    ['a low score on a normal browser', { score: 2 }, 'Bot'],
    ['a high score with two weak signals', { score: 95, asn: AMAZON, language: null }, 'Real'],
    ['the score where people begin', { score: 30 }, 'Real'],
    ['a request Cloudflare did not score', { score: 0 }, 'Real'],
    [
      'one it did not score, with two weak signals',
      { score: 0, asn: AMAZON, language: null },
      'Bot',
    ],
  ])('%s', (_, look, kind) => {
    expect(visitorKindOf(requestFrom(look), 'Real')).toBe(kind);
  });

  it('takes the browser’s word when it says it is automated', () => {
    expect(visitorKindOf(requestFrom({ score: 99 }), 'Bot')).toBe('Bot');
  });

  it('never throws, and keeps a person a person when the request can’t be read', () => {
    const broken = Object.defineProperty(requestFrom({}), 'cf', {
      get() {
        throw new Error('gone');
      },
    });
    expect(visitorKindOf(broken, 'Real')).toBe('Real');
  });
});

describe('what is stored', () => {
  afterEach(() => vi.restoreAllMocks());
  const created = { category: 'Participant', action: 'Created' };
  const judged = (type: string) => ({ category: 'Participant', action: 'Judged', type });

  async function stored(look: Look, events: unknown[]) {
    const env = testEnv({ ENVIRONMENT: 'production' });
    const body = JSON.stringify({ app: 'livediagram.app', events });
    const res = await handleIngest(requestFrom(look, body), env);
    expect(res.status).toBe(204);
    return env;
  }

  it('is the new visitor as before, and one word', async () => {
    const said = async (look: Look, type = 'Real') =>
      (await stored(look, [created, judged(type)])).rows.map((r) => [r.action, r.type]);
    expect(await said({})).toEqual([
      ['Created', null],
      ['Judged', 'Real'],
    ]);
    expect((await said({ userAgent: 'Googlebot/2.1' })).at(-1)).toEqual(['Judged', 'Bot']);
    // Any other word a page sends is never stored.
    expect((await said({}, 'Chrome')).at(-1)).toEqual(['Judged', 'Real']);
  });

  it('holds nothing of the request, and neither does a log when the write fails', async () => {
    const look = { asn: AMAZON, userAgent: `${CHROME} Secret/9` };
    const env = await stored(look, [created, judged('Real')]);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const down = testEnv({ ENVIRONMENT: 'production' });
    down.raw.exec('DROP TABLE events');
    const body = JSON.stringify({ app: 'livediagram.app', events: [created, judged('Real')] });
    expect((await handleIngest(requestFrom(look, body), down)).status).toBe(204);
    expect(error).toHaveBeenCalled();
    const kept = JSON.stringify([env.rows, env.counts, error.mock.calls.map((c) => c.map(String))]);
    expect(kept).not.toMatch(/Secret|Mozilla|16509|203\.0\.113|en-GB/);
  });

  it('never has more kinds than new visitors', async () => {
    const alone = await stored({}, [judged('Real')]);
    expect(alone.rows).toEqual([]);
    const extra = await stored({}, [created, judged('Real'), judged('Bot')]);
    expect(extra.rows.map((r) => r.action)).toEqual(['Created', 'Judged']);
  });
});
