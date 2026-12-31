'use client';

import { useState, type ReactNode } from 'react';
import type { CommunityAuthor, CommunityPostState } from '@liveworkspace/community';
import { CommunityGuide } from './CommunityGuide';
import { CommunityPublishDialog } from './CommunityPublishDialog';
import { CommunityPublicBadge, CommunitySection } from './CommunitySection';
import { communityCodeMessage } from './community-errors';
import { CommunityShareHostProvider, type CommunityShareHost } from './host';
import { useCommunityPost } from './useCommunityPost';

// The status line's words while the document is listed (the Share dialog's `publicNote`).
export const COMMUNITY_PUBLIC_NOTE =
  'in the Community, where anyone can find it, view it and make a copy.';

/** Where the tab is, and for whom (liveworkspace/docs/specs/007-community/community.md "The Share dialog's Community
 *  tab"): the person sharing, in the document's space, the document, and how the listing shows them. */
export type CommunityShareTabInput = {
  host: CommunityShareHost;
  ownerId: string;
  documentId: string;
  documentName: string;
  signedIn: boolean;
  // The Community is switched on for the document's app.
  communityOn: boolean;
  // Sign in, coming back to the document afterwards.
  signInHref: string;
  // The first tab is open and has nothing on it (the editor knows; the Explorer never does).
  firstTabEmpty?: boolean;
  author: Pick<CommunityAuthor, 'name' | 'color'>;
  onStateChange?: (state: CommunityPostState | null) => void;
};

/** What the shared Share dialog takes for the Community: its tab and the rules that hang on the post. */
export type CommunityShareDialogProps = {
  onPasswordSetChange: (set: boolean) => void;
  passwordLockedReason: string | null;
  onSignInChange: (on: boolean) => void;
  signInLockedReason: string | null;
  publicNote: string | null;
  initialView: 'passes' | 'app';
  appTab: { label: string; badge?: ReactNode; panel: ReactNode };
};

export type CommunityShareTab =
  // Not offered: the Community switched off.
  | { kind: 'none' }
  // The Share dialog, with these props spread over it.
  | { kind: 'share'; props: CommunityShareDialogProps }
  // The publish dialog, in the Share dialog's place, so two modals never stack.
  | { kind: 'publish'; dialog: ReactNode };

// A shared space as the publish dialog names it: by the name accounts has for it, which for a My Work already says
// whose it is (“Ann’s My Work”).
function spaceWords({ kind, name }: { kind: string; name: string | null }): string {
  return name ?? (kind === 'my_work' ? 'somebody else’s My Work' : 'your team');
}

// The Community tab beside Passes. Owns the document's post (read as the dialog opens) and swaps the Share dialog for the
// publish dialog while a listing is being written, coming back to it, on the Community tab, afterwards. Also carries
// the rule that a post and a share password exclude each other, in both directions: a listed post locks Password
// Protection, and a document behind a password cannot be published. The same holds for Sign In (a post's link is
// public, so it never sits behind Require Sign In or domains).
export function useCommunityShareTab(input: CommunityShareTabInput): CommunityShareTab {
  const { host, ownerId, documentId, signedIn, communityOn } = input;
  // The host offers the tab to somebody in the document's space, and to a guest on their own document, who sees why they
  // can't share yet and Sign In to Share. Only an account can have a post, so only then is it read.
  const offered = communityOn;
  const eligible = offered && signedIn;
  const community = useCommunityPost({
    client: host.client,
    ownerId,
    documentId,
    open: eligible,
    words: host.words,
    onStateChange: input.onStateChange,
  });
  // Whether the document's links ask for a password, as the Share dialog reads and changes them.
  const [passwordSet, setPasswordSet] = useState(false);
  const [signInSet, setSignInSet] = useState(false);
  const [publishing, setPublishing] = useState(false);
  // Back from the publish dialog, the Share dialog opens on the Community tab it was left from.
  const [backFromPublish, setBackFromPublish] = useState(false);

  if (!offered) return { kind: 'none' };

  // The space it belongs to, by name, when that isn't the person's own My Work.
  const { space } = community;
  const sharedFrom = !space || space.kind === 'mine' ? null : spaceWords(space);

  if (publishing) {
    return {
      kind: 'publish',
      dialog: (
        <CommunityShareHostProvider host={host}>
          <CommunityPublishDialog
            post={community.post}
            documentName={input.documentName}
            author={{ ...input.author, picture: null }}
            sharedFrom={sharedFrom}
            onPublish={community.publish}
            onClose={() => {
              setPublishing(false);
              setBackFromPublish(true);
            }}
          />
        </CommunityShareHostProvider>
      ),
    };
  }

  const listed = community.post?.state === 'listed';
  // Listed, and in the Community now: not while its organisation has publishing off.
  const shown = listed && community.refusal !== 'organisation_off';
  return {
    kind: 'share',
    props: {
      onPasswordSetChange: setPasswordSet,
      passwordLockedReason: listed ? communityCodeMessage('community_published', host.words) : null,
      // A post's link is public: no sign-in rule while it is listed, and no post behind one.
      onSignInChange: setSignInSet,
      signInLockedReason: listed ? 'Remove it from the Community to choose who can open it.' : null,
      publicNote: shown ? COMMUNITY_PUBLIC_NOTE : null,
      initialView: backFromPublish ? 'app' : 'passes',
      appTab: {
        label: 'Community',
        badge: shown ? <CommunityPublicBadge /> : null,
        panel: (
          <CommunityShareHostProvider host={host}>
            <CommunityGuide />
            <CommunitySection
              signedIn={signedIn}
              signInHref={input.signInHref}
              sharePasswordSet={passwordSet}
              shareSignInSet={signInSet}
              firstTabEmpty={input.firstTabEmpty ?? false}
              post={community.post}
              can={community.can}
              refusal={community.refusal}
              organisation={space?.organisation ?? null}
              loading={community.loading}
              error={community.error}
              onPublish={() => setPublishing(true)}
              onEdit={() => setPublishing(true)}
              onRemove={community.remove}
            />
          </CommunityShareHostProvider>
        ),
      },
    },
  };
}
