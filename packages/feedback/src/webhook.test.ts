// What the route forwards (feedback.md "Sending"): the title, the body cut to fit, and the signature.
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { cutAtWord, feedbackTitle, signWebhook, webhookBody, type Feedback } from './index';

const BASE: Feedback = {
  app: 'livediagram',
  feeling: 'Love It',
  text: '',
  email: null,
  url: 'https://www.livediagram.app/d/1',
  screenshot: null,
};

describe('feedbackTitle', () => {
  it("is the explanation's first line, cut at a word", () => {
    expect(feedbackTitle({ ...BASE, text: 'Slow board\nIt lags.' })).toBe('Slow board');
    const long = `${'word '.repeat(40)}end`;
    const title = feedbackTitle({ ...BASE, text: long });
    expect(title.length).toBeLessThanOrEqual(100);
    expect(title.endsWith('word…')).toBe(true);
  });

  it('names the feeling and the app with no words', () => {
    expect(feedbackTitle(BASE)).toBe('Love It feedback from livediagram');
    expect(feedbackTitle({ ...BASE, feeling: null, text: '\n' })).toBe(
      'Some feedback from livediagram',
    );
  });
});

describe('cutAtWord', () => {
  it('leaves short text alone, cuts mid-word when no space is near', () => {
    expect(cutAtWord('short', 10)).toBe('short');
    expect(cutAtWord('a'.repeat(20), 10)).toBe(`${'a'.repeat(9)}…`);
  });
});

describe('webhookBody', () => {
  it('is every value a string, empty when absent', () => {
    expect(JSON.parse(webhookBody({ ...BASE, text: 'Hi', email: 'a@b.co' }, 'img-1'))).toEqual({
      title: 'Hi',
      description: 'Hi',
      feeling: 'Love It',
      screenshot: 'img-1',
      email: 'a@b.co',
      app: 'livediagram',
      page: BASE.url,
    });
    expect(JSON.parse(webhookBody({ ...BASE, feeling: null, text: 'Hi' }, null))).toMatchObject({
      feeling: '',
      screenshot: '',
      email: '',
    });
  });

  it('cuts the description, at a word, until the whole body fits', () => {
    // Control characters escape to six bytes each in JSON: the worst case for size.
    const text = `${'\u0001 '.repeat(1_000)}`;
    const body = webhookBody({ ...BASE, text }, null, 2_000);
    expect(new TextEncoder().encode(body).byteLength).toBeLessThanOrEqual(2_000);
    expect((JSON.parse(body) as { description: string }).description.endsWith('…')).toBe(true);
    // A cap nothing fits empties the description rather than looping.
    expect(
      (
        JSON.parse(webhookBody({ ...BASE, text: 'x '.repeat(500) }, null, 10)) as {
          description: string;
        }
      ).description,
    ).toBe('');
  });
});

describe('signWebhook', () => {
  it('signs "<timestamp>.<body>" with HMAC-SHA256, as the Incoming Webhook checks it', async () => {
    const headers = await signWebhook('lwh_secret', '{"a":1}', 1_700_000_000.7);
    const expected = createHmac('sha256', 'lwh_secret').update('1700000000.{"a":1}').digest('hex');
    expect(headers).toEqual({
      'X-Liveworkspace-Timestamp': '1700000000',
      'X-Liveplanner-Signature': `sha256=${expected}`,
    });
  });
});
