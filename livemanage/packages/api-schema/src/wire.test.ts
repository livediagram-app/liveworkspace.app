import { describe, expect, it } from 'vitest';
import {
  BUILD_ID_HEADER,
  PERSON_FORMAT_HEADER,
  signedInHintOf,
  SIGNED_IN_HINT_COOKIE,
} from './wire';

describe('the wire', () => {
  it('names its own cookie and headers', () => {
    expect(SIGNED_IN_HINT_COOKIE).toBe('lpeople_signed_in');
    expect(signedInHintOf('a=1; lpeople_signed_in=1')).toBe(true);
    expect(signedInHintOf('')).toBeNull();
    expect(PERSON_FORMAT_HEADER).toBe('X-Livemanage-Format');
    expect(BUILD_ID_HEADER).toBe('X-Livemanage-Build');
  });
});
