// Feedback's one check (feedback.md "Sending"; blueprint "Interfaces and contracts"): every refusal names its part.
import { describe, expect, it } from 'vitest';
import { cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  FEEDBACK_SCREENSHOT_BYTES_MAX,
  FEEDBACK_TEXT_MAX,
  FEELINGS,
  isFeedbackEmail,
  pageAddress,
  readFeedback,
  screenshotBytes,
} from './index';

const GOOD = {
  app: 'liveplanner',
  feeling: 'Happy',
  text: '  Nice  ',
  url: 'https://www.liveplanner.app/plan/1',
};

describe('FEELINGS', () => {
  it('runs Frustrated on the left to Love It on the right', () => {
    expect(FEELINGS).toEqual(['Frustrated', 'Confused', 'Okay', 'Happy', 'Love It']);
  });
});

describe('readFeedback', () => {
  it('reads a report, trimmed, its absent parts empty', () => {
    expect(readFeedback(GOOD)).toEqual({
      ok: true,
      feedback: {
        app: 'liveplanner',
        feeling: 'Happy',
        text: 'Nice',
        email: null,
        url: GOOD.url,
        screenshot: null,
      },
    });
  });

  it('takes a feeling alone, or words alone, but never neither', () => {
    expect(readFeedback({ ...GOOD, text: undefined }).ok).toBe(true);
    expect(readFeedback({ ...GOOD, feeling: null }).ok).toBe(true);
    expect(readFeedback({ ...GOOD, feeling: undefined, text: '   ' })).toEqual({
      ok: false,
      field: 'text',
    });
  });

  it.each([
    ['body', null],
    ['body', []],
    ['app', { ...GOOD, app: 'elsewhere' }],
    ['feeling', { ...GOOD, feeling: 'Meh' }],
    ['text', { ...GOOD, text: 4 }],
    ['text', { ...GOOD, text: 'x'.repeat(FEEDBACK_TEXT_MAX + 1) }],
    ['email', { ...GOOD, email: 'nope' }],
    ['email', { ...GOOD, email: 7 }],
    ['url', { ...GOOD, url: 'javascript:alert(1)' }],
    ['url', { ...GOOD, url: 'https://x.test/a?code=secret' }],
    ['url', { ...GOOD, url: 'https://x.test/a#frag' }],
    ['url', { ...GOOD, url: 'not a url' }],
    ['url', { ...GOOD, url: `https://x.test/${'a'.repeat(2_000)}` }],
    ['screenshot', { ...GOOD, screenshot: 'png' }],
    ['screenshot', { ...GOOD, screenshot: { type: 'image/gif', data: 'AAAA' } }],
    ['screenshot', { ...GOOD, screenshot: { type: 'image/png', data: 4 } }],
    ['screenshot', { ...GOOD, screenshot: { type: 'image/png', data: 'A*AA' } }],
    ['screenshot', { ...GOOD, screenshot: { type: 'image/png', data: 'AAA' } }],
    ['screenshot', { ...GOOD, screenshot: { type: 'image/png', data: 'A=AA' } }],
  ])('refuses a bad %s', (field, raw) => {
    expect(readFeedback(raw)).toEqual({ ok: false, field });
  });

  it('keeps an email lower case, ignores an empty one, and says a screenshot over the cap is too large', () => {
    const read = readFeedback({ ...GOOD, email: ' Sam@Example.COM ' });
    expect(read.ok && read.feedback.email).toBe('sam@example.com');
    const blank = readFeedback({ ...GOOD, email: '' });
    expect(blank.ok && blank.feedback.email).toBeNull();
    const big = 'A'.repeat(Math.ceil(FEEDBACK_SCREENSHOT_BYTES_MAX / 3) * 4 + 4);
    expect(readFeedback({ ...GOOD, screenshot: { type: 'image/png', data: big } })).toEqual({
      ok: false,
      field: 'screenshot',
      tooLarge: true,
    });
    const shot = readFeedback({ ...GOOD, screenshot: { type: 'image/webp', data: 'AAE=' } });
    expect(shot.ok && shot.feedback.screenshot).toEqual({ type: 'image/webp', data: 'AAE=' });
  });
});

describe('isFeedbackEmail', () => {
  it.each(['a@b.co', 'sam.taylor+x@example.com'])('takes %s', (v) => {
    expect(isFeedbackEmail(v)).toBe(true);
  });
  it.each([
    '',
    '@b.co',
    'a@b',
    'a@.co',
    'a@b.',
    'a@b..co',
    'a@@b.co',
    'a b@c.co',
    'a<b@c.co',
    'a@b.co\n',
    `${'a'.repeat(65)}@b.co`,
    `a@${'b'.repeat(260)}.co`,
  ])('refuses %j', (v) => {
    expect(isFeedbackEmail(v)).toBe(false);
  });
  it('costs its length and no more on a long worst case', () => {
    const worst = `${'a'.repeat(60)}@${'b.'.repeat(95)}c`;
    expect(
      cpuMsOf(() => {
        for (let i = 0; i < 2_000; i += 1) isFeedbackEmail(worst);
      }),
    ).toBeLessThan(200);
  });
});

describe('pageAddress', () => {
  it("keeps the page's origin and path, never its query or fragment", () => {
    expect(pageAddress('https://www.livediagram.app/d/abc?share=secret#x')).toBe(
      'https://www.livediagram.app/d/abc',
    );
    expect(pageAddress('nonsense')).toBe('');
  });
});

describe('screenshotBytes', () => {
  it('decodes the base64', () => {
    expect([...screenshotBytes({ type: 'image/png', data: 'AAE=' })]).toEqual([0, 1]);
  });
});
