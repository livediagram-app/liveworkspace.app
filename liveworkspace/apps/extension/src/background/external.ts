// What the extension tells liveworkspace's own pages (extension.md "Talking to the sites"): Settings › Browser
// Extension sends `hello` to learn it is installed. The manifest's `externally_connectable` already keeps every other
// site out; the origin is checked again here, so a page the browser lets through by mistake still hears nothing.
import { isExtensionRequest, type ExtensionReply } from '@liveworkspace/sites/extension';
import { hostPermissions } from '../manifest';
import { ENVIRONMENT, type Environment } from '../shared/env';

/** The origins the extension answers: the sites' own, in this build's environment. */
export const trustedOrigins = (environment: Environment = ENVIRONMENT): ReadonlySet<string> =>
  new Set(hostPermissions(environment).map((pattern) => pattern.replace(/\/\*$/, '')));

type Sender = { origin?: string; url?: string };

const originOf = (sender: Sender): string | null => {
  if (sender.origin) return sender.origin;
  try {
    return sender.url ? new URL(sender.url).origin : null;
  } catch {
    return null;
  }
};

/** The `runtime.onMessageExternal` listener. Answers at once, so it never holds the channel open. */
export function serveExternal(
  version: string,
  trusted: ReadonlySet<string> = trustedOrigins(),
): (message: unknown, sender: Sender, respond: (reply: ExtensionReply) => void) => false {
  return (message, sender, respond) => {
    const origin = originOf(sender);
    if (!origin || !trusted.has(origin) || !isExtensionRequest(message)) return false;
    respond({ type: 'hello', version });
    return false;
  };
}
