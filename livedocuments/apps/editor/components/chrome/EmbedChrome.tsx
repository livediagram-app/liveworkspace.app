'use client';

// The embed view's chrome (docs/specs/013-workspace/embeds.md "What renders"): the one EmbedChrome every app draws
// (@liveworkspace/workbench), bound to livedocuments's name and its share view.

import {
  EmbedChrome as SharedEmbedChrome,
  type EmbedChromeTab,
} from '@liveworkspace/workbench/components/chrome/EmbedChrome';

export { OpenExternalIcon } from '@liveworkspace/workbench/components/chrome/EmbedChrome';

type EmbedChromeProps = {
  tabs: EmbedChromeTab[];
  activeId: string;
  onSelectTab: (id: string) => void;
  // The session's share code; the badge links to the full share view for the same code. Without one (a live
  // embed's frame) no badge is drawn, never a dead link.
  shareCode: string | null;
  // "Made with livedocuments" for a visitor (showsMadeWith, liveworkspace/docs/specs/022-interface-design/made-with.md).
  madeWith?: boolean;
};

export function EmbedChrome({ shareCode, madeWith = false, ...props }: EmbedChromeProps) {
  return (
    <SharedEmbedChrome
      {...props}
      appName="livedocuments"
      madeWith={madeWith && shareCode ? 'livedocuments' : null}
      openUrl={shareCode ? `/document/shared?s=${encodeURIComponent(shareCode)}` : null}
    />
  );
}
