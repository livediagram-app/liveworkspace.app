import { describe, expect, it } from 'vitest';
import { ShareLimitedError, shareGateOfGrant, shareLoadErrorOf } from './share-restriction';

// A share link whose grant the index did not give (load-recovery.md): a gate, not found, or one of the load errors.
describe('shareGateOfGrant', () => {
  it('opens the gate for a refusal that has one, and none for the rest', () => {
    expect(shareGateOfGrant('password_required', null)).toMatchObject({ passwordRequired: true });
    expect(shareGateOfGrant('not_found', null)).toBeNull();
  });

  it('throws what the load error shows: no answer, or too many tries', () => {
    const thrown = (refusal: string | null) => {
      try {
        return shareGateOfGrant(refusal, null);
      } catch (err) {
        return err;
      }
    };
    expect(thrown('rate_limited')).toBeInstanceOf(ShareLimitedError);
    expect(shareLoadErrorOf(thrown('rate_limited'))).toBe('limited');
    expect(shareLoadErrorOf(thrown(null))).toBe(true);
    expect(shareLoadErrorOf('429')).toBe(true);
  });
});
