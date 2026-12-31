'use client';

// livesites's binding of the Share dialog's Community tab (@liveworkspace/community-ui/share; docs/specs/025-community/
// community.md "Publishing"): its words, its owner route, its post pages, help, telemetry and the site's first page as
// the card preview's picture. The editor's Share and the Explorer's both build theirs here.

import type { ReactNode } from 'react';
import { communityPostPath } from '@livesites/api-schema';
import type { CommunityShareInput } from '@liveworkspace/explorer';
import {
  COMMUNITY_APP_WORDS,
  type CommunityOwnerClient,
  type CommunityShareHost,
  type CommunityTrack,
} from '@liveworkspace/community-ui/share';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { SiteThumbnail } from '@/components/panels/SiteThumbnail';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { authHrefWithReturn } from '@/components/chrome/auth-shared';
import {
  apiCommunityPopularTags,
  apiGetCommunityPost,
  apiPublishCommunityPost,
  apiRemoveCommunityPost,
} from '@/lib/api/community';
import { track } from '@/lib/telemetry';

// Each a literal pair, so the telemetry manifest's coverage test sees it (docs/specs/017-telemetry/telemetry.md):
// Shared and Changed carry the post's category (communityCategoryType), Removed the word Post, Published
// whose space it came from.
const trackCommunity: CommunityTrack = (action, type) => {
  switch (action) {
    case 'Shared':
      return track('Community', 'Shared', type);
    case 'Changed':
      return track('Community', 'Changed', type);
    case 'Removed':
      return track('Community', 'Removed', 'Post');
    // Where a first publish came from: 'MyWork' or 'SharedSpace'.
    case 'Published':
      return type === 'MyWork'
        ? track('Community', 'Published', 'MyWork')
        : track('Community', 'Published', 'SharedSpace');
  }
};

function livesitesCommunityClient(ownerId: string, siteId: string): CommunityOwnerClient {
  return {
    get: () => apiGetCommunityPost(ownerId, siteId),
    publish: (input) => apiPublishCommunityPost(ownerId, siteId, input),
    remove: () => apiRemoveCommunityPost(ownerId, siteId),
    popularTags: apiCommunityPopularTags,
  };
}

// The card preview's picture: the site's own snapshot (its first page) through the owner's read (the public card
// image only exists once the post does), at one version for the dialog's life.
function communityThumbnail(ownerId: string, siteId: string, version: number): ReactNode {
  return (
    <SiteThumbnail
      ownerId={ownerId}
      siteId={siteId}
      version={version}
      className="absolute inset-0 block h-full w-full object-contain p-5"
    />
  );
}

export function livesitesCommunityHost(opts: {
  ownerId: string;
  siteId: string;
  // The snapshot's version (when the dialog opened, or the site's last change).
  version: number;
  notify?: CommunityShareHost['notify'];
}): CommunityShareHost {
  return {
    app: 'livesites.app',
    words: COMMUNITY_APP_WORDS['livesites.app'],
    client: livesitesCommunityClient(opts.ownerId, opts.siteId),
    postHref: communityPostPath,
    notify: opts.notify,
    track: trackCommunity,
    helpLink: ({ size, className }) => (
      <HelpArticleLink article="community" size={size} className={className} />
    ),
    thumbnail: communityThumbnail(opts.ownerId, opts.siteId, opts.version),
    Dialog,
  };
}

// What the shared Share dialog takes for the Community tab, in livesites's words: the platform's input names the
// item's title by its shared word for every app's item, and this is the one place livesites hands it over.
export function communityShareInput(input: {
  host: CommunityShareHost;
  ownerId: string;
  siteId: string;
  siteName: string;
  signedIn: boolean;
  communityOn: boolean;
  // The site's first tab is open and has nothing on it (docs/specs/025-community/community.md "Something to show").
  firstTabEmpty?: boolean;
  // Who the listing shows as its author.
  author: { name: string; color: string };
  onStateChange?: CommunityShareInput['onStateChange'];
}): CommunityShareInput {
  const { siteId, siteName, ...rest } = input;
  return {
    ...rest,
    documentName: siteName,
    signInHref: authHrefWithReturn('/sign-in/', `/site/${siteId}`),
  };
}
