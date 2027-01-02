// livesites's own triggers (docs/specs/013-workspace/automations.md "Triggers of its own"; blueprint automations.md
// "Kinds"): the website's (website.ts) and Agent Made Changes, beside the ones every app has (@liveworkspace/automations/item). The room queues its
// events (apps/api changesets and component routes). Pure. The fork's Component Changed is not a site's: a site's
// components live in its site and change with the tab, never through the library a main is stored in.

import { agentChangedTrigger, type TriggerKind } from '@liveworkspace/automations/item';
import { ENQUIRY_TRIGGERS } from './enquiries';
import { WEBSITE_TRIGGERS } from './website';

const agentChanged = agentChangedTrigger({
  line: 'an agent changes the site through the MCP server, the CLI or the API',
  note: 'an agent, through an API token, changes a tab’s site; once per write, {{person}} is the token’s name',
});

/** livesites's own triggers, in the picker's order. */
export const SITE_TRIGGERS: readonly TriggerKind[] = [
  ...WEBSITE_TRIGGERS,
  ...ENQUIRY_TRIGGERS,
  agentChanged,
];
