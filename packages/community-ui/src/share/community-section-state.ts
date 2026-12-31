import type { CommunityOwnPost, CommunityRefusal } from '@liveworkspace/community';

// Which face the Share dialog's Community section shows (docs/specs/025-community/community.md
// "Publishing"; final copy in the blueprint §9). Pure, so the precedence is tested rather than read
// out of JSX:
//
//   1. guest:       not signed in. Publishing needs an account; nothing is fetched.
//   2. loading:     the post is being read.
//   3. error:       it couldn't be read; the section says so rather than offering to publish over a post
//                   that may exist.
//   4. hidden:      published, but taken out of the Community by reports, for good.
//   5. published:   published, by this person or somebody else in the space.
//   6. refused:     no post, and none may be published from here (the organisation turned it off, say).
//   7. unpublished: the invitation to share.
type CommunitySectionState =
  'guest' | 'loading' | 'error' | 'hidden' | 'published' | 'refused' | 'unpublished';

export function communitySectionState(input: {
  signedIn: boolean;
  loading: boolean;
  error: string | null;
  post: Pick<CommunityOwnPost, 'state'> | null;
  refusal: CommunityRefusal | null;
}): CommunitySectionState {
  if (!input.signedIn) return 'guest';
  if (input.loading) return 'loading';
  if (input.error) return 'error';
  if (input.post) return input.post.state === 'hidden' ? 'hidden' : 'published';
  return input.refusal ? 'refused' : 'unpublished';
}
