import { describe, expect, it } from 'vitest';
import { communitySectionState } from './community-section-state';

// The Share dialog's Community band (docs/specs/025-community/community.md "Publishing").

const base = {
  signedIn: true,
  loading: false,
  error: null,
  post: null,
  refusal: null,
};

describe('communitySectionState', () => {
  it('asks a guest to sign in before anything else', () => {
    expect(
      communitySectionState({
        ...base,
        signedIn: false,
        refusal: 'organisation_off',
        loading: true,
      }),
    ).toBe('guest');
  });

  it('says why nothing can be published only when there is no post to show', () => {
    const off = { ...base, refusal: 'organisation_off' } as const;
    expect(communitySectionState(off)).toBe('refused');
    expect(communitySectionState({ ...off, post: { state: 'listed' } })).toBe('published');
    expect(communitySectionState({ ...off, loading: true })).toBe('loading');
  });

  it('is loading while the post is read', () => {
    expect(communitySectionState({ ...base, loading: true })).toBe('loading');
  });

  it('never offers to publish when the post could not be read', () => {
    expect(communitySectionState({ ...base, error: 'nope' })).toBe('error');
  });

  it('tells published and hidden posts apart', () => {
    expect(communitySectionState({ ...base, post: { state: 'listed' } })).toBe('published');
    expect(communitySectionState({ ...base, post: { state: 'hidden' } })).toBe('hidden');
  });

  it('invites them when there is no post', () => {
    expect(communitySectionState(base)).toBe('unpublished');
  });
});
