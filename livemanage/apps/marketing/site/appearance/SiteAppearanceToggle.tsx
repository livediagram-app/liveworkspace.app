'use client';

import { SiteAppearanceToggle as SharedToggle } from '@liveworkspace/ui';
import type { ComponentProps } from 'react';
import { APPEARANCE_STORE } from '@livemanage/ui/appearance-store';

// The public sites' Appearance control, on this product's
// store: @liveworkspace/ui's SiteAppearanceToggle.
export function SiteAppearanceToggle(props: Omit<ComponentProps<typeof SharedToggle>, 'store'>) {
  return <SharedToggle store={APPEARANCE_STORE} {...props} />;
}
