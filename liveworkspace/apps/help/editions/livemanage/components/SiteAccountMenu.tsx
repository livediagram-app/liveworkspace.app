'use client';

import { SIGNED_IN_HINT_COOKIE } from '@livemanage/api-schema';
import { AppAccountMenu, type DeferredMenuProps } from '@liveworkspace/account-menu';

// The account menu on livemanage's help, its own chunk: loaded at once for someone signed in, else on approach.
export default function SiteAccountMenu(arrival: DeferredMenuProps) {
  return <AppAccountMenu hint={SIGNED_IN_HINT_COOKIE} {...arrival} />;
}
