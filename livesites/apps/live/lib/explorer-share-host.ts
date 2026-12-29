'use client';

// What the shared Share dialog (@liveworkspace/explorer `ShareDialog`) needs from livesites beyond a link's
// address: its embed (`/embed?s=<code>`, @liveworkspace/workbench/lib/embed.ts) and live image
// (`/api/share/<code>/image.svg`, @liveworkspace/workbench/lib/live-image.ts), the Help articles, and telemetry. The editor's Share and the
// Explorer's both use it; the Explorer asks per item, and another app's item gets no embed or live image here. It hands
// over no tabs: a site has one (site-editor.md "One site, one tab"), so a pass always opens the whole site and the
// dialog offers no tab choice (docs/specs/013-workspace/tab-scoped-share-links.md "Owner experience").

import type {
  ShareHandOver,
  ShareHelpArticle,
  ShareHelpHref,
  ShareHost,
  ShareTelemetry,
} from '@liveworkspace/explorer';
import { embedUrlFor } from '@liveworkspace/workbench/lib/embed';
import { helpArticleHref, type HelpArticleKey } from './help-articles';
import { liveImageUrlFor } from '@liveworkspace/workbench/lib/live-image';
import { track } from './telemetry';

const origin = () => (typeof window === 'undefined' ? '' : window.location.origin);

export const designHandOver: ShareHandOver = {
  embedUrl: (link) => embedUrlFor(origin(), link.code),
  liveImageUrl: (link, tabId) => liveImageUrlFor(origin(), link.code, tabId),
  liveImageAlt: 'livesites tab',
};

const SHARE_HELP: Record<ShareHelpArticle, HelpArticleKey> = {
  sharing: 'sharing',
  shareLinkExpiry: 'shareLinkExpiry',
  sharePasswords: 'sharePasswords',
  requestApproval: 'requestApproval',
};

export const shareHelpHref: ShareHelpHref = (article) => helpArticleHref(SHARE_HELP[article]);

// Each a literal pair, so the telemetry manifest's coverage test sees it (docs/specs/017-telemetry/telemetry.md).
export const trackShare: ShareTelemetry = (action, type) => {
  switch (action) {
    case 'Copied':
      return track('UI', 'Copied', type);
    case 'Removed':
      return track('Document', 'Removed', type);
    case 'Selected':
      return track('UI', 'Selected', type);
    case 'Started':
      return track('UI', 'Started', type);
    case 'Ended':
      return track('UI', 'Ended', type);
    case 'Shared':
      return track('Document', 'Shared', type);
  }
};

/** The Explorer's Share: a site's embed and live image, Help, telemetry; no tabs, as a site has one. */
export function explorerShareHost(): ShareHost {
  return {
    handOver: (item) => (item.app === 'livesites' ? designHandOver : undefined),
    helpHref: shareHelpHref,
    onTelemetry: trackShare,
  };
}
