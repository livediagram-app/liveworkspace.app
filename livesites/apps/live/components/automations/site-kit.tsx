'use client';

// livesites's Automations kit (docs/specs/013-workspace/automations.md "The screen"; blueprint automations.md
// "Editor", "The kit"): the platform's item kit over this app's kinds registry, with the pictures and panels of its
// own triggers, its templates, its snapshots, Describe a Rule's examples and the help link. No Add a Tab's templates:
// a site has one tab, so its kinds offer no Add a Tab from a Template (a saved one shows as Not Available).
// Built ONCE, here at module level: only the lazy screen imports this module (SiteAutomationsScreen), so none of it
// is in the editor's first load (site-automations-lazy.test.ts).

import { SITE_TEMPLATES, KINDS, TEMPLATE_CATEGORIES } from '@livesites/design/automations';
import { WEBHOOK_SIGNATURE_HEADER } from '@liveworkspace/automations';
import { AGENT_CHANGED_EVENT } from '@liveworkspace/automations/item';
import { TabTriggerPanel, defineItemAutomationsKit } from '@liveworkspace/automations-ui/item';
import { snapshotsApi } from '@liveworkspace/snapshots/client';
import { useAuthHrefs } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { API_BASE, apiFetch, apiHeaders } from '@/lib/api/core';
import { useSiteItem } from './site-item';
import { SITE_AUTOMATIONS_PLUMBING } from './site-plumbing';
import { SITE_TRIGGER_SCENES } from './site-scenes';

// Describe a Rule's chips and its box's placeholder: what people ask of a site.
export const DESCRIBE_EXAMPLES: readonly { label: string; text: string }[] = [
  {
    label: 'Agent Edits to Email',
    text: 'Email me when an agent changes the site',
  },
  { label: 'Friday Snapshot', text: 'Every Friday at 5, take a snapshot and email me' },
  { label: 'Feedback to Slack', text: 'Post every new comment to Slack' },
];
export const DESCRIBE_PLACEHOLDER = 'Email me when an agent changes the site';

// The site's snapshots, newest first, read as this person. The screen opens only for a signed-in account, whose
// token apiHeaders sends; the owner id there only guards a guest's requests, so none is named.
const snapshots = async (item: { id: string; shareCode: string | null }) =>
  (
    await snapshotsApi({
      apiFetch: (input, init) => apiFetch(input, init),
      apiHeaders: (opts) => apiHeaders('', { share: item.shareCode, body: opts.body }),
      itemUrl: `${API_BASE}/sites/${encodeURIComponent(item.id)}`,
    }).list()
  ).snapshots;

export const SITE_AUTOMATIONS_KIT = defineItemAutomationsKit({
  kinds: KINDS,
  app: 'livesites',
  plumbing: SITE_AUTOMATIONS_PLUMBING,
  useItem: useSiteItem,
  snapshots,
  own: {
    triggers: {
      // Any tab, or one.
      [AGENT_CHANGED_EVENT]: {
        scene: SITE_TRIGGER_SCENES[AGENT_CHANGED_EVENT]!,
        Panel: TabTriggerPanel,
      },
    },
  },
  templates: { list: SITE_TEMPLATES, categories: TEMPLATE_CATEGORIES },
  describe: { examples: DESCRIBE_EXAMPLES, placeholder: DESCRIBE_PLACEHOLDER },
  helpButton: <HelpArticleLink article="automations" variant="button" label="How Rules Work" />,
  indexClient,
  useSignInHref: () => useAuthHrefs().signInHref,
  signatureHeader: WEBHOOK_SIGNATURE_HEADER,
});
