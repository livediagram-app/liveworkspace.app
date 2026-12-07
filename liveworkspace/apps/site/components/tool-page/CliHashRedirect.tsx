'use client';

import { useEffect } from 'react';

// The old Extension and CLI page's CLI section (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web
// Extension", "The old address"). `/tools` redirects to `/extension`; the redirect never sees `#cli`, but the browser
// keeps it, so a link to `/tools#cli` arrives here as `/extension#cli`. Sent on to the CLI's own page, replacing this
// entry so Back skips it. Draws nothing.

/** Where a Web Extension address with `hash` belongs instead, if anywhere. */
export const cliHashTarget = (hash: string): string | null => (hash === '#cli' ? '/cli' : null);

export function CliHashRedirect() {
  useEffect(() => {
    const target = cliHashTarget(location.hash);
    if (target) location.replace(target);
  }, []);
  return null;
}
