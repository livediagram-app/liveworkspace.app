import { describe, expect, it } from 'vitest';
import { cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  dayOf,
  dayPlus,
  isDay,
  isWebsiteName,
  referrerName,
  lookMarkOf,
  lookUrl,
} from './site-visits';

describe('a day', () => {
  it('is UTC, and steps over months and years', () => {
    expect(dayOf(Date.UTC(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31');
    expect(dayPlus('2026-12-31', 1)).toBe('2027-01-01');
    expect(dayPlus('2024-03-01', -1)).toBe('2024-02-29');
  });
  it('is read strictly', () => {
    expect(isDay('2026-12-31')).toBe(true);
    for (const v of ['2026-02-30', '2026-1-1', 'x', 20261231, null, '2026-12-31T'])
      expect(isDay(v)).toBe(false);
  });
});

describe("a referring website's name", () => {
  it('is its host alone, lower case, without www.', () => {
    expect(referrerName('https://WWW.Example.COM./a/b?c=d#e')).toBe('example.com');
    expect(referrerName('http://news.example.co.uk:8080/')).toBe('news.example.co.uk');
    expect(referrerName('https://www.com/')).toBe('www.com');
    expect(referrerName('https://münchen.example/')).toBe('xn--mnchen-3ya.example');
  });
  it('is nothing for an address, an app or nonsense', () => {
    for (const r of [
      '',
      'x',
      'https://10.0.0.1/',
      'https://0x7f.1/',
      'http://[::1]/',
      'about:blank',
      'data:text/html,x',
      'https://intranet/',
      'https://a..b/',
    ])
      expect(referrerName(r)).toBeNull();
    expect(isWebsiteName('a.'.repeat(200) + 'b')).toBe(false);
  });
  it('reads a very long one in one pass', () => {
    const long = 'a-'.repeat(200_000);
    expect(cpuMsOf(() => void (isWebsiteName(long), referrerName(`https://${long}`)))).toBeLessThan(
      200,
    );
  });
});

describe('the look mark', () => {
  const noon = Date.UTC(2027, 0, 1, 12);
  it('is on the address the editor opens, its own query kept', () => {
    const url = lookUrl('https://a.example/live/x/?q=1#top', noon);
    expect(url).toBe('https://a.example/live/x/?q=1&ls-look=2027-01-01#top');
    expect(lookMarkOf(new URL(url), noon)).toBe('2027-01-01');
  });
  it('holds today and yesterday, and nothing else', () => {
    const at = (v: string) => lookMarkOf(new URL(`https://a.example/?ls-look=${v}`), noon);
    expect(at('2026-12-31')).toBe('2026-12-31');
    expect(at('2026-12-30')).toBeNull();
    expect(at('yes')).toBeNull();
    expect(lookMarkOf(new URL('https://a.example/'), noon)).toBeNull();
  });
});
