'use client';

import type { App } from '@liveworkspace/index-client';
import { HeaderHelpLink } from '@liveworkspace/ui';

// The Connections dialog's and the Add a Connection form's Help, in their headers' Help and close pill
// (liveworkspace/docs/specs/022-interface-design/close-button.md "Help and the close, one well"): connections are
// explained in the app's Automations article, liveplanner's own under Plan and every other app's under Tools, both
// at a path the app's help centre holds, so no host passes it.
export function connectionsHelpHref(app: App): string {
  return app === 'liveplanner'
    ? '/help/plan/automations/#post-to-slack-teams-or-your-own-service'
    : '/help/tools/automations/#connections';
}

export function ConnectionsHelp({ app }: { app: App }) {
  return (
    <HeaderHelpLink
      href={connectionsHelpHref(app)}
      title="Learn about connections"
      description="Posting to Slack, Microsoft Teams or your own service from a rule."
    />
  );
}
