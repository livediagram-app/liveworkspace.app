import { describe, expect, it } from 'vitest';
import { SITE_FORMAT, SITE_FORMAT_HEADER } from './site-format';

// docs/specs/016-platform/new-version-prompt.md "The design format number".
describe('the design format number', () => {
  it('is 2, packed stroke points, carried in one header', () => {
    expect(SITE_FORMAT).toBe(2);
    expect(SITE_FORMAT_HEADER).toBe('X-Livesites-Format');
  });
});
