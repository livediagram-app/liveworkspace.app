'use client';

// The Automations row in the footer's Tools menu (blueprint ui.md "The door"): there for an Editor of the whole item
// saved to an account, and for whoever can edit an item kept Offline (it opens the gate there). No door from the
// host, no row. Tools' one count badge on its icon counts the rules set up, on or off (none at 0; Work Tracker 1675);
// a rule that paused itself turns it amber and puts an amber dot on the Tools button. It reads the list the host fetched once the item settled,
// never fetching its own. Imports nothing of the screen.

import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { useAutomationsAccess, useAutomationsDoor } from './AutomationsContext';
import { BoltIcon } from './glyphs';
import { useAutomations } from './use-automations';

export function useAutomationsToolsItem(): ChromeToolsItem | null {
  const door = useAutomationsDoor();
  const access = useAutomationsAccess();
  const { data } = useAutomations(access?.plumbing.client ?? null, access?.scope ?? null, false);
  if (!door) return null;
  const paused = data?.rules.some((r) => !!r.paused) ?? false;
  const rules = data?.rules.length ?? 0;
  return {
    id: 'automations',
    group: 'automate',
    // The ellipsis: it opens its own modal, outside Tools.
    label: 'Automations…',
    description: door.plumbing.words.toolLine,
    icon: <BoltIcon size={16} />,
    // Like Search, it opens its own full-size modal rather than inside Tools: a whole screen of rules.
    ...(door.badges ? { badges: door.badges } : {}),
    onSelect: door.open,
    count: { value: rules, one: 'rule', many: 'rules', tone: paused ? 'amber' : 'brand' },
    ...(paused ? { attention: 'amber' as const, attentionLabel: 'a rule is paused' } : {}),
  };
}
