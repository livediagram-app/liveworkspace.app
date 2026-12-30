import { describe, expect, it } from 'vitest';
import { claudeFailureKind } from './claude-client';
import { aiKeyFailureWords, isKeyFailureKind } from './key-failure';
import { openAiFailureKind } from './openai-client';
import { refusesPictures } from './picture-refusal';

const body = (message: unknown) => ({ error: { type: 'invalid_request_error', message } });

describe('a model that takes no pictures', () => {
  it('is told from a 400’s message, for either provider', () => {
    for (const message of [
      'This model does not support image inputs.',
      "'claude-x' doesn't support images",
      'Invalid content type. image_url is only supported by certain models.',
    ]) {
      expect(openAiFailureKind(400, body(message))).toBe('no-pictures');
      expect(claudeFailureKind(400, body(message))).toBe('no-pictures');
    }
  });

  it('is not a picture the provider could not open, another status, or a failure it has a code for', () => {
    for (const message of [
      'Could not process image',
      'You uploaded an unsupported image.',
      7,
      undefined,
    ])
      expect(openAiFailureKind(400, body(message))).toBe('other');
    expect(refusesPictures(500, 'does not support images')).toBe(false);
    expect(refusesPictures(undefined, 'does not support images')).toBe(false);
    expect(
      openAiFailureKind(400, {
        error: { code: 'invalid_api_key', message: 'does not support images' },
      }),
    ).toBe('bad-key');
  });

  it('is the key’s to fix, in words that say so', () => {
    expect(isKeyFailureKind('no-pictures')).toBe(true);
    expect(aiKeyFailureWords({ source: 'account', provider: 'openai', kind: 'no-pictures' })).toBe(
      'The chosen model cannot read pictures. Choose another in Settings.',
    );
  });
});
