'use client';

import { signedInHintOf } from '@livepeople/api-schema';
import { explorerHomeHref } from '@liveworkspace/sites/workspace-proxy';
import { ExplorerLink as SharedLink } from '@liveworkspace/ui';
import { createSignedInHint } from '@liveworkspace/ui/signed-in-hint';
import type { ComponentProps } from 'react';

// False in the static page, read from the hint cookie once it runs.
export const useSignedInHint = /* @__PURE__ */ createSignedInHint(signedInHintOf);

export function ExplorerLink(props: Omit<ComponentProps<typeof SharedLink>, 'href' | 'signedIn'>) {
  return (
    <SharedLink href={explorerHomeHref('livepeople')} signedIn={useSignedInHint()} {...props} />
  );
}
