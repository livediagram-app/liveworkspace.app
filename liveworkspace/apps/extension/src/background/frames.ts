// The side panel's live editor (extension.md "Side panel"): the apps' editors send `X-Frame-Options: DENY` so no web
// page can frame them. A session rule lifts that one header for frames the extension's own pages load (the side panel
// is not a tab: its requests carry tab id -1), and only for our sites. Every web page keeps the protection, and the
// editors' own Content-Security-Policy (no frame-ancestors on the editor) stays as sent.
import { hostPermissions } from '../manifest';
import { ENVIRONMENT, type Environment } from '../shared/env';

export const FRAME_RULE_ID = 1;

export function frameRule(
  environment: Environment = ENVIRONMENT,
): chrome.declarativeNetRequest.Rule {
  return {
    id: FRAME_RULE_ID,
    priority: 1,
    action: {
      type: 'modifyHeaders',
      responseHeaders: [
        {
          header: 'x-frame-options',
          operation: 'remove',
        },
      ],
    },
    condition: {
      requestDomains: hostPermissions(environment).map(
        (h) => new URL(h.replace('/*', '/')).hostname,
      ),
      resourceTypes: ['sub_frame'],
      tabIds: [-1],
    },
  };
}

export async function liftFraming(environment: Environment = ENVIRONMENT) {
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [FRAME_RULE_ID],
    addRules: [frameRule(environment)],
  });
}
