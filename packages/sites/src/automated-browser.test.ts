import { describe, expect, it } from 'vitest';
import {
  automatedBrowserSource,
  isAutomatedBrowser,
  namesAutomation,
  OWN_TEST_BROWSER,
} from './automated-browser';

const CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

const PEOPLE = [
  CHROME,
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  // A phone, whose make ends in the letters a crawler's name does.
  'Mozilla/5.0 (Linux; Android 11; CUBOT_X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; Android 13; Cubot P80) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
];
const NAMED = [
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Mozilla/5.0 (compatible; bingbot/2.0)',
  'bot',
  'Mozilla/5.0 (compatible; GithubBot/1.0)',
  'Slackbot-LinkExpanding 1.0',
  'facebookexternalhit/1.1',
  'Mozilla/5.0 (Linux; Android 11) Chrome/120.0 Mobile Safari/537.36 Chrome-Lighthouse',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/143.0.0.0 Safari/537.36',
  `${CHROME} ${OWN_TEST_BROWSER}`,
];

describe('whether a browser is automated', () => {
  it.each(PEOPLE)('takes a person’s browser as one: %s', (userAgent) => {
    expect(isAutomatedBrowser({ webdriver: false, userAgent })).toBe(false);
  });

  it.each(NAMED)('knows a browser that names itself: %s', (userAgent) => {
    expect(isAutomatedBrowser({ webdriver: false, userAgent })).toBe(true);
  });

  it('knows a driven browser whatever it calls itself', () => {
    expect(isAutomatedBrowser({ webdriver: true, userAgent: CHROME })).toBe(true);
  });

  it('takes a browser that says nothing as a person', () => {
    expect(isAutomatedBrowser({})).toBe(false);
    expect(namesAutomation(null)).toBe(false);
  });

  // The inline scripts can't import, so they carry the check as text: it must answer the same.
  it('answers the same inside an inline script', () => {
    const inline = new Function('n', `return !!${automatedBrowserSource('n')}`) as (
      nav: unknown,
    ) => boolean;
    for (const userAgent of [...PEOPLE, ...NAMED, undefined])
      for (const webdriver of [true, false, undefined])
        expect(inline({ userAgent, webdriver }), userAgent).toBe(
          isAutomatedBrowser({ userAgent, webdriver }),
        );
  });
});
