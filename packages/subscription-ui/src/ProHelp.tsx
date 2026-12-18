'use client';

import { HeaderHelpLink } from '@liveworkspace/ui';

// The Help of every dialog about Pro (the upgrade dialog, Ask an Admin, the pricing page's Choose a Team), in its
// header's Help and close pill (liveworkspace/docs/specs/022-interface-design/close-button.md "Help and the close, one
// well"). One article, which every app's help centre and liveworkspace.app's hold at the same path, so no host passes it.
export const PRO_HELP_HREF = '/help/account-and-data/pro/';

export function ProHelp() {
  return (
    <HeaderHelpLink
      href={PRO_HELP_HREF}
      title="Learn about Pro"
      description="What Pro and Pro for Teams raise, who pays, and asking an admin."
    />
  );
}
