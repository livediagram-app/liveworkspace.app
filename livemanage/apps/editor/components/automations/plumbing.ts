import {
  createItemAutomationsClient,
  defineItemPlumbing,
} from '@liveworkspace/automations-ui/item/plumbing';
import type { AutomationsPlumbing } from '@liveworkspace/automations-ui/kit';
import { API_BASE, apiFetch, apiHeaders, expectOk, expectOkVoid } from '@/lib/api/core';
import { track } from '@/lib/telemetry';

type Reported = Parameters<AutomationsPlumbing['track']>[0];
const EVENTS: Readonly<Record<Reported, readonly [string, string, string]>> = {
  opened: ['UI', 'Opened', 'Automations'],
  opened_offline: ['UI', 'Opened', 'AutomationsOffline'],
  opened_sign_in: ['UI', 'Opened', 'AutomationsSignIn'],
  describe_opened: ['UI', 'Opened', 'AutomationDescribe'],
  template_opened: ['UI', 'Opened', 'AutomationTemplate.'],
  rule_created: ['Document', 'Created', 'AutomationRule'],
  draft_created: ['Document', 'Created', 'AutomationDraft'],
  secret_created: ['Document', 'Created', 'AutomationSecret'],
  secret_changed: ['Document', 'Changed', 'AutomationSecret'],
  secret_copied: ['Document', 'Copied', 'AutomationSecret'],
  rule_on: ['Document', 'Toggled', 'AutomationOn'],
  rule_off: ['Document', 'Toggled', 'AutomationOff'],
  rule_taken_over: ['Document', 'Toggled', 'AutomationTakenOver'],
  rule_deleted: ['Document', 'Deleted', 'AutomationRule'],
  rule_tested: ['Document', 'Tested', 'AutomationRule'],
  rule_run: ['Document', 'Ran', 'AutomationManual'],
};

export const PLUMBING: AutomationsPlumbing = defineItemPlumbing({
  itemWord: 'person',
  examples:
    'Email a summary after each catchup, or remind yourself when an action is overdue or a catchup is tomorrow.',
  client: createItemAutomationsClient({
    base: (scope) => `${API_BASE}/persons/${encodeURIComponent(scope.itemId)}/automations`,
    fetch: (url, init) => apiFetch(url, init),
    headers: (scope, body) => apiHeaders(scope.ownerId, { share: scope.shareCode, body }),
    expectOk: (res, action) => expectOk(res, action),
    expectOkVoid: (res, action) => expectOkVoid(res, action),
  }),
  track: (event, detail) => {
    const [category, action, type] = EVENTS[event];
    track(
      category as 'UI',
      action as 'Opened',
      event === 'template_opened' ? `${type}${detail ?? ''}` : type,
    );
  },
});
