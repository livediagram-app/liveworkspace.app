import { afterEach, describe, expect, it, vi } from 'vitest';
import { visitorKind } from './visitor-kind';

const CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

describe('visitorKind', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['a normal browser', { webdriver: false, userAgent: CHROME }, 'Real'],
    ['an automated one', { webdriver: true, userAgent: CHROME }, 'Bot'],
    ['a named crawler', { webdriver: false, userAgent: 'Googlebot/2.1' }, 'Bot'],
    ['one of our own tests', { userAgent: `${CHROME} LiveworkspaceBot/1.0` }, 'Bot'],
  ])('answers for %s, with the word alone', (_, navigator, kind) => {
    vi.stubGlobal('navigator', navigator);
    expect(visitorKind()).toBe(kind);
  });

  it('takes a browser it can’t read as a person’s, and never throws', () => {
    vi.stubGlobal('navigator', undefined);
    expect(visitorKind()).toBe('Real');
    const locked = {
      get webdriver(): boolean {
        throw new Error('locked');
      },
    };
    vi.stubGlobal('navigator', locked);
    expect(visitorKind()).toBe('Real');
  });
});
