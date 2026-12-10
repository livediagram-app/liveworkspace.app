import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import {
  SIGNUP_CHANNELS,
  SIGNUP_CHANNEL_TITLES,
  isOwnSiteHost,
  signupChannelFromCookies,
  signupChannelOf,
} from './channels';
import { encodeFirstTouch, type FirstTouch } from './first-touch';

const touch = (fields: Partial<FirstTouch>): FirstTouch => ({
  source: '',
  medium: '',
  campaign: '',
  ref: '',
  referrer: '',
  landing: '',
  ...fields,
});

describe('signupChannelOf', () => {
  it('is Unknown without a first touch and Direct with an empty one', () => {
    expect(signupChannelOf(null)).toBe('Unknown');
    expect(signupChannelOf(touch({}))).toBe('Direct');
  });

  it.each([
    [{ source: 'producthunt' }, 'ProductHunt'],
    [{ ref: 'product-hunt' }, 'ProductHunt'],
    [{ source: 'smithery' }, 'Directory'],
    [{ source: 'anything', medium: 'directory' }, 'Directory'],
    [{ source: 'mcp-registry' }, 'Directory'],
    [{ source: 'newsletter_dec' }, 'Email'],
    [{ source: 'partner', medium: 'email' }, 'Email'],
    [{ source: 'google', medium: 'cpc' }, 'Paid'],
    [{ source: 'linkedin' }, 'Social'],
    [{ source: 'chatgpt.com' }, 'AI'],
    [{ source: 'google' }, 'Search'],
    [{ source: 'some-blog' }, 'Campaign'],
    [{ medium: 'email' }, 'Email'],
  ] as const)('reads the source %o as %s', (fields, channel) => {
    expect(signupChannelOf(touch(fields))).toBe(channel);
  });

  it('puts a tagged link before the landing, and the landing before the referrer', () => {
    expect(signupChannelOf(touch({ source: 'producthunt', landing: 'share' }))).toBe('ProductHunt');
    expect(signupChannelOf(touch({ landing: 'comparison', referrer: 'www.google.com' }))).toBe(
      'Comparison',
    );
    expect(signupChannelOf(touch({ landing: 'share', referrer: 'app.slack.com' }))).toBe('Share');
    expect(signupChannelOf(touch({ landing: 'embed' }))).toBe('Embed');
    expect(signupChannelOf(touch({ landing: 'invite' }))).toBe('Invite');
    expect(signupChannelOf(touch({ landing: 'template' }))).toBe('Template');
  });

  it.each([
    ['www.producthunt.com', 'ProductHunt'],
    ['gemini.google.com', 'AI'],
    ['claude.ai', 'AI'],
    ['www.google.co.uk', 'Search'],
    ['duckduckgo.com', 'Search'],
    ['t.co', 'Social'],
    ['old.reddit.com', 'Social'],
    ['mastodon.social', 'Social'],
    ['www.liveworkspace.app', 'CrossApp'],
    ['livediagram.app', 'CrossApp'],
    ['example.com', 'Referral'],
    ['notgoogle.example', 'Referral'],
  ] as const)('reads the referrer %s as %s', (referrer, channel) => {
    expect(signupChannelOf(touch({ referrer }))).toBe(channel);
  });

  it.each([
    ['google.com', 'Search'],
    ['google.de', 'Search'],
    ['images.google.com', 'Search'],
    ['www.google.com.au', 'Search'],
    ['google..', 'Search'],
    ['google.8.google.com', 'Search'],
    ['google', 'Referral'],
    ['google.', 'Referral'],
    ['www.google', 'Referral'],
    ['google.com8', 'Referral'],
    ['google.co-uk', 'Referral'],
    ['google.8.com', 'Referral'],
    ['google-search.com', 'Referral'],
    ['xgoogle.com', 'Referral'],
    ['google.com.example-1.net', 'Referral'],
  ] as const)('reads the Google host %s as %s', (referrer, channel) => {
    expect(signupChannelOf(touch({ referrer }))).toBe(channel);
  });

  it('reads a long run of google labels in linear time', () => {
    const run = 'google.'.repeat(50_000);
    const spent = cpuMsOf(() => {
      expect(signupChannelOf(touch({ referrer: `${run}1` }))).toBe('Referral');
      expect(signupChannelOf(touch({ referrer: `${run}com` }))).toBe('Search');
      expect(signupChannelOf(touch({ referrer: `x${run}` }))).toBe('Search');
    });
    expect(spent).toBeLessThan(cpuBudgetMs(1000));
  });
});

describe('signupChannelFromCookies', () => {
  it('reads the cookie among others', () => {
    const value = encodeURIComponent(encodeFirstTouch(touch({ source: 'producthunt' })));
    expect(signupChannelFromCookies(`ld_refresh=x; lw_first_touch=${value}; other=1`)).toBe(
      'ProductHunt',
    );
    expect(signupChannelFromCookies(`lw_first_touch=${encodeURIComponent('d=1')}`)).toBe('Direct');
  });

  it('is Unknown without the cookie, or with one that says nothing', () => {
    expect(signupChannelFromCookies(null)).toBe('Unknown');
    expect(signupChannelFromCookies('a=b')).toBe('Unknown');
    expect(signupChannelFromCookies('lw_first_touch=zz%3D1')).toBe('Unknown');
    expect(signupChannelFromCookies('lw_first_touch=%E0%A4%A')).toBe('Unknown');
  });
});

describe('the channel list', () => {
  it('is all telemetry type tokens, each with a title', () => {
    for (const channel of SIGNUP_CHANNELS) {
      expect(channel).toMatch(/^[A-Za-z0-9]{1,40}$/);
      expect(SIGNUP_CHANNEL_TITLES[channel]).toBeTruthy();
    }
  });

  it('knows the sites', () => {
    expect(isOwnSiteHost('staging.liveplanner.app')).toBe(true);
    expect(isOwnSiteHost('liveplanner.app.evil.com')).toBe(false);
  });
});
