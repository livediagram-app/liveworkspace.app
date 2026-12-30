import { isAutomatedBrowser } from '@liveworkspace/sites/automated-browser';
import type { VisitorKind } from '@liveworkspace/telemetry';

/**
 * Whether this new visitor is likely a person or a bot, as far as the browser itself says: the one check the silent
 * sign-in and the first touch use. The telemetry service may still judge a `Real` one a bot from the request
 * (liveworkspace/docs/specs/008-telemetry/telemetry.md "Likely real and likely bots"). Only the word is sent.
 * Never throws: a browser that can't be read is taken as a person's.
 */
export function visitorKind(): VisitorKind {
  try {
    return typeof navigator !== 'undefined' && isAutomatedBrowser(navigator) ? 'Bot' : 'Real';
  } catch {
    return 'Real';
  }
}
